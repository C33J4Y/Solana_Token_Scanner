const { createApiClient } = require('../../utils/apiClient');
const logger = require('../../utils/logger');

const apiKey = process.env.HELIUS_API_KEY;
const BASE_URL = `https://mainnet.helius-rpc.com`;

const { client } = createApiClient({
  baseURL: BASE_URL,
  rateLimitConfig: { maxRequests: 8, windowMs: 1000 },
  cacheTTL: 30000,
  name: 'helius',
});

async function rpcCall(method, params) {
  if (!apiKey) return null;
  try {
    const response = await client.post(`/?api-key=${apiKey}`, {
      jsonrpc: '2.0',
      id: 1,
      method,
      params,
    });
    return response.data?.result || null;
  } catch (err) {
    logger.error(`Helius RPC ${method} failed: ${err.message}`);
    return null;
  }
}

module.exports = {
  isConfigured() {
    return !!apiKey;
  },

  async getAsset(mintAddress) {
    return rpcCall('getAsset', { id: mintAddress });
  },

  async getAssetsByOwner(ownerAddress, { page = 1, limit = 100 } = {}) {
    return rpcCall('getAssetsByOwner', {
      ownerAddress,
      page,
      limit,
      displayOptions: { showFungible: true },
    });
  },

  async getSignaturesForAddress(address, { limit = 20, before } = {}) {
    const params = [address, { limit }];
    if (before) params[1].before = before;
    return rpcCall('getSignaturesForAddress', params);
  },

  async getTokenLargestAccounts(mintAddress) {
    if (!apiKey) return null;
    try {
      const response = await client.post(`/?api-key=${apiKey}`, {
        jsonrpc: '2.0',
        id: 1,
        method: 'getTokenLargestAccounts',
        params: [mintAddress],
      });
      return response.data?.result?.value || [];
    } catch (err) {
      logger.error(`Helius getTokenLargestAccounts failed: ${err.message}`);
      return [];
    }
  },

  async getTokenSupply(mintAddress) {
    if (!apiKey) return null;
    try {
      const response = await client.post(`/?api-key=${apiKey}`, {
        jsonrpc: '2.0',
        id: 1,
        method: 'getTokenSupply',
        params: [mintAddress],
      });
      return response.data?.result?.value || null;
    } catch (err) {
      logger.error(`Helius getTokenSupply failed: ${err.message}`);
      return null;
    }
  },
};
