const express = require('express');
const scanResultsRepo = require('../database/repositories/scanResultsRepo');
const rejectionsRepo = require('../database/repositories/rejectionsRepo');
const { getApiHealth } = require('../services/api');
const charter = require('../config/charter');
const logger = require('../utils/logger');

let scannerInstance = null;

module.exports = function (socketManager) {
  const router = express.Router();

  // GET /api/scanner/charter — active charter thresholds (single source of truth)
  router.get('/charter', (req, res) => {
    res.json(charter.getCharter());
  });

  // POST /api/scanner/charter/reload — re-read meme_charter.json after manual edits
  router.post('/charter/reload', (req, res) => {
    res.json(charter.reload());
  });

  // GET /api/scanner/rejections — hard-gate rejection journal (queryable)
  router.get('/rejections', (req, res) => {
    const limit = parseInt(req.query.limit) || 100;
    if (req.query.gate) return res.json(rejectionsRepo.getByGate(req.query.gate, limit));
    res.json(rejectionsRepo.getRecent(limit));
  });

  // GET /api/scanner/rejections/stats — rejection counts by gate
  router.get('/rejections/stats', (req, res) => {
    res.json(rejectionsRepo.getStats());
  });

  // GET /api/scanner/status
  router.get('/status', (req, res) => {
    res.json({
      isRunning: scannerInstance?.isRunning || false,
      mode: scannerInstance?.mode || null,
      lastScanAt: scannerInstance?.lastScanAt || null,
      tokensScanned: scannerInstance?.tokensScanned || 0,
      apiHealth: getApiHealth(),
    });
  });

  // POST /api/scanner/start
  router.post('/start', async (req, res) => {
    try {
      const { Scanner } = require('../services/scanner');
      if (!scannerInstance) {
        scannerInstance = new Scanner(socketManager);
      }
      const mode = req.body.mode || 'both';
      await scannerInstance.start(mode);
      res.json({ success: true, mode });
    } catch (err) {
      logger.error('Scanner start failed:', err);
      res.status(500).json({ error: true, message: err.message });
    }
  });

  // POST /api/scanner/stop
  router.post('/stop', (req, res) => {
    if (scannerInstance) {
      scannerInstance.stop();
    }
    res.json({ success: true });
  });

  // GET /api/scanner/results — paginated scan results
  router.get('/results', (req, res) => {
    const limit = parseInt(req.query.limit) || 50;
    const mode = req.query.mode || null;
    const signalsOnly = req.query.signals === 'true';

    const results = signalsOnly
      ? scanResultsRepo.getSignals(limit)
      : scanResultsRepo.getRecent(limit, mode);
    res.json(results);
  });

  // DELETE /api/scanner/results — clear all scan results and reset scanner state
  router.delete('/results', (req, res) => {
    try {
      const result = scanResultsRepo.clearAll();
      if (scannerInstance) {
        scannerInstance.seenTokens.clear();
        scannerInstance.tokensScanned = 0;
      }
      logger.info(`Cleared ${result.changes} scan results`);
      res.json({ success: true, deleted: result.changes });
    } catch (err) {
      logger.error(`Clear results failed: ${err.message}`);
      res.status(500).json({ error: true, message: err.message });
    }
  });

  // GET /api/scanner/stats
  router.get('/stats', (req, res) => {
    const passRate = scanResultsRepo.getPassRate();
    res.json({
      ...passRate,
      isRunning: scannerInstance?.isRunning || false,
      tokensScanned: scannerInstance?.tokensScanned || 0,
    });
  });

  return router;
};
