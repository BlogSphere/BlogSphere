# BlogSphere — Content Moderation & Restriction Box

Local, offline content moderation for blogs and comments — **no API keys, no external services, no Python**.

## What it uses
- **`chat-moderation`** (Detoxify unbiased + GoEmotions ONNX, CPU-only, Node 22+) — computes toxicity scores across 7 categories (`toxicity`, `severe_toxicity`, `insult`, `threat`, `identity_attack`, `obscene`, `sexual_explicit`).
- **`sentiment-node`** (offline ONNX, English) — attaches `sentiment` (`positive` | `negative` | `neutral` | `unknown`) and `sentimentConfidence` as metadata. **Never blocks submissions.**

> Models download/initialize locally on first inference and run offline on CPU.

---

## How the restriction box works

Configured via environment variables (defaults live in `src/server/services/contentGuard.js`):

```env
MODERATION_HIDE_THRESHOLD=0.85
MODERATION_FLAG_THRESHOLD=0.60
# Optional: "q8" (default, ~56 MB Detoxify model) or "fp32" (~466 MB)
MODERATION_PRECISION=q8
```

| Max toxicity score | Action | Result |
|---|---|---|
| `< 0.60` (`FLAG`) | `allow` | Saved with `moderationStatus: "approved"` and shown publicly. |
| `0.60 – 0.84` | `flag` | Saved with `moderationStatus: "review"` for admin review. |
| `>= 0.85` (`HIDE`) | `hide` | Rejected with HTTP `422` and `{ error, flaggedCategories }`. |
| Moderation error | fail-open | Saved with `moderationStatus: "review"` so user content is never lost. |

- Lower `MODERATION_HIDE_THRESHOLD` (e.g. `0.75`) for stricter blocking.
- Raise `MODERATION_FLAG_THRESHOLD` (e.g. `0.70`) to send fewer borderline posts to the admin review queue.
- Negative-but-clean comments are **always allowed** — only toxicity drives allow/flag/hide.

---

## Public filtering & Admin review endpoints

- Public blog/comment reads (`GET /api/blogs`, `GET /api/blogs/:slug`, `GET /api/blogs/trending`, `GET /api/blogs/most-viewed`, `GET /api/blogs/:id/comments`, `GET /api/comments/:blogId`, keyword search) exclude `moderationStatus: "hidden"`.
- Authenticated admins (`role: "admin"`) can still view hidden items and manage flagged items:
  - **`GET /api/admin/moderation/queue`** — lists all blogs and comments with `moderationStatus: "review"`, sorted by `toxicityScores.toxicity` descending.
  - **`PATCH /api/admin/moderation/:type/:id`** — body `{ "moderationStatus": "approved" | "hidden" }` (`:type` is `blog` or `comment`). Keeps `Blog.commentCount` synced with visible comments.

---

## Backfilling existing content

```powershell
# Preview how many docs would be processed
node scripts/backfillModeration.js --dry-run

# Analyze and update existing blogs and comments (logs every 50 docs)
npm run backfill:moderation
```
