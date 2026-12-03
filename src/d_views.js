/* ------------------------------------------------------------------- views */

function viewDay(snap) {
  const d = ui.date;
  const t = today();
  return `<div class="rp-cols"><div class="rp-left">${sidebar(snap, "day")}</div>
    <div class="rp-right rp-dayright rp-scroll" data-scroll="dayright">
      <input class="rp-add rp-addday" data-day="${ymd(d)}" placeholder="Add a task to ${esc(sameDay(d, t) ? "today" : shortDate(d))}… (Enter)">
      ${loadLine(dayLoad(d, snap), "rp-daysum")}
      ${sectionZones(d, snap, false)}
      <button class="rp-addblock" data-tbadd="${ymd(d)}">+ Add time block</button>
      <div class="rp-foot"><button class="rp-link" data-act-global="openplan">Open this plan in Roam</button></div>
    </div></div>`;
}

function viewDays(snap) {
  const ws = weekStartOf(ui.date);
  const t = today();
  const cols = [...Array(7)]
    .map((_, i) => {
      const d = addDays(ws, i);
      const m = d.getMonth();
      return `<div class="rp-dcol ${sameDay(d, t) ? "rp-istoday" : ""} ${(d.getFullYear() * 12 + m) % 2 ? "rp-alt" : ""}">
        <div class="rp-dhead" data-goto="${ymd(d)}" title="Open this day">
          <span class="rp-ddow">${WEEKDAYS[d.getDay()].slice(0, 3)}</span>${d.getDate() === 1 || i === 0 ? `<span class="rp-dmon">${MON3[m]}</span>` : ""}<span class="rp-dnum">${d.getDate()}</span></div>
        ${loadLine(dayLoad(d, snap), "rp-dsum", true)}
        ${showDue() && dueByDay(snap)[ymd(d)] ? `<div class="rp-ddue">${dueChips(dueByDay(snap)[ymd(d)], 3)}</div>` : ""}
        ${sectionZones(d, snap, true)}</div>`;
    })
    .join("");
  return `<div class="rp-cols"><div class="rp-left">${sidebar(snap, "days")}</div><div class="rp-right rp-days rp-scroll" data-scroll="days">${cols}</div></div>`;
}

/* "~4h30 estimated · 6h of time blocks", flagged when the estimates don't fit. */
function loadLine(l, cls, short) {
  if (!l.est) return "";
  const over = l.blocks && l.est > l.blocks;
  const txt = short ? `~${fmtMin(l.est)}${l.blocks ? ` / ${fmtMin(l.blocks)}` : ""}` : `~${fmtDur(l.est)} estimated${l.blocks ? ` · ${fmtDur(l.blocks)} in time blocks` : ""}${over ? ` · ${fmtDur(l.est - l.blocks)} too much` : ""}`;
  return `<div class="${cls} ${over ? "rp-estover" : ""}" title="Estimated time of the open tasks planned for this day${l.blocks ? ", against the time in its timed blocks" : ""}">${txt}</div>`;
}

