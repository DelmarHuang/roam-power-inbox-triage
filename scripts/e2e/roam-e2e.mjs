// Real-Roam E2E for Inbox Triage (runs inside ego-browser via the lab runner:
//   scripts/e2e/run.sh inbox-triage). Writes only to the TEST graph; the demo page is kept.
const SLUG = "inbox-triage";
const PREFIX = "itr";
const API = "roamInboxTriage";

export async function run({ page, c, H, mediaDir }) {
  await H.openGraph(page);
  await H.lifecycleChecks(page, c, { slug: SLUG, prefix: PREFIX, apiName: API, expectedRoots: 1 });

  const today = new Date();
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const tomorrowTitle = await page.evaluate((t) => window.roamAlphaAPI.util.dateToPageTitle(new Date(t)), tomorrow.getTime());

  await H.demoPage(page, { title: "Reading List", plugin: "Inbox Triage", demo: "move target", blocks: [] });
  const demo = await H.demoPage(page, {
    title: "Inbox Triage Demo",
    plugin: "Inbox Triage",
    demo: "process captured blocks with single keys",
    blocks: [
      "Call the dentist about Friday #inbox",
      "Idea: a weekly review template #[[inbox]]",
      "#inbox",
      ["Read The Pragmatic Programmer, chapter 3", "Buy a birthday gift for Sam"],
      "Draft the Q1 roadmap #inbox",
      "Plan of record: see ((ROADMAP))",
    ],
  });
  const u = demo.uids;
  // point the reference at the roadmap block
  await page.evaluate(([ref, road]) => window.roamAlphaAPI.data.block.update({ block: { uid: ref, string: `Plan of record: see ((${road}))` } }), [u["Plan of record: see ((ROADMAP))"], u["Draft the Q1 roadmap #inbox"]]);
  await page.waitForTimeout(800);

  const queue = await page.evaluate((api) => {
    window[api].refresh();
    return window[api].items();
  }, API);
  const expected = ["Call the dentist about Friday #inbox", "Idea: a weekly review template #[[inbox]]", "Read The Pragmatic Programmer, chapter 3", "Buy a birthday gift for Sam", "Draft the Q1 roadmap #inbox"].map((k) => u[k]);
  c.check("queue has #inbox, #[[inbox]] and container children; not the #inbox container itself", expected.every((x) => queue.includes(x)) && !queue.includes(u["#inbox"]), { missing: expected.filter((x) => !queue.includes(x)).length });
  const badge = await page.evaluate(() => document.querySelector(".itr-badge")?.textContent ?? "0");
  c.check("top-bar badge shows the queue size", Number(badge) === queue.length || (queue.length > 99 && badge === "99+"), { badge, queue: queue.length });

  await page.evaluate((api) => window[api].open(), API);
  const opened = await H.waitFor(page, () => !!document.querySelector(".itr-view .itr-block .roam-block, .itr-view .itr-block .rm-block"), undefined, 15000);
  c.check("Open shows the main-window view with Roam's native block", opened);

  const pull = (uid) => page.evaluate((uid) => window.roamAlphaAPI.pull("[:block/string {:block/_children [:block/uid]} {:block/page [:node/title]}]", [":block/uid", uid]), uid);
  const select = async (uid) => {
    const ok = await page.evaluate(([api, uid]) => window[api].controller.select(uid), [API, uid]);
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
    await page.waitForTimeout(300);
    return ok;
  };
  // Single-key shortcuts are dispatched as page events: the test browser profile runs Vimium,
  // which swallows bare letter keys before the page sees them (README documents this).
  const press = async (key) => {
    await page.evaluate((key) => document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })), key);
    await page.waitForTimeout(900);
  };

  // T then U
  await select(u["Idea: a weekly review template #[[inbox]]"]);
  if (mediaDir) await page.screenshot({ path: `${mediaDir}/e2e-view.png` });
  await press("t");
  let b = await pull(u["Idea: a weekly review template #[[inbox]]"]);
  c.check("T turns the block into a TODO and removes the tag", b?.[":block/string"] === "{{[[TODO]]}} Idea: a weekly review template", b?.[":block/string"]);
  await press("u");
  b = await pull(u["Idea: a weekly review template #[[inbox]]"]);
  c.check("U restores the original text", b?.[":block/string"] === "Idea: a weekly review template #[[inbox]]", b?.[":block/string"]);

  // S then 2 (tomorrow, reference mode)
  await select(u["Call the dentist about Friday #inbox"]);
  await press("s");
  await page.evaluate(() => document.querySelector(".itr-picker")?.dispatchEvent(new KeyboardEvent("keydown", { key: "2", bubbles: true, cancelable: true })));
  await page.waitForTimeout(900);
  b = await pull(u["Call the dentist about Friday #inbox"]);
  c.check("S 2 adds tomorrow's daily-note link and removes the tag", b?.[":block/string"] === `Call the dentist about Friday [[${tomorrowTitle}]]`, b?.[":block/string"]);

  // container children: K keeps next to the container, M moves to Reading List, container removed
  await select(u["Read The Pragmatic Programmer, chapter 3"]);
  await press("k");
  b = await pull(u["Read The Pragmatic Programmer, chapter 3"]);
  c.check("K on a container child files it right after the container", b?.[":block/_children"]?.[0]?.[":block/uid"] === demo.uid, b);
  await select(u["Buy a birthday gift for Sam"]);
  await press("m");
  await H.waitFor(page, () => !!document.querySelector(".itr-picker input"), undefined, 5000);
  await page.keyboard.type("Reading Li");
  await page.waitForTimeout(400);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1200);
  b = await pull(u["Buy a birthday gift for Sam"]);
  c.check("M + typed page name moves the block to that page", b?.[":block/page"]?.[":node/title"] === "Reading List", b);
  const container = await pull(u["#inbox"]);
  c.check("the emptied #inbox container is removed", container === null || container[":block/string"] === undefined, container);

  // X on a referenced block asks first; second X deletes; U restores the same uid
  await select(u["Draft the Q1 roadmap #inbox"]);
  await press("x");
  const alert = await page.evaluate(() => document.querySelector(".itr-confirm")?.textContent ?? "");
  c.check("X on a referenced block asks for confirmation", /Referenced 1 times|被引用 1 次/.test(alert), alert);
  await press("x");
  b = await pull(u["Draft the Q1 roadmap #inbox"]);
  c.check("second X deletes", b === null || b[":block/string"] === undefined, b);
  await press("u");
  b = await pull(u["Draft the Q1 roadmap #inbox"]);
  c.check("U restores the deleted block with its original uid and text", b?.[":block/string"] === "Draft the Q1 roadmap #inbox", b);

  const tools = await page.evaluate(async () => {
    try {
      return JSON.stringify(await window.roamAlphaAPI.data.ai.getGraphGuidelines());
    } catch (e) {
      return `error ${e}`;
    }
  });
  c.check("AI tool list_inbox is advertised to agents", tools.includes("list_inbox"), tools.slice(0, 300));

  await press("Escape");
  await H.teardownChecks(page, c, { slug: SLUG, prefix: PREFIX, apiName: API, expectedRoots: 1 });
}
