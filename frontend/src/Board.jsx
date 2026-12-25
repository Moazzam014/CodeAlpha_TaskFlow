import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Form,
  Modal,
  Card,
  Select,
  priorities,
  statuses,
  stamp,
  Avatar,
} from "./ui";
export function ProjectForm({ p, save }) {
  return (
    <Form save={save} label={p ? "Save changes" : "Create project"}>
      <label>
        Project name
        <input required name="name" maxLength="90" defaultValue={p?.name} />
      </label>
      <label>
        Description
        <textarea
          name="description"
          maxLength="3000"
          defaultValue={p?.description}
        />
      </label>
    </Form>
  );
}
export function History({ items }) {
  return items.length ? (
    items.map((a) => (
      <p key={a.id}>
        {a.message}
        <br />
        <small>{stamp(a.createdAt)}</small>
      </p>
    ))
  ) : (
    <p>No activity yet.</p>
  );
}
export default function Board({ p, tid, user, run, api }) {
  const [tab, set] = useState("Board"),
    [adding, add] = useState(false),
    [users, found] = useState([]),
    [query, search] = useState(""),
    [who, assign] = useState(""),
    [level, priority] = useState(""),
    [late, over] = useState(false);
  const navigate = useNavigate(),
    hash = useLocation().hash;
  const owner = p.ownerId === user.id,
    base = "/projects/" + p.id,
    path = base + "/tasks",
    t = p.tasks.find((x) => x.id === tid);
  const names = Object.fromEntries(
    p.members.map((m) => [
      m.userId,
      m.user.name + " (@" + m.user.username + ")",
    ]),
  );
  const levels = Object.fromEntries(priorities.map((x) => [x, x]));
  function close() {
    add(false);
    navigate(base);
  }
  const filtered = p.tasks.filter(
    (x) =>
      (!level || x.priority === level) &&
      (!who || x.assigneeId === who) &&
      (!late || x.overdue) &&
      (x.title + " " + x.description)
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <>
      <div className="row">
        <h1>{p.name}</h1>
        <button className="primary" onClick={() => add(true)}>
          + New task
        </button>
      </div>
      <p>{p.description}</p>
      <div className="meta">
        {p.members.length} members · {p.tasks.length}{" "}
        {p.tasks.length === 1 ? "task" : "tasks"} ·{" "}
        {p.progress === null ? "No progress yet" : p.progress + "% complete"}
      </div>
      <div className="tabs">
        {["Board", "Members", "Activity", "Details"].map((x) => (
          <button
            className={tab === x ? "active" : ""}
            key={x}
            onClick={() => set(x)}
          >
            {x}
          </button>
        ))}
      </div>
      {tab === "Board" && (
        <>
          <div className="filters">
            <input
              aria-label="Search tasks"
              placeholder="Search tasks"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <Select
              label="Priority filter"
              items={levels}
              value={level}
              change={priority}
              empty="All priorities"
            />
            <Select
              label="Assignee filter"
              value={who}
              items={names}
              change={assign}
              empty="All members"
            />
            <label>
              <input
                type="checkbox"
                checked={late}
                onChange={() => over(!late)}
              />{" "}
              Overdue
            </label>
          </div>
          <div className="board">
            {Object.entries(statuses).map(([key, title]) => {
              const list = filtered.filter((x) => x.status === key);
              return (
                <div
                  className="column"
                  key={key}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const target = p.tasks.find(
                      (x) =>
                        x.id === e.dataTransfer.getData("application/taskflow"),
                    );
                    if (target && target.status !== key)
                      run(
                        path + "/" + target.id,
                        { status: key },
                        "PATCH",
                      ).catch(() => {});
                  }}
                >
                  <h3>
                    <i />
                    {title} <small>{list.length}</small>
                  </h3>
                  {list.map((x) => (
                    <Card p={p} t={x} key={x.id} />
                  ))}
                  {!list.length && <small>No tasks here</small>}
                </div>
              );
            })}
          </div>
        </>
      )}
      {tab === "Members" && (
        <section>
          <h2>Members</h2>
          {p.members.map((m) => (
            <div className="line" key={m.userId}>
              <Avatar name={m.user.name} />
              {names[m.userId]}
              {m.userId === p.ownerId
                ? " · Owner"
                : owner && (
                    <button
                      className="danger"
                      onClick={() =>
                        confirm("Remove member and unassign their tasks?") &&
                        run(base + "/members/" + m.userId, null, "DELETE")
                      }
                    >
                      Remove
                    </button>
                  )}
            </div>
          ))}
          {owner && (
            <>
              <h2>Invite a teammate</h2>
              <Form
                label="Search users"
                save={async (d) =>
                  found(await api(base + "/users?q=" + encodeURIComponent(d.q)))
                }
              >
                <input
                  name="q"
                  required
                  aria-label="Find username"
                  placeholder="Registered username"
                />
              </Form>
              {users?.map((u) => (
                <div className="line" key={u.id}>
                  @{u.username}
                  <button
                    onClick={async () => {
                      await run(base + "/invitations", { userId: u.id });
                      found(null);
                    }}
                  >
                    Invite
                  </button>
                </div>
              ))}
              {users?.length === 0 && (
                <small>Search for a registered user. No matches to show.</small>
              )}
              <h3>Pending invitations</h3>
              {p.invitations.map((i) => (
                <div className="line" key={i.id}>
                  @{i.user.username}
                  <button
                    onClick={() =>
                      run(base + "/invitations/" + i.id, null, "DELETE")
                    }
                  >
                    Cancel invitation
                  </button>
                </div>
              ))}
            </>
          )}
        </section>
      )}
      {tab === "Activity" && (
        <section>
          <History items={p.activity} />
        </section>
      )}
      {tab === "Details" && (
        <section>
          <p>
            Created {stamp(p.createdAt)} by {names[p.ownerId]}
          </p>
          {owner && (
            <>
              <ProjectForm p={p} save={(d) => run(base, d, "PATCH")} />
              <button
                className="danger"
                onClick={async () => {
                  if (confirm("Archive permanently and hide from everyone?")) {
                    await run(base + "/archive", {});
                    navigate("/projects");
                  }
                }}
              >
                Archive project
              </button>
            </>
          )}
        </section>
      )}
      {(adding || tid) && (
        <Modal
          title={t ? "Task details" : tid ? "Task unavailable" : "New task"}
          close={close}
        >
          {(t || adding) && (
            <>
              <Form
                key={t?.updatedAt}
                label={t ? "Save changes" : "Create task"}
                save={async (d) => {
                  await run(
                    t ? path + "/" + tid : path,
                    {
                      ...d,
                      due: d.due || null,
                      assigneeId: d.assigneeId || null,
                    },
                    t ? "PATCH" : "POST",
                  );
                  close();
                }}
              >
                <label>
                  Title
                  <input
                    name="title"
                    required
                    maxLength="140"
                    defaultValue={t?.title}
                  />
                </label>
                <label>
                  Description
                  <textarea
                    name="description"
                    maxLength="3000"
                    defaultValue={t?.description}
                  />
                </label>
                <div className="pair">
                  <label>
                    Status
                    <Select
                      name="status"
                      label="Status"
                      items={statuses}
                      value={t?.status}
                    />
                  </label>
                  <label>
                    Priority
                    <Select
                      name="priority"
                      label="Priority"
                      items={levels}
                      value={t?.priority || "Medium"}
                    />
                  </label>
                  <label>
                    Assignee
                    <Select
                      name="assigneeId"
                      label="Assignee"
                      items={names}
                      empty="Unassigned"
                      value={t?.assigneeId || ""}
                    />
                  </label>
                  <label>
                    Due date (UTC)
                    <input type="date" name="due" defaultValue={t?.due || ""} />
                  </label>
                </div>
              </Form>
              {t && (
                <>
                  <small>
                    Created by {t.creator.name} · {stamp(t.createdAt)}
                  </small>
                  <h3>Discussion ({t.comments.length})</h3>
                  {t.comments.map((c) => (
                    <article
                      key={c.id}
                      id={c.id}
                      ref={(el) => {
                        if (el && hash === "#" + c.id)
                          setTimeout(() => el.scrollIntoView(), 50);
                      }}
                    >
                      <b>{c.user.name}</b> <small>{stamp(c.createdAt)}</small>
                      <p>{c.body}</p>
                      {c.userId === user.id && (
                        <button
                          onClick={() =>
                            run(
                              path + "/" + tid + "/comments/" + c.id,
                              null,
                              "DELETE",
                            )
                          }
                        >
                          Delete comment
                        </button>
                      )}
                    </article>
                  ))}
                  <Form
                    label="Add comment"
                    save={(d) => run(path + "/" + tid + "/comments", d)}
                  >
                    <textarea
                      aria-label="Comment"
                      name="body"
                      required
                      maxLength="1500"
                    />
                  </Form>
                  {owner && (
                    <button
                      className="danger"
                      onClick={async () => {
                        if (confirm("Delete task and comments?")) {
                          await run(path + "/" + tid, null, "DELETE");
                          close();
                        }
                      }}
                    >
                      Delete task
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </Modal>
      )}
    </>
  );
}
