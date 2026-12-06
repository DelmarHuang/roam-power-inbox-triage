import { LANGUAGE_SETTINGS } from "./core/i18n";
import { def } from "./core/settings-store";

export const ORDERS = ["oldest", "newest"] as const;
export const DATE_MODES = ["reference", "move"] as const;
export const POSITIONS = ["bottom", "top"] as const;

const isStringArray = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === "string");
const isStats = (v: unknown) => typeof v === "object" && v !== null && typeof (v as { week?: unknown }).week === "string" && typeof (v as { count?: unknown }).count === "number";
const isStaleReviewed = (v: unknown): v is Record<string, number> => typeof v === "object" && v !== null && !Array.isArray(v) && Object.values(v as Record<string, unknown>).every((time) => typeof time === "number" && Number.isFinite(time));

export const SCHEMA = {
  tag: def.text("itr-tag", "inbox"),
  page: def.text("itr-page", ""),
  order: def.choice("itr-order", "oldest", ORDERS),
  mineOnly: def.bool("itr-mine-only", false),
  staleDays: def.number("itr-stale-days", 30, 0, 3650),
  staleLimit: def.number("itr-stale-limit", 50, 0, 500),
  staleReviewed: def.json<Record<string, number>>("itr-stale-reviewed", {}, isStaleReviewed),
  dateMode: def.choice("itr-date-mode", "reference", DATE_MODES),
  position: def.choice("itr-position", "bottom", POSITIONS),
  topbar: def.bool("itr-topbar", true),
  pageButton: def.bool("itr-page-button", true),
  language: def.choice("itr-language", "auto", LANGUAGE_SETTINGS),
  recentTargets: def.json<string[]>("itr-recent-targets", [], isStringArray),
  stats: def.json<{ week: string; count: number }>("itr-stats", { week: "", count: 0 }, isStats),
};

export type Settings = typeof SCHEMA;
