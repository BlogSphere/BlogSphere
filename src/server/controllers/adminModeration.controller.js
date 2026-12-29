import Blog from '../models/Blog.js';
import Comment from '../models/Comment.js';
import { isValidObjectId } from '../utils/validate.js';

const ALLOWED_RESOLUTION_STATUSES = ['approved', 'hidden'];

/**
 * Lists all blogs and comments currently in moderationStatus: "review",
 * sorted by toxicityScores.toxicity descending.
 * Guarded by admin auth middleware.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export const getModerationQueue = async (req, res) => {
  try {
    const [blogs, comments] = await Promise.all([
      Blog.find({ moderationStatus: 'review' })
        .select('title slug summary category author status moderationStatus sentiment sentimentConfidence toxicityScores createdAt updatedAt')
        .populate('author', 'name username email profileImage')
        .sort({ 'toxicityScores.toxicity': -1, createdAt: -1 })
        .lean(),
      Comment.find({ moderationStatus: 'review' })
        .select('blogId userId text moderationStatus sentiment sentimentConfidence toxicityScores createdAt updatedAt')
        .populate('userId', 'name username email profileImage')
        .populate('blogId', 'title slug')
        .sort({ 'toxicityScores.toxicity': -1, createdAt: -1 })
        .lean()
    ]);

    res.status(200).json({
      blogs,
      comments,
      total: blogs.length + comments.length
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/**
 * Resolves a moderation review item (blog or comment) to "approved" or "hidden".
 * PATCH /api/admin/moderation/:type/:id
 * Body: { moderationStatus: "approved" | "hidden" }
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export const resolveModerationItem = async (req, res) => {
  try {
    const type = String(req.params.type || '').trim().toLowerCase();
    const { id } = req.params;
    const { moderationStatus } = req.body;

    if (!['blog', 'blogs', 'comment', 'comments'].includes(type)) {
      return res.status(400).json({ error: 'Invalid type. Allowed values: blog, comment.' });
    }
    if (!isValidObjectId(String(id || ''))) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }
    if (!ALLOWED_RESOLUTION_STATUSES.includes(moderationStatus)) {
      return res.status(400).json({ error: 'Invalid moderationStatus. Allowed values: approved, hidden.' });
    }

    const isBlog = type === 'blog' || type === 'blogs';
    const Model = isBlog ? Blog : Comment;

    const updated = await Model.findByIdAndUpdate(
      id,
      { $set: { moderationStatus } },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ error: `${isBlog ? 'Blog' : 'Comment'} not found.` });
    }

    // Keep parent Blog.commentCount in sync with visible comments
    if (!isBlog && updated.blogId) {
      const visibleCount = await Comment.countDocuments({
        blogId: updated.blogId,
        moderationStatus: { $ne: 'hidden' }
      });
      await Blog.updateOne({ _id: updated.blogId }, { $set: { commentCount: visibleCount } });
    }

    res.status(200).json({
      message: `${isBlog ? 'Blog' : 'Comment'} updated to ${moderationStatus}.`,
      type: isBlog ? 'blog' : 'comment',
      item: updated
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
