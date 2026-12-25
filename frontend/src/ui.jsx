import React, { useEffect, useRef, useState } from "react";
import { Layers, X, CalendarDays, MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";
export const statuses = {
    TODO: "To Do",
    PROGRESS: "In Progress",
    REVIEW: "In Review",
    DONE: "Done",
  },
  priorities = ["Low", "Medium", "High", "Urgent"];
export const stamp = (d) => new Date(d).toLocaleString();
export function Logo() {
  return (
    <strong className="logo">
      <Layers />
      TaskFlow
    </strong>
  );
}
export function Avatar({ name }) {
  return (
    <b className="avatar">
      {name
        .split(" ")
        .slice(0, 2)
        .map((x) => x[0])
        .join("")
        .toUpperCase()}
    </b>
  );
}
export function Form({ save, children, label = "Save changes" }) {
  const [busy, set] = useState(false),
    [error, warn] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        set(true);
        warn("");
        try {
          await save(Object.fromEntries(new FormData(form)));
          if (!form.querySelector("[name=query]")) form.reset();
        } catch (err) {
          warn(err.message);
        } finally {
          set(false);
        }
      }}
    >
      {children}
      {error && <small role="alert">{error}</small>}
      <button className="primary" disabled={busy}>
        {busy ? "Working…" : label}
      </button>
    </form>
  );
}
export function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Profile({ user = {} }) {
  return (
    <>
      <label>
        Full name
        <input required name="name" maxLength="60" defaultValue={user.name} />
      </label>
      <label>
        Username
        <input
          required
          name="username"
          pattern="[A-Za-z0-9_]{3,30}"
          defaultValue={user.username}
          placeholder="3–30 letters, digits or underscores"
        />
      </label>
    </>
  );
}
export function Auth({ login }) {
  const [create, toggle] = useState(false);
  return (
    <div className="auth">
      <section>
        <Logo />
        <h1>{create ? "Create your account" : "Welcome back"}</h1>
        <p>
          {create
            ? "Set up your TaskFlow profile."
            : "Sign in to your workspace."}
        </p>
        <Form
          key={String(create)}
          save={(data) => login(create ? "/register" : "/login", data)}
          label={create ? "Create account" : "Sign in"}
        >
          {create && <Profile />}
          <label>
            Email
            <input required type="email" name="email" autoComplete="email" />
          </label>
          <label>
            Password
            <input
              required
              type="password"
              name="password"
              minLength="8"
              autoComplete={create ? "new-password" : "current-password"}
              placeholder="At least 8 characters"
            />
          </label>
        </Form>
        <button className="plain" onClick={() => toggle(!create)}>
          {create ? "Already registered? Sign in" : "Create an account"}
        </button>
      </section>
    </div>
  );
}
export function Select({ name, value, items, label, change, empty }) {
  return (
    <select
      aria-label={label}
      name={name}
      {...(change
        ? { value, onChange: (e) => change(e.target.value) }
        : { defaultValue: value })}
    >
      {empty && <option value="">{empty}</option>}
      {Object.entries(items).map(([k, v]) => (
        <option value={k} key={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
export function Card({ t, p }) {
  const assigned = p.members.find((m) => m.userId === t.assigneeId)?.user;
  return (
    <Link
      draggable
      onDragStart={(e) => e.dataTransfer.setData("application/taskflow", t.id)}
      className="card"
      to={"/projects/" + p.id + "/" + t.id}
    >
      <div className="row">
        <span className={"tag " + t.priority}>{t.priority}</span>
        <small>{statuses[t.status]}</small>
      </div>
      <h3>{t.title}</h3>
      <small>{p.name}</small>
      <div className="meta">
        <CalendarDays />
        <span className={t.overdue ? "danger" : ""}>
          {t.due || "No deadline"}
        </span>
        <MessageSquare />
        {t.comments.length}
      </div>
      <div className="meta">
        {assigned && <Avatar name={assigned.name} />}
        {assigned?.name || "Unassigned"}
      </div>
    </Link>
  );
}
