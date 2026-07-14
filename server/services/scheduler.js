const logger = require('../utils/logger');

function createScheduler(socketManager) {
  const intervals = [];

  logger.info('Scheduler initialized (no jobs active until scanner is started)');

  return {
    addInterval(name, fn, ms) {
      const id = setInterval(async () => {
        try {
          await fn();
        } catch (err) {
          logger.error(`Scheduler job [${name}] failed: ${err.message}`);
        }
      }, ms);
      intervals.push({ name, id });
      logger.info(`Scheduler job [${name}] started (every ${ms}ms)`);
      return id;
    },

    stopAll() {
      for (const { name, id } of intervals) {
        clearInterval(id);
        logger.info(`Scheduler job [${name}] stopped`);
      }
      intervals.length = 0;
    },

    getJobs() {
      return intervals.map(({ name }) => name);
    },
  };
}

module.exports = { createScheduler };
