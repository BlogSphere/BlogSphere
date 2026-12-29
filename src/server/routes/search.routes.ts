import express from 'express';
import { searchBlogs, semanticSearchBlogs } from '../controllers/search.controller';
import { optionalAuth } from '../middleware/auth';

const router = express.Router();

// Hybrid search (vector + keyword with graceful fallback)
router.get('/', optionalAuth, searchBlogs);

// Strict semantic vector search
router.get('/semantic', optionalAuth, semanticSearchBlogs);

export default router;
