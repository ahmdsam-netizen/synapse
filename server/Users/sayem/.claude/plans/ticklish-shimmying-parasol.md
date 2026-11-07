# Plan: First Commit of `date-and-innovate` Branch Work

## Context

The user asked to make the "first commit" of the accumulated work on the `date-and-innovate` branch. The working tree contains a large, coherent feature set (3215 insertions / 1874 deletions across 47 tracked files plus 7 new untracked files) that restructures the platform around three concepts:

1. **Communities** (permanent, global, 1000-member) replacing the old temporary-group model — deletion now requires multi-admin majority voting via `community_deletion_proposals` / `community_deletion_votes` tables.
2. **Drops + Sparks** — a tweet-like `#drop` feed (`/drop`, replacing `/explore` and `/communities`) where "sparking" (up-vote) a drop creates a notification for the author; the author can agree/dismiss, which auto-creates/joins a **SparkRoom** (a `groups` row with `isCommunity=false`).
3. **Direct creation disabled** — `groups.create`, `communities.join`, and SparkRoom invites are now forbidden server-side; membership flows only through drop sparks or community posting join-requests/admin invites.

## Verification Already Completed (read-only checks)

- `client/npm run typecheck` → clean
- `client/npm run build` (`tsc -b && vite build`) → built successfully
- `server/npm run typecheck` → clean
- `server/npm run build` (`tsc`) → built successfully
- `server/npx prisma validate` → schema valid
- `server/npm run migrate` → all 11 migrations already applied (009–011 cover drop groups, notifications, deletion proposals, group_messages sync)
- `git ls-files | grep -E '\.env|\.key|\.pem'` → only `.env.example` files tracked; no secrets staged
- Grepped for dangling references to removed APIs/symbols (`communitiesApi.list`, `listHandler` for communities, `CommunitiesPage`, `ExplorePage`, `CreateGroupModal`, `CreateGroupOnlyModal`, `formatTimeRemaining`, `sender_id`) → none remain in `client/src`, `server/src`, `gateway/src`

## What the Commit Should Include

**Tracked, modified/deleted (all already in working tree):**
- `README.md`, `client/src/App.tsx`, `client/src/types/index.ts`
- All changed pages: `HomePage`, `BoardPage`, `ConnectionsPage`, `ProfilePage`, `RequestsPage`, `PrivacyPolicyPage`, `TermsAndConditionsPage`
- Deleted: `client/src/pages/CommunitiesPage.tsx`, `client/src/components/board/CreateGroupModal.tsx`, `client/src/components/board/CreateGroupOnlyModal.tsx`
- All changed components, api clients, and server modules (drops, communities, groups, boards, notifications)
- `server/prisma/schema.prisma`, `server/scripts/seed-sayem.ts`, `gateway/src/index.ts`

**New untracked files to add:**
- `client/src/components/communities/InviteMemberModal.tsx`
- `client/src/components/drops/NameSparkRoomModal.tsx`
- `client/src/pages/DropPage.tsx`
- `server/src/db/migrations/009_add_drop_groups_and_notifications.sql`
- `server/src/db/migrations/010_community_deletion_proposals.sql`
- `server/src/db/migrations/011_sync_group_messages_user_id.sql`
- `server/src/modules/notifications/` (`notifications.controller.ts`, `notifications.routes.ts`)

## What Must NOT Be Committed

- `.env` files in `server/`, `gateway/`, `job-service/`, `recommendation-service/` — covered by root `.gitignore` (`.env`, `*.env`), but `git status` should be audited before staging to confirm none are accidentally staged.
- `dist/`, `node_modules/`, `*.tsbuildinfo` — gitignored.
- `client/tsconfig.tsbuildinfo` is currently modified; it is gitignored so it will not be staged by `git add -A` of tracked paths — but it should be excluded explicitly if staging by path.

## Recommended Execution

1. Audit `git status` to confirm no `.env`/secret files appear in the staged set.
2. Stage explicitly by path (not `git add -A` across the whole tree) to avoid pulling in build artifacts: stage the 47 modified/deleted tracked files plus the 7 new files listed above.
3. Create the commit with a message summarizing the Communities / Drops-Sparks / SparkRoom restructuring.
4. Do **not** push unless the user asks.

## Out-of-Scope / Not Verified

- **Login for the seeded demo account fails** (`sayem@nitsri.ac.in` / `Password123` → `UNAUTHORIZED`) even though the user row and `password_hash` exist in the DB. This is pre-existing and unrelated to the diff (no auth code changed in this workset); it should be investigated separately, not blocked on this commit.
- Runtime end-to-end testing of the new spark/agreement and deletion-voting flows against a live DB was not performed.