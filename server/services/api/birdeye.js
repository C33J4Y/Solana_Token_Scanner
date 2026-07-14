const { createApiClient } = require('../../utils/apiClient');
const logger = require('../../utils/logger');

const apiKey = process.env.BIRDEYE_API_KEY;

const { cachedGet } = createApiClient({
  baseURL: 'https://public-api.birdeye.so',
  headers: {
    'X-API-KEY': apiKey || '',
    'x-chain': 'solana',
  },
  rateLimitConfig: { maxRequests: 10, windowMs: 60000 },
  cacheTTL: 60000,
  name: 'birdeye',
});

module.exports = {
  isConfigured() {
    return !!apiKey;
  },

  async getTokenPrice(address) {
    if (!apiKey) return null;
    try {
      return await cachedGet('/defi/price', { address }, 30000);
    } catch (err) {
      logger.error(`Birdeye getTokenPrice failed: ${err.message}`);
      return null;
    }
  },

  async getTokenOverview(address) {
    if (!apiKey) return null;
    try {
      return await cachedGet('/defi/token_overview', { address }, 60000);
    } catch (err) {
      logger.error(`Birdeye getTokenOverview failed: ${err.message}`);
      return null;
    }
  },

  async getOHLCV(address, { type = '15m', timeFrom, timeTo } = {}) {
    if (!apiKey) return null;
    try {
      const params = { address, type };
      if (timeFrom) params.time_from = timeFrom;
      if (timeTo) params.time_to = timeTo;
      return await cachedGet('/defi/ohlcv', params, 120000);
    } catch (err) {
      logger.error(`Birdeye getOHLCV failed: ${err.message}`);
      return null;
    }
  },

  async getTokenSecurity(address) {
    if (!apiKey) return null;
    try {
      return await cachedGet('/defi/token_security', { address }, 300000);
    } catch (err) {
      logger.error(`Birdeye getTokenSecurity failed: ${err.message}`);
      return null;
    }
  },

  /**
   * Micro-cap screener via Birdeye v3 token list — filters by market cap /
   * liquidity / volume server-side so one call returns charter-band tokens
   * sorted by 24h volume. Returns an array of token objects (each has .address).
   * Verified on the free tier. Throttle callers to conserve the daily quota.
   */
  async getTokenListFiltered({ minLiquidity, minMarketCap, maxMarketCap, minVolume, limit = 50, offset = 0 } = {}) {
    if (!apiKey) return [];
    try {
      const params = { sort_by: 'volume_24h_usd', sort_type: 'desc', offset, limit };
      if (minLiquidity != null) params.min_liquidity = minLiquidity;
      if (minMarketCap != null) params.min_market_cap = minMarketCap;
      if (maxMarketCap != null) params.max_market_cap = maxMarketCap;
      if (minVolume != null) params.min_volume_24h_usd = minVolume;
      const data = await cachedGet('/defi/v3/token/list', params, 60000);
      const items = data?.data?.items || data?.data?.tokens || [];
      return Array.isArray(items) ? items : [];
    } catch (err) {
      logger.error(`Birdeye getTokenListFiltered failed: ${err.message}`);
      return [];
    }
  },
};
