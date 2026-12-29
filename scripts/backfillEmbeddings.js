import dotenv from 'dotenv';
import dns from 'dns';
import mongoose from 'mongoose';
import Blog from '../src/server/models/Blog.js';
import Comment from '../src/server/models/Comment.js';
import { getVectorConfig } from '../src/server/config/vector.config.js';
import { buildBlogEmbedding } from '../src/server/services/embedding.service.js';

dotenv.config();

// Match server DNS workaround for Atlas SRV records on some ISPs
dns.setServers(['8.8.8.8', '1.1.1.1']);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Synchronizes derived metadata fields (categories, isPublished, publishedAt, likeCount, commentCount)
 * and generates vector embeddings for blogs missing an embedding or using an older model.
 *
 * Flags:
 *   --force   Re-embed every blog even if an embedding already exists
 *   --dry-run Preview how many blogs would be updated without calling the embedding API
 */
async function main() {
  const args = new Set(process.argv.slice(2));
  const force = args.has('--force');
  const dryRun = args.has('--dry-run');

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('Error: MONGODB_URI is not set in .env');
    process.exit(1);
  }

  const config = getVectorConfig();
  if (!dryRun && !config.hasApiKey) {
    console.error(
      `Error: Missing API key for EMBEDDING_PROVIDER="${config.provider}". Set EMBEDDING_API_KEY (or GEMINI_API_KEY for gemini) in .env.`
    );
    process.exit(1);
  }

  console.log(`[Backfill] Connecting to MongoDB...`);
  await mongoose.connect(mongoUri);
  console.log(`[Backfill] Connected. Provider=${config.provider}, Model=${config.model}, Dimensions=${config.dimensions}`);

  const query = force
    ? {}
    : {
        $or: [
          { embedding: { $exists: false } },
          { embedding: { $size: 0 } },
          { embeddingModel: { $ne: config.model } }
        ]
      };

  const totalBlogs = await Blog.countDocuments({});
  const targets = await Blog.find(query)
    .select('title summary category categories tags content status isPublished publishedAt likes createdAt embeddingModel')
    .lean();

  console.log(`[Backfill] Total blogs: ${totalBlogs} | To embed: ${targets.length} (force=${force}, dryRun=${dryRun})`);

  // First sync derived fields across all blogs so Atlas pre-filters and sorting work immediately
  const allBlogs = await Blog.find({})
    .select('_id category categories status isPublished publishedAt likes createdAt')
    .lean();

  let syncedMeta = 0;
  for (const b of allBlogs) {
    const categories = [
      ...new Set([
        ...(Array.isArray(b.categories) ? b.categories : []),
        ...(b.category ? [b.category.trim()] : [])
      ].filter(Boolean))
    ];
    const isPublished = b.status === 'published';
    const publishedAt = isPublished ? (b.publishedAt || b.createdAt || new Date()) : b.publishedAt || null;
    const likeCount = Array.isArray(b.likes) ? b.likes.length : 0;
    const commentCount = await Comment.countDocuments({ blogId: b._id });

    if (!dryRun) {
      await Blog.updateOne(
        { _id: b._id },
        { $set: { categories, isPublished, publishedAt, likeCount, commentCount } }
      );
    }
    syncedMeta++;
  }
  console.log(`[Backfill] Synced derived fields (categories, isPublished, likeCount, commentCount) for ${syncedMeta} blog(s).`);

  if (dryRun) {
    console.log('[Backfill] Dry run complete — no embeddings generated.');
    await mongoose.disconnect();
    return;
  }

  let succeeded = 0;
  let failed = 0;

  for (let i = 0; i < targets.length; i++) {
    const blog = targets[i];
    const label = `[${i + 1}/${targets.length}] ${blog._id} ("${(blog.title || '').slice(0, 40)}")`;
    try {
      const { embedding, model } = await buildBlogEmbedding(blog);
      await Blog.updateOne(
        { _id: blog._id },
        { $set: { embedding, embeddingModel: model } }
      );
      succeeded++;
      console.log(`  OK   ${label} -> ${embedding.length} dims`);
    } catch (err) {
      failed++;
      console.error(`  FAIL ${label}: ${err.message}`);
    }

    // Small delay to stay polite with provider rate limits
    if (i < targets.length - 1) {
      await sleep(150);
    }
  }

  console.log(`[Backfill] Done. Succeeded: ${succeeded}, Failed: ${failed}`);
  await mongoose.disconnect();
  if (failed > 0 && succeeded === 0 && targets.length > 0) {
    process.exit(1);
  }
}

main().catch(async (err) => {
  console.error('[Backfill] Fatal error:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
