import { Button, InputGroup, NonIdealState } from "@blueprintjs/core";
import React from "react";
import { isoDate, startOfDay } from "../core/dates";
import { isTypingTarget } from "../core/dom";
import { fill } from "../core/i18n";
import { taskState, visibleText } from "../core/roam-syntax";
import { rankPages, type Controller } from "../controller";
import type { Strings } from "../strings";

export const ROOT_ATTRIBUTE = "data-itr-root";

function useController(controller: Controller): Controller["state"] {
  const [state, setState] = React.useState(controller.state);
  React.useEffect(() => controller.subscribe(() => setState(controller.state)), [controller]);
  return state;
}

function age(t: Strings, timestamp: number, now: number, label: string): string {
  if (!timestamp) return "";
  const minutes = Math.max(0, Math.round((now - timestamp) / 60000));
  const when = minutes < 1 ? t.justNow : minutes < 60 ? fill(t.minutesAgo, { n: minutes }) : minutes < 60 * 24 ? fill(t.hoursAgo, { n: Math.round(minutes / 60) }) : fill(t.daysAgo, { n: Math.round(minutes / 1440) });
  return fill(label, { when });
}

/** Renders the current block with Roam's own (editable) block component. */
function RoamBlock({ uid }: { uid: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    const components = window.roamAlphaAPI?.ui.components;
    if (!el || !components) return;
    void components.renderBlock({ uid, el, "open?": true });
    return () => {
      components.unmountNode?.({ el });
    };
  }, [uid]);
  return <div className="itr-block" ref={ref} key={uid} />;
}

function MovePicker({ controller, t }: { controller: Controller; t: Strings }) {
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const titles = React.useMemo(() => controller.graph.allPages().map((p) => p.title), [controller]);
  const matches = rankPages(titles, query, controller.store.get("recentTargets"));
  const exact = titles.some((x) => x === query.trim());
  const options: { title: string; create: boolean }[] = [...matches.map((title) => ({ title, create: false })), ...(query.trim() && !exact ? [{ title: query.trim(), create: true }] : [])];
  const choose = (index: number) => {
    const option = options[index];
    if (option) void controller.act({ kind: "move", title: option.title });
  };
  return (
    <div className="itr-picker" role="dialog" aria-label={t.movePlaceholder}>
      <InputGroup
        autoFocus
        leftIcon="search"
        placeholder={t.movePlaceholder}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "ArrowDown") setActive((a) => Math.min(a + 1, options.length - 1));
          else if (event.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
          else if (event.key === "Enter") choose(active);
          else if (event.key === "Escape") controller.setMode("card");
          else return;
          event.preventDefault();
          event.stopPropagation();
        }}
      />
      {!query.trim() && matches.length > 0 && <div className="itr-picker-label">{t.recent}</div>}
      <ul className="itr-options" role="listbox">
        {options.map((option, index) => (
          <li key={`${option.create}-${option.title}`} role="option" aria-selected={index === active} className={index === active ? "itr-option itr-option--active" : "itr-option"} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(index)}>
            {option.create ? fill(t.createPage, { title: option.title }) : option.title}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SchedulePicker({ controller, t }: { controller: Controller; t: Strings }) {
  const choices = controller.dateChoices();
  const [selectedDate, setSelectedDate] = React.useState("");
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => ref.current?.focus(), []);
  const applySelectedDate = () => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    if (y && m && d) void controller.act({ kind: "schedule", date: new Date(y, m - 1, d) });
  };
  return (
    <div
      className="itr-picker"
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-label={t.schedule}
      onKeyDown={(event) => {
        const n = Number(event.key);
        if (n >= 1 && n <= choices.length) void controller.act({ kind: "schedule", date: choices[n - 1].date });
        else if (event.key === "Escape") controller.setMode("card");
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div className="itr-dates">
        {choices.map((choice, index) => (
          <Button key={choice.label} onClick={() => void controller.act({ kind: "schedule", date: choice.date })}>
            <kbd>{index + 1}</kbd> {choice.label}
          </Button>
        ))}
      </div>
      <div className="itr-date-row">
        <label className="itr-date-input">
          {t.pickDate}
          <input type="date" min={isoDate(startOfDay(new Date()))} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
        </label>
        <Button small intent="primary" disabled={!selectedDate} onClick={applySelectedDate}>
          {t.scheduleSelected}
        </Button>
      </div>
    </div>
  );
}

const ACTIONS: { key: string; label: keyof Strings; run: (c: Controller) => void }[] = [
  { key: "M", label: "move", run: (c) => c.setMode("move") },
  { key: "S", label: "schedule", run: (c) => c.setMode("schedule") },
  { key: "T", label: "todo", run: (c) => void c.act({ kind: "todo" }) },
  { key: "K", label: "keep", run: (c) => void c.act({ kind: "keep" }) },
  { key: "X", label: "remove", run: (c) => void c.act({ kind: "delete" }) },
  { key: "J", label: "skip", run: (c) => c.next() },
  { key: "L", label: "back", run: (c) => c.prev() },
  { key: "O", label: "sidebar", run: (c) => openInSidebar(c) },
  { key: "U", label: "undo", run: (c) => void c.undo() },
];

function openInSidebar(controller: Controller): void {
  const item = controller.current;
  if (item) void window.roamAlphaAPI?.ui.rightSidebar.addWindow({ window: { type: "block", "block-uid": item.uid } });
}

/** Single-key shortcuts; ignored while typing, composing (IME) or with modifier keys. */
export function handleKey(controller: Controller, event: KeyboardEvent, close: () => void): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey) return false;
  if (isTypingTarget(event)) return false;
  if (controller.state.mode === "move" || controller.state.mode === "schedule") {
    if (event.key !== "Escape") return false;
    controller.setMode("card");
    return true;
  }
  const key = event.key.length === 1 ? event.key.toUpperCase() : event.key;
  if (event.key === "Escape") {
    if (controller.state.mode === "help") controller.setMode("card");
    else close();
    return true;
  }
  if (key === "?") {
    controller.setMode(controller.state.mode === "help" ? "card" : "help");
    return true;
  }
  if (key === " " || event.key === "ArrowRight") {
    controller.next();
    return true;
  }
  if (event.key === "ArrowLeft") {
    controller.prev();
    return true;
  }
  const action = ACTIONS.find((a) => a.key === key);
  if (!action) return false;
  if (action.key === "T" && controller.current && taskState(controller.graph.block(controller.current.uid)?.string ?? "") === "todo") return false;
  action.run(controller);
  return true;
}

