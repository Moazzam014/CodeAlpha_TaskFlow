import { fixture } from "./fixture.js";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const { cleanup } = await fixture();
const { start } = await import("../../dev.js");
const vite = await start(5178, 4018);
const browser = await chromium.launch({ channel: "msedge" });
const errors = [];
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
const link = (p, name) => p.getByRole("link", { name }).first().click();
const see = (p, text) => p.getByText(text, { exact: true }).first().waitFor();
const fill = (p, name, value) =>
  p.getByLabel(name, { exact: true }).fill(value);
async function account(name) {
  const p = await browser.newPage();
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("requestfailed", (r) => {
    if (!r.failure().errorText.includes("ABORTED")) errors.push(r.url());
  });
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto(process.env.ORIGIN);
  await click(p, "Create an account");
  await fill(p, "Full name", name);
  await fill(p, "Username", name);
  await fill(p, "Email", name + "@example.test");
  await fill(p, "Password", "Example-123");
  await click(p, "Create account");
  await see(p, "● Live");
  return p;
}
try {
  const a = await account("owner"),
    b = await account("member"),
    c = await account("outsider");
  await click(a, "+ New project");
  await fill(a, "Project name", "Orbit");
  await click(a, "Create project");
  await click(a, "Members");
  const url = a.url();
  await fill(a, "Find username", "member");
  await click(a, "Search users");
  await click(a, "Invite");
  await link(b, "Notifications");
  await click(b, "Accept");
  await b.goto(url);
  await see(b, "Orbit");
  await c.goto(url);
  await see(c, "Project unavailable");
  await click(a, "Board");
  await click(a, "+ New task");
  await fill(a, "Title", "Review draft");
  {
    const select = a.getByLabel("Assignee", { exact: true });
    await select.selectOption({ label: "member (@member)" });
  }
  await fill(a, "Due date (UTC)", "2022-01-01");
  await a.getByLabel("Priority", { exact: true }).selectOption("High");
  await click(a, "Create task");
  await see(b, "Review draft");
  await link(b, "Notifications");
  await see(b, "owner assigned Review draft to @member");
  await click(b, "Mark as read");
  await link(b, "My Tasks");
  await see(b, "2022-01-01");
  await b.getByLabel("Status filter").selectOption("DONE");
  await see(b, "No matching assignments.");
  await b.getByLabel("Status filter").selectOption("TODO");
  await link(b, "AI Assistant");
  await fill(b, "Question", "my overdue tasks");
  await click(b, "Search");
  await see(b, "1 matching task · 0 done (0%)");
  await link(b, "Review draft");
  await b.getByLabel("Status", { exact: true }).selectOption("DONE");
  await click(b, "Save changes");
  await a.getByText(/1 task · 100% complete/).waitFor();
  await link(b, "Review draft");
  await fill(b, "Comment", "Ready for delivery");
  await click(b, "Add comment");
  await link(a, "Review draft");
  await see(a, "Ready for delivery");
  await click(a, "Close");
  await fill(a, "Search tasks", "absent");
  await a.getByText("Review draft").waitFor({ state: "hidden" });
  await fill(a, "Search tasks", "");
  await a.getByLabel("Priority filter").selectOption("High");
  await see(a, "Review draft");
  await a.locator("a.card").dragTo(a.locator(".column").nth(2));
  await b.getByText(/1 task · 0% complete/).waitFor();
  await a.getByLabel("Overdue").check();
  await see(a, "Review draft");
  await a
    .getByLabel("Assignee filter")
    .selectOption({ label: "owner (@owner)" });
  await a.getByText("Review draft").waitFor({ state: "hidden" });
  await a
    .getByLabel("Assignee filter")
    .selectOption({ label: "member (@member)" });
  await see(a, "Review draft");
  await a.setViewportSize({ width: 390, height: 844 });
  assert(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click(a, "Members");
  a.once("dialog", (d) => d.accept());
  await click(a, "Remove");
  await see(b, "Project unavailable");
  const pid = url.split("/").at(-1);
  for (const response of [
    await b.request.get(process.env.ORIGIN + "/api/projects/" + pid),
    await b.request.post(process.env.ORIGIN + "/api/ai", {
      headers: { Origin: process.env.ORIGIN, "X-Taskflow": "1" },
      data: { query: "summary", projectId: pid },
    }),
  ])
    assert.equal(response.status(), 404);
  assert.deepEqual(errors, []);
  console.log("Edge workflow passed, no unexpected errors");
} catch (e) {
  console.error(errors);
  for (const ctx of browser.contexts())
    for (const p of ctx.pages())
      console.log((await p.locator("body").innerText()).slice(-450));
  throw e;
} finally {
  await browser.close();
  await vite.close();
  await cleanup();
}
