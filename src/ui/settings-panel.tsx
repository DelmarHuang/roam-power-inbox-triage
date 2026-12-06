/**
 * A declarative settings tab rendered inside Roam's Settings dialog.
 * Rows read and write through the typed SettingsStore, so defaults that were never
 * stored are shown correctly (native switch rows would show them as "off").
 *
 * Synced from roam-plugin-lab/shared — edit there, then run `npm run sync-core`.
 */
import { HTMLSelect, InputGroup, Switch, TextArea } from "@blueprintjs/core";
import React from "react";
import type { Schema, SettingsStore } from "../core/settings-store";

export type FieldSpec<S extends Schema> =
  | { kind: "switch"; name: keyof S & string; label: string; description?: string }
  | { kind: "select"; name: keyof S & string; label: string; options: { value: string; label: string }[]; description?: string }
  | { kind: "text"; name: keyof S & string; label: string; placeholder?: string; description?: string }
  | { kind: "textarea"; name: keyof S & string; label: string; placeholder?: string; description?: string; rows?: number }
  | { kind: "number"; name: keyof S & string; label: string; min: number; max: number; step?: number; description?: string }
  | { kind: "custom"; label: string; description?: string; render: () => React.ReactNode }
  | { kind: "heading"; label: string };

/** Re-renders the component whenever any setting changes. */
export function useStoreVersion<S extends Schema>(store: SettingsStore<S>): number {
  const [version, setVersion] = React.useState(0);
  React.useEffect(() => store.subscribe(() => setVersion((v) => v + 1)), [store]);
  return version;
}

function TextField({ value, placeholder, rows, onCommit, multiline }: { value: string; placeholder?: string; rows?: number; multiline?: boolean; onCommit: (value: string) => void }) {
  const [draft, setDraft] = React.useState(value);
  React.useEffect(() => setDraft(value), [value]);
  if (multiline)
    return (
      <TextArea
        value={draft}
        rows={rows ?? 3}
        fill
        placeholder={placeholder}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) onCommit(draft);
        }}
        aria-label={placeholder}
      />
    );
  return (
    <InputGroup
      value={draft}
      placeholder={placeholder}
      small
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => onCommit(draft)}
      onKeyDown={(event) => {
        if (event.key === "Enter") onCommit(draft);
      }}
    />
  );
}

function NumberField({ value, min, max, step, label, onCommit }: { value: number; min: number; max: number; step?: number; label: string; onCommit: (value: number) => void }) {
  const [draft, setDraft] = React.useState(String(value));
  React.useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const text = draft.trim();
    if (!text) {
      setDraft(String(value));
      return;
    }
    const next = Number(text);
    if (Number.isFinite(next) && next >= min && next <= max) onCommit(next);
    else setDraft(String(value));
  };
  return (
    <InputGroup
      type="number"
      small
      min={min}
      max={max}
      step={step ?? 1}
      value={draft}
      aria-label={label}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit();
      }}
    />
  );
}

export function SettingsPanel<S extends Schema>({ store, prefix, intro, fields }: { store: SettingsStore<S>; prefix: string; intro?: React.ReactNode; fields: () => FieldSpec<S>[] }) {
  useStoreVersion(store);
  const set = (name: keyof S & string, value: unknown) => store.set(name, value as never);
  return (
    <div className={`${prefix}-settings`}>
      {intro && <p className={`${prefix}-settings-intro`}>{intro}</p>}
      {fields().map((field, index) => {
        if (field.kind === "heading")
          return (
            <h4 key={index} className={`${prefix}-settings-heading`}>
              {field.label}
            </h4>
          );
        const control = (() => {
          switch (field.kind) {
            case "switch":
              return <Switch checked={Boolean(store.get(field.name))} label={field.label} onChange={(event) => set(field.name, event.target.checked)} />;
            case "select":
              return <HTMLSelect value={String(store.get(field.name))} options={field.options} onChange={(event) => set(field.name, event.target.value)} aria-label={field.label} />;
            case "text":
              return <TextField value={String(store.get(field.name))} placeholder={field.placeholder} onCommit={(value) => set(field.name, value)} />;
            case "textarea":
              return <TextField multiline rows={field.rows} value={String(store.get(field.name))} placeholder={field.placeholder} onCommit={(value) => set(field.name, value)} />;
            case "number":
              return <NumberField value={Number(store.get(field.name))} min={field.min} max={field.max} step={field.step} label={field.label} onCommit={(value) => set(field.name, value)} />;
            case "custom":
              return field.render();
          }
        })();
        return (
          <div key={index} className={`${prefix}-settings-row`}>
            {field.kind !== "switch" && <div className={`${prefix}-settings-label`}>{field.label}</div>}
            <div className={`${prefix}-settings-control`}>{control}</div>
            {field.description && <div className={`${prefix}-settings-help`}>{field.description}</div>}
          </div>
        );
      })}
    </div>
  );
}

