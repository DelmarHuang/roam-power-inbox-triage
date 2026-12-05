import React from "react";
import ReactDOM from "react-dom";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Lifecycle } from "../src/core/lifecycle";
import { SettingsStore } from "../src/core/settings-store";
import { Toaster } from "../src/core/toast";
import { Controller, rankPages } from "../src/controller";
import { SCHEMA } from "../src/settings";
import { STRINGS } from "../src/strings";
import { TriageView } from "../src/ui/TriageView";
import { FakeGraph } from "./shared/fake-graph";
import { fakeRoam, flush, keydown, resetDom } from "./shared/fake-roam";

let g: FakeGraph;
let controller: Controller;
let root: HTMLElement;
let closed = 0;
let life: Lifecycle;

async function render() {
  root = document.body.appendChild(document.createElement("div"));
  await act(async () => {
    ReactDOM.render(<TriageView controller={controller} close={() => closed++} />, root);
  });
}

async function press(key: string, init: KeyboardEventInit = {}, target?: EventTarget) {
  await act(async () => {
    keydown(key, init, target);
    await flush();
  });
}

beforeEach(() => {
  const roam = fakeRoam();
  g = new FakeGraph();
  life = new Lifecycle();
  controller = new Controller(g, new SettingsStore(roam.api, SCHEMA, "t"), new Toaster("itr", life), () => STRINGS.en, () => new Date(2026, 11, 1, 10));
  closed = 0;
});

afterEach(() => {
  ReactDOM.unmountComponentAtNode(root);
  life.dispose();
  resetDom();
});

describe("triage view", () => {
  it("shows the current block with Roam's renderer and the queue count", async () => {
    g.page("Notes", ["first #inbox", "second #inbox"]);
    await render();
    expect(root.textContent).toContain("2 left");
    expect(root.querySelector("[data-rendered-block]")?.getAttribute("data-rendered-block")).toBe(controller.current?.uid);
  });

  it("K and T act on the current block and advance; U undoes", async () => {
    const page = g.page("Notes", ["first #inbox", "second #inbox"]);
    await render();
    await press("k");
    expect(g.childTexts(page)).toEqual(["first", "second #inbox"]);
    expect(root.textContent).toContain("1 left");
    await press("t");
    expect(g.childTexts(page)).toEqual(["first", "{{[[TODO]]}} second"]);
    expect(root.textContent).toContain("Inbox zero");
    await press("u");
    expect(g.childTexts(page)).toEqual(["first", "second #inbox"]);
  });

  it("ignores single keys while typing, composing or with modifiers (AC-9)", async () => {
    const page = g.page("Notes", ["keep me #inbox"]);
    await render();
    const editor = document.body.appendChild(document.createElement("textarea"));
    await press("x", {}, editor);
    await press("x", { isComposing: true });
    await press("k", { metaKey: true });
    expect(g.childTexts(page)).toEqual(["keep me #inbox"]);
  });

  it("X on a referenced block asks for a second X (AC-5a)", async () => {
    const page = g.page("Notes", ["important #inbox"]);
    const uid = g.children(page)[0].uid;
    g.page("Elsewhere", [`see ((${uid}))`]);
    await render();
    await press("x");
    expect(root.querySelector("[role=alert]")?.textContent).toContain("Other blocks reference this one (1)");
    expect(g.block(uid)).not.toBeNull();
    await press("x");
    expect(g.block(uid)).toBeNull();
  });

  it("M opens the page picker; Enter picks the best match, not a new page (AC-10)", async () => {
    const target = g.page("Project Alpha");
    g.page("Notes", ["file me #inbox"]);
    await render();
    await press("m");
    const input = root.querySelector<HTMLInputElement>(".itr-picker input")!;
    expect(input).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "proj");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(root.textContent).toContain("Create page “proj”");
    await act(async () => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      await flush();
    });
    expect(g.childTexts(target)).toEqual(["file me"]);
    expect(g.pageUidByTitle("proj")).toBeNull();
  });

  it("S then 2 schedules for tomorrow", async () => {
    const page = g.page("Notes", ["renew passport #inbox"]);
    await render();
    await press("s");
    const picker = root.querySelector<HTMLElement>(".itr-picker")!;
    await act(async () => {
      picker.dispatchEvent(new KeyboardEvent("keydown", { key: "2", bubbles: true }));
      await flush();
    });
    expect(g.childTexts(page)).toEqual(["renew passport [[December 2nd, 2026]]"]);
  });

  it("Escape closes the view; ? toggles the shortcut help", async () => {
    g.page("Notes", ["a #inbox"]);
    await render();
    await press("?");
    expect(root.textContent).toContain("Keyboard shortcuts");
    await press("Escape");
    expect(root.textContent).not.toContain("Keyboard shortcuts");
    await press("Escape");
    expect(closed).toBe(1);
  });

  it("shows the empty state with setup help when nothing is tagged", async () => {
    await render();
    expect(root.textContent).toContain("Nothing to triage yet");
  });
});

describe("page ranking", () => {
  it("prefers exact, then prefix, then word prefix, then substring; recent first when empty", () => {
    const titles = ["Alpha", "Project Alpha", "alphabet soup", "Beta", "the alpha"];
    expect(rankPages(titles, "alpha", [])).toEqual(["Alpha", "alphabet soup", "the alpha", "Project Alpha"]);
    expect(rankPages(titles, "", ["Beta"]).slice(0, 2)).toEqual(["Beta", "Alpha"]);
  });
});
