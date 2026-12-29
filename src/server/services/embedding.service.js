import Blog from '../models/Blog.js';
import { getVectorConfig } from '../config/vector.config.js';
import { getGeminiApiKey, reportKeyFailure } from '../utils/gemini.js';

/**
 * Strips HTML tags and flattens JSON block editor content into plain text.
 * @param {unknown} rawContent
 * @returns {string}
 */
export const extractPlainText = (rawContent) => {
  if (!rawContent) return '';
  let text = '';

  if (typeof rawContent === 'string') {
    const trimmed = rawContent.trim();
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        const blocks = Array.isArray(parsed) ? parsed : parsed.blocks;
        if (Array.isArray(blocks)) {
          text = blocks
            .map((block) => {
              if (typeof block === 'string') return block;
              return block?.content || block?.text || block?.data?.text || block?.data?.code || '';
            })
            .filter(Boolean)
            .join(' ');
        } else {
          text = trimmed;
        }
      } catch {
        text = trimmed;
      }
    } else {
      text = trimmed;
    }
  } else if (Array.isArray(rawContent)) {
    text = rawContent.map((item) => (typeof item === 'string' ? item : item?.content || item?.text || '')).join(' ');
  }

  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Generates an embedding vector using Google Gemini REST API.
 * @param {string} text
 * @param {{ model: string, dimensions: number }} config
 * @returns {Promise<{ embedding: number[], model: string }>}
 */
const generateGeminiEmbedding = async (text, { model, dimensions }) => {
  const dedicatedKey = process.env.EMBEDDING_API_KEY?.trim();
  const maxAttempts = dedicatedKey ? 1 : 3;
  let lastError = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const apiKey = dedicatedKey || getGeminiApiKey();
    if (!apiKey) {
      throw new Error('Missing GEMINI_API_KEY or EMBEDDING_API_KEY for Gemini embeddings.');
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: `models/${model}`,
        content: { parts: [{ text }] },
        outputDimensionality: dimensions
      })
    });

    if (response.ok) {
      const data = await response.json();
      const values = data?.embedding?.values;
      if (!Array.isArray(values) || values.length === 0) {
        throw new Error('Gemini embedding response did not include vector values.');
      }
      return { embedding: values, model };
    }

    const status = response.status;
    lastError = new Error(`Gemini embedding API failed with status ${status}.`);
    if (!dedicatedKey && (status === 429 || status >= 500)) {
      reportKeyFailure(apiKey);
      continue;
    }
    break;
  }

  throw lastError || new Error('Gemini embedding request failed.');
};

/**
 * Generates an embedding vector using OpenAI Embeddings REST API.
 * @param {string} text
 * @param {{ model: string, dimensions: number }} config
 * @returns {Promise<{ embedding: number[], model: string }>}
 */
const generateOpenAIEmbedding = async (text, { model, dimensions }) => {
  const apiKey = process.env.EMBEDDING_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('Missing EMBEDDING_API_KEY for OpenAI embeddings.');
  }

  const body = {
    model,
    input: text
  };
  if (model.startsWith('text-embedding-3-') && Number.isFinite(dimensions) && dimensions > 0) {
    body.dimensions = dimensions;
  }

  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error(`OpenAI embedding API failed with status ${response.status}.`);
  }

  const data = await response.json();
  const vector = data?.data?.[0]?.embedding;
  if (!Array.isArray(vector) || vector.length === 0) {
    throw new Error('OpenAI embedding response did not include vector values.');
  }

  return { embedding: vector, model };
};

/**
 * Generates a vector embedding for arbitrary text using the configured provider.
 * Provider, model, and dimensions are controlled via environment variables.
 * @param {string} text
 * @returns {Promise<{ embedding: number[], model: string, provider: string }>}
 */
export const generateEmbedding = async (text) => {
  const cleaned = typeof text === 'string' ? text.trim() : '';
  if (!cleaned) {
    throw new Error('Cannot generate embedding for empty text.');
  }

  const config = getVectorConfig();
  const truncated = cleaned.slice(0, config.maxChars);

  const result = config.provider === 'openai'
    ? await generateOpenAIEmbedding(truncated, config)
    : await generateGeminiEmbedding(truncated, config);

  return {
    embedding: result.embedding,
    model: result.model,
    provider: config.provider
  };
};

/**
 * Builds the canonical embedding input string from a blog document.
 * Combines title, summary/excerpt, category/categories, tags, and leading body text.
 * @param {Record<string, any>} blog
 * @returns {string}
 */
export const buildBlogEmbeddingText = (blog) => {
  const config = getVectorConfig();
  const parts = [];

  if (blog?.title) parts.push(`Title: ${blog.title}`);
  if (blog?.summary) parts.push(`Summary: ${blog.summary}`);

  const categories = new Set([
    ...(Array.isArray(blog?.categories) ? blog.categories : []),
    ...(blog?.category ? [blog.category] : [])
  ]);
  if (categories.size > 0) parts.push(`Categories: ${[...categories].join(', ')}`);

  if (Array.isArray(blog?.tags) && blog.tags.length > 0) {
    parts.push(`Tags: ${blog.tags.join(', ')}`);
  }

  const plainBody = extractPlainText(blog?.content);
  if (plainBody) {
    const remaining = Math.max(500, config.maxChars - parts.join('\n').length - 20);
    parts.push(`Content: ${plainBody.slice(0, remaining)}`);
  }

  return parts.join('\n').trim();
};

/**
 * Computes the embedding vector and model name for a blog document.
 * @param {Record<string, any>} blog
 * @returns {Promise<{ embedding: number[], model: string, provider: string }>}
 */
export const buildBlogEmbedding = async (blog) => {
  const text = buildBlogEmbeddingText(blog);
  if (!text) {
    throw new Error('Blog has no embeddable text content.');
  }
  return generateEmbedding(text);
};

/**
 * Persists a freshly generated embedding onto an existing Blog document.
 * Uses updateOne to avoid re-triggering save hooks or overwriting concurrent edits.
 * @param {string | import('mongoose').Types.ObjectId} blogId
 * @returns {Promise<boolean>}
 */
export const updateBlogEmbeddingById = async (blogId) => {
  const blog = await Blog.findById(blogId)
    .select('title summary category categories tags content')
    .lean();
  if (!blog) return false;

  const { embedding, model } = await buildBlogEmbedding(blog);
  await Blog.updateOne(
    { _id: blogId },
    { $set: { embedding, embeddingModel: model } }
  );
  return true;
};

/**
 * Fire-and-forget embedding refresh for create/update flows.
 * Never throws or blocks the HTTP response lifecycle.
 * @param {string | import('mongoose').Types.ObjectId} blogId
 */
export const queueBlogEmbedding = (blogId) => {
  if (!blogId) return;
  const config = getVectorConfig();
  if (!config.hasApiKey) return;

  setImmediate(async () => {
    try {
      await updateBlogEmbeddingById(blogId);
    } catch (err) {
      console.error(`[Embedding Pipeline] Failed to embed blog ${blogId}:`, err.message);
    }
  });
};