/** Use Folio's palette when available, with native light/dark system colours as fallbacks. */
export function settingsCss(prefix: string): string {
  return `
.${prefix}-settings { --itr-set-paper: var(--mag-paper, var(--bc-main, Canvas)); --itr-set-shell: var(--mag-shell, var(--bc-left-sidebar, var(--mag-paper, Canvas))); --itr-set-ink: var(--mag-ink, var(--cl-primary, CanvasText)); --itr-set-muted: var(--mag-muted, var(--cl-secondary, GrayText)); --itr-set-rule: var(--mag-border, var(--border-color, rgba(127,127,127,.24))); --itr-set-accent: var(--mag-gold-ink, var(--cl-accent, #806d2e)); color: var(--itr-set-ink); font-family: var(--mag-body, inherit); font-size: 13px; line-height: 1.45; padding: 4px 2px 12px; max-width: 640px; }
.${prefix}-settings-intro { color: var(--itr-set-muted); margin: 0 0 14px; }
.${prefix}-settings-heading { color: var(--itr-set-ink); font-size: 13px; font-weight: 600; margin: 18px 0 8px; text-transform: uppercase; letter-spacing: .04em; }
.${prefix}-settings-row { margin: 0 0 12px; }
.${prefix}-settings-label { color: var(--itr-set-ink); font-weight: 600; margin-bottom: 4px; }
.${prefix}-settings-help { color: var(--itr-set-muted); font-size: 12px; margin-top: 3px; }
.${prefix}-settings .bp3-control { color: var(--itr-set-ink); margin-bottom: 0; }
.${prefix}-settings :is(.bp3-input,textarea) { background: var(--itr-set-paper) !important; color: var(--itr-set-ink) !important; border: 1px solid var(--itr-set-rule) !important; box-shadow: none !important; }
.${prefix}-settings :is(.bp3-input,textarea)::placeholder { color: var(--itr-set-muted); opacity: .8; }
.${prefix}-settings .bp3-html-select select { background: var(--itr-set-paper); color: var(--itr-set-ink); border-color: var(--itr-set-rule); }
.${prefix}-settings .bp3-html-select select:focus, .${prefix}-settings :is(.bp3-input,textarea):focus { border-color: var(--itr-set-accent) !important; box-shadow: 0 0 0 1px var(--itr-set-accent) !important; }
.${prefix}-settings .bp3-html-select .bp3-icon { color: var(--itr-set-muted); }
.${prefix}-settings .bp3-button:not(.bp3-intent-primary):not(.bp3-intent-danger) { background: var(--itr-set-shell); color: var(--itr-set-ink); border: 1px solid var(--itr-set-rule); border-radius: 7px; box-shadow: none; }
.${prefix}-settings .bp3-button:not(.bp3-intent-primary):not(.bp3-intent-danger):hover { background: var(--itr-set-paper); }
.${prefix}-settings .bp3-control-indicator { border: 1px solid var(--itr-set-rule); }
.${prefix}-settings :is(input,select,textarea,button) { accent-color: var(--itr-set-accent); }
`;
}
