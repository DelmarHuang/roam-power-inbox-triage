/**
 * Triage session state shared by the main-window view, the top-bar badge and the
 * public API: the queue, the current position, pickers and pending confirmations.
 */
import { addDays, dnpTitle, isoWeek, startOfDay } from "./core/dates";
import { openInMainWindow } from "./core/dom";
import type { Graph } from "./core/graph";
import { fill } from "./core/i18n";
import type { SettingsStore } from "./core/settings-store";
import type { Toaster } from "./core/toast";
import { collectInbox, type InboxItem } from "./queue";
import type { Settings } from "./settings";
import type { Strings } from "./strings";
import { Triage } from "./triage";

export type Mode = "card" | "move" | "schedule" | "help";

export interface State {
  items: InboxItem[];
  index: number;
  mode: Mode;
  busy: boolean;
  confirm: { kind: "delete" | "done"; message: string } | null;
  processed: number;
}

export type Action = { kind: "move"; title: string } | { kind: "schedule"; date: Date } | { kind: "todo" } | { kind: "keep" } | { kind: "delete" };

export class Controller {
  state: State = { items: [], index: 0, mode: "card", busy: false, confirm: null, processed: 0 };
  readonly triage: Triage;
  private readonly listeners = new Set<() => void>();

  constructor(
    readonly graph: Graph,
    readonly store: SettingsStore<Settings>,
    private readonly toaster: Toaster,
    readonly t: () => Strings,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.triage = new Triage(graph, () => ({
      tag: store.get("tag"),
      dateMode: store.get("dateMode"),
      position: store.get("position"),
      today: () => startOfDay(this.now()),
      staleReviewed: store.get("staleReviewed"),
      setStaleReviewed: (value) => store.set("staleReviewed", value),
    }));
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(patch: Partial<State>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of [...this.listeners]) listener();
  }

  refresh(): void {
    let items: InboxItem[] = [];
    try {
      items = collectInbox(this.graph, {
        tag: this.store.get("tag"),
        page: this.store.get("page"),
        order: this.store.get("order"),
        mineOnly: this.store.get("mineOnly"),
        staleDays: this.store.get("staleDays"),
        staleLimit: this.store.get("staleLimit"),
        staleReviewed: this.store.get("staleReviewed"),
        nowMs: this.now().getTime(),
      });
    } catch (error) {
      console.warn(`Inbox Triage: could not read the inbox: ${String(error)}`);
    }
    this.emit({ items, index: Math.min(this.state.index, Math.max(0, items.length - 1)) });
  }

  get current(): InboxItem | null {
    return this.state.items[this.state.index] ?? null;
  }

  get count(): number {
    return this.state.items.length;
  }

  /** Makes the block with `uid` the current item (when it is in the queue). */
  select(uid: string): boolean {
    const index = this.state.items.findIndex((item) => item.uid === uid);
    if (index < 0) return false;
    this.emit({ index, confirm: null, mode: "card" });
    return true;
  }

  next(): void {
    if (!this.state.items.length) return;
    this.emit({ index: (this.state.index + 1) % this.state.items.length, confirm: null, mode: "card" });
  }

  prev(): void {
    if (!this.state.items.length) return;
    this.emit({ index: (this.state.index - 1 + this.state.items.length) % this.state.items.length, confirm: null, mode: "card" });
  }

  setMode(mode: Mode): void {
    this.emit({ mode, confirm: null });
  }

  /** Runs an action on the current item. Returns true when it was applied. */
  async act(action: Action): Promise<boolean> {
    const item = this.current;
    if (!item || this.state.busy) return false;
    const t = this.t();
    if (action.kind === "delete") {
      const block = this.graph.block(item.uid);
      const canDeleteWholeBlock = !!block && !!block.parentUid && !!block.pageUid && block.parentUid === block.pageUid && block.childUids.length === 0;
      if (!canDeleteWholeBlock) {
        await this.inspectBlockInContext(item.uid);
        this.toaster.show({ message: t.deleteBlocked, timeoutMs: 4500 });
        return false;
      }
    }
    if (action.kind === "delete" && this.state.confirm?.kind !== "delete") {
      const refs = this.triage.externalReferences(item.uid);
      if (refs > 0) {
        this.emit({ confirm: { kind: "delete", message: fill(t.confirmDelete, { n: refs }) }, mode: "card" });
        return false;
      }
    }
    this.emit({ busy: true, mode: "card" });
    let message = "";
    try {
      switch (action.kind) {
        case "move":
          await this.triage.moveToPage(item, action.title);
          this.rememberTarget(action.title);
          message = fill(t.moved, { page: action.title });
          break;
        case "schedule":
          await this.triage.schedule(item, action.date);
          message = fill(t.scheduled, { date: dnpTitle(action.date) });
          break;
        case "todo": {
          const applied = await this.triage.makeTodo(item, this.state.confirm?.kind === "done");
          if (!applied) {
            this.emit({ busy: false, confirm: { kind: "done", message: t.confirmDone } });
            return false;
          }
          message = t.todoDone;
          break;
        }
        case "keep":
          await this.triage.keep(item);
          message = item.source === "stale" ? t.keptStale : t.kept;
          break;
        case "delete":
          await this.triage.remove(item);
          message = t.deleted;
          break;
      }
    } catch (error) {
      this.emit({ busy: false, confirm: null });
      this.toaster.show({ message: fill(t.failed, { error: error instanceof Error ? error.message : String(error) }), intent: "danger" });
      this.refresh();
      return false;
    }
    this.bumpStats();
    this.emit({ busy: false, confirm: null, processed: this.state.processed + 1 });
    this.refresh();
    this.toaster.show({ message, intent: "success", timeoutMs: 3500, actions: [{ label: t.undo, run: () => this.undo() }] });
    return true;
  }

