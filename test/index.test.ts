import { afterEach, beforeEach, describe, expect, it } from "vitest";
import extension from "../src/index";
import { fakeRoam, flush, resetDom, roamShell } from "./shared/fake-roam";

beforeEach(() => {
  resetDom();
  roamShell();
});
afterEach(() => extension.onunload());

const roots = () => document.querySelectorAll("[data-itr-root]").length;

describe("lifecycle (AC-7, AC-11)", () => {
  it("mounts one top-bar button and keeps the view registered when Roam loads the module twice (double-load regression)", async () => {
    const roam = fakeRoam();
    extension.onload(roam.args);
    extension.onload(roam.args);
    await flush();
    expect(roots()).toBe(1);
    expect(document.querySelectorAll(".itr-topbar-host")).toHaveLength(1);
    expect(roam.components.has("inbox-triage")).toBe(true);
    expect(roam.commands.has("Inbox Triage: Open")).toBe(true);
    expect(roam.menus.blockContextMenu.has("Inbox Triage: Add to inbox")).toBe(true);
    expect(roam.tools.has("list_inbox")).toBe(true);
    expect(roam.panels).toHaveLength(2);
  });

  it("leaves nothing behind on unload", async () => {
    const roam = fakeRoam();
    extension.onload(roam.args);
    await flush();
    extension.onunload();
    await flush();
    expect(roots()).toBe(0);
    expect(document.querySelectorAll("style[data-itr-style]")).toHaveLength(0);
    expect(document.querySelectorAll(".itr-topbar-host, .itr-toast")).toHaveLength(0);
    expect(roam.commands.size).toBe(0);
    expect(roam.menus.blockContextMenu.size).toBe(0);
    expect(roam.tools.size).toBe(0);
    expect(roam.components.size).toBe(0);
    expect((window as unknown as Record<string, unknown>).roamInboxTriage).toBeUndefined();
  });

  it("writes nothing to settings on load", async () => {
    const roam = fakeRoam();
    extension.onload(roam.args);
    await flush();
    expect(roam.stored.size).toBe(0);
  });

  it("the open command shows the main-window component", async () => {
    const roam = fakeRoam();
    extension.onload(roam.args);
    roam.commands.get("Inbox Triage: Open")!();
    expect(roam.openedComponent?.id).toBe("inbox-triage");
  });
});
