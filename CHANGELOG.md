# Changelog

## 1.3.0 — 2026-12-05

- Match Folio's paper, ink, muted-text, border and gold-accent palette in the settings and triage views.
- Keep settings labels and form fields legible in Folio's light theme and native dark theme.

## 1.2.2 — 2026-12-05

- Restrict the old-edit-time source to TODO blocks, keeping the 30-day default and the configurable queue cap.

## 1.2.1 — 2026-12-05

- Disable graph-wide stale-block scanning by default and cap the number of stale blocks added when enabled.

## 1.2.0 — 2026-12-05

- Block deletion of nested items and blocks with children; open the parent context and select the target block for review.

## 1.1.0 — 2026-12-05

- Include blocks that have not been edited for a configurable number of days (default 30).
- Show last-edit age for stale-block items and align the extension's icons and button controls.
- Keep the inbox tag configurable in settings and clarify that in the documentation.

## 1.0.0 — 2026-12-01

First release.

- **Capture is easy, processing is not.** Desk, Sidecar and Quick Capture make capturing free; Inbox Triage makes deciding where things go take seconds.
- **One block at a time.** Roam's own block renderer shows the item (editable), with its page, breadcrumb and age.
- **Single keys.** `M` move to a page, `S` schedule, `T` make a TODO, `K` keep, `X` delete, `J`/`L` skip/back, `O` sidebar, `U` undo.
- **Safe.** Deleting a block referenced elsewhere asks first; every action can be undone with the original uid, position and children.
- **Understands how people capture.** A block that only says `#inbox` counts its children as the inbox items, and disappears when it is empty.
