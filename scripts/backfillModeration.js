import dotenv from 'dotenv';
import dns from 'dns';
import mongoose from 'mongoose';
import Blog from '../src/server/models/Blog.js';
import Comment from '../src/server/models/Comment.js';
import { analyzeContent, buildModerationText } from '../src/server/services/contentGuard.js';

dotenv.config();
dns.setServers(['8.8.8.8', '1.1.1.1']);

/**
 * Backfills sentiment and moderation fields for existing Blog and Comment documents
 * missing `sentiment` (or set to undefined) or missing `moderationStatus`.
 * Logs progress every 50 documents.
 *
 * Flags:
 *   --dry-run   Count matching documents without running models or writing updates
 */
async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    console.error('Error: MONGODB_URI is not set in .env');
    process.exit(1);
  }

  console.log('[Backfill Moderation] Connecting to MongoDB...');
  await mongoose.connect(mongoUri);

  const missingFilter = {
    $or: [
      { sentiment: { $exists: false } },
      { sentiment: null },
      { sentiment: 'unknown' },
      { moderationStatus: { $exists: false } },
      { moderationStatus: null }
    ]
  };

  const blogs = await Blog.find(missingFilter)
    .select('title summary content sentiment moderationStatus')
    .lean();
  const comments = await Comment.find(missingFilter)
    .select('text sentiment moderationStatus')
    .lean();

  const total = blogs.length + comments.length;
  console.log(`[Backfill Moderation] Found ${blogs.length} blog(s) and ${comments.length} comment(s) to process (total: ${total}, dryRun=${dryRun}).`);

  if (dryRun || total === 0) {
    await mongoose.disconnect();
    return;
  }

  let processed = 0;
  let updatedBlogs = 0;
  let updatedComments = 0;
  let failed = 0;

  for (const blog of blogs) {
    try {
      const text = buildModerationText(blog, 4000);
      const { action, toxicity, sentiment } = await analyzeContent(text);
      const moderationStatus = action === 'hide' ? 'hidden' : action === 'flag' ? 'review' : 'approved';

      await Blog.updateOne(
        { _id: blog._id },
        {
          $set: {
            sentiment: sentiment.label,
            sentimentConfidence: sentiment.confidence,
            moderationStatus,
            toxicityScores: toxicity
          }
        }
      );
      updatedBlogs++;
    } catch (err) {
      failed++;
      console.error(`[Backfill Moderation] Blog ${blog._id} error:`, err.message);
    }

    processed++;
    if (processed % 50 === 0) {
      console.log(`[Backfill Moderation] Progress: ${processed}/${total}`);
    }
  }

  for (const comment of comments) {
    try {
      const { action, toxicity, sentiment } = await analyzeContent(comment.text || '');
      const moderationStatus = action === 'hide' ? 'hidden' : action === 'flag' ? 'review' : 'approved';

      await Comment.updateOne(
        { _id: comment._id },
        {
          $set: {
            sentiment: sentiment.label,
            sentimentConfidence: sentiment.confidence,
            moderationStatus,
            toxicityScores: toxicity
          }
        }
      );
      updatedComments++;
    } catch (err) {
      failed++;
      console.error(`[Backfill Moderation] Comment ${comment._id} error:`, err.message);
    }

    processed++;
    if (processed % 50 === 0) {
      console.log(`[Backfill Moderation] Progress: ${processed}/${total}`);
    }
  }

  console.log(
    `[Backfill Moderation] Done. Processed: ${processed}/${total} | Blogs updated: ${updatedBlogs} | Comments updated: ${updatedComments} | Failed: ${failed}`
  );
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('[Backfill Moderation] Fatal error:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
