import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
process.loadEnvFile();
export const db = new PrismaClient();
export const hash = (s) => createHash("sha256").update(s).digest("hex");
export const person = { id: true, name: true, username: true };
export const visible = (userId) => ({
  archived: false,
  members: { some: { userId } },
});
export const overdue = (t) =>
  !!t.due &&
  t.status !== "DONE" &&
  t.due < new Date().toISOString().slice(0, 10);
export function fail(status, message) {
  throw Object.assign(new Error(message), { status, public: true });
}
