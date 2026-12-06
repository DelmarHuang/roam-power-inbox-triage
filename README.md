# Roam Power Inbox Triage

**Inbox zero for Roam: process everything you captured — #inbox tags, an Inbox page — one block at a time with single-key actions.**


▶ **[Watch the demo on YouTube](https://youtu.be/Grpj0nhj6vs)** · [All 10 Roam Power plugins in 50 seconds](https://youtu.be/i9vgICCSAX0)

[简体中文说明](README.zh-CN.md)

## Why

- **Capture is easy, processing is not.** Desk, Sidecar and Quick Capture make capturing free; Inbox Triage makes deciding where things go take seconds.
- **One block at a time.** Roam's own block renderer shows the item (editable), with its page, breadcrumb and age.
- **Single keys.** `M` move to a page, `S` schedule, `T` make a TODO (hidden when the block is already a TODO), `K` keep, `X` delete, `J`/`L` skip/back, `O` sidebar, `U` undo.
- **Safe.** Deleting a block referenced elsewhere asks first; every action can be undone with the original uid, position and children.
- **Protects source context.** Only standalone leaf blocks can be deleted. For nested blocks or blocks with children, deletion opens the parent context and selects the target for review.
- **Understands how people capture.** A block that only says `#inbox` counts its children as the inbox items, and disappears when it is empty.

## Install

1. In Roam, open **Settings → Roam Depot** and enable **Developer mode**.
2. Choose **Load Developer Extensions from URL** and paste:
   `https://raw.githubusercontent.com/DelmarHuang/roam-power-inbox-triage/main/`
3. Open **Settings → Roam Power Inbox Triage** to configure it.

## Using it

1. Tag anything with `#inbox` (or set an Inbox page in the settings).
2. Click the inbox button in the top bar (the badge shows how many are waiting), or run **Inbox Triage: Open**.
3. Press a key for each block. Press `?` for the shortcut list, `Esc` to leave.


## Commands

- Inbox Triage: Open
- Inbox Triage: Undo last action
- Inbox Triage: Add focused block to inbox
- Block menu → Extensions → Inbox Triage: Add to inbox

## Settings

- Inbox tag (default `inbox`, customizable)
- Graph-wide scan for TODOs not edited for the configured number of days (default: 30; maximum 50 by default; set the maximum to 0 for all matches, or the age to 0 to disable)
- Inbox page (optional)
- Order: oldest / newest first
- Only blocks I created (shared graphs)
- Schedule: add a date link, or move to that daily note
- Move to page: add at the bottom / top
- Top-bar button
- Floating main-page button
- Language: Auto / English / 简体中文

## Privacy and data

No network access. The optional AI tool `list_inbox` (via `extensionAPI.ai`) lets agents connected to your graph read the inbox items.

## Known limitations

- Browser extensions that capture single letters (Vimium, Surfingkeys) can swallow the shortcuts — exclude roamresearch.com there or use the buttons. Roam's desktop app is not affected.
- Undo history lasts until Roam reloads.
- The stale-block source checks only TODO blocks across the graph. The maximum defaults to 50; setting it to 0 includes every matching TODO and may make a large queue. Those items show their last edit time. Keeping a stale TODO marks that edit version reviewed; it returns if edited and later becomes old again.

## Quality

Built with Roam's own React and Blueprint (no bundled UI framework), English and 简体中文 interface, light and dark themes. Everything it adds is removed when you disable it. Tested with unit tests and an end-to-end suite in a real Roam graph.

## License

MIT © 2026 Michael Zhang (dragonforce2010)
