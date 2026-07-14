const { createApiClient } = require('../../utils/apiClient');
const logger = require('../../utils/logger');

const { cachedGet } = createApiClient({
  baseURL: 'https://api.rugcheck.xyz',
  rateLimitConfig: { maxRequests: 30, windowMs: 60000 },
  cacheTTL: 60000,
  name: 'rugcheck',
});

module.exports = {
  async getTokenReport(mintAddress) {
    try {
      return await cachedGet(`/v1/tokens/${mintAddress}/report/summary`, {}, 120000);
    } catch (err) {
      logger.error(`RugCheck getTokenReport failed: ${err.message}`);
      return null;
    }
  },

  async getTokenFullReport(mintAddress) {
    try {
      return await cachedGet(`/v1/tokens/${mintAddress}/report`, {}, 120000);
    } catch (err) {
      logger.error(`RugCheck getTokenFullReport failed: ${err.message}`);
      return null;
    }
  },

  async getNewTokens() {
    try {
      return await cachedGet('/v1/stats/new_tokens', {}, 15000);
    } catch (err) {
      logger.error(`RugCheck getNewTokens failed: ${err.message}`);
      return [];
    }
  },

  async getTrendingTokens() {
    try {
      return await cachedGet('/v1/stats/trending', {}, 30000);
    } catch (err) {
      logger.error(`RugCheck getTrendingTokens failed: ${err.message}`);
      return [];
    }
  },

  async getInsiderGraph(mintAddress) {
    try {
      return await cachedGet(`/v1/tokens/${mintAddress}/insiders/graph`, {}, 300000);
    } catch (err) {
      logger.error(`RugCheck getInsiderGraph failed: ${err.message}`);
      return null;
    }
  },

  async getLockerInfo(mintAddress) {
    try {
      return await cachedGet(`/v1/tokens/${mintAddress}/lockers`, {}, 300000);
    } catch (err) {
      logger.error(`RugCheck getLockerInfo failed: ${err.message}`);
      return [];
    }
  },
};
