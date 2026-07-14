const scannerRoutes = require('./scanner');
const tokensRoutes = require('./tokens');

function setupRoutes(app, socketManager) {
  app.use('/api/scanner', scannerRoutes(socketManager));
  app.use('/api/tokens', tokensRoutes());
}

module.exports = setupRoutes;
