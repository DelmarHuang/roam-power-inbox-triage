import { Button, Dialog } from "@blueprintjs/core";
import React from "react";
import { mountReact, onViewChange, topbarSlot } from "../core/dom";
import { fill, LANGUAGE_SETTINGS } from "../core/i18n";
import type { Lifecycle } from "../core/lifecycle";
import { ErrorBoundary } from "./error-boundary";
import { SettingsPanel, useStoreVersion } from "./settings-panel";
import type { Controller } from "../controller";
import { DATE_MODES, ORDERS, POSITIONS } from "../settings";
import type { ExtensionAPI } from "../types";
import { ROOT_ATTRIBUTE, TriageView } from "./TriageView";

export const COMPONENT_ID = "inbox-triage";

/** Increments on every registration; a stale instance must not unregister a newer one (Roam loads twice). */
let registration = 0;

function useCount(controller: Controller): number {
  const [count, setCount] = React.useState(controller.count);
  React.useEffect(() => controller.subscribe(() => setCount(controller.count)), [controller]);
  return count;
}

function TopbarButton({ controller, open }: { controller: Controller; open: () => void }) {
  useStoreVersion(controller.store);
  const count = useCount(controller);
  if (!controller.store.get("topbar")) return null;
  const t = controller.t();
  return (
    <span className="itr-topbar">
      <Button minimal small icon="inbox" title={`${t.open} (${fill(t.left, { n: count })})`} aria-label={t.open} onClick={open}>
        {count > 0 && <span className="itr-badge">{count > 99 ? "99+" : count}</span>}
      </Button>
    </span>
  );
}

/** Mounts the triage UI. Returns `open()`, which shows the main-window view (or a dialog on older Roam). */
export function mountUi(controller: Controller, api: ExtensionAPI, lifecycle: Lifecycle): () => void {
  const mainWindow = window.roamAlphaAPI?.ui.mainWindow;
  let open: () => void;

  if (mainWindow?.registerComponent && mainWindow.openComponent) {
    let componentOpen = false;
    let routeAtOpen = "";
    let pageAtOpen: string | null = null;
    const close = () => {
      componentOpen = false;
      if (mainWindow.closeComponent) mainWindow.closeComponent();
      else void Promise.resolve(mainWindow.getOpenPageOrBlockUid()).then((uid) => {
        if (uid) return mainWindow.openPage({ page: { uid } });
        return mainWindow.openPage({ page: { title: window.roamAlphaAPI!.util.dateToPageTitle(new Date()) } });
      });
    };
    const MainView = () => (
      <ErrorBoundary name="Inbox Triage">
        <TriageView controller={controller} close={close} />
      </ErrorBoundary>
    );
    mainWindow.registerComponent(COMPONENT_ID, MainView);
    const mine = ++registration;
    lifecycle.track("main-window component", () => {
      void Promise.resolve(mainWindow.getOpenView?.())
        .then((view) => {
          if (registration === mine && view?.type === "custom" && view.id === COMPONENT_ID) close();
        })
        .catch(() => undefined)
        .finally(() => {
          if (registration === mine) mainWindow.unregisterComponent?.(COMPONENT_ID);
        });
    });
    open = () => {
      routeAtOpen = window.location.href;
      pageAtOpen = null;
      componentOpen = true;
      void Promise.resolve(mainWindow.getOpenPageOrBlockUid())
        .then((uid) => {
          if (componentOpen) pageAtOpen = uid;
        })
        .catch(() => undefined);
      void mainWindow.openComponent!(COMPONENT_ID);
    };
    onViewChange(lifecycle, () => {
      if (componentOpen && window.location.href !== routeAtOpen) close();
    });
    const closeOnRoamNavigation = (event: MouseEvent) => {
      if (!componentOpen || !(event.target instanceof Element)) return;
      const target = event.target;
      const clickedPage = target.closest(".rm-left-sidebar, .rm-page-ref, .rm-block-ref, .rm-alias, .rm-pages-title-text, .rm-title-display, a[href*='/page/']");
      if (clickedPage) window.setTimeout(() => componentOpen && close(), 0);
    };
    document.addEventListener("click", closeOnRoamNavigation, true);
    lifecycle.track("navigation click listener", () => document.removeEventListener("click", closeOnRoamNavigation, true));
    const navigationPoll = window.setInterval(() => {
      if (!componentOpen) return;
      if (window.location.href !== routeAtOpen) {
        close();
        return;
      }
      if (pageAtOpen) {
        void Promise.resolve(mainWindow.getOpenPageOrBlockUid())
          .then((uid) => {
            if (componentOpen && uid && uid !== pageAtOpen) close();
          })
          .catch(() => undefined);
      }
    }, 350);
    lifecycle.track("navigation route watcher", () => window.clearInterval(navigationPoll));
  } else {
    let setOpen: (value: boolean) => void = () => undefined;
    const DialogHost = () => {
      const [isOpen, set] = React.useState(false);
      setOpen = set;
      return (
        <Dialog isOpen={isOpen} onClose={() => set(false)} className="itr-dialog" canOutsideClickClose>
          {isOpen && <TriageView controller={controller} close={() => set(false)} />}
        </Dialog>
      );
    };
    mountReact(lifecycle, "dialog", document.body.appendChild(document.createElement("div")), <DialogHost />, ROOT_ATTRIBUTE);
    open = () => setOpen(true);
    onViewChange(lifecycle, () => setOpen(false));
  }

  topbarSlot(lifecycle, "itr-topbar-host", 10, (container) => {
    mountReact(lifecycle, "topbar", container, <TopbarButton controller={controller} open={() => open()} />, ROOT_ATTRIBUTE);
  });

  void api.settings.panel?.create({
    tabTitle: "Roam Power Inbox Triage",
    settings: [
      {
        id: "itr-panel",
        name: "Roam Power Inbox Triage",
        action: {
          type: "reactComponent",
          component: () => {
            const t = controller.t();
            return (
              <ErrorBoundary name="Inbox Triage settings">
                <SettingsPanel
                  store={controller.store}
                  prefix="itr"
                  intro={t.settingsIntro}
                  fields={() => {
                    const s = controller.t();
                    return [
                      { kind: "text", name: "tag", label: s.settingTag, description: s.settingTagHelp, placeholder: "inbox" },
                      { kind: "number", name: "staleDays", label: s.settingStaleDays, description: s.settingStaleDaysHelp, min: 0, max: 3650, step: 1 },
                      { kind: "number", name: "staleLimit", label: s.settingStaleLimit, description: s.settingStaleLimitHelp, min: 0, max: 500, step: 1 },
                      { kind: "text", name: "page", label: s.settingPage, description: s.settingPageHelp, placeholder: "Inbox" },
                      { kind: "select", name: "order", label: s.settingOrder, options: ORDERS.map((value) => ({ value, label: s[value] })) },
                      { kind: "select", name: "dateMode", label: s.settingDateMode, options: DATE_MODES.map((value) => ({ value, label: value === "reference" ? s.dateReference : s.dateMove })) },
                      { kind: "select", name: "position", label: s.settingPosition, options: POSITIONS.map((value) => ({ value, label: s[value] })) },
                      { kind: "switch", name: "mineOnly", label: s.settingMine },
                      { kind: "switch", name: "topbar", label: s.settingTopbar },
                      { kind: "select", name: "language", label: s.settingLanguage, options: LANGUAGE_SETTINGS.map((value) => ({ value, label: value === "auto" ? s.langAuto : value === "en" ? "English" : "简体中文" })) },
                    ];
                  }}
                />
              </ErrorBoundary>
            );
          },
        },
      },
    ],
  });
  return open;
}
