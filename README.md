# TaskFlow

Moazzam Jamil Ainarkar · CodeAlpha Full Stack Development Internship · Task 3, Project Management Tool · 10 December 2026 – 10 January 2027

TaskFlow is a local collaborative workspace. Register separate users, create a group project and invite teammates by username. Assign cards, drag between four columns or use the status selector, discuss work and follow notifications. Overview reports active projects and the signed-in user's workload. My Tasks links directly to cards. The database starts empty.

## CodeAlpha Task 3

The project management assignment covers authenticated group projects, boards, task assignment and task discussions. Owners invite registered users and manage membership. Members can assign tasks to teammates, move cards through To Do, In Progress, In Review and Done, and comment on each card. The Express backend checks project access on every protected operation. Passwords are hashed with bcrypt and an HTTP-only cookie identifies the server-side session.

## Run on Windows

Use Node.js 24 and npm. From the repository root in PowerShell run the following on first setup.

```powershell
npm.cmd ci
npm.cmd run init
npm.cmd run dev
```

Open [TaskFlow](http://127.0.0.1:5175). Use this exact host for origin checks. The Vite server proxies API and Socket.IO traffic to 127.0.0.1 port 4003. Use separate browser profiles for different users. Later starts only require the dev command.

Setup creates a private .env with a random session secret, generates Prisma Client and deploys migrations to backend/prisma/taskflow.db. Keep .env private. See [.env.example](.env.example) for origin, SQLite path relative to the schema, model names, local Ollama URL and retrieval limit. Set SESSION_SECRET to at least 32 random characters if configuring manually. Production cookies require HTTPS. This repository targets local development, with no hosted deployment.

## Architecture

React, React Router, Lucide and custom CSS render data returned by Express. Prisma and SQLite persist accounts, sessions, projects, invitations, membership, assignments, comments, activity, alerts and embeddings. Zod validates writes. Socket.IO delivers invalidations after commit, then clients fetch authorized records. This implements the CodeAlpha real-time bonus.

For semantic search run local Ollama on port 11434 with nomic-embed-text and qwen2.5:3b available. Use `ollama list` to check installed models. No remote inference or automatic model downloads. Try “my high priority unfinished tasks”, “which tasks are overdue?” or “find discussions about authentication”. Use @username for a named assignee. Model answers are extractive and may fall back to source cards.

The assistant filters records by current project membership before retrieval. Counts and deadlines come from the full authorized task set. For semantic questions, keyword matches and cosine similarity rank task and comment text using embeddings stored in SQLite. The server checks the selected sentence against its source and rechecks access before returning results.

## Verification

On 25 December 2026, all 16 automated tests passed, along with lint, the frontend build, a three-account Edge workflow and live Ollama checks using 768-dimensional embeddings. The [test report](docs/TEST_REPORT.md) details WebSocket delivery, membership revocation, cross-project isolation and fallback behavior.

## Commands

| Command | Purpose |
|---|---|
| npm.cmd run db | Apply committed migrations |
| npm.cmd run index | Refresh missing or outdated embeddings |
| npm.cmd run lint | ESLint |
| npm.cmd test | Vitest, Supertest, socket and fallback tests |
| npm.cmd run browser | Headless installed Edge via Playwright on ports 5178 and 4018 |
| npm.cmd run live | Actual local model verification |
| npm.cmd run build | Produce the frontend bundle in frontend/dist |

Tests use disposable databases. SQLite, single-process sockets, full workspace refreshes and in-process vector ranking suit small teams. No email delivery, password recovery or archive restoration interface. Dates roll over at midnight UTC. Review generated suggestions against original records.

## Documentation

[Developer guide](docs/DEVELOPER_GUIDE.md) · [Permissions](docs/PERMISSIONS.md) · [AI architecture](docs/AI_ARCHITECTURE.md) · [Verification](docs/TEST_REPORT.md) · [Demo](docs/DEMO_SCRIPT.md) · [Interview](docs/INTERVIEW_PREPARATION.md) · [Submission](docs/SUBMISSION_CHECKLIST.md)

Developed with AI assistance.
