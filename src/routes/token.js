const express = require('express');
const { z } = require('zod');
const pino = require('pino');
const { fetchTokenDetails, fetchMarketChart } = require('../services/coingecko');
const { generateInsight } = require('../services/ai');
const { saveInsight } = require('../services/supabase');

const router = express.Router();
const logger = pino();

const requestBodySchema = z
  .object({
    vs_currency: z.string().trim().toLowerCase().default('usd'),
    history_days: z.number().int().min(0).max(365).default(7),
  })
  .partial()
  .transform((val) => ({
    vs_currency: val.vs_currency ?? 'usd',
    history_days: val.history_days ?? 7,
  }));

router.post('/:id/insight', async (req, res, next) => {
  try {
    const tokenId = req.params.id;
    logger.info({ tokenId, body: req.body }, 'Processing token insight request');
    
    const parsed = requestBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const err = new Error('Invalid request body');
      err.statusCode = 400;
      err.publicMessage = 'Invalid request body';
      throw err;
    }
    const { vs_currency, history_days } = parsed.data;

    // Step 1: Fetch token data
    logger.debug({ tokenId, vs_currency }, 'Fetching token details from CoinGecko');
    const token = await fetchTokenDetails(tokenId, vs_currency);
    if (!token) {
      const err = new Error('Token not found');
      err.statusCode = 404;
      err.publicMessage = 'Token not found';
      throw err;
    }
    logger.debug({ tokenId, name: token.name }, 'Token details fetched successfully');

    let history = null;
    if (history_days && history_days > 0) {
      logger.debug({ tokenId, history_days }, 'Fetching market chart data');
      history = await fetchMarketChart(tokenId, vs_currency, history_days);
    }

    // Step 2+3: Build prompt and call AI
    logger.debug({ tokenId }, 'Generating AI insight');
    const aiResult = await generateInsight({ token, history, vs_currency });
    logger.debug({ tokenId, sentiment: aiResult?.sentiment }, 'AI insight generated');

    if (!aiResult || !aiResult.sentiment || !aiResult.reasoning) {
      const err = new Error('AI response malformed');
      err.statusCode = 502;
      err.publicMessage = 'AI response malformed';
      throw err;
    }

    // Step 5: Persist to Supabase (best-effort)
    try {
      await saveInsight({
        token_id: tokenId,
        vs_currency,
        market_data: token,
        ai_insight: aiResult,
      });
    } catch (e) {
      // Non-fatal persistence error
      // Continue to return response
    }

    const response = {
      source: 'coingecko',
      token: {
        id: tokenId,
        symbol: token.symbol,
        name: token.name,
        market_data: {
          current_price_usd: vs_currency === 'usd' ? token.current_price : undefined,
          market_cap_usd: vs_currency === 'usd' ? token.market_cap : undefined,
          total_volume_usd: vs_currency === 'usd' ? token.total_volume : undefined,
          price_change_percentage_24h: token.price_change_percentage_24h,
        },
      },
      insight: aiResult,
      model: { provider: 'gemini', model: process.env.GEMINI_MODEL || 'gemini-pro' },
    };

    // Clean undefined fields
    if (vs_currency !== 'usd') {
      delete response.token.market_data.current_price_usd;
      delete response.token.market_data.market_cap_usd;
      delete response.token.market_data.total_volume_usd;
    }

    res.json(response);
  } catch (err) {
    // Map upstream errors to specified error codes if needed
    if (err.isCoingeckoUnavailable) {
      err.statusCode = err.statusCode || 503;
      err.publicMessage = err.publicMessage || 'Market data unavailable';
      logger.error({ tokenId: req.params.id, err: err.message }, 'CoinGecko unavailable');
    } else {
      logger.error({ tokenId: req.params.id, err }, 'Error processing token insight');
    }
    next(err);
  }
});

module.exports = router;


