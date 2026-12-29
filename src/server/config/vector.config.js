/**
 * Centralized configuration for embeddings and MongoDB Atlas Vector Search.
 * All secrets are loaded strictly from environment variables and never logged.
 */

const normalizeProvider = (raw) => {
  const value = (raw || 'gemini').trim().toLowerCase();
  return value === 'openai' ? 'openai' : 'gemini';
};

const provider = normalizeProvider(process.env.EMBEDDING_PROVIDER);

const defaultModel = provider === 'openai' ? 'text-embedding-3-small' : 'gemini-embedding-001';
const defaultDimensions = provider === 'openai' ? 1536 : 768;

const parseIntEnv = (val, fallback) => {
  const parsed = Number.parseInt(val, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

/**
 * Returns live vector configuration resolved from current process.env.
 * Calling this dynamically ensures dotenv values loaded after module import are respected.
 * @returns {{
 *   provider: 'gemini' | 'openai',
 *   model: string,
 *   dimensions: number,
 *   indexName: string,
 *   maxChars: number,
 *   numCandidates: number,
 *   viewDedupeTtlMs: number,
 *   hasApiKey: boolean
 * }}
 */
export const getVectorConfig = () => {
  const activeProvider = normalizeProvider(process.env.EMBEDDING_PROVIDER);
  const activeDefaultModel = activeProvider === 'openai' ? 'text-embedding-3-small' : 'gemini-embedding-001';
  const activeDefaultDims = activeProvider === 'openai' ? 1536 : 768;

  const hasOpenAIKey = Boolean(process.env.EMBEDDING_API_KEY?.trim());
  const hasGeminiKey = Boolean(process.env.EMBEDDING_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim());

  return {
    provider: activeProvider,
    model: (process.env.EMBEDDING_MODEL || activeDefaultModel).trim(),
    dimensions: parseIntEnv(process.env.EMBEDDING_DIMENSIONS, activeDefaultDims),
    indexName: (process.env.VECTOR_INDEX_NAME || 'blog_vector_index').trim(),
    maxChars: parseIntEnv(process.env.EMBEDDING_MAX_CHARS, 4000),
    numCandidates: parseIntEnv(process.env.VECTOR_NUM_CANDIDATES, 100),
    viewDedupeTtlMs: parseIntEnv(process.env.VIEW_DEDUPE_TTL_MS, 15 * 60 * 1000),
    hasApiKey: activeProvider === 'openai' ? hasOpenAIKey : hasGeminiKey
  };
};

export const vectorConfigDefaults = {
  provider,
  model: (process.env.EMBEDDING_MODEL || defaultModel).trim(),
  dimensions: parseIntEnv(process.env.EMBEDDING_DIMENSIONS, defaultDimensions),
  indexName: (process.env.VECTOR_INDEX_NAME || 'blog_vector_index').trim()
};

export default vectorConfigDefaults;
