const axios = require('axios');
const RateLimiter = require('./rateLimiter');
const logger = require('./logger');

const cache = new Map();

// Live health registry, keyed by client name. Populated from real request
// outcomes so the dashboard status lights reflect actual API reachability.
const healthRegistry = new Map();
function recordHealth(name, entry) {
  healthRegistry.set(name, { ...entry, at: Date.now() });
}
function getApiClientHealth() {
  return Object.fromEntries(healthRegistry);
}

function createApiClient({ baseURL, headers = {}, rateLimitConfig, cacheTTL = 30000, name = 'api' }) {
  const limiter = new RateLimiter({ ...rateLimitConfig, name });

  const client = axios.create({
    baseURL,
    headers,
    timeout: 15000,
  });

  // Request interceptor for rate limiting
  client.interceptors.request.use(async (config) => {
    await limiter.acquire();
    config.metadata = { start: Date.now() };
    logger.debug(`[${name}] ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  });

  // Response interceptor for error handling + health tracking
  client.interceptors.response.use(
    (response) => {
      const start = response.config?.metadata?.start;
      recordHealth(name, { status: 'ok', latencyMs: start ? Date.now() - start : null });
      return response;
    },
    async (error) => {
      const status = error.response?.status;
      const url = error.config?.url;

      if (status === 429) {
        const retryCount = error.config._retryCount || 0;
        if (retryCount >= 2) {
          logger.error(`[${name}] Rate limited on ${url} after ${retryCount + 1} attempts, giving up`);
          recordHealth(name, { status: 'down', code: 429 });
          throw error;
        }
        error.config._retryCount = retryCount + 1;
        logger.warn(`[${name}] Rate limited on ${url}, retry ${retryCount + 1}/2 after 5s...`);
        await new Promise((r) => setTimeout(r, 5000));
        return client.request(error.config);
      }

      if (status >= 500 && !error.config._retried) {
        logger.warn(`[${name}] Server error ${status} on ${url}, retrying...`);
        error.config._retried = true;
        await new Promise((r) => setTimeout(r, 2000));
        return client.request(error.config);
      }

      logger.error(`[${name}] Request failed: ${status || 'network'} ${url}`);
      recordHealth(name, { status: 'down', code: status || 'network' });
      throw error;
    }
  );

  async function cachedGet(url, params = {}, ttl = cacheTTL) {
    const cacheKey = `${name}:${url}:${JSON.stringify(params)}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.time < ttl) {
      return cached.data;
    }
    const response = await client.get(url, { params });
    cache.set(cacheKey, { data: response.data, time: Date.now() });
    return response.data;
  }

  // Periodic cache cleanup
  setInterval(() => {
    const now = Date.now();
    for (const [key, val] of cache) {
      if (now - val.time > cacheTTL * 3) cache.delete(key);
    }
  }, 60000);

  return { client, cachedGet, limiter };
}

module.exports = { createApiClient, getApiClientHealth };
