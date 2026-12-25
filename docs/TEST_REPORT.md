# Local verification · 25 December 2026

Windows, Node 24.22.0, npm 11.19.1, Prisma CLI and Client 6.19.3, installed Edge and local Ollama. All functional verification used disposable SQLite files. Normal database inspection found one migration and zero rows in all ten application tables.

| Command | Observed result |
|---|---|
| npm.cmd ci | Installed dependencies, npm reported zero vulnerabilities. ESLint 9 deprecation warning. |
| npm.cmd run init / npm.cmd run db | Client generated, initial migration applied, rerun had no pending migrations |
| npm.cmd run index | Completed on empty normal database |
| npm.cmd run lint | Passed |
| npm.cmd test | 16 passed, 0 failed, one Vitest file |
| npm.cmd run build | Passed. Vite issued nonfatal dependency directives warnings |
| npm.cmd run browser | One integrated three-account Playwright scenario passed |
| npm.cmd run live | One integrated real-model scenario passed |
| npm.cmd run dev | Frontend 200, proxied session 200 with null, unauthenticated API me 401 |

## Collaboration

Supertest exercised registration, duplicate accounts, login failures, sessions, CSRF, invitations, owner restrictions, task updates, overdue and completion logic, comments and archive. Real WebSocket clients tested rejected anonymous and foreign-origin handshakes, reconnect, room events, private alerts, unrelated users, removal and logout. A first listener timing failure was corrected by awaiting both rejected connections concurrently.

Edge registered an owner, member and outsider. It exercised project creation, username search, invitation acceptance, assignment notifications, My Tasks filters, a structured assistant query, status selection, comments, drag-and-drop, board filters and removal. The owner saw progress and discussion changes without a reload. The unrelated user saw an unavailable project. Removed access returned 404 for project and scoped AI requests. Desktop and 390 × 844 mobile width were exercised, including an overflow assertion. No unexpected console or request failures were recorded. This is a workflow check, not exhaustive visual, accessibility or penetration testing.

## Retrieval and grounding

Vitest checks malformed output and invented citations directly and uses an unreachable endpoint for offline behavior. It does not simulate a successful model. The live command used nomic-embed-text and qwen2.5:3b. The final sample indexed two test tasks in 214 ms with 768 values per vector. A priority-only change preserved the index timestamp.

- “automobile maintenance” retrieved “Repair vehicle” with no exact query terms in 2,537 ms. The model did not provide a validated answer, so the app showed retrieved records.
- “Find discussions about brakes” returned “The mechanic approved new brakes.” with the original comment ID in 2,757 ms.
- The structured overdue result was one task due 2020-04-01. The scenario checked another project's distinctive phrase, forbidden explicit scope, adversarial input, deleted comments, edited text, member removal, task deletion and offline fallback followed by recovery.

The measurements are individual observations, not benchmarks. Earlier model runs sometimes rejected a citation. The final implementation uses constrained sentence choices and short labels mapped back to stable database IDs. Ranking and model relevance remain approximate. No external services were published.
