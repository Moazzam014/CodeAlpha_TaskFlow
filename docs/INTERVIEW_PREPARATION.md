# Interview preparation

1. **Why SQLite?** It persists relational data in one local file and needs no separate database service. Concurrent writes are limited.
2. **Why Prisma?** The schema describes relations and the generated client provides consistent queries. Migrations version structural changes.
3. **How are passwords protected?** bcryptjs hashes them at cost 12. Inputs exceeding bcrypt's 72-byte limit are rejected.
4. **How does login persist?** A random HTTP-only cookie maps through HMAC to a seven-day session row.
5. **How is CSRF reduced?** Strict SameSite cookies, an exact Origin check and a custom header guard mutations.
6. **How do roles work?** A project has one owner ID. Other authorized users are members through a composite join key.
7. **Why use a transaction?** A failed assignment or alert must roll back related edits. Broadcasts happen after commit.
8. **How do you prevent duplicate invites?** A project and recipient form a unique pair. Responding consumes the row.
9. **Can someone guess a task ID?** The server checks membership and searches for the task within that project.
10. **How does progress work?** Completed tasks divided by all project tasks, rounded to a percentage. Empty projects have no percentage.
11. **What happens after reconnect?** The server recreates rooms from current memberships and the browser reloads authoritative data.
12. **How is removal handled?** The transaction clears assignments and alerts. Room eviction and a private refresh follow.
13. **What is cosine similarity?** The dot product divided by the vector lengths measures directional similarity. Keyword overlap complements it.
14. **Why separate facts from RAG?** A limited candidate set cannot count the whole workload. Structured filters operate on every authorized task.
15. **What can the model get wrong?** It can choose an irrelevant sentence. Validation checks attribution and exact text, while users can inspect sources. Unverified output falls back to records.
