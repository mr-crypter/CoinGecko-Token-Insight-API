const { z } = require('zod');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const pino = require('pino');

const logger = pino();
const aiResponseSchema = z.object({
  reasoning: z.string().min(1),
  sentiment: z.enum(['Bullish', 'Bearish', 'Neutral']),
});

function buildPrompt({ token, history, vs_currency }) {
  const trendText = summarizeHistory(history);
  const lines = [
    'You are a crypto market analyst. Analyze the following token data and return a JSON object with keys "reasoning" and "sentiment".',
    `Token: ${token.name} (${String(token.symbol || '').toUpperCase()})`,
    `Current Price (${vs_currency.toUpperCase()}): ${token.current_price ?? 'n/a'}`,
    `Market Cap (${vs_currency.toUpperCase()}): ${token.market_cap ?? 'n/a'}`,
    `24h Change (%): ${token.price_change_percentage_24h ?? 'n/a'}`,
  ];
  if (trendText) lines.push(`Trend: ${trendText}`);
  lines.push('Output strictly in JSON with keys "reasoning" and "sentiment" where sentiment is one of Bullish, Bearish, Neutral. Do not include markdown fencing.');
  return lines.join('\n');
}

function summarizeHistory(history) {
  if (!history || !Array.isArray(history.prices) || history.prices.length < 2) return '';
  const first = history.prices[0][1];
  const last = history.prices[history.prices.length - 1][1];
  if (typeof first !== 'number' || typeof last !== 'number') return '';
  const pct = ((last - first) / first) * 100;
  const dir = pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat';
  return `Price over period is ${dir} ~${pct.toFixed(2)}%.`;
}

async function callGemini(prompt) {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    logger.error('Missing GOOGLE_API_KEY environment variable');
    throw Object.assign(new Error('Missing GOOGLE_API_KEY'), { statusCode: 500 });
  }
  const modelName = process.env.GEMINI_MODEL || 'gemini-pro';
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: modelName });
    const result = await model.generateContent(prompt);
    const text = result.response?.text?.();
    return text || '';
  } catch (e) {
    logger.error({ error: e.message, model: modelName }, 'Gemini API error');
    throw Object.assign(new Error('AI service unavailable'), { 
      statusCode: 502,
      originalError: e.message 
    });
  }
}

function coerceJson(input) {
  const trimmed = (input || '').trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  const slice = firstBrace !== -1 && lastBrace !== -1 ? trimmed.slice(firstBrace, lastBrace + 1) : trimmed;
  try {
    return JSON.parse(slice);
  } catch (_e) {
    return null;
  }
}

async function generateInsight({ token, history, vs_currency }) {
  try {
    const prompt = buildPrompt({ token, history, vs_currency });
    logger.debug({ tokenId: token.id }, 'Calling Gemini API');
    const raw = await callGemini(prompt);
    logger.debug({ tokenId: token.id, responseLength: raw?.length }, 'Received Gemini response');
    const parsed = coerceJson(raw);
    const result = aiResponseSchema.safeParse(parsed);
    if (!result.success) {
      logger.warn({ tokenId: token.id, parsed }, 'AI response validation failed, using fallback');
      return { reasoning: 'AI response could not be parsed reliably.', sentiment: 'Neutral' };
    }
    return result.data;
  } catch (e) {
    logger.error({ tokenId: token.id, error: e.message }, 'Error generating AI insight');
    throw e;
  }
}

module.exports = { generateInsight };


