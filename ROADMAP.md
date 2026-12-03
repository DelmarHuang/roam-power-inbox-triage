# Roadmap

## Open decisions
- Keep Process mode (experimental since v0.11)?

## Next
- **Time estimates.** Write `~15m`, `~1h` or `~1h30m` on a task line. Cards show the estimate, and each time block shows planned time against the time available (e.g. "1h 45m of 2h"), flagged when it's over. Day and week views total them too.
- **Time stats.** An overview inside the planner: time spent per project, category, week and month, from the timer logs, with goal amounts of time and progress toward them. Compare estimates with time actually tracked.
  - Track by any tags you choose, not just projects: tag projects to roll them up (#work, #personal, #charity), or tag tasks by type (#calls).
  - A task's tags include its project's tags, so time on a task under a #work project counts toward #work.
- **A built-in timer.** Possibly a timer of Block & Conquer's own, keeping the same log format so it stays compatible with Time Tracker.

## Later
- **Mobile.** Make it work in Roam's phone app: a way to open it there (the desktop top-bar button doesn't exist on mobile) and a phone-sized layout, probably starting with Today. Probably needs the Roam Depot release first: developer-mode extensions seem to load only on the device where they were added.
- **More settings:** what each level of the Projects page means by default (today: top level = category, next = project, deeper = milestone; tags already override this), week-name format, and the top-bar icon.
- **Calendar events on days,** via a calendar extension that writes events into daily notes.
- **Community release on Roam Depot:** neutral starter categories, plain wording throughout, a first-run guide, and a PR to Roam-Research/roam-depot.
