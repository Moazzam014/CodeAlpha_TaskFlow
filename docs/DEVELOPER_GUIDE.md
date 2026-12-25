# Following a request

1. Start in dev.js. Vite serves React and proxies requests to Express on loopback. frontend/src/main.jsx reads the URL, loads the current account and refreshes workspace data. Board.jsx contains filters, roster and task dialogs. ui.jsx shares forms, cards and avatars.
2. In backend/src/server.js a registration normalizes username and email. bcrypt hashes the password. A random seven-day cookie identifies a server session by a keyed digest. JavaScript cannot read the cookie. Mutations require the configured Origin and a custom header. No cross-origin permission is granted.
3. Read backend/prisma/schema.prisma beside the migration. A User can own many projects. ProjectMember joins users and projects with a composite key. Each task belongs to one project and references its creator and optional assignee. Comments belong to tasks. Each task has at most one combined embedding.
4. Follow a PATCH to /api/projects/{project}/tasks/{task}. The write handler checks active membership, locates the task inside that project and checks a proposed assignee against the roster. A transaction groups the update, completion time, embedding invalidation, activity and alerts. An exception rolls back the group.
5. Socket.IO reads the same cookie. Server-selected project rooms receive a board event and user rooms get inbox events. These contain no record data. React refetches through the API, including after reconnect. A sequence number discards late responses. With sockets down the UI polls every ten seconds.
6. backend/src/ai.js prepares text, asks Ollama for arrays of numbers representing meaning and compares vector directions. Read the AI guide for grounding. The assistant has no write tools.
7. backend/tests/fixture.js creates a temporary database using the committed migration before loading the server. core.test.js exercises a shared collaboration lifecycle in order. browser.js uses isolated Edge contexts. live.js requires real local models.

To change the schema, edit it, generate a reviewed migration with Prisma migrate dev against a development database, regenerate the client and run the regression suite. Never commit local data or secrets.