export function TriageView({ controller, close }: { controller: Controller; close: () => void }) {
  const state = useController(controller);
  const t = controller.t();
  const item = controller.current;
  React.useEffect(() => {
    controller.refresh();
    const onKey = (event: KeyboardEvent) => {
      if (handleKey(controller, event, close)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [controller, close]);

  const tag = controller.store.get("tag");
  const total = state.items.length + state.processed;
  const block = item ? controller.graph.block(item.uid) : null;
  const showTodoAction = taskState(block?.string ?? "") !== "todo";
  const visibleActions = ACTIONS.filter((action) => action.key !== "T" || showTodoAction);
  const crumbs = item ? controller.graph.ancestors(item.uid).map((uid) => visibleText(controller.graph.block(uid)?.string ?? "")).filter(Boolean) : [];
  const sourceLabel = item ? (item.source === "page" ? t.sourcePage : item.source === "stale" ? t.sourceStale : item.source === "container" ? fill(t.sourceContainer, { tag }) : fill(t.sourceTag, { tag })) : "";

  return (
    <div className="itr-view" {...{ [ROOT_ATTRIBUTE]: "view" }}>
      <header className="itr-header">
        <h1 className="itr-title">{t.appName}</h1>
        <span className="itr-counts" aria-live="polite">
          {fill(t.left, { n: state.items.length })} · {fill(t.doneToday, { n: state.processed })}
        </span>
        <span className="itr-spacer" />
        <Button minimal small icon="help" title={t.help} aria-label={t.help} onClick={() => controller.setMode(state.mode === "help" ? "card" : "help")} />
        <Button minimal small icon="cross" title={t.close} aria-label={t.close} onClick={close} />
      </header>
      <div className="itr-progress" aria-hidden="true">
        <div className="itr-progress-bar" style={{ width: total ? `${(state.processed / total) * 100}%` : "0%" }} />
      </div>

      {state.mode === "help" ? (
        <div className="itr-help">
          <h3>{t.shortcutsTitle}</h3>
          <dl>
            {(
              [
                ["M", t.shortcutMove],
                ["S", t.shortcutSchedule],
                ...(showTodoAction ? [["T", t.shortcutTodo] as const] : []),
                ["K", t.shortcutKeep],
                ["X", t.shortcutDelete],
                ["J / Space · L", t.shortcutSkip],
                ["O", t.shortcutSidebar],
                ["U", t.shortcutUndo],
                ["Esc", t.shortcutClose],
              ] as const
            ).map(([key, label]) => (
              <React.Fragment key={key}>
                <dt>
                  <kbd>{key}</kbd>
                </dt>
                <dd>{label}</dd>
              </React.Fragment>
            ))}
          </dl>
        </div>
      ) : !item ? (
        <div className="itr-empty">
          {total > 0 ? (
            <NonIdealState icon="tick-circle" title={t.inboxZero} description={t.inboxZeroHint} />
          ) : (
            <NonIdealState icon="inbox" title={t.noSource} description={fill(t.noSourceHint, { tag })} />
          )}
          <p className="itr-muted">{fill(t.weekStat, { n: controller.store.get("stats").count })}</p>
        </div>
      ) : (
        <>
          <section className="itr-card" aria-busy={state.busy}>
            <div className="itr-meta">
              <span className="itr-crumbs">{[block?.pageTitle ?? "", ...crumbs].filter(Boolean).join(" › ")}</span>
              <span className="itr-chip">{sourceLabel}</span>
              <span className="itr-muted">{age(t, item.source === "stale" ? item.editTime : item.createTime, Date.now(), item.source === "stale" ? t.edited : t.captured)}</span>
            </div>
            <RoamBlock uid={item.uid} />
          </section>
          {state.confirm && (
            <div className="itr-confirm" role="alert">
              {state.confirm.message}
            </div>
          )}
          {state.mode === "move" && <MovePicker controller={controller} t={t} />}
          {state.mode === "schedule" && <SchedulePicker controller={controller} t={t} />}
          <footer className="itr-actions">
            {visibleActions.map((action) => (
              <Button key={action.key} small minimal={action.key === "J" || action.key === "L" || action.key === "O" || action.key === "U"} disabled={state.busy} intent={action.key === "X" ? "danger" : "none"} onClick={() => action.run(controller)} aria-label={t[action.label]}>
                <kbd>{action.key}</kbd> {t[action.label]}
              </Button>
            ))}
          </footer>
        </>
      )}
    </div>
  );
}
