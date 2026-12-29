import mongoose from 'mongoose';
import Blog from '../models/Blog.js';
import { getVectorConfig } from '../config/vector.config.js';
import { generateEmbedding } from './embedding.service.js';
import { escapeRegex } from '../utils/validate.js';

/**
 * Custom error thrown when Atlas Vector Search is unavailable or misconfigured.
 */
export class VectorSearchError extends Error {
  /**
   * @param {string} message
   * @param {number} [statusCode=503]
   * @param {string} [code='VECTOR_SEARCH_UNAVAILABLE']
   */
  constructor(message, statusCode = 503, code = 'VECTOR_SEARCH_UNAVAILABLE') {
    super(message);
    this.name = 'VectorSearchError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Detects whether a MongoDB error is caused by a missing/unsupported Atlas $vectorSearch index.
 * @param {any} err
 * @returns {boolean}
 */
export const isVectorIndexMissingError = (err) => {
  if (!err) return false;
  const msg = String(err.message || '').toLowerCase();
  return (
    msg.includes('$vectorsearch') ||
    msg.includes('index not found') ||
    msg.includes('search index') ||
    msg.includes('unrecognized pipeline stage') ||
    msg.includes('is not allowed in this atlas tier') ||
    err.code === 40324 ||
    err.code === 291
  );
};

/**
 * Builds an Atlas Vector Search pre-filter object matching fields declared in atlas/vector_index.json.
 * @param {{ category?: string, isPublishedOnly?: boolean, minLikes?: number, excludeId?: string }} options
 * @returns {Record<string, any> | undefined}
 */
const buildVectorPreFilter = ({ category, isPublishedOnly = true, minLikes, excludeId } = {}) => {
  const clauses = [];

  if (isPublishedOnly) {
    clauses.push({ isPublished: { $eq: true } });
  }
  if (category) {
    clauses.push({ categories: { $eq: category } });
  }
  if (typeof minLikes === 'number' && minLikes > 0) {
    clauses.push({ likeCount: { $gte: minLikes } });
  }
  if (excludeId && mongoose.Types.ObjectId.isValid(excludeId)) {
    clauses.push({ _id: { $ne: new mongoose.Types.ObjectId(excludeId) } });
  }

  if (clauses.length === 0) return undefined;
  return clauses.length === 1 ? clauses[0] : { $and: clauses };
};

/**
 * Executes a raw Mongoose $vectorSearch aggregation against the existing Blog collection.
 * @param {number[]} queryVector
 * @param {{ limit?: number, category?: string, minLikes?: number, isPublishedOnly?: boolean, excludeId?: string }} [options]
 * @returns {Promise<Array<Record<string, any>>>}
 */
const runVectorAggregation = async (queryVector, options = {}) => {
  const { indexName, numCandidates } = getVectorConfig();
  const limit = Math.min(Math.max(Number(options.limit) || 10, 1), 50);
  const effectiveCandidates = Math.max(numCandidates, limit * 10);

  const vectorStage = {
    index: indexName,
    path: 'embedding',
    queryVector,
    numCandidates: effectiveCandidates,
    limit
  };

  const filter = buildVectorPreFilter(options);
  if (filter) {
    vectorStage.filter = filter;
  }

  const pipeline = [
    { $vectorSearch: vectorStage },
    {
      $project: {
        embedding: 0,
        score: { $meta: 'vectorSearchScore' }
      }
    }
  ];

  try {
    const docs = await Blog.aggregate(pipeline);
    return Blog.populate(docs, [
      { path: 'author', select: 'name username profileImage bio badge' },
      { path: 'collaborators', select: 'name profileImage' }
    ]);
  } catch (err) {
    if (isVectorIndexMissingError(err)) {
      throw new VectorSearchError(
        `Atlas Vector Search index "${indexName}" is missing or unavailable. Create it using atlas/vector_index.json (see README-vector.md).`,
        503,
        'VECTOR_INDEX_MISSING'
      );
    }
    throw err;
  }
};

/**
 * Runs semantic vector search for a free-text query via MongoDB Atlas Vector Search.
 * Uses the existing Mongoose Blog connection (no separate vector database).
 * @param {string} query
 * @param {{ limit?: number, category?: string, minLikes?: number, isPublishedOnly?: boolean }} [options]
 * @returns {Promise<Array<Record<string, any>>>}
 */
export const semanticSearch = async (query, options = {}) => {
  const { hasApiKey, provider } = getVectorConfig();
  if (!hasApiKey) {
    throw new VectorSearchError(
      `Embedding API key is not configured for provider "${provider}". Set EMBEDDING_API_KEY (or GEMINI_API_KEY) in .env.`,
      503,
      'EMBEDDING_KEY_MISSING'
    );
  }

  const { embedding } = await generateEmbedding(query);
  return runVectorAggregation(embedding, options);
};

/**
 * Finds semantically similar published blogs using an existing blog's stored embedding.
 * Excludes the source blog from results.
 * @param {string} blogId
 * @param {number} [limit=6]
 * @returns {Promise<Array<Record<string, any>>>}
 */
export const similarBlogs = async (blogId, limit = 6) => {
  if (!mongoose.Types.ObjectId.isValid(blogId)) {
    throw new VectorSearchError('Invalid blog ID.', 400, 'INVALID_BLOG_ID');
  }

  const source = await Blog.findById(blogId).select('+embedding title status').lean();
  if (!source) {
    throw new VectorSearchError('Blog not found.', 404, 'BLOG_NOT_FOUND');
  }

  if (!Array.isArray(source.embedding) || source.embedding.length === 0) {
    throw new VectorSearchError(
      'This blog does not have an embedding yet. Run `npm run backfill-embeddings` or update the blog to generate one.',
      503,
      'BLOG_EMBEDDING_MISSING'
    );
  }

  return runVectorAggregation(source.embedding, {
    limit,
    isPublishedOnly: true,
    excludeId: blogId
  });
};

/**
 * Runs keyword search against Blog titles, tags, categories, and summary.
 * @param {string} query
 * @param {{ limit?: number, category?: string, minLikes?: number, isPublishedOnly?: boolean }} [options]
 * @returns {Promise<Array<Record<string, any>>>}
 */
export const keywordSearch = async (query, { limit = 10, category, minLikes, isPublishedOnly = true } = {}) => {
  const safePattern = new RegExp(escapeRegex(query.trim()), 'i');
  const match = {
    $or: [
      { title: safePattern },
      { tags: safePattern },
      { category: safePattern },
      { categories: safePattern },
      { summary: safePattern }
    ]
  };

  if (isPublishedOnly) {
    match.$and = [
      { $or: [{ status: 'published' }, { isPublished: true }] },
      { moderationStatus: { $ne: 'hidden' } }
    ];
  }
  if (category) {
    match.$and = [
      ...(match.$and || []),
      { $or: [{ category }, { categories: category }] }
    ];
  }
  if (typeof minLikes === 'number' && minLikes > 0) {
    match.likeCount = { $gte: minLikes };
  }

  const docs = await Blog.aggregate([
    { $match: match },
    {
      $addFields: {
        keywordScore: {
          $add: [
            { $cond: [{ $regexMatch: { input: { $ifNull: ['$title', ''] }, regex: safePattern } }, 3, 0] },
            { $cond: [{ $gt: [{ $size: { $filter: { input: { $ifNull: ['$tags', []] }, as: 't', cond: { $regexMatch: { input: '$$t', regex: safePattern } } } } }, 0] }, 2, 0] },
            { $cond: [{ $regexMatch: { input: { $ifNull: ['$summary', ''] }, regex: safePattern } }, 1, 0] }
          ]
        }
      }
    },
    { $sort: { keywordScore: -1, views: -1, createdAt: -1 } },
    { $limit: Math.min(Math.max(Number(limit) || 10, 1), 50) },
    { $project: { embedding: 0 } }
  ]);

  return Blog.populate(docs, [
    { path: 'author', select: 'name username profileImage bio badge' },
    { path: 'collaborators', select: 'name profileImage' }
  ]);
};

/**
 * Combines Atlas Vector Search and keyword matching via Reciprocal Rank Fusion (RRF).
 * Gracefully degrades to keyword results if the Atlas Vector Search index is missing or not configured.
 * @param {string} query
 * @param {{ limit?: number, category?: string, minLikes?: number, isPublishedOnly?: boolean }} [filters]
 * @returns {Promise<{ results: Array<Record<string, any>>, vectorSearchAvailable: boolean, mode: 'hybrid' | 'keyword-fallback', notice?: string }>}
 */
export const hybridSearch = async (query, filters = {}) => {
  const limit = Math.min(Math.max(Number(filters.limit) || 10, 1), 50);
  const fetchLimit = Math.min(limit * 2, 40);

  let vectorResults = [];
  let vectorSearchAvailable = true;
  let notice;

  const [vectorOutcome, keywordOutcome] = await Promise.allSettled([
    semanticSearch(query, { ...filters, limit: fetchLimit }),
    keywordSearch(query, { ...filters, limit: fetchLimit })
  ]);

  if (vectorOutcome.status === 'fulfilled') {
    vectorResults = vectorOutcome.value;
  } else {
    vectorSearchAvailable = false;
    notice = vectorOutcome.reason?.message || 'Vector search unavailable; returning keyword results.';
  }

  const keywordResults = keywordOutcome.status === 'fulfilled' ? keywordOutcome.value : [];

  // Reciprocal Rank Fusion (k = 60) merges semantic and keyword rankings fairly
  const RRF_K = 60;
  const merged = new Map();

  vectorResults.forEach((doc, idx) => {
    const id = String(doc._id);
    merged.set(id, {
      doc,
      vectorScore: doc.score ?? null,
      rrfScore: 1 / (RRF_K + idx + 1),
      matchSource: ['vector']
    });
  });

  keywordResults.forEach((doc, idx) => {
    const id = String(doc._id);
    const kBoost = 1 / (RRF_K + idx + 1);
    if (merged.has(id)) {
      const entry = merged.get(id);
      entry.rrfScore += kBoost;
      entry.matchSource.push('keyword');
    } else {
      merged.set(id, {
        doc,
        vectorScore: null,
        rrfScore: kBoost,
        matchSource: ['keyword']
      });
    }
  });

  const results = [...merged.values()]
    .sort((a, b) => b.rrfScore - a.rrfScore)
    .slice(0, limit)
    .map(({ doc, vectorScore, rrfScore, matchSource }) => ({
      ...doc,
      score: Number(rrfScore.toFixed(6)),
      vectorScore,
      matchSource
    }));

  return {
    results,
    vectorSearchAvailable,
    mode: vectorSearchAvailable ? 'hybrid' : 'keyword-fallback',
    ...(notice ? { notice } : {})
  };
};
