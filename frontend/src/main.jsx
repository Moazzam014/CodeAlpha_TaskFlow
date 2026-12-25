import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  NavLink,
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  ListChecks,
  Folders,
  Bell,
  Sparkles,
  LogOut,
  UserRound,
  ChevronRight,
} from "lucide-react";
import { io } from "socket.io-client";
import {
  Logo,
  Avatar,
  Auth,
  Card,
  Modal,
  Form,
  Profile,
  Select,
  statuses,
  stamp,
} from "./ui";
import Board, { History, ProjectForm } from "./Board";
import "./style.css";
async function api(path, data, method = data ? "POST" : "GET") {
  const response = await fetch("/api" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-Taskflow": "1" },
    body: data ? JSON.stringify(data) : undefined,
  });
  const value = await response.json();
  if (!response.ok)
    throw Object.assign(Error(value.error), { status: response.status });
  return value;
}
const links = [
  ["", "Overview", LayoutDashboard],
  ["mine", "My Tasks", ListChecks],
  ["projects", "Projects", Folders],
  ["notifications", "Notifications", Bell],
  ["assistant", "AI Assistant", Sparkles],
  ["profile", "Profile", UserRound],
];
function Assistant({ projects }) {
  const [scope, select] = useState(""),
    [result, show] = useState(),
    [question, ask] = useState("");
  return (
    <section>
      <h2>Search project records</h2>
      <p>
        Read-only · Try “Which tasks are overdue?” or “Find discussions about
        authentication”.
      </p>
      <Form
        label="Search"
        save={async ({ query }) => {
          show(null);
          ask(query);
          show({
            ...(await api("/ai", { query, projectId: scope || undefined })),
            scope,
          });
        }}
      >
        <Select
          label="Project scope"
          value={scope}
          change={(x) => {
            show(null);
            select(x);
          }}
          empty="All active projects"
          items={Object.fromEntries(projects.map((p) => [p.id, p.name]))}
        />
        <input
          name="query"
          required
          maxLength="300"
          aria-label="Question"
          placeholder="Ask about your projects"
        />
      </Form>
      {result && (
        <>
          <h3>{question}</h3>
          <p>
            {projects.find((p) => p.id === result.scope)?.name ||
              "All active projects"}
          </p>
          <small>
            {result.mode} · {result.elapsed} ms
          </small>
          {result.answer && <blockquote>“{result.answer.answer}”</blockquote>}
          {result.mode === "Database" && result.total > 0 && (
            <p>
              {result.total} matching {result.total === 1 ? "task" : "tasks"} ·{" "}
              {result.done} done (
              {Math.round((100 * result.done) / result.total)}%)
            </p>
          )}
          {!result.results.length && <p>No matching records.</p>}
          {result.results.map((t) => {
            const url = "/projects/" + t.projectId + "/" + t.id;
            return (
              <article key={t.id}>
                <Link to={url}>
                  <b>
                    {result.answer?.sourceId === t.id ? "Source · " : ""}
                    {t.title}
                  </b>{" "}
                  · {t.project}
                </Link>
                <p>
                  {statuses[t.status]} · {t.priority} · {t.due || "No deadline"}{" "}
                  · {t.assignee || "Unassigned"}
                </p>
                {t.comments.map((c) => (
                  <p key={c.id}>
                    <Link to={url + "#" + c.id}>
                      {result.answer?.sourceId === c.id ? "Source · " : ""}
                      {c.body}
                    </Link>
                  </p>
                ))}
              </article>
            );
          })}
        </>
      )}
    </section>
  );
}
function App() {
  const [user, setUser] = useState(),
    [data, set] = useState(),
    [error, warn] = useState(""),
    [adding, add] = useState(false),
    [status, filter] = useState(""),
    [online, live] = useState(false);
  const seq = useRef(0),
    navigate = useNavigate(),
    [, page, pid, tid] = useLocation().pathname.split("/");
  async function refresh() {
    const version = ++seq.current;
    try {
      const [projects, alerts, invites] = await Promise.all(
        ["/projects", "/notifications", "/invitations"].map((path) =>
          api(path),
        ),
      );
      if (version === seq.current) set({ projects, alerts, invites });
    } catch (e) {
      if (e.status === 401) {
        setUser(null);
        set(null);
      } else warn(e.message);
    }
  }
  useEffect(() => {
    api("/session")
      .then(setUser)
      .catch((e) => {
        if (e.status !== 401) warn(e.message);
        setUser(null);
      });
  }, []);
  useEffect(() => {
    if (!user) return;
    refresh();
    const socket = io({ transports: ["websocket"] });
    socket.on("ready", () => {
      live(true);
      refresh();
    });
    socket.on("board", refresh);
    socket.on("inbox", refresh);
    socket.on("disconnect", () => {
      live(false);
      refresh();
    });
    const interval = setInterval(() => {
      if (!socket.connected) refresh();
    }, 10000);
    return () => {
      clearInterval(interval);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [user]);
  async function run(...args) {
    try {
      const value = await api(...args);
      await refresh();
      return value;
    } catch (e) {
      warn(e.message);
      await refresh();
      throw e;
    }
  }
  if (user === null)
    return (
      <Auth
        login={async (...args) => {
          setUser(await api(...args));
          warn("");
        }}
      />
    );
  if (!data || !user) return <p>{error || "Loading workspace…"}</p>;
  const { projects, alerts, invites } = data,
    unread = alerts.filter((n) => !n.read).length;
  const current = projects.find((p) => p.id === pid),
    mine = projects.flatMap((p) =>
      p.tasks.filter((t) => t.assigneeId === user.id).map((t) => ({ t, p })),
    );
  const stats = {
    "Active projects": projects.length,
    "Assigned to me": mine.length,
    ...Object.fromEntries(
      Object.entries(statuses).map(([k, v]) => [
        v,
        mine.filter(({ t }) => t.status === k).length,
      ]),
    ),
    Overdue: mine.filter(({ t }) => t.overdue).length,
  };
  const title = links.find(([k]) => k === page)?.[1] || "Page unavailable";
  return (
    <div className="layout">
      <aside>
        <Logo />
        <nav>
          {links.map(([key, text, Icon]) => (
            <NavLink key={key} to={"/" + key}>
              <Icon />
              {text}
              {key === "notifications" && !!unread && <b>{unread}</b>}
            </NavLink>
          ))}
        </nav>
        <button
          onClick={async () => {
            await api("/logout", {});
            setUser(null);
            set(null);
            navigate("/");
          }}
        >
          <LogOut />
          Sign out
        </button>
      </aside>
      <main>
        <header>
          <span>{online ? "● Live" : "REST mode"}</span>
          <Link to="/profile">
            <Avatar name={user.name} />
            {user.name}
          </Link>
        </header>
        <div className="content">
          {error && (
            <button role="alert" onClick={() => warn("")}>
              {error} ×
            </button>
          )}
          {!pid && (
            <div className="row">
              <h1>{title}</h1>
              {["", "projects"].includes(page) && (
                <button className="primary" onClick={() => add(true)}>
                  + New project
                </button>
              )}
            </div>
          )}
          {!page && (
            <>
              <p>Active projects and your assigned work</p>
              <div className="stats">
                {Object.entries(stats).map(([k, v]) => (
                  <div key={k}>
                    <small>{k}</small>
                    <h2>{v}</h2>
                  </div>
                ))}
              </div>
            </>
          )}
          {(!page || (page === "projects" && !pid)) && (
            <div className={page ? "" : "split"}>
              <section>
                <h2>Active projects</h2>
                {!projects.length && (
                  <p>
                    Create a project or accept an invitation to get started.
                  </p>
                )}
                {projects.map((p) => (
                  <Link className="line" key={p.id} to={"/projects/" + p.id}>
                    <b>{p.name}</b>
                    <small>
                      {p.progress === null
                        ? "No tasks"
                        : p.progress + "% complete"}
                    </small>
                    <ChevronRight />
                  </Link>
                ))}
              </section>
              {!page && (
                <section>
                  <h2>Recent activity</h2>
                  <History
                    items={projects
                      .flatMap((p) =>
                        p.activity.map((a) => ({
                          ...a,
                          message: p.name + " · " + a.message,
                        })),
                      )
                      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                      .slice(0, 8)}
                  />
                </section>
              )}
            </div>
          )}
          {page === "projects" &&
            pid &&
            (current ? (
              <Board key={pid} {...{ p: current, tid, user, run, api }} />
            ) : (
              <p>Project unavailable</p>
            ))}
          {page === "mine" && (
            <>
              <Select
                label="Status filter"
                items={statuses}
                empty="All statuses"
                value={status}
                change={filter}
              />
              <div className="grid">
                {mine
                  .filter(({ t }) => !status || status === t.status)
                  .map(({ t, p }) => (
                    <Card key={t.id} t={t} p={p} />
                  ))}
              </div>
              {!mine.some(({ t }) => !status || t.status === status) && (
                <p>No matching assignments.</p>
              )}
            </>
          )}
          {page === "profile" && (
            <section>
              <Form save={async (d) => setUser(await api("/me", d, "PATCH"))}>
                <Profile user={user} />
              </Form>
            </section>
          )}
          {page === "assistant" && (
            <Assistant key={JSON.stringify(projects)} projects={projects} />
          )}
          {page === "notifications" && (
            <section>
              {invites.map((i) => (
                <div className="line" key={i.id}>
                  {i.project.name}
                  {[true, false].map((accept) => (
                    <button
                      key={String(accept)}
                      onClick={() => run("/invitations/" + i.id, { accept })}
                    >
                      {accept ? "Accept" : "Decline"}
                    </button>
                  ))}
                </div>
              ))}
              <button
                disabled={!unread}
                onClick={() => run("/notifications/all", {}, "PATCH")}
              >
                Mark all as read ({unread})
              </button>
              {!alerts.length && <p>No notifications yet.</p>}
              {alerts.map((n) => (
                <article key={n.id}>
                  {projects.some((p) => p.id === n.projectId) ? (
                    <Link
                      to={
                        "/projects/" +
                        n.projectId +
                        (n.taskId ? "/" + n.taskId : "")
                      }
                    >
                      {n.message}
                    </Link>
                  ) : (
                    n.message
                  )}
                  <p>
                    <small>{stamp(n.createdAt)}</small>
                  </p>
                  {!n.read && (
                    <button
                      onClick={() => run("/notifications/" + n.id, {}, "PATCH")}
                    >
                      Mark as read
                    </button>
                  )}
                </article>
              ))}
            </section>
          )}
          {adding && (
            <Modal title="New project" close={() => add(false)}>
              <ProjectForm
                save={async (d) => {
                  const p = await run("/projects", d);
                  add(false);
                  navigate("/projects/" + p.id);
                }}
              />
            </Modal>
          )}
        </div>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
