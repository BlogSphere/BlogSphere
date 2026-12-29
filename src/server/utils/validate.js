import mongoose from 'mongoose';

/**
 * Checks whether a value is a valid 24-character MongoDB ObjectId string.
 * @param {unknown} value
 * @returns {boolean}
 */
export const isValidObjectId = (value) => {
  return typeof value === 'string' && /^[0-9a-fA-F]{24}$/.test(value) && mongoose.Types.ObjectId.isValid(value);
};

/**
 * Parses a positive integer within optional bounds, returning a fallback if invalid.
 * @param {unknown} value
 * @param {number} fallback
 * @param {{ min?: number, max?: number }} [bounds]
 * @returns {number}
 */
export const parseBoundedInt = (value, fallback, { min = 1, max = 100 } = {}) => {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return Math.min(parsed, max);
};

/**
 * Parses a non-negative integer filter (e.g. minLikes). Returns null if omitted or invalid.
 * @param {unknown} value
 * @returns {number | null}
 */
export const parseMinNumber = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
};

/**
 * Validates and trims a required non-empty string field.
 * @param {unknown} value
 * @param {{ minLen?: number, maxLen?: number, fieldName?: string }} [options]
 * @returns {{ ok: boolean, value?: string, error?: string }}
 */
export const validateNonEmptyString = (value, { minLen = 1, maxLen = 5000, fieldName = 'Field' } = {}) => {
  if (typeof value !== 'string') {
    return { ok: false, error: `${fieldName} must be a string.` };
  }
  const trimmed = value.trim();
  if (trimmed.length < minLen) {
    return { ok: false, error: `${fieldName} must be at least ${minLen} character(s).` };
  }
  if (trimmed.length > maxLen) {
    return { ok: false, error: `${fieldName} must be at most ${maxLen} characters.` };
  }
  return { ok: true, value: trimmed };
};

/**
 * Validates query params for hybrid/semantic search endpoints.
 * @param {Record<string, any>} query
 * @returns {{ ok: boolean, data?: { q: string, category?: string, minLikes?: number, limit: number }, error?: string }}
 */
export const validateSearchParams = (query = {}) => {
  const qCheck = validateNonEmptyString(query.q, { minLen: 1, maxLen: 300, fieldName: 'Query (q)' });
  if (!qCheck.ok) {
    return { ok: false, error: qCheck.error };
  }

  let category;
  if (query.category !== undefined && String(query.category).trim() !== '') {
    const catCheck = validateNonEmptyString(String(query.category), { minLen: 1, maxLen: 100, fieldName: 'category' });
    if (!catCheck.ok) return { ok: false, error: catCheck.error };
    category = catCheck.value;
  }

  let minLikes;
  if (query.minLikes !== undefined && query.minLikes !== '') {
    const parsed = parseMinNumber(query.minLikes);
    if (parsed === null) {
      return { ok: false, error: 'minLikes must be a non-negative integer.' };
    }
    minLikes = parsed;
  }

  const limit = parseBoundedInt(query.limit, 10, { min: 1, max: 50 });

  return {
    ok: true,
    data: {
      q: qCheck.value,
      ...(category ? { category } : {}),
      ...(minLikes !== undefined ? { minLikes } : {}),
      limit
    }
  };
};

/**
 * Escapes special regex characters from untrusted user search strings.
 * @param {string} input
 * @returns {string}
 */
export const escapeRegex = (input) => {
  return String(input).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};
