const { createApiClient } = require('../../utils/apiClient');
const logger = require('../../utils/logger');

const JUPITER_API_KEY = process.env.JUPITER_API_KEY || '';

// Authenticated client for api.jup.ag (category, swap, etc.)
const apiHeaders = JUPITER_API_KEY ? { 'x-api-key': JUPITER_API_KEY } : {};
const { cachedGet } = createApiClient({
  baseURL: 'https://api.jup.ag',
  headers: apiHeaders,
  rateLimitConfig: { maxRequests: 30, windowMs: 60000 },
  cacheTTL: 30000,
  name: 'jupiter',
});

// Public lite client for endpoints that don't require auth (search, recent)
const { cachedGet: cachedGetLite } = createApiClient({
  baseURL: 'https://lite-api.jup.ag',
  rateLimitConfig: { maxRequests: 30, windowMs: 60000 },
  cacheTTL: 30000,
  name: 'jupiter-lite',
});

if (!JUPITER_API_KEY) {
  logger.warn('JUPITER_API_KEY not set — trending/top-traded endpoints will be unavailable. Get a free key at https://portal.jup.ag');
}

module.exports = {
  async getRecentTokens() {
    try {
      return await cachedGetLite('/tokens/v2/recent', {}, 15000);
    } catch (err) {
      logger.error(`Jupiter getRecentTokens failed: ${err.message}`);
      return [];
    }
  },

  async searchTokens(query) {
    try {
      return await cachedGetLite(`/tokens/v2/search`, { query }, 30000);
    } catch (err) {
      logger.error(`Jupiter searchTokens failed: ${err.message}`);
      return [];
    }
  },

  async getTopTrending(interval = '1h') {
    if (!JUPITER_API_KEY) return [];
    try {
      const data = await cachedGet(`/tokens/v2/toptrending/${interval}`, {}, 30000);
      // API returns objects with .id as the mint address
      return Array.isArray(data) ? data.map((t) => t.id || t).filter(Boolean) : [];
    } catch (err) {
      logger.error(`Jupiter getTopTrending failed: ${err.message}`);
      return [];
    }
  },

  async getTopTraded(interval = '24h') {
    if (!JUPITER_API_KEY) return [];
    try {
      const data = await cachedGet(`/tokens/v2/toptraded/${interval}`, {}, 30000);
      return Array.isArray(data) ? data.map((t) => t.id || t).filter(Boolean) : [];
    } catch (err) {
      logger.error(`Jupiter getTopTraded failed: ${err.message}`);
      return [];
    }
  },

  async getSwapQuote({ inputMint = 'So11111111111111111111111111111111111111112', outputMint, amount }) {
    try {
      return await cachedGet('/swap/v1/quote', {
        inputMint,
        outputMint,
        amount: String(amount),
        slippageBps: '200',
      }, 10000);
    } catch (err) {
      logger.error(`Jupiter getSwapQuote failed: ${err.message}`);
      return null;
    }
  },
};
