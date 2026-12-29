# BlogSphere — MongoDB Atlas Vector Search Setup

This guide explains how to enable semantic search, hybrid search, and "similar blogs" using **MongoDB Atlas Vector Search** on the **same Atlas cluster** that already hosts BlogSphere (no separate vector database required).

---

## 1. Environment Variables

Copy the vector settings from [.env.example](.env.example) into your `.env`:

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/blog-sphere?retryWrites=true&w=majority

# Embedding provider: "gemini" (default, reuses GEMINI_API_KEY) or "openai"
EMBEDDING_PROVIDER=gemini
EMBEDDING_API_KEY=your_embedding_api_key_here
EMBEDDING_MODEL=gemini-embedding-001
EMBEDDING_DIMENSIONS=768
VECTOR_INDEX_NAME=blog_vector_index
```

- **Gemini (default):** Reuses `GEMINI_API_KEY` automatically if `EMBEDDING_API_KEY` is omitted. Uses **768 dimensions**.
- **OpenAI:** Set `EMBEDDING_PROVIDER=openai`, `EMBEDDING_MODEL=text-embedding-3-small`, `EMBEDDING_DIMENSIONS=1536`, and `EMBEDDING_API_KEY=<openai_key>`. Also update `"numDimensions": 1536` in [atlas/vector_index.json](atlas/vector_index.json).

---

## 2. Create the Atlas Vector Search Index

The exact index definition lives in [atlas/vector_index.json](atlas/vector_index.json).

### Option A — Atlas UI
1. Open your MongoDB Atlas project and select your cluster.
2. Go to **Atlas Search** → **Create Search Index**.
3. Choose **JSON Editor** under **Atlas Vector Search**.
4. Select database `blog-sphere` (or whatever DB is in your `MONGODB_URI`) and collection **`blogs`**.
5. Set the index name to **`blog_vector_index`** (must match `VECTOR_INDEX_NAME`).
6. Paste the `definition` object from [atlas/vector_index.json](atlas/vector_index.json):

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    },
    { "type": "filter", "path": "categories" },
    { "type": "filter", "path": "isPublished" },
    { "type": "filter", "path": "likeCount" },
    { "type": "filter", "path": "_id" }
  ]
}
```

7. Click **Next** → **Create Search Index**, and wait until the index status becomes **Active**.

### Option B — `mongosh` (`createSearchIndex`)
```javascript
use("blog-sphere");

db.blogs.createSearchIndex(
  "blog_vector_index",
  "vectorSearch",
  {
    fields: [
      {
        type: "vector",
        path: "embedding",
        numDimensions: 768,
        similarity: "cosine"
      },
      { type: "filter", path: "categories" },
      { type: "filter", path: "isPublished" },
      { type: "filter", path: "likeCount" },
      { type: "filter", path: "_id" }
    ]
  }
);
```

### Option C — Atlas CLI
```bash
atlas clusters search indexes create --clusterName Cluster0 --file atlas/vector_index.json
```

---

## 3. Backfill Embeddings & Sync Counts

Run once after setting your `MONGODB_URI` and embedding key:

```bash
# Preview how many blogs will be updated (no API calls)
node scripts/backfillEmbeddings.js --dry-run

# Backfill missing embeddings + sync categories, isPublished, likeCount, commentCount
npm run backfill-embeddings

# Re-embed all blogs (e.g. after switching model/dimensions)
node scripts/backfillEmbeddings.js --force
```

New or updated blogs trigger embedding generation **asynchronously** in the background (non-blocking) via `queueBlogEmbedding()` in `src/server/services/embedding.service.js`.

---

## 4. New & Enhanced API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/search?q=&category=&minLikes=&limit=` | Optional | Hybrid search (Vector + Keyword merged via RRF). Falls back gracefully to keyword results with a `notice` if the Atlas index is missing. |
| `GET` | `/api/search/semantic?q=&category=&minLikes=&limit=` | Optional | Pure Atlas Vector Search. Returns HTTP `503` with a helpful message if the index is missing. |
| `GET` | `/api/blogs/:id/similar?limit=` | Optional | Semantically similar published blogs excluding self. |
| `GET` | `/api/blogs/most-viewed?limit=&category=` | Optional | Top viewed published blogs (uses `{ views: -1 }` index). |
| `GET` | `/api/blogs?category=&tag=&sort=views\|likes\|recent\|trending&page=&limit=` | Optional | Enhanced combinable filtering & aggregation-based `trending` score. Legacy `sortBy` remains supported. |
| `POST` | `/api/blogs/:id/view` | Optional | Atomic `$inc` view counter with short-TTL session/IP dedupe cache. |
| `POST` | `/api/blogs/:id/like` | Required | Existing toggle-like endpoint (keeps `likeCount` consistent). |
| `DELETE` | `/api/blogs/:id/like` | Required | Idempotent unlike endpoint (keeps `likeCount` consistent). |
| `GET` | `/api/blogs/:id/comments?page=&limit=` | Public | Paginated comments for a blog (legacy `/api/comments/:blogId` also works). |
| `POST` | `/api/blogs/:id/comments` | Required | Create comment/reply & increment `commentCount` (legacy `POST /api/comments` also works). |
| `DELETE` | `/api/comments/:id` | Required | Delete comment + replies & sync `commentCount`. |

---

## 5. Architecture Overview

- `src/server/config/vector.config.js` — Centralized env-driven configuration.
- `src/server/services/embedding.service.js` — Provider-agnostic embedding generator (Gemini & OpenAI via `fetch`) + non-blocking queue helper.
- `src/server/services/vectorStore.js` — Mongoose ↔ Atlas Vector Search bridge (`semanticSearch`, `similarBlogs`, `keywordSearch`, `hybridSearch`).
- `src/server/controllers/search.controller.js` & `src/server/routes/search.routes.ts` — Search API surface.
- `src/server/utils/validate.js` — Lightweight zero-dependency input validation helpers.
- `scripts/backfillEmbeddings.js` — One-shot backfill & metadata sync script.
- `atlas/vector_index.json` — Atlas Vector Search index definition.

> **Security Note:** Never commit `.env` or hardcode API keys. The `embedding` field is marked `select: false` on `Blog` so large float arrays are excluded from normal API responses.
