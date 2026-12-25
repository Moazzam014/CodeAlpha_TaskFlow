# Access rules

| Action | Owner | Member | Other registered user |
|---|---|---|---|
| Create own project | Yes | Yes | Yes |
| View this board, discussions, activity and roster | Yes | Yes | No |
| Edit details, archive, search usernames, invite, cancel or remove | Yes | No | No |
| Create, edit, move, assign or clear tasks | Yes | Yes | No |
| Delete tasks | Yes | No | No |
| Add comments and delete own comments | Yes | Yes | No |
| Ask about this project's data or receive board updates | Yes | Yes | No |

The creator is the sole owner and also has a membership row. The owner cannot be removed. Invitations are unique per project and recipient. Only the invited account sees its invitation and can accept or decline. Acceptance creates membership. Acceptance, decline and cancellation consume the pending row. Owners see pending recipients.

Removal unassigns tasks and clears that user's project notifications in the membership transaction. Historical contributions retain attribution. After commit the server removes the user's sockets from the room and signals a private refresh. Authorization is checked on subsequent reads and again after semantic inference. Already viewed information cannot be recalled.

Archiving hides the project from all active reads, writes, rooms and AI queries. Notifications and invitations are cleared. Stored history remains in SQLite. Task deletion cascades through comments, embeddings and linked notifications. Activity records persist. Deadlines are inclusive UTC dates. Completed tasks are never overdue.
