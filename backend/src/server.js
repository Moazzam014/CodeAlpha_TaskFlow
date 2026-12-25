import express from "express";
import { createServer } from "node:http";
import { randomBytes, createHmac } from "node:crypto";
import { Server } from "socket.io";
import { parse } from "cookie";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, person, visible, fail, overdue } from "./db.js";
import { ask, indexLater, availability } from "./ai.js";
export const app = express(),
  server = createServer(app);
const origin = process.env.ORIGIN,
  secret = process.env.SESSION_SECRET;
if (!origin || !secret || secret.length < 32)
  throw Error("Run npm run init and configure .env");
const digest = (value) =>
  createHmac("sha256", secret).update(value).digest("hex");
async function session(headers) {
  const token = parse(headers.cookie || "").tf_session;
  if (!token) return;
  const s = await db.session.findUnique({
    where: { id: digest(token) },
    include: { user: { select: person } },
  });
  if (s && s.expires > new Date()) return s;
}
const io = new Server(server, {
  allowRequest: (r, cb) => cb(null, r.headers.origin === origin),
});
io.use(async (s, next) => {
  try {
    const auth = await session(s.handshake.headers);
    if (!auth) throw Error();
    s.data.auth = auth;
    next();
  } catch {
    next(new Error("Unauthorized"));
  }
});
io.on("connection", async (s) => {
  const { userId, id, expires } = s.data.auth;
  s.join(["u" + userId, "s" + id]);
  const timer = setTimeout(
    () => s.disconnect(true),
    Math.max(0, expires - Date.now()),
  );
  s.on("disconnect", () => clearTimeout(timer));
  try {
    const projects = await db.project.findMany({
      where: visible(userId),
      select: { id: true },
    });
    for (const p of projects) s.join("p" + p.id);
    if (!(await session(s.handshake.headers))) return s.disconnect(true);
    for (const p of projects)
      if (
        !(await db.project.count({ where: { ...visible(userId), id: p.id } }))
      )
        s.leave("p" + p.id);
    s.emit("ready");
  } catch {
    s.disconnect(true);
  }
});
app.use(helmet(), express.json({ limit: "24kb" }));
const api = express.Router();
app.use("/api", api);
api.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (
    req.method !== "GET" &&
    (req.headers.origin !== origin || req.headers["x-taskflow"] !== "1")
  )
    fail(403, "Invalid request origin");
  next();
});
const limit = (limit) =>
  rateLimit({
    windowMs: 60000,
    limit,
    handler: () => fail(429, "Please wait a minute"),
  });
const str = (n) => z.string().trim().min(1).max(n),
  id = str(40),
  profile = z.object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_]{3,30}$/),
    name: str(60),
  });
