const axios = require('axios');
const pino = require('pino');

const logger = pino();
const COINGECKO_BASE = 'https://api.coingecko.com/api/v3';

async function fetchTokenDetails(id, vsCurrency) {
  try {
    const url = `${COINGECKO_BASE}/coins/${encodeURIComponent(id)}`;
    const { data } = await axios.get(url, {
      params: {
        localization: 'false',
        tickers: 'false',
        market_data: 'true',
        community_data: 'false',
        developer_data: 'false',
        sparkline: 'false',
      },
      timeout: 15000,
    });

    if (!data || !data.market_data) return null;

    const market = data.market_data;
    const currentPrice = market.current_price?.[vsCurrency];
    const marketCap = market.market_cap?.[vsCurrency];
    const totalVolume = market.total_volume?.[vsCurrency];
    const change24h = market.price_change_percentage_24h;

    return {
      id: data.id,
      symbol: data.symbol,
      name: data.name,
      current_price: currentPrice,
      market_cap: marketCap,
      total_volume: totalVolume,
      price_change_percentage_24h: change24h,
    };
  } catch (e) {
    if (e.response) {
      // HTTP error response
      if (e.response.status === 404) {
        logger.warn({ tokenId: id }, 'Token not found in CoinGecko');
        return null;
      }
      if (e.response.status === 429) {
        logger.error({ tokenId: id, status: 429 }, 'CoinGecko rate limit exceeded');
        const err = new Error('CoinGecko rate limit exceeded. Please wait before retrying.');
        err.isCoingeckoUnavailable = true;
        err.statusCode = 503;
        throw err;
      }
      logger.error({ 
        tokenId: id, 
        status: e.response.status, 
        statusText: e.response.statusText 
      }, 'CoinGecko API error');
    } else if (e.request) {
      // Request made but no response
      logger.error({ tokenId: id, message: e.message }, 'CoinGecko request timeout or network error');
    } else {
      // Error setting up request
      logger.error({ tokenId: id, message: e.message }, 'CoinGecko request setup error');
    }
    
    const err = new Error('Market data unavailable');
    err.isCoingeckoUnavailable = true;
    err.statusCode = 503;
    throw err;
  }
}

async function fetchMarketChart(id, vsCurrency, days) {
  try {
    const url = `${COINGECKO_BASE}/coins/${encodeURIComponent(id)}/market_chart`;
    const { data } = await axios.get(url, {
      params: { vs_currency: vsCurrency, days },
      timeout: 15000,
    });
    // We only need prices array for a simple trend
    return {
      prices: Array.isArray(data?.prices) ? data.prices : [],
    };
  } catch (_e) {
    // Non-fatal; return empty history
    return { prices: [] };
  }
}

module.exports = { fetchTokenDetails, fetchMarketChart };


