/**
 * Inbox Triage — Roam Depot entry point.
 */
import { registerAiTools, registerBlockMenu, registerPalette } from "./core/commands";
import { interval } from "./core/dom";
import { roamGraph } from "./core/graph";
import { resolveLanguage } from "./core/i18n";
import { startInstance, stopInstance } from "./core/lifecycle";
import { parseRefs, visibleText } from "./core/roam-syntax";
import { SettingsStore } from "./core/settings-store";
import { StyleSlots } from "./core/style-slots";
import { Toaster, toastCss } from "./core/toast";
import { Controller } from "./controller";
import { SCHEMA } from "./settings";
import { STRINGS } from "./strings";
import type { OnloadArgs } from "./types";
import { mountUi } from "./ui/mount";
import { settingsCss } from "./ui/settings-panel";
import css from "./ui/styles.css";

export const VERSION = "1.4.1";
const INSTANCE = "__roamInboxTriage";
const API_NAME = "roamInboxTriage";

function onload({ extensionAPI }: OnloadArgs) {
  const lifecycle = startInstance(INSTANCE, "Inbox Triage");
  const slots = new StyleSlots("itr");
  lifecycle.track("style slots", () => slots.removeAll());
  slots.set("ui", css + toastCss("itr") + settingsCss("itr"));

  const store = new SettingsStore(extensionAPI, SCHEMA, "Inbox Triage");
  const graph = roamGraph();
  const toaster = new Toaster("itr", lifecycle);
  const t = () => STRINGS[resolveLanguage(store.get("language"))];
  const controller = new Controller(graph, store, toaster, t);

  const open = mountUi(controller, extensionAPI, lifecycle);
  controller.refresh();

  // Keep the badge current: watch the tag page's references, plus a slow refresh while visible.
  let watched: { eid: string; callback: () => void } | null = null;
  const unwatch = () => {
    if (watched) void window.roamAlphaAPI?.data.removePullWatch?.("[{:block/_refs [:block/uid]}]", watched.eid, watched.callback);
    watched = null;
  };
  const watch = () => {
    unwatch();
    const tag = store.get("tag").trim();
    const add = window.roamAlphaAPI?.data.addPullWatch;
    if (!tag || !add || !graph.pageUidByTitle(tag)) return;
    const callback = () => controller.refresh();
    const eid = `[:node/title ${JSON.stringify(tag)}]`;
    watched = { eid, callback };
    void Promise.resolve(add("[{:block/_refs [:block/uid]}]", eid, callback)).catch(() => (watched = null));
  };
  watch();
  lifecycle.track("pull watch", unwatch);
  interval(lifecycle, 60_000, () => {
    if (document.visibilityState === "visible") {
      if (!watched) watch();
      controller.refresh();
    }
  });
  lifecycle.track(
    "settings listener",
    store.subscribe((key) => {
      if (key === SCHEMA.tag.key) watch();
      if ([SCHEMA.tag.key, SCHEMA.page.key, SCHEMA.order.key, SCHEMA.mineOnly.key, SCHEMA.staleDays.key, SCHEMA.staleLimit.key, SCHEMA.staleReviewed.key].includes(key)) controller.refresh();
    }),
  );

  registerPalette(extensionAPI, lifecycle, [
    { label: "Inbox Triage: Open", run: open },
    { label: "Inbox Triage: Undo last action", run: () => controller.undo() },
    {
      label: "Inbox Triage: Add focused block to inbox",
      run: async () => {
        const focused = window.roamAlphaAPI?.ui.getFocusedBlock();
        if (focused) await addToInbox(focused["block-uid"]);
      },
    },
  ]);

  const addToInbox = async (uid: string) => {
    const block = graph.block(uid);
    const tag = store.get("tag").trim();
    if (!block || !tag) return;
    if (parseRefs(block.string).pages.includes(tag)) return; // already in the inbox
    const ref = /^[\w-]+$/.test(tag) ? `#${tag}` : `#[[${tag}]]`;
    await graph.updateBlock(uid, { string: `${block.string} ${ref}`.trim() });
    controller.refresh();
  };
  registerBlockMenu(lifecycle, [
    { label: "Inbox Triage: Add to inbox", run: (context) => addToInbox(context["block-uid"]), when: (context) => !context["read-only?"] },
  ]);

  registerAiTools(extensionAPI, lifecycle, [
    {
      name: "list_inbox",
      description: "Lists the blocks waiting in the user's Roam inbox (Inbox Triage extension): tagged with the inbox tag or on the Inbox page. Returns uid, text, page and capture time, oldest first.",
      scope: "read",
      inputSchema: { type: "object", properties: { limit: { type: "number", description: "Maximum items (default 50)" } } },
      handler: (args) => {
        controller.refresh();
        const limit = typeof args.limit === "number" ? Math.max(1, Math.min(200, args.limit)) : 50;
        return {
          total: controller.count,
          items: controller.state.items.slice(0, limit).map((item) => {
            const block = graph.block(item.uid);
            return { uid: item.uid, text: visibleText(block?.string ?? ""), page: block?.pageTitle ?? null, source: item.source, captured: item.createTime ? new Date(item.createTime).toISOString() : null };
          }),
        };
      },
    },
  ]);

  const publicApi = {
    version: VERSION,
    count: () => controller.count,
    items: () => controller.state.items.map((item) => item.uid),
    open,
    refresh: () => controller.refresh(),
    controller,
  };
  (window as unknown as Record<string, unknown>)[API_NAME] = publicApi;
  lifecycle.track("public api", () => delete (window as unknown as Record<string, unknown>)[API_NAME]);
}

function onunload() {
  stopInstance(INSTANCE);
}

export default { onload, onunload };
