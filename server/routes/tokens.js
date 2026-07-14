const express = require('express');
const scanResultsRepo = require('../database/repositories/scanResultsRepo');
const ohlcvRepo = require('../database/repositories/ohlcvRepo');
const { enrichToken, rugcheck, helius, birdeye } = require('../services/api');
const logger = require('../utils/logger');

module.exports = function () {
  const router = express.Router();

  // GET /api/tokens/search?q=
  router.get('/search', (req, res) => {
    const query = req.query.q || '';
    if (!query) return res.json([]);
    const results = scanResultsRepo.search(query);
    res.json(results);
  });

  // GET /api/tokens/:mint — full enriched token data
  router.get('/:mint', async (req, res) => {
    try {
      const { mint } = req.params;

      // Check DB cache first
      let cached = scanResultsRepo.getByMint(mint);

      // Enrich from APIs if stale or missing — but with a timeout so we don't hang
      if (!cached || Date.now() - cached.last_updated_at > 60000) {
        try {
          const enrichPromise = enrichToken(mint);
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error('enrichToken timed out')), 15000)
          );
          const enriched = await Promise.race([enrichPromise, timeoutPromise]);
          if (enriched) {
            scanResultsRepo.upsert(enriched);
            cached = scanResultsRepo.getByMint(mint);
          }
        } catch (enrichErr) {
          logger.warn(`Token enrichment failed for ${mint}: ${enrichErr.message}, using cached data`);
          // Fall through — return stale cached data if available
        }
      }

      if (!cached) {
        return res.status(404).json({ error: true, message: 'Token not found' });
      }

      res.json(cached);
    } catch (err) {
      logger.error(`Token detail failed: ${err.message}`);
      res.status(500).json({ error: true, message: err.message });
    }
  });

  // GET /api/tokens/:mint/ohlcv
  router.get('/:mint/ohlcv', async (req, res) => {
    try {
      const { mint } = req.params;
      const interval = req.query.interval || '15m';
      const hours = parseInt(req.query.hours) || 24;
      const now = Math.floor(Date.now() / 1000);
      const from = now - hours * 3600;

      // Check cache
      let candles = ohlcvRepo.get(mint, interval, from * 1000, now * 1000);

      if (candles.length === 0 && birdeye.isConfigured()) {
        // Fetch from Birdeye
        const data = await birdeye.getOHLCV(mint, { type: interval, timeFrom: from, timeTo: now });
        if (data?.data?.items) {
          const items = data.data.items.map((c) => ({
            mintAddress: mint,
            timestamp: c.unixTime * 1000,
            interval,
            open: c.o,
            high: c.h,
            low: c.l,
            close: c.c,
            volume: c.v,
          }));
          ohlcvRepo.bulkInsert(items);
          candles = items;
        }
      }

      res.json(candles);
    } catch (err) {
      logger.error(`OHLCV fetch failed: ${err.message}`);
      res.status(500).json({ error: true, message: err.message });
    }
  });

  // GET /api/tokens/:mint/report — RugCheck report
  router.get('/:mint/report', async (req, res) => {
    try {
      const report = await rugcheck.getTokenFullReport(req.params.mint);
      res.json(report || { error: true, message: 'No report available' });
    } catch (err) {
      logger.error(`RugCheck report failed: ${err.message}`);
      res.status(500).json({ error: true, message: err.message });
    }
  });

  // GET /api/tokens/:mint/holders — top holders
  router.get('/:mint/holders', async (req, res) => {
    try {
      if (!helius.isConfigured()) {
        return res.json({ holders: [], message: 'Helius API key not configured' });
      }
      const holders = await helius.getTokenLargestAccounts(req.params.mint);
      const supply = await helius.getTokenSupply(req.params.mint);
      res.json({ holders, supply });
    } catch (err) {
      logger.error(`Holders fetch failed: ${err.message}`);
      res.status(500).json({ error: true, message: err.message });
    }
  });

  return router;
};
