import { beforeEach, describe, expect, it } from "vitest";
import { collectInbox, type QueueConfig } from "../src/queue";
import { Triage, type TriageConfig } from "../src/triage";
import { FakeGraph } from "./shared/fake-graph";

const today = new Date(2026, 11, 1);
const queueConfig: QueueConfig = { tag: "inbox", page: "", order: "oldest", mineOnly: false };

let g: FakeGraph;
let config: TriageConfig;
let triage: Triage;

const items = (overrides: Partial<QueueConfig> = {}) => collectInbox(g, { ...queueConfig, ...overrides });
const item = (text: string) => {
  const found = items().find((i) => g.textOf(i.uid)?.includes(text));
  if (!found) throw new Error(`no item ${text}`);
  return found;
};

beforeEach(() => {
  g = new FakeGraph();
  config = { tag: "inbox", dateMode: "reference", position: "bottom", today: () => today, staleReviewed: {}, setStaleReviewed: (value) => (config = { ...config, staleReviewed: value }) };
  triage = new Triage(g, () => config);
});

describe("collecting the inbox (AC-1, AC-8)", () => {
  it("finds #inbox, #[[inbox]] and [[inbox]] blocks, oldest first", () => {
    g.now = 3;
    g.page("Notes", ["call Ann #inbox"]);
    g.now = 1;
    g.page("Other", ["read paper #[[inbox]]"]);
    g.now = 2;
    g.page("Third", ["[[inbox]] buy milk"]);
    expect(items().map((i) => g.textOf(i.uid))).toEqual(["read paper #[[inbox]]", "[[inbox]] buy milk", "call Ann #inbox"]);
    expect(items({ order: "newest" }).map((i) => g.textOf(i.uid))[0]).toBe("call Ann #inbox");
  });

  it("expands a block that only says #inbox into its children", () => {
    const daily = g.page("December 1st, 2026", ["#inbox", ["idea one", "idea two"]]);
    const container = g.children(daily)[0].uid;
    const found = items();
    expect(found.map((i) => g.textOf(i.uid))).toEqual(["idea one", "idea two"]);
    expect(found.every((i) => i.source === "container" && i.containerUid === container)).toBe(true);
  });

  it("adds Inbox-page items, dedupes and keeps only the outermost of nested items", () => {
    g.page("Inbox", ["loose note", "tagged #inbox", ["child #inbox"]]);
    const found = items({ page: "Inbox" });
    expect(found.map((i) => [g.textOf(i.uid), i.source])).toEqual([
      ["tagged #inbox", "tag"],
      ["loose note", "page"],
    ]);
  });

  it("filters to my own blocks when asked", () => {
    g.user = "someone-else";
    g.page("A", ["theirs #inbox"]);
    g.user = "user-me";
    g.page("B", ["mine #inbox"]);
    expect(items({ mineOnly: true }).map((i) => g.textOf(i.uid))).toEqual(["mine #inbox"]);
  });

});

