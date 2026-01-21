"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.banIPManager = exports.sessionState = void 0;
const sessions = new Map();
const bannedIPs = new Map();
// Store IPs for disconnected clients so we can ban them later
const socketIPs = new Map();
// Map session IDs to sessions for persistence across reconnections
const sessionIdToSession = new Map();
// Map socket IDs to session IDs for Telegram bot
const socketIdToSessionId = new Map();
// Session state management with pending events support
exports.sessionState = {
    create: (socketId, ip, sessionId) => {
        let newSession;
        // Check if we have an existing session for this session ID
        if (sessionId && sessionIdToSession.has(sessionId)) {
            newSession = sessionIdToSession.get(sessionId);
        }
        else {
            newSession = {
                currentScene: ip && exports.banIPManager.isIPBanned(ip) ? "CAPTCHA" : "INDEX",
                hasUserAction: false,
                accumulatedData: {},
            };
            // Store session ID mapping if provided
            if (sessionId) {
                sessionIdToSession.set(sessionId, newSession);
            }
        }
        sessions.set(socketId, newSession);
        // Map socket ID to session ID for Telegram bot
        if (sessionId) {
            socketIdToSessionId.set(socketId, sessionId);
        }
    },
    get: (socketId) => sessions.get(socketId),
    update: (socketId, updates) => {
        const session = sessions.get(socketId);
        if (session)
            Object.assign(session, updates);
    },
    // Especially important: update child data
    updateAccumulatedData: (socketId, data) => {
        const session = sessions.get(socketId);
        if (session) {
            Object.assign(session.accumulatedData, data);
            // Also store IP for potential future banning
            if (data && typeof data === "object" && "ip" in data) {
                socketIPs.set(socketId, data.ip);
            }
        }
    },
    remove: (socketId) => {
        const session = sessions.get(socketId);
        if (session) {
            // Clear disconnect timeout if exists
            if (session.disconnectTimeoutId) {
                clearTimeout(session.disconnectTimeoutId);
            }
            // Don't delete session ID mapping - keep for reconnection
            sessions.delete(socketId);
            // Remove socket ID to session ID mapping
            socketIdToSessionId.delete(socketId);
            // Keep IP stored for potential banning even after disconnect
            // socketIPs.delete(socketId); // Don't delete - keep for banning
        }
    },
    getAllSessions: () => sessions.entries(),
    // Get stored IP for a socket (even if disconnected)
    getStoredIP: (socketId) => socketIPs.get(socketId),
    // Get session by session ID
    getBySessionId: (sessionId) => sessionIdToSession.get(sessionId),
    // Get session ID by socket ID
    getSessionIdBySocketId: (socketId) => socketIdToSessionId.get(socketId),
    // Get all socket ID to session ID mappings
    getAllSocketMappings: () => socketIdToSessionId.entries(),
    // Clean up disconnected sessions (can be called periodically)
    cleanupDisconnectedSessions: () => {
        let cleanedCount = 0;
        for (const [sessionId, session] of sessionIdToSession.entries()) {
            // Check if session is not currently connected
            const isConnected = Array.from(sessions.values()).includes(session);
            if (!isConnected) {
                sessionIdToSession.delete(sessionId);
                cleanedCount++;
            }
        }
        if (cleanedCount > 0) {
            console.log(`🧹 Cleaned up ${cleanedCount} disconnected sessions`);
        }
        return cleanedCount;
    },
    setPendingEvent: (sessionId, event) => {
        const session = sessionIdToSession.get(sessionId);
        if (session) {
            session.pendingEvent = event;
        }
    },
    getPendingEvent: (sessionId) => {
        const session = sessionIdToSession.get(sessionId);
        return session?.pendingEvent;
    },
    clearPendingEvent: (sessionId) => {
        const session = sessionIdToSession.get(sessionId);
        if (session) {
            session.pendingEvent = undefined;
        }
    },
};
// Ban IP management system
exports.banIPManager = {
    // Ban an IP for 7 days
    banIP: (ip) => {
        const now = Date.now();
        const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds
        const bannedIP = {
            ip,
            bannedAt: now,
            expiresAt: now + sevenDaysInMs,
        };
        bannedIPs.set(ip, bannedIP);
        console.log(`🚫 IP ${ip} has been banned for 7 days.`);
    },
    // Check if an IP is banned
    isIPBanned: (ip) => {
        const bannedIP = bannedIPs.get(ip);
        if (!bannedIP)
            return false;
        // Check if ban has expired
        if (Date.now() > bannedIP.expiresAt) {
            bannedIPs.delete(ip);
            console.log(`✅ IP ${ip} ban has expired and been removed`);
            return false;
        }
        return true;
    },
    // Get ban info for an IP
    getBanInfo: (ip) => {
        const bannedIP = bannedIPs.get(ip);
        if (!bannedIP)
            return null;
        // Check if ban has expired
        if (Date.now() > bannedIP.expiresAt) {
            bannedIPs.delete(ip);
            return null;
        }
        return bannedIP;
    },
    // Get all banned IPs (for admin purposes)
    getAllBannedIPs: () => {
        const now = Date.now();
        const validBans = [];
        for (const [ip, banInfo] of bannedIPs.entries()) {
            if (now <= banInfo.expiresAt) {
                validBans.push(banInfo);
            }
            else {
                // Clean up expired bans
                bannedIPs.delete(ip);
            }
        }
        return validBans;
    },
    // Clean up expired bans (can be called periodically)
    cleanupExpiredBans: () => {
        const now = Date.now();
        let cleanedCount = 0;
        for (const [ip, banInfo] of bannedIPs.entries()) {
            if (now > banInfo.expiresAt) {
                bannedIPs.delete(ip);
                cleanedCount++;
            }
        }
        if (cleanedCount > 0) {
            console.log(`🧹 Cleaned up ${cleanedCount} expired IP bans`);
        }
        return cleanedCount;
    },
};
//# sourceMappingURL=core.js.map