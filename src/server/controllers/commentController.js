import Comment from '../models/Comment.js';
import Blog from '../models/Blog.js';
import Notification from '../models/Notification.js';
import { checkRestrictedContent } from './restrictedWordController.js';
import { recalculateReputation } from './userController.js';
import { isValidObjectId, parseBoundedInt, validateNonEmptyString } from '../utils/validate.js';
import { analyzeContent, getFlaggedCategories, ZERO_TOXICITY } from '../services/contentGuard.js';

/**
 * Creates a comment (or reply) on a blog and keeps Blog.commentCount consistent.
 * Supports both POST /api/comments (body.blogId) and POST /api/blogs/:id/comments (params.id).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export const createComment = async (req, res) => {
  try {
    const blogId = req.params.id || req.params.blogId || req.body.blogId;
    const { text, parentComment } = req.body;
    const userId = req.user._id;

    if (!isValidObjectId(String(blogId || ''))) {
      return res.status(400).json({ error: 'Valid blog ID is required.' });
    }
    const textCheck = validateNonEmptyString(text, { minLen: 1, maxLen: 2000, fieldName: 'Comment text' });
    if (!textCheck.ok) {
      return res.status(400).json({ error: textCheck.error });
    }
    if (parentComment && !isValidObjectId(String(parentComment))) {
      return res.status(400).json({ error: 'Invalid parentComment ID.' });
    }

    // Check restricted content
    const foundRestricted = await checkRestrictedContent(textCheck.value);
    if (foundRestricted) {
      return res.status(400).json({ error: `Comment contains restricted words: ${foundRestricted.join(', ')}` });
    }

    const blog = await Blog.findById(blogId).populate('author');
    if (!blog) {
      return res.status(404).json({ error: 'Blog not found' });
    }

    if (blog.commentsEnabled === false) {
      return res.status(403).json({ error: 'Comments are disabled for this article.' });
    }

    // Local content moderation gate (toxicity blocks/flags; sentiment is metadata only)
    // Fails open: if moderation throws, still save the comment for human review
    let moderationStatus = 'approved';
    let sentiment = { label: 'unknown', confidence: 0 };
    let toxicityScores = { ...ZERO_TOXICITY };

    try {
      const result = await analyzeContent(textCheck.value);
      sentiment = result.sentiment;
      toxicityScores = result.toxicity;

      if (result.action === 'hide') {
        return res.status(422).json({
          error: 'Comment blocked by moderation.',
          flaggedCategories: getFlaggedCategories(result.toxicity)
        });
      }

      moderationStatus = result.action === 'flag' ? 'review' : 'approved';
    } catch (modErr) {
      console.error('[ContentGuard] Comment moderation failed (failing open to review):', modErr.message);
      moderationStatus = 'review';
    }

    const comment = new Comment({
      blogId,
      userId,
      text: textCheck.value,
      parentComment: parentComment || null,
      sentiment: sentiment.label,
      sentimentConfidence: sentiment.confidence,
      moderationStatus,
      toxicityScores
    });

    await comment.save();
    await Blog.updateOne({ _id: blogId }, { $inc: { commentCount: 1 } });

    // Populate user info for immediate frontend use
    await comment.populate('userId', 'name profileImage');

    // Real-time Notification
    // 1. If reply: notify parent comment author
    // 2. If general comment: notify blog author
    if (parentComment) {
      const parent = await Comment.findById(parentComment).populate('userId');
      if (parent && parent.userId._id.toString() !== userId.toString()) {
        const notif = new Notification({
          userId: parent.userId._id,
          message: `${req.user.name} replied to your comment on "${blog.title}"`,
          type: 'comment',
          referenceId: blog._id
        });
        await notif.save();
        if (global.io) {
          global.io.to(`user_${parent.userId._id}`).emit('notification_received', notif);
        }
      }
    } else if (blog.author._id.toString() !== userId.toString()) {
      const notif = new Notification({
        userId: blog.author._id,
        message: `${req.user.name} commented on your blog "${blog.title}"`,
        type: 'comment',
        referenceId: blog._id
      });
      await notif.save();
      if (global.io) {
        global.io.to(`user_${blog.author._id}`).emit('notification_received', notif);
      }
    }

    await recalculateReputation(blog.author._id);

    res.status(201).json({ message: 'Comment posted successfully', comment });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/**
 * Retrieves comments for a blog with optional pagination (?page=&limit=).
 * Supports both GET /api/comments/:blogId and GET /api/blogs/:id/comments.
 * Keeps existing chronological default when pagination params are omitted.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export const getCommentsByBlog = async (req, res) => {
  try {
    const blogId = req.params.blogId || req.params.id;
    if (!isValidObjectId(String(blogId || ''))) {
      return res.status(400).json({ error: 'Invalid blog ID.' });
    }

    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const isAdmin = req.user?.role === 'admin';
    const filter = isAdmin
      ? { blogId }
      : { blogId, moderationStatus: { $ne: 'hidden' } };
    const total = await Comment.countDocuments(filter);

    let query = Comment.find(filter)
      .populate('userId', 'name profileImage')
      .sort({ createdAt: 1 }); // Oldest first for chronological order

    let currentPage = 1;
    let totalPages = 1;
    let hasMore = false;

    if (hasPagination) {
      currentPage = parseBoundedInt(req.query.page, 1, { min: 1, max: 10000 });
      const limitNum = parseBoundedInt(req.query.limit, 20, { min: 1, max: 100 });
      const skip = (currentPage - 1) * limitNum;
      query = query.skip(skip).limit(limitNum);
      totalPages = Math.max(1, Math.ceil(total / limitNum));
      hasMore = currentPage * limitNum < total;
    }

    const comments = await query;

    res.status(200).json({
      comments,
      total,
      currentPage,
      totalPages,
      hasMore
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/**
 * Deletes a comment and its direct replies, keeping Blog.commentCount consistent.
 * Authorized for comment owner, blog author, or admin.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export const deleteComment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(String(id || ''))) {
      return res.status(400).json({ error: 'Invalid comment ID.' });
    }

    const comment = await Comment.findById(id);
    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    const blog = await Blog.findById(comment.blogId);

    // Authorization: comment owner, blog author, or admin
    const isCommentOwner = comment.userId.toString() === req.user._id.toString();
    const isBlogOwner = blog && blog.author.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isCommentOwner && !isBlogOwner && !isAdmin) {
      return res.status(403).json({ error: 'Unauthorized to delete this comment.' });
    }

    // Delete comment and any replies
    await Comment.findByIdAndDelete(id);
    const replyDeleteResult = await Comment.deleteMany({ parentComment: id });
    const deletedCount = 1 + (replyDeleteResult?.deletedCount || 0);

    if (blog) {
      const updatedCount = await Comment.countDocuments({
        blogId: blog._id,
        moderationStatus: { $ne: 'hidden' }
      });
      await Blog.updateOne({ _id: blog._id }, { $set: { commentCount: updatedCount } });
      await recalculateReputation(blog.author);
    }

    res.status(200).json({ message: 'Comment and replies deleted successfully.', deletedCount });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