describe("actions (AC-2..AC-5)", () => {
  it("M moves to a page and removes the tag, keeping children", async () => {
    g.page("Notes", ["call Ann #inbox", ["details"]]);
    const target = g.page("People");
    const it0 = item("call Ann");
    await triage.moveToPage(it0, "People");
    expect(g.childTexts(target)).toEqual(["call Ann"]);
    expect(g.childTexts(g.children(target)[0].uid)).toEqual(["details"]);
    expect(items()).toHaveLength(0);
  });

  it("M can create a new page and move to the top", async () => {
    config.position = "top";
    const p = g.page("Existing target", ["first"]);
    g.page("Notes", ["x #inbox"]);
    await triage.moveToPage(item("x #inbox"), "Existing target");
    expect(g.childTexts(p)).toEqual(["x", "first"]);
    g.page("Notes", ["y #inbox"]);
    await triage.moveToPage(item("y #inbox"), "Brand new");
    expect(g.childTexts(g.pageUidByTitle("Brand new")!)).toEqual(["y"]);
  });

  it("S (reference mode) adds the date link and removes the tag", async () => {
    g.page("Notes", ["renew passport #inbox"]);
    await triage.schedule(item("renew"), new Date(2026, 11, 2));
    expect(g.childTexts(g.pageUidByTitle("Notes")!)).toEqual(["renew passport [[December 2nd, 2026]]"]);
  });

  it("S (move mode) moves to that daily note with the Roam uid", async () => {
    config.dateMode = "move";
    g.page("Notes", ["renew passport #inbox"]);
    await triage.schedule(item("renew"), new Date(2026, 11, 2));
    expect(g.pageUidByTitle("December 2nd, 2026")).toBe("12-02-2026");
    expect(g.childTexts("12-02-2026")).toEqual(["renew passport"]);
  });

  it("T makes a TODO, is idempotent and asks before reopening DONE", async () => {
    g.page("Notes", ["pay rent #inbox", "{{[[TODO]]}} already #inbox", "{{[[DONE]]}} finished #inbox"]);
    await triage.makeTodo(item("pay rent"));
    await triage.makeTodo(item("already"));
    expect(await triage.makeTodo(item("finished"))).toBe(false);
    expect(g.childTexts(g.pageUidByTitle("Notes")!)).toEqual(["{{[[TODO]]}} pay rent", "{{[[TODO]]}} already", "{{[[DONE]]}} finished #inbox"]);
    expect(await triage.makeTodo(item("finished"), true)).toBe(true);
    expect(g.childTexts(g.pageUidByTitle("Notes")!)[2]).toBe("{{[[TODO]]}} finished");
  });

  it("K on an Inbox-page item files it on today's daily note", async () => {
    g.page("Inbox", ["loose note"]);
    const it0 = collectInbox(g, { ...queueConfig, page: "Inbox" })[0];
    await triage.keep(it0);
    expect(g.childTexts("12-01-2026")).toEqual(["loose note"]);
    expect(g.childTexts(g.pageUidByTitle("Inbox")!)).toEqual([]);
  });

  it("container children leave next to the container; the empty container is removed", async () => {
    const daily = g.page("December 1st, 2026", ["before", "#inbox", ["idea one", "idea two"], "after"]);
    await triage.keep(item("idea one"));
    expect(g.childTexts(daily)).toEqual(["before", "#inbox", "idea one", "after"]);
    await triage.moveToPage(item("idea two"), "Ideas");
    expect(g.childTexts(daily)).toEqual(["before", "idea one", "after"]);
    expect(items()).toHaveLength(0);
  });

  it("X deletes and U restores uid, position and subtree", async () => {
    const page = g.page("Notes", ["a", "drop me #inbox", ["kid", ["grandkid"]], "z"]);
    const target = item("drop me");
    await triage.remove(target);
    expect(g.childTexts(page)).toEqual(["a", "z"]);
    expect(await triage.undo()).toBe("delete");
    expect(g.childTexts(page)).toEqual(["a", "drop me #inbox", "z"]);
    expect(g.block(target.uid)?.string).toBe("drop me #inbox");
    expect(g.childTexts(g.children(target.uid)[0].uid)).toEqual(["grandkid"]);
  });

  it("counts references from outside the subtree before deleting (AC-5a)", () => {
    g.page("Notes", ["target #inbox", ["kid"]]);
    const target = item("target");
    const kid = g.children(target.uid)[0].uid;
    g.page("Elsewhere", [`see ((${target.uid}))`, `and ((${kid}))`]);
    expect(triage.externalReferences(target.uid)).toBe(2);
  });

  it("U undoes a move including the container clean-up", async () => {
    const daily = g.page("December 1st, 2026", ["#inbox", ["only idea"]]);
    const container = g.children(daily)[0].uid;
    await triage.moveToPage(item("only idea"), "Ideas");
    expect(g.childTexts(daily)).toEqual([]);
    await triage.undo();
    expect(g.childTexts(daily)).toEqual(["#inbox"]);
    expect(g.children(daily)[0].uid).toBe(container);
    expect(g.childTexts(container)).toEqual(["only idea"]);
  });

  it("undo is a stack across several actions", async () => {
    const page = g.page("Notes", ["one #inbox", "two #inbox"]);
    await triage.makeTodo(item("one"));
    await triage.keep(item("two"));
    await triage.undo();
    await triage.undo();
    expect(g.childTexts(page)).toEqual(["one #inbox", "two #inbox"]);
    expect(await triage.undo()).toBeNull();
  });

  it("acting on a block deleted elsewhere fails cleanly", async () => {
    g.page("Notes", ["gone #inbox"]);
    const target = item("gone");
    await g.deleteBlock(target.uid);
    await expect(triage.keep(target)).rejects.toThrow("no longer exists");
    expect(triage.canUndo).toBe(false);
  });
});
