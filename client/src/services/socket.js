import { io } from 'socket.io-client';

let socket = null;

export function connectSocket() {
  if (socket && socket.connected) {
    return socket;
  }
  if (socket) {
    socket.connect();
    return socket;
  }

  socket = io('/', {
    withCredentials: true,
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1500,
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