  private async inspectBlockInContext(uid: string): Promise<void> {
    const block = this.graph.block(uid);
    if (!block?.parentUid) return;
    const ui = window.roamAlphaAPI?.ui;
    const previousWindowId = ui?.getFocusedBlock()?.["window-id"];
    if (block.parentUid !== block.pageUid) {
      const parent = this.graph.block(block.parentUid);
      if (parent && !parent.open) await this.graph.updateBlock(parent.uid, { open: true });
    }
    const target = block.parentUid !== block.pageUid
      ? { block: { uid: block.parentUid } }
      : { page: { uid: block.pageUid ?? block.parentUid } };
    await openInMainWindow(target);
    await new Promise((resolve) => setTimeout(resolve, 120));
    const windowId = ui?.getFocusedBlock()?.["window-id"] ?? previousWindowId;
    if (!windowId || !ui?.setBlockFocusAndSelection) return;
    try {
      await ui.setBlockFocusAndSelection({
        location: { "block-uid": uid, "window-id": windowId },
        selection: { start: 0, end: block.string.length },
      });
    } catch (error) {
      console.warn(`Inbox Triage: could not select the block in context: ${String(error)}`);
    }
  }

  async undo(): Promise<void> {
    const t = this.t();
    if (this.state.busy) return;
    this.emit({ busy: true, confirm: null });
    try {
      const label = await this.triage.undo();
      this.toaster.show({ message: label ? fill(t.undone, { what: label }) : t.nothingToUndo, timeoutMs: 2500 });
      if (label) this.emit({ processed: Math.max(0, this.state.processed - 1) });
    } catch (error) {
      this.toaster.show({ message: fill(t.failed, { error: String(error) }), intent: "danger" });
    } finally {
      this.emit({ busy: false });
      this.refresh();
    }
  }

  private rememberTarget(title: string): void {
    const recent = [title, ...this.store.get("recentTargets").filter((x) => x !== title)].slice(0, 8);
    this.store.set("recentTargets", recent);
  }

  private bumpStats(): void {
    const { year, week } = isoWeek(this.now());
    const key = `${year}-W${String(week).padStart(2, "0")}`;
    const stats = this.store.get("stats");
    this.store.set("stats", { week: key, count: stats.week === key ? stats.count + 1 : 1 });
  }

  /** Quick date choices for the schedule picker. */
  dateChoices(): { label: string; date: Date }[] {
    const t = this.t();
    const today = startOfDay(this.now());
    const monday = addDays(today, ((8 - today.getDay()) % 7) || 7);
    return [
      { label: t.today, date: today },
      { label: t.tomorrow, date: addDays(today, 1) },
      { label: t.nextMonday, date: monday },
      { label: t.inAWeek, date: addDays(today, 7) },
    ];
  }
}

/** Ranks page titles for the move picker: exact, prefix, word prefix, substring; recent first when empty. */
export function rankPages(titles: string[], query: string, recent: string[], limit = 8): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...recent.filter((r) => titles.includes(r)), ...titles.filter((x) => !recent.includes(x))].slice(0, limit);
  const scored: { title: string; score: number }[] = [];
  for (const title of titles) {
    const lower = title.toLowerCase();
    let score = -1;
    if (lower === q) score = 0;
    else if (lower.startsWith(q)) score = 1;
    else if (lower.split(/[\s/_-]+/).some((word) => word.startsWith(q))) score = 2;
    else if (lower.includes(q)) score = 3;
    if (score < 0) continue;
    if (recent.includes(title)) score -= 0.5;
    scored.push({ title, score: score + title.length / 1000 });
  }
  return scored.sort((a, b) => a.score - b.score).slice(0, limit).map((x) => x.title);
}
