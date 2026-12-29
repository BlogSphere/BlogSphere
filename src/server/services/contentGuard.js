import { Moderator } from 'chat-moderation';
import { init as initSentiment, analyze as analyzeSentiment } from 'sentiment-node';

const parseThreshold = (raw, fallback) => {
  const num = Number.parseFloat(raw);
  return Number.isFinite(num) && num >= 0 && num <= 1 ? num : fallback;
};

/**
 * Restriction-box thresholds — read from process.env with sane defaults.
 * Exported as a live object via getter-backed properties so dotenv values loaded
 * after module import are respected.
 */
export const THRESHOLDS = {
  get HIDE() {
    return parseThreshold(process.env.MODERATION_HIDE_THRESHOLD, 0.85);
  },
  get FLAG() {
    return parseThreshold(process.env.MODERATION_FLAG_THRESHOLD, 0.60);
  }
};

export const ZERO_TOXICITY = {
  toxicity: 0,
  severe_toxicity: 0,
  insult: 0,
  threat: 0,
  identity_attack: 0,
  obscene: 0,
  sexual_explicit: 0
};

let moderatorInstance = null;
const getModerator = () => {
  if (!moderatorInstance) {
    // Default to quantized q8 (~56 MB vs ~466 MB fp32) for fast CPU inference; override with MODERATION_PRECISION=fp32
    const precision = process.env.MODERATION_PRECISION === 'fp32' ? 'fp32' : 'q8';
    moderatorInstance = new Moderator({ precision });
  }
  return moderatorInstance;
};

let sentimentReady = false;
async function ensureSentiment() {
  if (!sentimentReady) {
    await initSentiment();
    sentimentReady = true;
  }
}

/**
 * Picks only the 7 persisted toxicity score fields as numbers.
 * @param {Record<string, any>} raw
 * @returns {typeof ZERO_TOXICITY}
 */
const normalizeToxicity = (raw = {}) => ({
  toxicity: Number(raw.toxicity ?? 0),
  severe_toxicity: Number(raw.severe_toxicity ?? 0),
  insult: Number(raw.insult ?? 0),
  threat: Number(raw.threat ?? 0),
  identity_attack: Number(raw.identity_attack ?? 0),
  obscene: Number(raw.obscene ?? 0),
  sexual_explicit: Number(raw.sexual_explicit ?? 0)
});

/**
 * Returns the toxicity categories that meet or exceed the given threshold.
 * @param {Record<string, number>} toxicity
 * @param {number} [threshold=THRESHOLDS.HIDE]
 * @returns {string[]}
 */
export const getFlaggedCategories = (toxicity = {}, threshold = THRESHOLDS.HIDE) => {
  return Object.entries(toxicity)
    .filter(([, score]) => Number(score) >= threshold)
    .map(([label]) => label);
};

/**
 * Extracts plain text from blog title, summary/excerpt, and HTML/JSON-block content,
 * truncated for fast local CPU inference.
 * @param {{ title?: string, summary?: string, excerpt?: string, content?: string }} blog
 * @param {number} [maxChars=4000]
 * @returns {string}
 */
export const buildModerationText = (blog = {}, maxChars = 4000) => {
  const parts = [];
  if (blog.title) parts.push(String(blog.title));
  if (blog.summary || blog.excerpt) parts.push(String(blog.summary || blog.excerpt));

  if (blog.content) {
    let bodyText = String(blog.content);
    const trimmed = bodyText.trim();
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        const blocks = Array.isArray(parsed) ? parsed : parsed.blocks;
        if (Array.isArray(blocks)) {
          bodyText = blocks
            .map((b) => (typeof b === 'string' ? b : `${b?.content || b?.text || ''} ${b?.caption || ''}`))
            .join(' ');
        }
      } catch {
        // Leave raw string if JSON parsing fails
      }
    }
    bodyText = bodyText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (bodyText) parts.push(bodyText);
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, maxChars);
};

/**
 * Analyzes any blog or comment text locally (no API keys, no external API calls).
 * - Toxicity (`chat-moderation`) drives the restriction box: "allow" | "flag" | "hide".
 * - Sentiment (`sentiment-node`) is metadata only and never blocks submissions.
 *
 * @param {string} text
 * @returns {Promise<{
 *   action: 'allow' | 'flag' | 'hide',
 *   toxicity: typeof ZERO_TOXICITY,
 *   maxToxicity: number,
 *   sentiment: { label: 'positive' | 'negative' | 'neutral' | 'unknown', confidence: number }
 * }>}
 */
export async function analyzeContent(text) {
  if (!text || typeof text !== 'string' || !text.trim()) {
    return {
      action: 'allow',
      toxicity: { ...ZERO_TOXICITY },
      maxToxicity: 0,
      sentiment: { label: 'unknown', confidence: 0 }
    };
  }

  const input = text.trim();

  // 1. Toxicity gate — drives the restriction box (scores Detoxify directly via Moderator)
  const moderation = await getModerator().toxicityClassifier.score(input);
  const toxicity = normalizeToxicity(moderation);
  const maxToxicity = Math.max(
    toxicity.toxicity,
    toxicity.severe_toxicity,
    toxicity.insult,
    toxicity.threat,
    toxicity.identity_attack,
    toxicity.obscene,
    toxicity.sexual_explicit
  );

  let action = 'allow';
  if (maxToxicity >= THRESHOLDS.HIDE) {
    action = 'hide';
  } else if (maxToxicity >= THRESHOLDS.FLAG) {
    action = 'flag';
  }

  // 2. Sentiment enrichment — never blocks submissions
  let sentiment = { label: 'unknown', confidence: 0 };
  try {
    await ensureSentiment();
    const res = await analyzeSentiment(input, { detectLanguage: true });
    const allowedLabels = ['positive', 'negative', 'neutral', 'unknown'];
    const label = allowedLabels.includes(res?.label) ? res.label : 'unknown';
    sentiment = {
      label,
      confidence: Number(res?.confidence ?? 0)
    };
  } catch (err) {
    console.error('Sentiment error:', err.message);
  }

  return { action, toxicity, maxToxicity, sentiment };
}

export default { analyzeContent, THRESHOLDS, getFlaggedCategories, buildModerationText };
