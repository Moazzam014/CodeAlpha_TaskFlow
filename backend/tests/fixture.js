import { mkdtempSync, rmSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import request from "supertest";
import assert from "node:assert/strict";
export async function fixture(live = false) {
  const dir = mkdtempSync(join(tmpdir(), "taskflow-"));
  const file = join(dir, "verify.db"),
    sql = new DatabaseSync(file);
  const root = "backend/prisma/migrations";
  for (const name of readdirSync(root)
    .filter((n) => /^\d/.test(n))
    .sort())
    sql.exec(readFileSync(join(root, name, "migration.sql"), "utf8"));
  sql.close();
  process.env.DATABASE_URL = "file:" + file.replaceAll("\\", "/");
  process.env.ORIGIN = "http://127.0.0.1:5178";
  if (!live) process.env.OLLAMA_BASE_URL = "http://127.0.0.1:1";
  const { app, server } = await import("../src/server.js");
  const { db } = await import("../src/db.js");
  assert.equal(await db.user.count(), 0);
  function client(username) {
    let cookie = "";
    const credentials = {
      username,
      name: username,
      email: username + "@example.test",
      password: "Example-123",
    };
    async function api(
      path,
      body,
      method = body ? "post" : "get",
      status = 200,
    ) {
      const res = await request(app)
        [method]("/api" + path)
        .set("Origin", process.env.ORIGIN)
        .set("Cookie", cookie)
        .set("X-Taskflow", "1")
        .send(body);
      assert.equal(res.status, status, path + JSON.stringify(res.body.error));
      if (res.headers["set-cookie"])
        cookie = res.headers["set-cookie"][0].split(";")[0];
      return res.body;
    }
    return Object.assign(api, {
      credentials,
      cookie: () => cookie,
      register: () => api("/register", credentials),
    });
  }
  async function cleanup() {
    server.closeAllConnections();
    server.close();
    await db.$disconnect();
    rmSync(dir, { recursive: true, maxRetries: 5, retryDelay: 250 });
  }
  return { client, cleanup, db, app, server };
}
export async function seed(client) {
  const a = client("owner"),
    b = client("member"),
    c = client("outsider");
  await a.register();
  const member = await b.register();
  await c.register();
  const p = await a("/projects", { name: "Verification" });
  const q = await c("/projects", { name: "Private" });
  const base = "/projects/" + p.id,
    other = "/projects/" + q.id;
  const secret = await c(other + "/tasks", { title: "VioletCanary987" });
  return { a, b, c, member, p, q, base, other, secret };
}
