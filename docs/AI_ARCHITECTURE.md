# Local project intelligence

```mermaid
flowchart TD
  A[Authenticated query] --> B[Active membership and scope in Prisma]
  B --> C[Deterministic task filters]
  C --> D[Counts and factual cards]
  C --> E[Keywords and cosine ranking]
  F[Committed task or comment changes] --> G[Invalidate combined vector]
  G --> H[Local nomic-embed-text]
  H --> I[(SQLite TaskEmbedding)]
  I --> E
  E --> J[Bounded authorized sentences]
  J --> K[Local Qwen extract selection]
  K --> L[Check schema, sentence, source and access]
  L --> M[Extract and linked records]
  E --> N[Fallback records]
```

The server uses the current session and a Prisma membership relation filter before reading tasks. An inaccessible explicit project returns 404. All-project queries only consider visible projects. Rule-based filters interpret common status, date, priority, @username and personal workload phrases. Counts use the full filtered set before ranking. Completion is done divided by total. Structured questions never require Ollama.

Each task and its newest comments share a search document of up to 4,000 characters. Account data is excluded. Simple patterns mask email addresses, labeled credentials and long identifiers. Avoid entering secrets in task text. A hash, model name, dimension, JSON vector and timestamp accompany each task key. Changes invalidate the row transactionally. Indexing runs after a delay and checks content again before storing. The index command repairs missing entries after downtime. Deletion cascades. Archived projects are excluded.

A query vector and keyword overlap rank accessible candidates. Vector-only matches require cosine similarity of at least 0.54. Incompatible or stale vectors cannot contribute similarity. TOP_K defaults to five, capped at eight. Ranking is approximate and combined documents may omit older comments.

Qwen receives up to ten 500-character excerpts, with request-local labels mapped to database IDs. A separate system message treats records as data. Common injection patterns are excluded from generation. No tools, SQL, credentials or write permissions are given to the model. Zod and exact sentence comparison enforce extractive answers. Insufficient evidence, invalid output or a missing citation yields records without an answer. Extracts reflect what people wrote and may be inaccurate. React renders plain text. The server checks the authorized snapshot again after generation.

One local call runs at once. Busy or unavailable inference falls back to records or keyword matching. Model calls time out after 60 seconds each. Chat uses a 4,096-token window and up to 220 output tokens. Searches accept up to 300 characters and eight requests per minute per IP. Conversations are not stored.