const credentials = z.object({
  email: str(200).toLowerCase().email(),
  password: z
    .string()
    .min(8)
    .max(72)
    .refine((p) => Buffer.byteLength(p) <= 72),
});
const cookies = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
api.post(["/register", "/login"], limit(20), async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  let user;
  if (req.path === "/register")
    user = await db.user.create({
      data: {
        ...profile.parse(req.body),
        email,
        password: await bcrypt.hash(password, 12),
      },
      select: person,
    });
  else {
    const found = await db.user.findUnique({ where: { email } });
    if (!found || !(await bcrypt.compare(password, found.password)))
      fail(401, "Incorrect email or password");
    user = { id: found.id, name: found.name, username: found.username };
  }
  const token = randomBytes(32).toString("hex"),
    expires = new Date(Date.now() + 604800000);
  await db.session.create({
    data: { id: digest(token), userId: user.id, expires },
  });
  res.cookie("tf_session", token, { ...cookies, expires }).json(user);
});
api.get("/session", async (req, res) =>
  res.json((await session(req.headers))?.user || null),
);
api.use(async (req, res, next) => {
  req.auth = await session(req.headers);
  if (!req.auth) fail(401, "Please sign in");
  req.uid = req.auth.userId;
  next();
});
api.get("/me", (r, s) => s.json(r.auth.user));
api.patch("/me", async (r, s) =>
  s.json(
    await db.user.update({
      where: { id: r.uid },
      data: profile.parse(r.body),
      select: person,
    }),
  ),
);
api.post("/logout", async (r, s) => {
  await db.session.deleteMany({ where: { id: r.auth.id } });
  io.in("s" + r.auth.id).disconnectSockets();
  s.clearCookie("tf_session", cookies).json({});
});
api.get("/ai", async (r, s) => s.json(await availability()));
api.post("/ai", limit(8), async (r, s) => {
  const result = await ask(
    r.uid,
    z.object({ query: str(300), projectId: id.optional() }).parse(r.body),
  );
  if (!(await session(r.headers))) fail(401, "Session ended");
  s.json(result);
});
api.get("/invitations", async (r, s) =>
  s.json(
    await db.projectInvitation.findMany({
      where: { userId: r.uid },
      include: { project: { select: { name: true } } },
    }),
  ),
);
api.get("/notifications", async (r, s) =>
  s.json(
    await db.notification.findMany({
      where: { userId: r.uid },
      orderBy: { createdAt: "desc" },
    }),
  ),
);
api.patch("/notifications/:id", async (r, s) =>
  s.json(
    await db.notification.updateMany({
      where: {
        userId: r.uid,
        id: r.params.id === "all" ? undefined : r.params.id,
      },
      data: { read: true },
    }),
  ),
);
const tasks = {
  include: {
    comments: {
      include: { user: { select: person } },
      orderBy: { createdAt: "asc" },
    },
    creator: { select: person },
  },
  orderBy: { createdAt: "desc" },
};
api.get(
  [
    "/projects",
    "/projects/:pid",
    "/projects/:pid/tasks",
    "/projects/:pid/tasks/:tid",
    "/projects/:pid/tasks/:tid/comments",
    "/projects/:pid/activity",
    "/projects/:pid/members",
    "/projects/:pid/invitations",
    "/projects/:pid/users",
  ],
  async (r, s) => {
    const { pid, tid } = r.params;
    const data = await db.$transaction(async (tx) => {
      const rows = await tx.project.findMany({
        where: { ...visible(r.uid), id: pid },
        include: {
          members: { include: { user: { select: person } } },
          tasks,
          activity: { orderBy: { createdAt: "desc" } },
          invitations: { include: { user: { select: person } } },
        },
        orderBy: { createdAt: "desc" },
      });
      for (const p of rows) {
        if (p.ownerId !== r.uid) delete p.invitations;
        p.progress = p.tasks.length
          ? Math.round(
              (100 * p.tasks.filter((t) => t.status === "DONE").length) /
                p.tasks.length,
            )
          : null;
        for (const t of p.tasks) t.overdue = overdue(t);
      }
      if (!pid) return rows;
      const p = rows[0];
      if (!p) fail(404, "Project unavailable");
      const key = r.path.split("/").at(-1);
      if (tid) {
        const t = p.tasks.find((t) => t.id === tid);
        if (!t) fail(404, "Task unavailable");
        return key === "comments" ? t.comments : t;
      }
      if (["users", "invitations"].includes(key) && !p.invitations)
        fail(403, "Owner only");
      if (key === "users")
        return tx.user.findMany({
          where: {
            username: { startsWith: str(30).parse(r.query.q).toLowerCase() },
            memberships: { none: { projectId: pid } },
            invitations: { none: { projectId: pid } },
          },
          select: person,
          take: 10,
        });
      return ["tasks", "members", "activity", "invitations"].includes(key)
        ? p[key]
        : p;
    });
    s.json(data);
  },
);

const description = z.string().trim().max(3000).default("");
const project = z.object({ name: str(90), description });
const task = z
  .object({
    title: str(140),
    description,
    status: z.enum(["TODO", "PROGRESS", "REVIEW", "DONE"]),
    priority: z.enum(["Low", "Medium", "High", "Urgent"]),
    assigneeId: id.nullable(),
    due: z.iso.date().nullable(),
  })
  .strict();
