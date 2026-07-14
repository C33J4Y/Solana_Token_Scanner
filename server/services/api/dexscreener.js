const { createApiClient } = require('../../utils/apiClient');
const logger = require('../../utils/logger');

const { cachedGet, client } = createApiClient({
  baseURL: 'https://api.dexscreener.com',
  rateLimitConfig: { maxRequests: 50, windowMs: 60000 },
  cacheTTL: 15000,
  name: 'dexscreener',
});

module.exports = {
  async getTokenPairs(tokenAddress) {
    try {
      return await cachedGet(`/tokens/v1/solana/${tokenAddress}`);
    } catch (err) {
      logger.error(`DexScreener getTokenPairs failed: ${err.message}`);
      return null;
    }
  },

  async getPairByAddress(pairAddress) {
    try {
      return await cachedGet(`/pairs/v1/solana/${pairAddress}`);
    } catch (err) {
      logger.error(`DexScreener getPairByAddress failed: ${err.message}`);
      return null;
    }
  },

  async searchPairs(query) {
    try {
      return await cachedGet('/latest/dex/search', { q: query });
    } catch (err) {
      logger.error(`DexScreener searchPairs failed: ${err.message}`);
      return null;
    }
  },

  async getLatestTokenProfiles() {
    try {
      return await cachedGet('/token-profiles/latest/v1', {}, 10000);
    } catch (err) {
      logger.error(`DexScreener getLatestTokenProfiles failed: ${err.message}`);
      return [];
    }
  },

  async getLatestBoosts() {
    try {
      return await cachedGet('/token-boosts/latest/v1', {}, 30000);
    } catch (err) {
      logger.error(`DexScreener getLatestBoosts failed: ${err.message}`);
      return [];
    }
  },

  async getTopBoosts() {
    try {
      return await cachedGet('/token-boosts/top/v1', {}, 30000);
    } catch (err) {
      logger.error(`DexScreener getTopBoosts failed: ${err.message}`);
      return [];
    }
  },

  async getTokenOrders(tokenAddress) {
    try {
      return await cachedGet(`/orders/v1/solana/${tokenAddress}`, {}, 60000);
    } catch (err) {
      logger.error(`DexScreener getTokenOrders failed: ${err.message}`);
      return [];
    }
  },
};
