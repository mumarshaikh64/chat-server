// In-memory map of userId -> Set<socketId> for routing & online status
const userSockets = new Map();

// In-memory map of userId -> peerUserId for active WebRTC calls
const activeCalls = new Map();

function addUserSocket(userId, socketId) {
  if (!userSockets.has(userId)) {
    userSockets.set(userId, new Set());
  }
  userSockets.get(userId).add(socketId);
  return userSockets.get(userId).size;
}

function removeUserSocket(userId, socketId) {
  const sockets = userSockets.get(userId);
  if (!sockets) return 0;
  sockets.delete(socketId);
  if (sockets.size === 0) {
    userSockets.delete(userId);
    return 0;
  }
  return sockets.size;
}

function getUserSockets(userId) {
  return userSockets.get(userId) || new Set();
}

function isUserOnline(userId) {
  const sockets = userSockets.get(userId);
  return Boolean(sockets && sockets.size > 0);
}

module.exports = {
  userSockets,
  activeCalls,
  addUserSocket,
  removeUserSocket,
  getUserSockets,
  isUserOnline,
};