const comment = z.object({ body: str(1500) });
// Keep authorization and related records in one transaction. Only send invalidations.
function write(action) {
  return async (r, s) => {
    const uid = r.uid,
      privateUsers = new Set();
    let pid = r.params.pid,
      join,
      leave,
      archive = false,
      dirty = false;
    const result = await db.$transaction(async (tx) => {
      let p, taskId;
      const member = (userId) =>
        tx.projectMember.findUnique({
          where: { projectId_userId: { projectId: pid, userId } },
        });
      const owner = () => {
        if (p.ownerId !== uid) fail(403, "Owner only");
      };
      async function record(
        text,
        recipients = [],
        target = taskId,
        activity = true,
      ) {
        const message = r.auth.user.name + " " + text;
        if (activity)
          await tx.activity.create({ data: { projectId: pid, message } });
        for (const userId of new Set(recipients)) {
          if (!userId || userId === uid) continue;
          await tx.notification.create({
            data: { userId, projectId: pid, taskId: target, message },
          });
          privateUsers.add(userId);
        }
      }
      async function clear(userId) {
        privateUsers.add(userId);
        await tx.notification.deleteMany({ where: { projectId: pid, userId } });
      }
      if (action === "create") {
        p = await tx.project.create({
          data: {
            ...project.parse(r.body),
            ownerId: uid,
            members: { create: { userId: uid } },
          },
        });
        pid = p.id;
        join = uid;
        await record("created the project");
        return p;
      }
      if (action === "respond") {
        const invite = await tx.projectInvitation.findFirst({
          where: {
            id: r.params.iid,
            userId: uid,
            project: { archived: false },
          },
          include: { project: true },
        });
        if (!invite) fail(404, "Invitation unavailable");
        pid = invite.projectId;
        await tx.projectInvitation.delete({ where: { id: invite.id } });
        await clear(uid);
        if (z.boolean().parse(r.body?.accept)) {
          await tx.projectMember.create({
            data: { projectId: pid, userId: uid },
          });
          join = uid;
          await record("joined " + invite.project.name, [
            invite.project.ownerId,
          ]);
        }
        return {};
      }
      p = await tx.project.findFirst({
        where: { id: pid, ...visible(uid) },
        include: { members: true },
      });
      if (!p) fail(404, "Project unavailable");
      if (["edit", "archive", "invite", "cancel", "remove"].includes(action))
        owner();
      if (action === "edit") {
        await record("updated project details");
        return tx.project.update({
          where: { id: pid },
          data: project.parse(r.body),
        });
      }
      if (action === "archive") {
        archive = true;
        for (const i of await tx.projectInvitation.findMany({
          where: { projectId: pid },
        }))
          privateUsers.add(i.userId);
        await tx.notification.deleteMany({ where: { projectId: pid } });
        await tx.projectInvitation.deleteMany({ where: { projectId: pid } });
        await record("archived the project");
        return tx.project.update({
          where: { id: pid },
          data: { archived: true },
        });
      }
      if (action === "invite") {
        const userId = id.parse(r.body?.userId);
        if (await member(userId)) fail(409, "Already a member");
        const invitation = await tx.projectInvitation.create({
          data: { userId, projectId: pid },
        });
        await record("invited you to " + p.name, [userId], null, false);
        return invitation;
      }
      if (action === "cancel") {
        const invitation = await tx.projectInvitation.delete({
          where: { id: r.params.iid, projectId: pid },
        });
        await clear(invitation.userId);
        return {};
      }
      if (action === "remove") {
        leave = r.params.userId;
        if (leave === uid) fail(400, "The owner must remain");
        await tx.projectMember.delete({
          where: { projectId_userId: { projectId: pid, userId: leave } },
        });
        await tx.task.updateMany({
          where: { projectId: pid, assigneeId: leave },
          data: { assigneeId: null },
        });
        await clear(leave);
        await record("removed a member and cleared their assignments");
        return {};
      }
      const tid = r.params.tid;
      const current = tid
        ? await tx.task.findFirst({ where: { id: tid, projectId: pid } })
        : null;
      if (tid && !current) fail(404, "Task unavailable");
      const others = p.members.map((m) => m.userId);
      if (action === "delete") {
        owner();
        await record("deleted " + current.title);
        return tx.task.delete({ where: { id: tid } });
      }
      dirty =
        !current ||
        action === "comment" ||
        action === "erase" ||
        ["title", "description"].some(
          (key) => r.body?.[key] !== undefined && r.body[key] !== current[key],
        );
      if (tid && dirty)
        await tx.taskEmbedding.deleteMany({ where: { taskId: tid } });
      if (action === "comment" || action === "erase") {
        taskId = tid;
        if (action === "erase") {
          await tx.comment.delete({
            where: { id: r.params.cid, taskId: tid, userId: uid },
          });
          await record("deleted a comment on " + current.title);
          return {};
        }
        const c = await tx.comment.create({
          data: { ...comment.parse(r.body), userId: uid, taskId: tid },
        });
        await record("commented on " + current.title, others);
        return c;
      }
      const data = current
        ? task
            .extend({ description: z.string().trim().max(3000) })
            .partial()
            .parse(r.body)
        : task.parse({
            status: "TODO",
            priority: "Medium",
            assigneeId: null,
            due: null,
            ...r.body,
          });
      if (data.assigneeId && !(await member(data.assigneeId)))
        fail(400, "Choose a project member");
      if (data.status && data.status !== current?.status)
        data.completedAt = data.status === "DONE" ? new Date() : null;
      const t = current
        ? await tx.task.update({ where: { id: tid }, data })
        : await tx.task.create({
            data: { ...data, projectId: pid, creatorId: uid },
          });
      taskId = t.id;
      if (!current) await record("created " + t.title);
      else {
        if (t.status !== current.status)
          await record("moved " + t.title + " to " + t.status, others);
        if (t.priority !== current.priority)
          await record("set " + t.title + " priority to " + t.priority);
      }
      if (t.assigneeId !== (current?.assigneeId ?? null)) {
        const assigned = t.assigneeId
          ? await tx.user.findUnique({
              where: { id: t.assigneeId },
              select: person,
            })
          : null;
        await record(
          assigned
            ? "assigned " + t.title + " to @" + assigned.username
            : "unassigned " + t.title,
          [t.assigneeId, current?.assigneeId],
        );
      }
      return t;
    });
    const room = "p" + pid;
    if (leave) io.in("u" + leave).socketsLeave(room);
    if (join) io.in("u" + join).socketsJoin(room);
    io.to(room).emit("board");
    if (archive) io.in(room).socketsLeave(room);
    for (const u of privateUsers) if (u) io.to("u" + u).emit("inbox");
    if (dirty) indexLater();
    s.json(result);
  };
}
const base = "/projects/:pid",
  list = base + "/tasks",
  item = list + "/:tid";
api.post("/projects", write("create"));
api.patch(base, write("edit"));
api.post(base + "/archive", write("archive"));
api.post(base + "/invitations", write("invite"));
api.delete(base + "/invitations/:iid", write("cancel"));
api.post("/invitations/:iid", write("respond"));
api.delete(base + "/members/:userId", write("remove"));
api.post(list, write("add"));
api.patch(item, write("update"));
api.delete(item, write("delete"));
api.post(item + "/comments", write("comment"));
api.delete(item + "/comments/:cid", write("erase"));
api.use((e, r, s, next) => {
  if (s.headersSent) return next(e);
  const status = e.public
    ? e.status
    : e instanceof z.ZodError
      ? 400
      : e.code === "P2002"
        ? 409
        : ["P2025", "P2003"].includes(e.code)
          ? 404
          : e.status || 500;
  s.status(status).json({
    error: e.public
      ? e.message
      : status === 409
        ? "Account or invitation already exists"
        : status === 404
          ? "Record unavailable"
          : status === 400
            ? "Check required fields and input lengths"
            : "Request failed",
  });
});