function monthRow(first, snap) {
  const title = monthTitle(first);
  const inWeeks = poolKeys(snap, weekTitlesOfMonth(first));
  const placed = pool(snap, title).filter((e) => inWeeks.has(itemKey(e))).length;
  const isNow = monthKey(first) === monthKey(today());
  return `<section class="rp-wrow rp-mrow ${isNow ? "rp-mnow" : ""}" data-mstart="${ymd(first)}">
    <div class="rp-gut"><div class="rp-mbig" data-planmonthset="${ymd(first)}" title="Show this month's plan in the sidebar">${MON3[first.getMonth()]}</div><div class="rp-gsmall">${first.getFullYear()} · Month</div></div>
    <div class="rp-box rp-zone" data-kind="pool" data-title="${esc(title)}">
      <div class="rp-mlabel">${MONTHS[first.getMonth()]} plan</div>
      <div class="rp-tasks">${poolItems(title, snap, ["week", "due", "remove", "open"], { hide: (e) => inWeeks.has(itemKey(e)) })}
        ${placed ? `<div class="rp-mhidden">${placed} more already placed in weeks. See the sidebar's This month tab.</div>` : ""}
        <input class="rp-add" data-pool="${esc(title)}" placeholder="Add a task for ${MONTHS[first.getMonth()]}…"></div>
    </div></section>`;
}
function weekRow(ws, snap) {
  const t = today();
  const days = [...Array(7)].map((_, i) => addDays(ws, i));
  const main = addDays(ws, 3).getMonth();
  const current = sameDay(ws, weekStartOf(t));
  let cells = "";
  let strip = "";
  let dueRow = "";
  let anyDue = false;
  days.forEach((d, i) => {
    const m = d.getMonth();
    const cls = ["rp-cell"];
    if ((d.getFullYear() * 12 + m) % 2) cls.push("rp-alt");
    if (addDays(d, -7).getMonth() !== m) cls.push("rp-mt");
    if (i > 0 && addDays(d, -1).getMonth() !== m) cls.push("rp-ml");
    if (sameDay(d, t)) cls.push("rp-today");
    const due = showDue() ? dueByDay(snap)[ymd(d)] : null;
    dueRow += `<div class="rp-wduecell">${due ? dueChips(due, 3) : ""}</div>`;
    if (due) anyDue = true;
    cells += `<div class="${cls.join(" ")}">${d.getDate() === 1 ? `<span class="rp-wmmon">${MONTHS[m]}</span>` : ""}<span class="rp-wmnum">${d.getDate()}</span></div>`;
    strip += `<i class="${m !== main ? "rp-o" : ""}${sameDay(d, t) ? " rp-t" : ""}${due ? " rp-hasdue" : ""}" ${due ? `title="Due:\n${dueTip(due)}"` : ""}>${d.getDate()}</i>`;
  });
  const onDays = days.reduce((n, d) => n + (snap.plans[ymd(d)]?.sections || []).reduce((k, s) => k + s.entries.length, 0), 0);
  const title = weekTitle(ws);
  return `<section class="rp-wrow ${current ? "rp-current" : ""}" data-wstart="${ymd(ws)}">
    <div class="rp-gut">
      <div class="rp-wk"><small>Wk</small><b>${weekNum(ws)}</b></div>
      <div class="rp-strip">${strip}</div>
      ${current ? `<div class="rp-nowtag">This week</div>` : ""}
      ${weekEst(title, snap) ? `<div class="rp-gsmall rp-west" title="Estimated time of the open tasks on this week's plan">~${fmtMin(weekEst(title, snap))} est.</div>` : ""}
      <button class="rp-pill rp-tiny" data-days="${ymd(ws)}" title="Schedule this week's tasks into days">Days →${onDays ? ` <span class="rp-count">${onDays}</span>` : ""}</button>
    </div>
    <div class="rp-box rp-zone" data-kind="pool" data-title="${esc(title)}">
      <div class="rp-grid">${cells}</div>
      ${anyDue ? `<div class="rp-wdue">${dueRow}</div>` : ""}
      <div class="rp-tasks">${poolItems(title, snap, ["today", "due", "remove", "open"])}
        <input class="rp-add" data-pool="${esc(title)}" placeholder="Add task"></div>
    </div></section>`;
}
function weekEst(title, snap) {
  let n = 0;
  const org = organize(snap);
  for (const e of pool(snap, title)) {
    const ts = e.taskUid ? [snap.taskMap[e.taskUid]].filter(Boolean) : (nodeByTitle(org, e.project) ? nodeTasks(nodeByTitle(org, e.project)) : []);
    for (const t of ts) n += t.estimate || 0;
  }
  return n;
}
function viewWeeks(snap) {
  const d = ui.date;
  const first = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 4, 0);
  let rows = "";
  for (let ws = weekStartOf(first); ws <= last; ws = addDays(ws, 7)) {
    const fom = [...Array(7)].map((_, i) => addDays(ws, i)).find((x) => x.getDate() === 1 && x >= first);
    if (fom) rows += monthRow(fom, snap);
    rows += weekRow(ws, snap);
  }
  const dowLetters = [...Array(7)].map((_, i) => `<span>${WEEKDAYS[addDays(weekStartOf(d), i).getDay()][0]}</span>`).join("");
  return `<div class="rp-cols"><div class="rp-left">${sidebar(snap, "weeks")}</div>
    <div class="rp-right rp-weeks rp-scroll" data-scroll="weeks">
      <div class="rp-dow"><div class="rp-dow-g"><div class="rp-strip rp-dowl">${dowLetters}</div></div><div class="rp-dow-plans">Plans for the week</div></div>
      ${rows}</div></div>`;
}

function miniMonth(first, due) {
  const t = today();
  const ws = weekStartOf(first);
  let cells = [...Array(7)].map((_, i) => `<i class="rp-mmh">${WEEKDAYS[addDays(ws, i).getDay()][0]}</i>`).join("");
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  for (let d = ws; !(d > last && d.getDay() === ws.getDay()); d = addDays(d, 1))
    {
      const dl = due && d.getMonth() === first.getMonth() ? due[ymd(d)] : null;
      cells += `<i class="${d.getMonth() !== first.getMonth() ? "rp-o" : ""} ${sameDay(d, t) ? "rp-t" : ""} ${dl ? "rp-hasdue" : ""}" ${dl ? `title="Due ${esc(shortDate(d))}:\n${dueTip(dl)}"` : ""}>${d.getDate()}</i>`;
    }
  return `<div class="rp-mini">${cells}</div>`;
}
/* Twelve months, starting with last month. */
function viewMonths(snap) {
  const t = today();
  const start = new Date(ui.date.getFullYear(), ui.date.getMonth() - 1, 1);
  const cards = [...Array(12)]
    .map((_, i) => {
      const first = new Date(start.getFullYear(), start.getMonth() + i, 1);
      const m = first.getMonth();
      const y = first.getFullYear();
      const title = monthTitle(first);
      const past = new Date(y, m + 1, 0) < t;
      const now = monthKey(first) === monthKey(t);
      const n = pool(snap, title).length;
      const due = showDue() ? dueByDay(snap) : null;
      const monthDue = due
        ? Object.entries(due)
            .filter(([k]) => k.slice(0, 7) === ymd(first).slice(0, 7))
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .flatMap(([k, list]) => list.filter((x) => x.kind !== "task").map((x) => ({ ...x, d: parseYmd(k) })))
        : [];
      const dueLine = monthDue.length
        ? `<div class="rp-mcdue">${monthDue.slice(0, 4).map((x) => `<span class="rp-duemk rp-duemk-${x.kind}" title="${esc(x.label)}">${x.kind === "project" ? "⚑" : "◆"} ${x.d.getDate()} · ${esc(x.label)}</span>`).join("")}${monthDue.length > 4 ? `<span class="rp-duemk rp-duemore" title="${dueTip(monthDue.slice(4))}">+${monthDue.length - 4}</span>` : ""}</div>`
        : "";
      return `<section class="rp-mcard rp-zone ${past ? "rp-past" : ""} ${now ? "rp-mnow" : ""} ${(y * 12 + m) % 2 ? "rp-alt" : ""}" data-kind="pool" data-title="${esc(title)}">
        <div class="rp-mchead"><div><div class="rp-mcname">${MONTHS[m]}</div><div class="rp-gsmall">${now ? "This month" : `${y}${n ? ` · ${n} item${n === 1 ? "" : "s"}` : ""}`}</div></div>${miniMonth(first, due)}</div>${dueLine}
        <div class="rp-mcbody">${poolItems(title, snap, ["due", "remove", "open"], { taskActions: ["open"] })}
          <input class="rp-add" data-pool="${esc(title)}" placeholder="Add to ${MONTHS[m]}…"></div>
      </section>`;
    })
    .join("");
  return `<div class="rp-cols"><div class="rp-left">${sidebar(snap, "months")}</div><div class="rp-right rp-months rp-scroll" data-scroll="months">${cards}</div></div>`;
}

/* ---------------------------------------------------------- schedule view */

const PPM = 1; // pixels per minute in the schedule grid
function viewSchedule(snap) {
  const ws = weekStartOf(ui.date);
  const t = today();
  const startMin = dayStartHour() * 60;
  const endMin = dayEndHour() * 60;
  const height = (endMin - startMin) * PPM;
  const tpls = getTemplates();
  const def = setting("defaultTemplate", "");
  const sel = ui.sched.tpl && tpls.some((x) => x.name === ui.sched.tpl) ? ui.sched.tpl : def || (tpls[0] && tpls[0].name) || "";
  const tbar = `<div class="rp-schbar">
      <span class="rp-colhead rp-inline">Templates</span>
      <select class="rp-select" data-tplselect>${tpls.length ? tpls.map((x) => `<option ${x.name === sel ? "selected" : ""}>${esc(x.name)}</option>`).join("") : `<option value="">No templates yet</option>`}</select>
      <button class="rp-pill rp-tiny" data-tpl="replace" ${tpls.length ? "" : "disabled"} title="Replace this week's empty blocks with the template">Apply to week</button>
      <button class="rp-pill rp-tiny" data-tpl="merge" ${tpls.length ? "" : "disabled"} title="Add the template's blocks, keep what's there">Add to week</button>
      <button class="rp-pill rp-tiny" data-tpl="default" ${tpls.length ? "" : "disabled"}>${sel && sel === def ? "★ Default" : "Make default"}</button>
      <span class="rp-vsep"></span>
      <button class="rp-pill rp-tiny" data-tpl="save">Save week as template…</button>
      <button class="rp-pill rp-tiny" data-tpl="clear" title="Remove this week's blocks that hold no tasks">Clear week</button>
      <span class="rp-hint">Drag in the grid to add a block. Drag a block to move it, its bottom edge to resize, click to edit.</span>
    </div>`;
  let heads = "";
  let untimed = "";
  let cols = "";
  // On phones Schedule shows one day: the one picked below (today, if it's in this week).
  const inWeek = (k) => k && parseYmd(k) >= ws && parseYmd(k) < addDays(ws, 7);
  const selDay = inWeek(ui.schedDay) ? ui.schedDay : inWeek(ymd(t)) ? ymd(t) : ymd(ws);
  let pick = "";
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i);
    const plan = snap.plans[ymd(d)];
    const sd = ymd(d) === selDay ? "rp-sday" : "";
    pick += `<button class="${sd ? "rp-on" : ""} ${sameDay(d, t) ? "rp-t" : ""}" data-sday="${ymd(d)}"><small>${WEEKDAYS[d.getDay()].slice(0, 3)}</small><b>${d.getDate()}</b></button>`;
    heads += `<div class="rp-shead ${sameDay(d, t) ? "rp-istoday" : ""} ${sd}" data-goto="${ymd(d)}"><span class="rp-ddow">${WEEKDAYS[d.getDay()].slice(0, 3)}</span><span class="rp-dnum">${d.getDate()}</span></div>`;
    const secs = plan ? plan.sections : [];
    const ghosts = plan ? [] : sectionsFor(d).map((l) => parseBlock(l));
    const dueHere = showDue() ? dueByDay(snap)[ymd(d)] : null;
    untimed += `<div class="rp-ucell ${sd}">${dueHere ? dueChips(dueHere, 3) : ""}${secs.filter((s) => s.start == null).map((s) => `<span class="rp-uchip ${colorCls(s.name)}" data-tbedit="${esc(s.uid)}" data-date="${ymd(d)}">${esc(s.name)}${s.entries.length ? ` <b>${s.entries.length}</b>` : ""}</span>`).join("")}
      ${ghosts.filter((g) => g.start == null).map((g) => `<span class="rp-uchip rp-ghosttb">${esc(g.name)}</span>`).join("")}</div>`;
    const block = (s, ghost) => {
      const top = Math.max(0, (s.start - startMin) * PPM);
      const h = Math.max(15, (Math.min(s.end, endMin) - Math.max(s.start, startMin)) * PPM);
      const n = ghost ? 0 : s.entries.length;
      return `<div class="rp-tb ${ghost ? "rp-ghosttb" : ""} ${h < 40 ? "rp-short" : ""} ${colorCls(s.name)}" ${ghost ? "" : `data-tb="${esc(s.uid)}" data-date="${ymd(d)}" data-start="${s.start}" data-end="${s.end}"`} style="top:${top}px;height:${h}px">
        <div class="rp-tbtime">${tmRange(s.start, s.end)}</div><div class="rp-tbname">${esc(s.name)}</div>${n ? `<div class="rp-tbn">${n} task${n > 1 ? "s" : ""}</div>` : ""}
        ${ghost ? "" : `<div class="rp-tbresize"></div>`}</div>`;
    };
    const now = new Date();
    const nowLine = sameDay(d, t) ? `<div class="rp-nowline" style="top:${(now.getHours() * 60 + now.getMinutes() - startMin) * PPM}px"></div>` : "";
    cols += `<div class="rp-scol ${sameDay(d, t) ? "rp-istoday" : ""} ${sd}" data-scol="${ymd(d)}">${secs.filter((s) => s.start != null).map((s) => block(s, false)).join("")}${ghosts.filter((g) => g.start != null).map((g) => block(g, true)).join("")}${nowLine}</div>`;
  }
  let hours = "";
  for (let h = dayStartHour(); h < dayEndHour(); h++) hours += `<div class="rp-hour" style="height:${60 * PPM}px"><span>${hourLabel(h)}</span></div>`;
  const ghostNote = !def ? `<div class="rp-schnote">Days with no blocks show your default sections (${esc(setting("defaultSections", "Anytime"))}) in the other views. Make a template the default to use it instead.</div>` : "";
  return `<div class="rp-single rp-sched">${tbar}${ghostNote}${weekBudget(ws, snap)}<div class="rp-sdaypick">${pick}</div>
    <div class="rp-sgrid-head"><div class="rp-sgut"></div>${heads}</div>
    <div class="rp-sgrid-head rp-untimed"><div class="rp-sgut"><span>No time</span></div>${untimed}</div>
    <div class="rp-scroll rp-sbody" data-scroll="sched"><div class="rp-sgrid" style="height:${height}px"><div class="rp-sgut rp-hours">${hours}</div>${cols}</div></div>
  </div>`;
}

/* The week's time in each kind of block (as drawn: real blocks, and the default template on days without a plan),
 * with weekly goals and limits set by clicking a total. */
function weekBlockTotals(ws, snap) {
  const totals = {};
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i);
    const plan = snap.plans[ymd(d)];
    const secs = plan ? plan.sections : sectionsFor(d).map((l) => parseBlock(l));
    for (const s of secs) {
      if (s.start == null) continue;
      const k = colorKey(s.name);
      (totals[k] = totals[k] || { name: s.name, mins: 0 }).mins += s.end - s.start;
    }
  }
  return totals;
}
function goalStatus(mins, g, kind, full) {
  if (kind === "goal") return mins >= g.mins ? { text: full ? "goal met ✓" : "met ✓", ok: true } : { text: `${fmtDur(g.mins - mins)} short of ${fmtDur(g.mins)}`, ok: false };
  return mins <= g.mins ? { text: `under the ${fmtDur(g.mins)} limit`, ok: true } : { text: `${fmtDur(mins - g.mins)} over the ${fmtDur(g.mins)} limit`, ok: false, over: true };
}
function weekBudget(ws, snap) {
  const totals = weekBlockTotals(ws, snap);
  const goals = getBlockGoals();
  for (const [k, g] of Object.entries(goals)) if (!totals[k]) totals[k] = { name: g.name, mins: 0 };
  const list = Object.entries(totals).sort((a, b) => !!(goals[b[0]]) - !!(goals[a[0]]) || b[1].mins - a[1].mins);
  if (!list.length) return "";
  const all = list.reduce((n, [, t]) => n + t.mins, 0);
  const hidden = setting("budgetHidden", false) === true;
  const chips = list
    .map(([k, t]) => {
      const g = goals[k] || {};
      const rows = [];
      let bar = "";
      for (const kind of ["goal", "limit"]) {
        if (!g[kind]) continue;
        const st = goalStatus(t.mins, g[kind], kind, true);
        rows.push(`<span class="${st.ok ? "" : "rp-bwarn"}">${esc(st.text)}</span>`);
        if (!bar) bar = `<span class="rp-bbar"><i style="width:${Math.min(100, Math.round((t.mins / g[kind].mins) * 100))}%"></i></span>`;
      }
      return `<button class="rp-bchip ${colorCls(t.name)} ${rows.length ? "rp-bhasgoal" : ""}" data-bgoal="${esc(t.name)}" title="${rows.length ? "Change the goal or limit" : "Set a weekly goal or limit"} for ${esc(t.name)}">
        <span class="rp-bname">${esc(t.name)}</span><b>${fmtDur(t.mins)}</b>${bar}${rows.length ? `<span class="rp-bstat">${rows.join(" · ")}</span>` : `<span class="rp-bplus">+ goal</span>`}</button>`;
    })
    .join("");
  return `<div class="rp-budget ${hidden ? "rp-bhidden" : ""}">
    <div class="rp-budhead"><span class="rp-colhead rp-inline">This week's blocks</span><span class="rp-hint">${fmtDur(all)} blocked · click a total to set a weekly goal or limit</span>
      <button class="rp-pill rp-tiny" data-act-global="togglebudget">${hidden ? "Show" : "Hide"}</button></div>
    ${hidden ? "" : `<div class="rp-bchips">${chips}</div>`}</div>`;
}

/* Edit a time block: name, start, end, or delete. Resolves to {name,start,end} | "delete" | undefined. */
function editBlockModal(sec) {
  const tval = (m) => (m == null ? "" : `${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
  const n = sec.entries ? sec.entries.length : 0;
  return modal(
    `<div class="rp-modal-title">${sec.isNew ? "New time block" : "Time block"}</div>
     <div class="rp-row"><input class="rp-date rp-wide" data-f="name" value="${esc(sec.name)}" placeholder="Name"></div>
     <div class="rp-row"><input type="time" class="rp-date" data-f="start" value="${tval(sec.start)}" step="900"> to <input type="time" class="rp-date" data-f="end" value="${tval(sec.end)}" step="900"></div>
     <div class="rp-hint" style="margin-top:6px">Leave the times empty for a block without a set time.</div>
     <div class="rp-row rp-swatches"><span class="rp-hint">Color</span>
       <button class="rp-swatch ${colorFor(sec.name) ? "" : "rp-on"}" data-color="" title="No color">∅</button>
       ${BLOCK_COLORS.map((c) => `<button class="rp-swatch rp-c-${c} ${colorFor(sec.name) === c ? "rp-on" : ""}" data-color="${c}" title="${c}"></button>`).join("")}</div>
     <div class="rp-hint">The color goes with the name, so every block called this gets it.</div>
     <div class="rp-row">${sec.isNew ? "" : `<button data-v="delete" class="rp-danger">Delete${n ? ` (and unplan ${n} task${n > 1 ? "s" : ""})` : ""}</button>`}<span style="flex:1"></span><button data-v="cancel">Cancel</button><button class="rp-primary" data-v="save">Save</button></div>`,
    (bg, done) => {
      const get = (f) => bg.querySelector(`[data-f="${f}"]`).value;
      const toMin = (v) => (v ? +v.split(":")[0] * 60 + +v.split(":")[1] : null);
      setTimeout(() => bg.querySelector('[data-f="name"]').focus(), 0);
      let color = colorFor(sec.name) || "";
      bg.querySelectorAll(".rp-swatch").forEach((s) =>
        s.addEventListener("click", () => {
          color = s.dataset.color;
          bg.querySelectorAll(".rp-swatch").forEach((x) => x.classList.toggle("rp-on", x === s));
        })
      );
      const save = () => {
        let start = toMin(get("start"));
        let end = toMin(get("end"));
        if (start != null && (end == null || end <= start)) end = start + 30;
        if (start == null) end = null;
        done({ name: get("name").trim() || "Block", start, end, color });
      };
      bg.querySelectorAll("input").forEach((i) => i.addEventListener("keydown", (e) => e.key === "Enter" && save()));
      bg.querySelector('[data-v="save"]').addEventListener("click", save);
      bg.querySelector('[data-v="cancel"]').addEventListener("click", () => done(undefined));
      bg.querySelector('[data-v="delete"]')?.addEventListener("click", () => done("delete"));
    }
  );
}

/* ----------------------------------------------------------- master views */

function viewMiller(snap) {
  const org = organize(snap);
  if (!org.tree)
    return `<div class="rp-single"><div class="rp-setup"><div class="rp-modal-title">Set up categories and projects</div>
      <p>Your categories and projects live on the Roam page <b>${esc(projectsTitle())}</b>, as an outline. Top-level blocks are categories, and the blocks nested under them are projects and subprojects. A task is filed under a project when its Better Tasks project attribute names it, when it mentions that project's page, or when it's written on or under that page.</p>
      <p>I can start it with the categories from your Marvin setup (PhD with Dates to track, Data processing and Writing; Life; Job Search; Home stuff; Personal Development; Consulting). You can edit the page freely afterwards.</p>
      <div class="rp-row"><button class="rp-primary" data-act-global="seedprojects">Create the page</button></div></div></div>`;
  const keys = [null, ...ui.mpath];
  const cols = [];
  for (let c = 0; c < keys.length; c++) {
    const key = keys[c];
    if (key && key.startsWith("t:")) {
      cols.push(`<div class="rp-mcol rp-mdetail">${taskDetail(key.slice(2), snap, org)}</div>`);
      break;
    }
    const items = columnItems(org, key);
    const sel = ui.mpath[c];
    const head = key === null ? "Master list" : key.startsWith("s:") ? SMART[key.slice(2)].label : org.tree.nodes[key.slice(2)]?.label || "";
    const body =
      items
        .map((it) =>
          it.type === "task"
            ? card(it.task.uid, snap, { compact: false, dim: dayScheduled(snap, it.task.uid), cls: `rp-mtask ${sel === it.key ? "rp-sel" : ""}`, attrs: `data-mkey="${esc(it.key)}" data-col="${c}"` })
            : nodeRow(it, org, sel === it.key, c)
        )
        .join("") || `<div class="rp-empty">Nothing here yet.</div>`;
    cols.push(`<div class="rp-mcol ${ui.mcol === c ? "rp-active" : ""}"><div class="rp-colhead">${esc(head)}</div>
      <div class="rp-scroll" data-scroll="m${c}">${body}${addFooter(c, key)}</div></div>`);
  }
  const back = ui.mpath.length ? `<button class="rp-pill rp-tiny rp-mback" data-mback>‹ Back</button>` : "";
  return `<div class="rp-single">${masterTools()}${back}<div class="rp-miller">${cols.join("")}</div></div>`;
}
function masterTools() {
  const mode = `<div class="rp-seg rp-seg-sm"><button class="rp-pill ${ui.masterMode !== "due" ? "rp-on" : ""}" data-mmode="columns">Columns</button><button class="rp-pill ${ui.masterMode === "due" ? "rp-on" : ""}" data-mmode="due">By due date</button></div>`;
  const extra =
    ui.masterMode === "due"
      ? `<input class="rp-filter" placeholder="Filter tasks or pages…" value="${esc(ui.filter)}">
         <label class="rp-toggle"><input type="checkbox" data-toggle="unplannedOnly" ${ui.unplannedOnly ? "checked" : ""}> Unplanned</label>
         <label class="rp-toggle"><input type="checkbox" data-toggle="showSomeday" ${ui.showSomeday ? "checked" : ""}> Someday</label>`
      : `<span class="rp-hint">↑ ↓ to move, → to open, ← to go back. Drag a task onto a project to move it.</span>`;
  return `<div class="rp-tools">${mode}${extra}<span style="flex:1"></span><button class="rp-pill rp-tiny rp-primary" data-proc="open:triage">Process Triage &amp; Inbox →</button></div>`;
}
const bulkBtn = (key) => (key === "stale" ? `<button class="rp-act rp-bulk" data-bulk="stale" title="Move all of these to Someday">All → Someday</button>` : "");
function viewBoard(snap) {
  const actions = ["today", "tomorrow", "day", "week", "month", "due", "someday", "open"];
  const cols = dueGroups(snap)
    .filter(([key, items]) => items.length || ["overdue", "soon", "later", "nodue"].includes(key))
    .map(
      ([key, items]) => `<div class="rp-bcol rp-bcol-${key}">
        <div class="rp-bhead"><span>${esc(GROUP_LABELS[key])}</span><span class="rp-count">${items.length}</span>${bulkBtn(key)}</div>
        <div class="rp-bbody rp-scroll" data-scroll="b-${key}">${items.map((x) => card(x.uid, snap, { actions, showPage: true, dim: dayScheduled(snap, x.uid) })).join("") || `<div class="rp-empty">Nothing here.</div>`}</div>
      </div>`
    )
    .join("");
  return `<div class="rp-single">${masterTools()}<div class="rp-board">${cols}</div></div>`;
}

/* ------------------------------------------------------------------ header */

function headerTitle() {
  const d = ui.date;
  switch (ui.view) {
    case "day":
      return `${WEEKDAYS[d.getDay()]} <span>${MON3[d.getMonth()]} ${d.getDate()}</span>`;
    case "days":
    case "schedule": {
      const ws = weekStartOf(d);
      return `Week ${weekNum(ws)} <span>${weekRange(ws)}</span>`;
    }
    case "weeks":
      return `${MONTHS[d.getMonth()]} <span>${d.getFullYear()}</span>`;
    case "months": {
      const a = new Date(d.getFullYear(), d.getMonth() - 1, 1);
      const b = new Date(d.getFullYear(), d.getMonth() + 10, 1);
      return `Months <span>${MON3[a.getMonth()]} ${a.getFullYear()} – ${MON3[b.getMonth()]} ${b.getFullYear()}</span>`;
    }
    case "process":
      return `Process <span>${ui.proc?.source === "inbox" ? "Inbox" : "Triage"}</span>`;
    default:
      return `Master list <span>${ui.lastCount ?? ""}</span>`;
  }
}
function headerHtml(snap) {
  const v = ui.view;
  const tips = {
    master: "An overview of all the TODOs in your graph, organized into a full task list",
    months: "Plan what projects and tasks you'll work on each month",
    weeks: "Plan what you'll tackle each week. Draw from your monthly plan, master list, and your due dates.",
    schedule: "Create a schedule for your week first. Then you'll have structure, and you can schedule your tasks into these time blocks later.",
    days: "Plan what you'll work on each day this week. Draw from your weekly plan and other places. Slide things into your time blocks.",
    day: "Let's get things done!",
  };
  const tab = (id, name) => `<button class="rp-pill ${v === id ? "rp-on" : ""}" data-view="${id}" aria-label="${esc(`${name}: ${tips[id] || ""}`)}"><span class="rp-tl">${name}</span><span class="rp-ts">${{ master: "List", day: "Today" }[id] || name}</span><span class="rp-tip" aria-hidden="true"><b>${name}</b>${esc(tips[id] || "")}</span></button>`;
  const running = snap.running
    ? `<div class="rp-runbar"><span class="rp-dot"></span><span class="rp-runtext">${esc(plain(getString(snap.running.taskUid) || ""))}</span>
       <b>${openMinutes(snap.running.open)}m</b><button class="rp-pill rp-tiny" data-act-global="stoprunning">Stop</button></div>`
    : "";
  // "This week" / "This month" / "Today" is dark only while you're looking at the current period.
  const t0 = today();
  const atNow =
    v === "day" ? sameDay(ui.date, t0) : v === "days" || v === "schedule" ? sameDay(weekStartOf(ui.date), weekStartOf(t0)) : monthKey(ui.date) === monthKey(t0);
  const nowLabel = { day: "Today", months: "This month", weeks: "This week", days: "This week", schedule: "This week" }[v];
  const rn = ui.rename
    ? `<div class="rp-banner">Your Block &amp; Conquer pages are under <b>${esc(ui.rename.from)}/</b>, but the namespace setting is <b>${esc(ui.rename.to)}/</b>.
        <button class="rp-pill rp-tiny rp-primary" data-act-global="rename">Rename ${ui.rename.pages.length} page${ui.rename.pages.length === 1 ? "" : "s"}</button>
        <button class="rp-pill rp-tiny" data-act-global="keepns">Keep ${esc(ui.rename.from)}/</button></div>`
    : "";
  return `${rn}<header class="rp-header">
    <div class="rp-hrow">
      <div class="rp-titles"><div class="rp-brand">Block &amp; Conquer</div><h1 class="rp-big" id="rp-big">${headerTitle()}</h1></div>
      ${running}
    </div>
    <div class="rp-controls">
      <div class="rp-seg rp-viewtabs">${tab("master", "Master list")}${tab("months", "Months")}${tab("weeks", "Weeks")}${tab("schedule", "Schedule")}${tab("days", "Days")}${tab("day", "Today")}</div>
      ${v !== "master" && v !== "process" ? `<button class="rp-pill rp-icon" data-nav="-1" title="Back">‹</button><button class="rp-pill rp-icon" data-nav="1" title="Forward">›</button><button class="rp-pill ${atNow ? "rp-primary" : ""}" data-nav="0" title="${atNow ? "You're on the current period" : `Go to ${nowLabel.toLowerCase()}`}">${nowLabel}</button>` : ""}
      ${["weeks", "months", "schedule", "days"].includes(v) ? `<button class="rp-pill ${showDue() ? "rp-dueon" : ""}" data-act-global="toggledue" title="Show due dates of tasks, projects and milestones on the calendar">◆<span class="rp-tl"> Due dates</span></button>` : ""}
      <button class="rp-pill rp-undo" data-act-global="undo" ${undoStack.length ? "" : "disabled"} title="${undoStack.length ? `Undo ${esc(undoStack[undoStack.length - 1].label)} (⌘Z)` : "Nothing to undo"}">↶<span class="rp-tl"> Undo</span></button>
      <button class="rp-pill rp-icon rp-refresh" data-act-global="refresh" title="Refresh">⟳</button>
      <button class="rp-pill rp-icon" data-act-global="close" title="Close (Esc)">✕</button>
    </div>
  </header>`;
}

function trackMonth(root) {
  const sc = root.querySelector('[data-scroll="weeks"]');
  const big = root.querySelector("#rp-big");
  if (!sc || !big) return;
  const update = () => {
    const edge = sc.getBoundingClientRect().top + 40;
    const row = [...sc.querySelectorAll(".rp-wrow[data-wstart]")].find((r) => r.getBoundingClientRect().bottom > edge);
    if (!row) return;
    const mid = addDays(parseYmd(row.dataset.wstart), 3);
    const html = `${MONTHS[mid.getMonth()]} <span>${mid.getFullYear()}</span>`;
    if (big.innerHTML !== html) big.innerHTML = html;
    // "This week" is dark only while the current week is in view.
    const cur = sc.querySelector(".rp-wrow.rp-current");
    const nowBtn = root.querySelector('[data-nav="0"]');
    if (cur && nowBtn) {
      const a = sc.getBoundingClientRect();
      const r = cur.getBoundingClientRect();
      nowBtn.classList.toggle("rp-primary", r.bottom > a.top + 40 && r.top < a.bottom);
    }
  };
  sc.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
  update();
}

function render() {
  const root = document.getElementById(PANEL_ID);
  if (!root) return;
  if (ui.editing) return; // never redraw under someone's typing; saving redraws

  const scroll = {};
  root.querySelectorAll("[data-scroll]").forEach((el) => (scroll[el.dataset.scroll] = el.scrollTop));
  const focused = document.activeElement && root.contains(document.activeElement) && document.activeElement.classList.contains("rp-filter");
  let snap;
  try {
    snap = snapshot();
    ui.lastCount = snap.tasks.filter((x) => !x.someday).length;
    organize(snap);
    const views = { day: viewDay, days: viewDays, weeks: viewWeeks, months: viewMonths, schedule: viewSchedule, process: viewProcess };
    const body = views[ui.view] ? views[ui.view](snap) : ui.masterMode === "due" ? viewBoard(snap) : viewMiller(snap);
    if (ui.pop && !snap.taskMap[ui.pop]) ui.pop = null; // done or deleted: close the popup
    const pop = ui.pop ? `<div class="rp-popbg"><div class="rp-pop">${taskDetail(ui.pop, snap, organize(snap))}</div></div>` : "";
    root.querySelector(".rp-panel").innerHTML = headerHtml(snap) + `<div class="rp-body">${body}</div>` + pop;
  } catch (e) {
    console.error("[planner]", e);
    root.querySelector(".rp-panel").innerHTML = `<div class="rp-empty" style="padding:30px">Block &amp; Conquer error: ${esc(e.message)}</div>`;
    return;
  }
  document.getElementById(FLOAT_ID)?.remove();
  root.querySelectorAll("[data-scroll]").forEach((el) => scroll[el.dataset.scroll] && (el.scrollTop = scroll[el.dataset.scroll]));
  if (ui.view === "weeks") {
    if (ui.scrollToWeek) {
      const sc = root.querySelector('[data-scroll="weeks"]');
      const row = sc && sc.querySelector(`.rp-wrow[data-wstart="${ui.scrollToWeek}"]`);
      if (row) {
        const prev = row.previousElementSibling;
        const anchor = prev && prev.classList.contains("rp-wrow") ? prev : row;
        sc.scrollTop = Math.max(0, anchor.offsetTop - sc.querySelector(".rp-dow").offsetHeight);
      }
      ui.scrollToWeek = null;
    }
    trackMonth(root);
  }
  if (ui.view === "schedule" && !scroll.sched) {
    const sb = root.querySelector('[data-scroll="sched"]');
    if (sb) sb.scrollTop = Math.max(0, (8 - dayStartHour()) * 60 * PPM);
  }
  // Phones: Days opens scrolled to today.
  if (ui.view === "days" && window.matchMedia("(max-width: 760px)").matches && !scroll.days) root.querySelector(".rp-dcol.rp-istoday")?.scrollIntoView({ block: "start" });
  const miller = root.querySelector(".rp-miller");
  if (miller) miller.scrollLeft = miller.scrollWidth;
  const madd = root.querySelector(".rp-madd");
  const again = ui.refocus && root.querySelector(ui.refocus);
  ui.refocus = null;
  if (again) again.focus();
  else if (madd) madd.focus();
  else if (!document.activeElement || document.activeElement === document.body) root.focus({ preventScroll: true });
  if (focused) {
    const f = root.querySelector(".rp-filter");
    if (f) {
      f.focus();
      f.setSelectionRange(f.value.length, f.value.length);
    }
  }
}

/* Run one user action as a single undoable step. */
async function act(fn, label = "last change") {
  invalidate();
  txn = [];
  try {
    await fn();
  } catch (e) {
    console.error("[block-and-conquer]", e);
  }
  if (txn.length) {
    undoStack.push({ label, ops: txn });
    if (undoStack.length > 50) undoStack.shift();
  }
  txn = null;
  invalidate();
  render();
  scheduleTTSync();
}
async function undo() {
  const step = undoStack.pop();
  if (!step) return;
  for (const op of [...step.ops].reverse()) {
    try {
      await op.fn();
    } catch (e) {
      console.error("[block-and-conquer] undo", e);
    }
  }
  if (step.procUid && ui.proc) ui.proc.seen.delete(step.procUid); // bring the card back in Process mode
  invalidate();
  render();
  toast(`Undid: ${step.label}`);
}
function toast(text) {
  const root = document.getElementById(PANEL_ID);
  if (!root) return;
  root.querySelector(".rp-toast")?.remove();
  const t = document.createElement("div");
  t.className = "rp-toast";
  t.textContent = text;
  root.appendChild(t);
  setTimeout(() => t.remove(), Math.max(2500, text.length * 55));
}

