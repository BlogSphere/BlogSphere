import { hybridSearch, semanticSearch, VectorSearchError } from '../services/vectorStore.js';
import { validateSearchParams } from '../utils/validate.js';

/**
 * Handles GET /api/search?q=&category=&minLikes=&limit=.
 * Runs hybrid search (Atlas Vector Search + keyword matching merged via RRF).
 * Gracefully degrades to keyword search if the Atlas index is not created yet.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export const searchBlogs = async (req, res) => {
  try {
    const validation = validateSearchParams(req.query);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const { q, category, minLikes, limit } = validation.data;
    const response = await hybridSearch(q, { category, minLikes, limit });

    res.status(200).json({
      query: q,
      mode: response.mode,
      vectorSearchAvailable: response.vectorSearchAvailable,
      total: response.results.length,
      results: response.results,
      ...(response.notice ? { notice: response.notice } : {})
    });
  } catch (error) {
    if (error instanceof VectorSearchError) {
      return res.status(error.statusCode).json({ error: error.message, code: error.code });
    }
    res.status(500).json({ error: error.message });
  }
};

/**
 * Handles GET /api/search/semantic?q=&category=&minLikes=&limit=.
 * Runs pure Atlas Vector Search and returns a clear 503 error if the index is unavailable.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export const semanticSearchBlogs = async (req, res) => {
  try {
    const validation = validateSearchParams(req.query);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const { q, category, minLikes, limit } = validation.data;
    const results = await semanticSearch(q, { category, minLikes, limit });

    res.status(200).json({
      query: q,
      total: results.length,
      results
    });
  } catch (error) {
    if (error instanceof VectorSearchError) {
      return res.status(error.statusCode).json({ error: error.message, code: error.code });
    }
    res.status(500).json({ error: error.message });
  }
};
