/**
 * Collects the inbox: blocks tagged with the inbox tag, the top-level blocks of an
 * optional Inbox page, and the children of "container" blocks whose only text is the tag.
 */
import type { Graph } from "./core/graph";
import { removePageRef } from "./core/roam-syntax";

export type Source = "tag" | "page" | "container" | "stale";

export interface InboxItem {
  uid: string;
  source: Source;
  /** For container items: the `#inbox` block they live under. */
  containerUid?: string;
  createTime: number;
  editTime: number;
}

export interface QueueConfig {
  tag: string;
  page: string;
  order: "oldest" | "newest";
  mineOnly: boolean;
  staleDays?: number;
  staleLimit?: number;
  staleReviewed?: Record<string, number>;
  nowMs?: number;
}

export function isContainer(text: string, tag: string): boolean {
  return removePageRef(text, tag) === "";
}

export function collectInbox(graph: Graph, config: QueueConfig): InboxItem[] {
  const items: InboxItem[] = [];
  const seen = new Set<string>();
  const add = (uid: string, source: Source, containerUid?: string) => {
    if (seen.has(uid)) return;
    const block = graph.block(uid);
    if (!block) return;
    seen.add(uid);
    items.push({ uid, source, containerUid, createTime: block.createTime, editTime: block.editTime });
  };

  const tag = config.tag.trim();
  const tagUid = tag ? graph.pageUidByTitle(tag) : null;
  if (tagUid) {
    for (const uid of graph.referencingBlocks(tagUid)) {
      const block = graph.block(uid);
      if (!block) continue;
      if (isContainer(block.string, tag)) {
        seen.add(uid); // the container itself is never an item
        for (const child of block.childUids) add(child, "container", uid);
      } else add(uid, "tag");
    }
  }

  const pageTitle = config.page.trim();
  const pageUid = pageTitle ? graph.pageUidByTitle(pageTitle) : null;
  if (pageUid) {
    for (const child of graph.children(pageUid)) {
      if (seen.has(child.uid)) continue;
      if (tag && isContainer(child.string, tag) && child.childUids.length) {
        seen.add(child.uid);
        for (const grandChild of child.childUids) add(grandChild, "container", child.uid);
      } else add(child.uid, "page");
    }
  }

  // Include blocks that have not been edited for the configured number of days.
  // Query only qualifying blocks so this remains practical on larger graphs.
  const staleDays = Math.floor(config.staleDays ?? 0);
  if (staleDays > 0) {
    const cutoff = (config.nowMs ?? Date.now()) - staleDays * 24 * 60 * 60 * 1000;
    const limit = config.staleLimit ?? 50;
    for (const block of graph.blocksEditedBefore(cutoff, limit === 0 ? null : limit, (uid, editTime) => seen.has(uid) || config.staleReviewed?.[uid] === editTime)) add(block.uid, "stale");
  }

  // An item inside another item moves with it: keep only the outermost.
  const ids = new Set(items.map((item) => item.uid));
  let result = items.filter((item) => !graph.ancestors(item.uid).some((ancestor) => ids.has(ancestor) && ancestor !== item.containerUid));

  if (config.mineOnly) {
    const me = graph.currentUserUid();
    if (me) result = result.filter((item) => graph.block(item.uid)?.createUserUid === me);
  }
  result.sort((a, b) => (config.order === "oldest" ? a.createTime - b.createTime : b.createTime - a.createTime));
  return result;
}
