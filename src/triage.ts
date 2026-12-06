/**
 * The triage actions. Each action records the inverse operations it needs, so every
 * step (including deletes and the clean-up of empty #inbox containers) can be undone
 * with the original uids, positions and subtrees.
 */
import { dnpTitle, dnpUid } from "./core/dates";
import type { Graph, Order, TreeNode } from "./core/graph";
import { asTodo, removePageRef, taskState } from "./core/roam-syntax";
import type { InboxItem } from "./queue";

export interface TriageConfig {
  tag: string;
  dateMode: "reference" | "move";
  position: "bottom" | "top";
  today: () => Date;
  staleReviewed: Record<string, number>;
  setStaleReviewed: (value: Record<string, number>) => void;
}

type Inverse =
  | { kind: "update"; uid: string; string: string }
  | { kind: "move"; uid: string; parentUid: string; order: number }
  | { kind: "stale-reviewed"; uid: string; previousEditTime: number | null }
  | { kind: "restore"; tree: TreeNode; parentUid: string; order: number };

export interface UndoEntry {
  label: string;
  /** Inverse operations, applied last-to-first. */
  steps: Inverse[];
}

export class Triage {
  readonly undoStack: UndoEntry[] = [];

  constructor(
    private readonly graph: Graph,
    private readonly config: () => TriageConfig,
  ) {}

  private positionOrder(): Order {
    return this.config().position === "top" ? "first" : "last";
  }

  private requireBlock(uid: string) {
    const block = this.graph.block(uid);
    if (!block) throw new Error("This block no longer exists.");
    return block;
  }

  private async update(steps: Inverse[], uid: string, string: string): Promise<void> {
    const block = this.requireBlock(uid);
    if (block.string === string) return;
    steps.push({ kind: "update", uid, string: block.string });
    await this.graph.updateBlock(uid, { string });
  }

  private async move(steps: Inverse[], uid: string, parentUid: string, order: Order): Promise<void> {
    const block = this.requireBlock(uid);
    if (!block.parentUid) throw new Error("Cannot move a page.");
    steps.push({ kind: "move", uid, parentUid: block.parentUid, order: block.order });
    await this.graph.moveBlock(uid, parentUid, order);
  }

  private async ensureDailyNote(date: Date): Promise<string> {
    const title = dnpTitle(date);
    return this.graph.pageUidByTitle(title) ?? (await this.graph.createPage(title, dnpUid(date)));
  }

  /** Text of the item once it has left the inbox (tag removed for tagged blocks). */
  private leftText(item: InboxItem, text: string): string {
    return item.source === "tag" ? removePageRef(text, this.config().tag) : text;
  }

  /**
   * Takes the item out of the inbox without filing it anywhere specific:
   * tagged → tag removed in place; Inbox-page item → today's daily note; container child →
   * right after its container.
   */
  private async leave(steps: Inverse[], item: InboxItem, text: string): Promise<void> {
    await this.update(steps, item.uid, this.leftText(item, text));
    if (item.source === "page") {
      const daily = await this.ensureDailyNote(this.config().today());
      await this.move(steps, item.uid, daily, "last");
    } else if (item.source === "container" && item.containerUid) {
      const container = this.graph.block(item.containerUid);
      if (container?.parentUid) await this.move(steps, item.uid, container.parentUid, container.order + 1);
    }
  }

  /** Deletes an `#inbox` container that has become empty. */
  private async cleanContainer(steps: Inverse[], item: InboxItem): Promise<void> {
    if (item.source !== "container" || !item.containerUid) return;
    const container = this.graph.block(item.containerUid);
    if (!container || container.childUids.length || removePageRef(container.string, this.config().tag) !== "") return;
    if (this.externalReferences(container.uid) > 0) return;
    const tree = this.graph.tree(container.uid);
    if (!tree || !container.parentUid) return;
    steps.push({ kind: "restore", tree, parentUid: container.parentUid, order: container.order });
    await this.graph.deleteBlock(container.uid);
  }

  private async run(label: string, item: InboxItem, body: (steps: Inverse[]) => Promise<void>): Promise<void> {
    const steps: Inverse[] = [];
    try {
      await body(steps);
      await this.cleanContainer(steps, item);
    } finally {
      if (steps.length) this.undoStack.push({ label, steps });
    }
  }

