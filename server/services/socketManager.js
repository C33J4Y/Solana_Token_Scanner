const logger = require('../utils/logger');

function setupSockets(io) {
  io.on('connection', (socket) => {
    logger.info(`Client connected: ${socket.id}`);

    socket.on('subscribe', (channel) => {
      socket.join(channel);
      logger.debug(`${socket.id} subscribed to ${channel}`);
    });

    socket.on('unsubscribe', (channel) => {
      socket.leave(channel);
      logger.debug(`${socket.id} unsubscribed from ${channel}`);
    });

    socket.on('disconnect', () => {
      logger.debug(`Client disconnected: ${socket.id}`);
    });
  });

  const manager = {
    emitSignal(data) {
      io.to('signals').emit('signals:new', data);
    },

    emitScannerStatus(data) {
      io.emit('scanner:status', data);
    },

    getConnectedCount() {
      return io.engine.clientsCount;
    },
  };

  return manager;
}

module.exports = setupSockets;
