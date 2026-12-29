import express from 'express';
import {
  createBlog,
  getBlogs,
  getBlogBySlug,
  updateBlog,
  deleteBlog,
  likeBlog,
  unlikeBlog,
  incrementBlogView,
  getMostViewedBlogs,
  getSimilarBlogsVector,
  getRecommendations,
  generateSummary,
  translateBlog,
  getBlogVersions,
  restoreVersion,
  reactToBlog,
  aiTranslateBlogBlocks,
  suggestMetadata,
  getTrendingBlogs,
  getFlaggedBlogs,
  updateBlogAnalytics,
  reportBlog,
  checkSpam,
  dismissReports,
  getDailyAnalytics,
  generateDailyBrief,
  grammarCheck,
  aiRewrite,
  getAIDebate,
  getBlogQuiz,
  submitBlogQuiz,
  getBlogPodcast,
  chatWithBlog,
  get24hStats,
  addCollaborator,
  removeCollaborator,
  joinCollabAsAuthor
} from '../controllers/blogController';
import { auth, optionalAuth } from '../middleware/auth';
import { requireRole } from '../middleware/auth';
import { createComment, getCommentsByBlog } from '../controllers/commentController';

const router = express.Router();

router.get('/', optionalAuth, getBlogs);
router.get('/24h-stats', get24hStats);
router.get('/most-viewed', optionalAuth, getMostViewedBlogs);
router.get('/admin/daily-analytics', auth, requireRole(['admin']), getDailyAnalytics);
router.post('/admin/daily-brief/generate', auth, requireRole(['admin']), generateDailyBrief);
router.get('/daily-briefs', auth, getDailyAnalytics);
router.post('/daily-brief/generate', auth, generateDailyBrief);
router.get('/recommendations', auth, getRecommendations);
router.get('/trending', optionalAuth, getTrendingBlogs);
router.get('/flagged', auth, requireRole(['admin']), getFlaggedBlogs);
router.post('/:id/dismiss-reports', auth, requireRole(['admin']), dismissReports);
router.post('/check-spam', auth, checkSpam);
router.post('/grammar-check', auth, grammarCheck);
router.post('/ai-rewrite', auth, aiRewrite);
router.post('/:id/collaborators', auth, addCollaborator);
router.delete('/:id/collaborators/:userId', auth, removeCollaborator);
router.post('/:id/join-collab', auth, joinCollabAsAuthor);
router.get('/:slug', optionalAuth, getBlogBySlug);
router.post('/:id/analytics', optionalAuth, updateBlogAnalytics);
router.post('/:id/report', auth, reportBlog);
router.post('/suggest-metadata', auth, suggestMetadata);
router.post('/', auth, createBlog);
router.put('/:id', auth, updateBlog);
router.delete('/:id', auth, deleteBlog);
router.post('/:id/like', auth, likeBlog);
router.delete('/:id/like', auth, unlikeBlog);
router.post('/:id/view', optionalAuth, incrementBlogView);
router.get('/:id/similar', optionalAuth, getSimilarBlogsVector);
router.get('/:id/comments', optionalAuth, getCommentsByBlog);
router.post('/:id/comments', auth, createComment);
router.post('/:id/react', auth, reactToBlog);
router.post('/:id/summary', generateSummary);
router.post('/:id/translate', translateBlog);
router.post('/:id/ai-translate', auth, aiTranslateBlogBlocks);
router.get('/:id/versions', auth, getBlogVersions);
router.post('/:id/versions/:versionId/restore', auth, restoreVersion);
router.get('/:id/ai-debate', optionalAuth, getAIDebate);
router.get('/:id/quiz', optionalAuth, getBlogQuiz);
router.post('/quiz/:id/submit', auth, submitBlogQuiz);
router.get('/:id/podcast', optionalAuth, getBlogPodcast);
router.post('/:id/chat', auth, chatWithBlog);

export default router;