  async moveToPage(item: InboxItem, pageTitle: string): Promise<void> {
    await this.run("move", item, async (steps) => {
      const block = this.requireBlock(item.uid);
      const target = this.graph.pageUidByTitle(pageTitle) ?? (await this.graph.createPage(pageTitle));
      await this.update(steps, item.uid, this.leftText(item, block.string));
      await this.move(steps, item.uid, target, this.positionOrder());
    });
  }

  async schedule(item: InboxItem, date: Date): Promise<void> {
    await this.run("schedule", item, async (steps) => {
      const block = this.requireBlock(item.uid);
      const title = dnpTitle(date);
      if (this.config().dateMode === "move") {
        const daily = await this.ensureDailyNote(date);
        await this.update(steps, item.uid, this.leftText(item, block.string));
        await this.move(steps, item.uid, daily, this.positionOrder());
      } else {
        const text = this.leftText(item, block.string);
        const withDate = text.includes(`[[${title}]]`) ? text : `${text} [[${title}]]`.trim();
        await this.leave(steps, item, withDate);
      }
    });
  }

  /** Converts to TODO; returns false (and does nothing) when the block is DONE and `confirmDone` is false. */
  async makeTodo(item: InboxItem, confirmDone = false): Promise<boolean> {
    const block = this.requireBlock(item.uid);
    if (taskState(block.string) === "done" && !confirmDone) return false;
    await this.run("todo", item, async (steps) => {
      await this.leave(steps, item, asTodo(this.leftText(item, block.string)));
    });
    return true;
  }

  async keep(item: InboxItem): Promise<void> {
    await this.run("keep", item, async (steps) => {
      if (item.source === "stale") {
        const config = this.config();
        const previousEditTime = config.staleReviewed[item.uid] ?? null;
        const block = this.requireBlock(item.uid);
        steps.push({ kind: "stale-reviewed", uid: item.uid, previousEditTime });
        config.setStaleReviewed({ ...config.staleReviewed, [item.uid]: block.editTime });
        return;
      }
      await this.leave(steps, item, this.requireBlock(item.uid).string);
    });
  }

  /** Blocks outside the item's subtree that reference the item or any of its descendants. */
  externalReferences(uid: string): number {
    const tree = this.graph.tree(uid);
    if (!tree) return 0;
    const inside = new Set<string>();
    const walk = (node: TreeNode) => {
      inside.add(node.uid);
      node.children.forEach(walk);
    };
    walk(tree);
    let count = 0;
    for (const id of inside) count += this.graph.referencingBlocks(id).filter((ref) => !inside.has(ref)).length;
    return count;
  }

  async remove(item: InboxItem): Promise<void> {
    await this.run("delete", item, async (steps) => {
      const block = this.requireBlock(item.uid);
      const tree = this.graph.tree(item.uid);
      if (!tree || !block.parentUid) throw new Error("Cannot delete this block.");
      steps.push({ kind: "restore", tree, parentUid: block.parentUid, order: block.order });
      await this.graph.deleteBlock(item.uid);
    });
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  /** Undoes the last action; returns its label, or null when there is nothing to undo. */
  async undo(): Promise<string | null> {
    const entry = this.undoStack.pop();
    if (!entry) return null;
    for (const step of [...entry.steps].reverse()) {
      if (step.kind === "update") await this.graph.updateBlock(step.uid, { string: step.string });
      else if (step.kind === "move") await this.graph.moveBlock(step.uid, step.parentUid, step.order);
      else if (step.kind === "stale-reviewed") {
        const reviewed = { ...this.config().staleReviewed };
        if (step.previousEditTime === null) delete reviewed[step.uid];
        else reviewed[step.uid] = step.previousEditTime;
        this.config().setStaleReviewed(reviewed);
      }
      else await this.restore(step.tree, step.parentUid, step.order);
    }
    return entry.label;
  }

  private async restore(node: TreeNode, parentUid: string, order: Order): Promise<void> {
    await this.graph.createBlock(parentUid, order, {
      uid: node.uid,
      string: node.string,
      open: node.open,
      ...(node.heading ? { heading: node.heading } : {}),
      ...(node.viewType ? { viewType: node.viewType } : {}),
      ...(node.textAlign ? { textAlign: node.textAlign } : {}),
    });
    for (const [index, child] of node.children.entries()) await this.restore(child, node.uid, index);
  }
}
