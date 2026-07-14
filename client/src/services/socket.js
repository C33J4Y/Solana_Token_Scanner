import { io } from 'socket.io-client';

const socket = io({ autoConnect: false, transports: ['websocket', 'polling'] });

export function connectSocket() {
  if (!socket.connected) {
    socket.connect();
  }
}

export function disconnectSocket() {
  socket.disconnect();
}

export function subscribeChannel(channel, eventSuffix, handler) {
  socket.emit('subscribe', channel);
  const eventName = `${channel}:${eventSuffix}`;
  socket.on(eventName, handler);
  return () => {
    socket.off(eventName, handler);
    socket.emit('unsubscribe', channel);
  };
}

export function onScannerStatus(handler) {
  socket.on('scanner:status', handler);
  return () => socket.off('scanner:status', handler);
}

export { socket };
