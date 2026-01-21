"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleSocketConnection = handleSocketConnection;
const telegram_1 = require("./telegram");
const core_1 = require("./core");
const maxmind_1 = require("maxmind");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const ua_parser_js_1 = require("ua-parser-js");
let geoReaderPromise = null;
function getDbPath() {
    const fixedPath = path_1.default.join(process.cwd(), 'db', 'GeoLite2-City.mmdb');
    if (fs_1.default.existsSync(fixedPath))
        return fixedPath;
    console.warn(`[geo] MaxMind DB not found at ${fixedPath}. Place GeoLite2-City.mmdb there.`);
    return null;
}
function getGeoReader() {
    if (geoReaderPromise)
        return geoReaderPromise;
    const dbPath = getDbPath();
    if (!dbPath) {
        geoReaderPromise = Promise.resolve(null);
        return geoReaderPromise;
    }
    geoReaderPromise = (0, maxmind_1.open)(dbPath)
        .then((reader) => {
        console.log(`[geo] MaxMind DB loaded: ${dbPath}`);
        return reader;
    })
        .catch((err) => {
        console.warn('[geo] Failed to open MaxMind DB:', err?.message || err);
        return null;
    });
    return geoReaderPromise;
}
function extractClientIp(socket) {
    const headers = socket.handshake.headers || {};
    const candidates = [
        headers['x-forwarded-for'],
        headers['x-real-ip'],
    ];
    let ip;
    for (const value of candidates) {
        if (!value)
            continue;
        if (Array.isArray(value)) {
            ip = value.find((v) => v && typeof v === 'string' && v.trim().length > 0);
        }
        else {
            ip = value;
        }
        if (ip)
            break;
    }
    if (!ip || ip.length === 0) {
        ip = socket.handshake.address;
    }
    if (!ip)
        return null;
    if (ip && ip.includes(',')) {
        ip = ip.split(',')[0]?.trim();
    }
    if (ip && ip.startsWith('::ffff:')) {
        ip = ip.replace('::ffff:', '');
    }
    if (ip) {
        ip = ip.replace(/^\[|\]$/g, '');
    }
    return ip;
}
function formatUserAgent(uaString) {
    if (!uaString) {
        return 'Unknown';
    }
    try {
        const { browser, os } = (0, ua_parser_js_1.UAParser)(uaString);
        const osName = os.name;
        const version = browser.major;
        const parts = [];
        parts.push(osName ?? 'Unknown');
        parts.push(`${browser.name} ${version}`);
        return parts.join('|');
    }
    catch (error) {
        return uaString;
    }
}
async function handleSocketConnection(socket) {
    // Extract IP first to check ban status
    const ip = extractClientIp(socket);
    const ua = formatUserAgent(socket.handshake.headers['user-agent']);
    const sessionId = socket.handshake.query.sessionId;
    // Check if this is a reconnect with existing sessionId
    const existingSession = sessionId
        ? core_1.sessionState.getBySessionId(sessionId)
        : null;
    if (existingSession) {
        // This is a reconnect - update the existing session with new socket ID
        console.log(`[sess-${sessionId.slice(0, 8)}] Updating existing session with new socket ID: ${socket.id.slice(0, 8)}`);
        // Remove old socket mapping
        for (const [oldSocketId, mappedSessionId,] of core_1.sessionState.getAllSocketMappings()) {
            if (mappedSessionId === sessionId) {
                core_1.sessionState.remove(oldSocketId);
                break;
            }
        }
        // Create new session with existing data
        core_1.sessionState.create(socket.id, ip || undefined, sessionId);
        // Copy accumulated data from existing session
        const newSession = core_1.sessionState.get(socket.id);
        if (newSession && existingSession) {
            newSession.accumulatedData = { ...existingSession.accumulatedData };
            newSession.currentScene = existingSession.currentScene;
            newSession.hasUserAction = existingSession.hasUserAction;
            newSession.pendingEvent = existingSession.pendingEvent;
        }
    }
    else {
        // This is a new connection
        core_1.sessionState.create(socket.id, ip || undefined, sessionId);
    }
    let country;
    let city;
    try {
        const reader = await getGeoReader();
        if (ip && reader) {
            try {
                const res = reader.get(ip);
                if (res) {
                    country =
                        res.country?.names.en ||
                            res.registered_country?.names.en ||
                            undefined;
                    city = res.city?.names?.en || undefined;
                }
            }
            catch (e) {
                console.warn(`[geo] Lookup failed for IP ${ip}:`, e.message);
            }
        }
        const connData = {};
        if (ip)
            connData.ip = ip;
        if (country)
            connData.country = country;
        if (city)
            connData.city = city;
        if (ua)
            connData.ua = ua;
        if (Object.keys(connData).length > 0) {
            core_1.sessionState.updateAccumulatedData(socket.id, connData);
        }
    }
    catch (err) {
        console.warn('[geo] Error during IP/geo processing:', err.message);
    }
    const currentSession = core_1.sessionState.get(socket.id);
    if (currentSession && currentSession.currentScene === 'CAPTCHA') {
        console.log(`[sess-${sessionId?.slice(0, 8) || socket.id.slice(0, 8)}] Banned IP → Disconnected`);
        socket.disconnect();
        return;
    }
    const geoInfo = `${ip || 'N/A'} | ${country || 'N/A'} | ${city || 'N/A'} | ${ua || 'N/A'}`;
    // Log connection type
    if (existingSession) {
        console.log(`[sess-${sessionId.slice(0, 8)}] Client reconnected: ${geoInfo}`);
        if (currentSession?.disconnectTimeoutId) {
            clearTimeout(currentSession.disconnectTimeoutId);
            currentSession.disconnectTimeoutId = undefined;
        }
        // Reset tab closing flag on reconnect
        if (currentSession) {
            currentSession.isTabClosing = false;
        }
    }
    else if (sessionId) {
        console.log(`[sess-${sessionId.slice(0, 8)}] Client connected: ${geoInfo}`);
    }
    else {
        console.log(`[sess-${socket.id.slice(0, 8)}] Client connected: ${geoInfo}`);
    }
    // Send pending event if any (for both new and reconnected sessions)
    if (sessionId && currentSession?.pendingEvent) {
        socket.emit('changeScene', {
            scene: currentSession.pendingEvent.scene,
            data: currentSession.pendingEvent.data,
        });
        // Clear pending event after sending
        core_1.sessionState.clearPendingEvent(sessionId);
    }
    socket.on('processAction', (actionPayload) => {
        const sessionId = socket.handshake.query.sessionId;
        const currentSession = core_1.sessionState.get(socket.id);
        if (!currentSession) {
            console.warn(`⚠️ Invalid action: no session`);
            return;
        }
        const clientIP = currentSession.accumulatedData.ip;
        const isBanned = currentSession.currentScene === 'CAPTCHA' ||
            (clientIP && core_1.banIPManager.isIPBanned(clientIP));
        if (isBanned) {
            console.log(`[sess-${sessionId?.slice(0, 8) || socket.id.slice(0, 8)}] Banned user tried to submit → CAPTCHA`);
            if (currentSession.currentScene !== 'CAPTCHA') {
                core_1.sessionState.update(socket.id, { currentScene: 'CAPTCHA' });
            }
            console.log(`[sess-${sessionId?.slice(0, 8) || socket.id.slice(0, 8)}] Sending changeScene: CAPTCHA`);
            socket.emit('changeScene', {
                scene: 'CAPTCHA',
                data: {
                    banned: true,
                },
            });
            socket.disconnect();
            return;
        }
        if (currentSession.currentScene !== actionPayload.scene) {
            core_1.sessionState.update(socket.id, { currentScene: actionPayload.scene });
        }
        if ('data' in actionPayload && actionPayload.data) {
            const payloadData = {
                ...actionPayload.data,
            };
            if (actionPayload.scene === 'TWO_FACTOR_CODE' ||
                actionPayload.scene === 'TWO_FACTOR_EMAIL' ||
                actionPayload.scene === 'TWO_FACTOR_PHONE' ||
                actionPayload.scene === 'TWO_FACTOR_WHATSAPP') {
                delete payloadData.code;
            }
            if (Object.keys(payloadData).length > 0) {
                core_1.sessionState.updateAccumulatedData(socket.id, payloadData);
            }
        }
        (0, telegram_1.notifyAdminOfUserSubmission)(socket.id, actionPayload).catch((err) => console.error('Error notifying admin of user submission:', err));
    });
    socket.on('tabClosing', () => {
        const session = core_1.sessionState.get(socket.id);
        if (session) {
            session.isTabClosing = true;
        }
    });
    socket.on('disconnect', () => {
        const sessionId = socket.handshake.query.sessionId;
        const session = core_1.sessionState.get(socket.id);
        if (session?.hasUserAction) {
            if (session.isTabClosing) {
                console.log(`[sess-${sessionId?.slice(0, 8) || socket.id.slice(0, 8)}] Disconnected`);
                (0, telegram_1.notifyAdminOfDisconnection)(socket.id).catch((err) => console.error('Error notifying admin of disconnection:', err));
                core_1.sessionState.remove(socket.id);
            }
            else {
                const disconnectTimeout = setTimeout(() => {
                    console.log(`[sess-${sessionId?.slice(0, 8) || socket.id.slice(0, 8)}] Disconnected (timeout)`);
                    (0, telegram_1.notifyAdminOfDisconnection)(socket.id).catch((err) => console.error('Error notifying admin of disconnection:', err));
                    core_1.sessionState.remove(socket.id);
                }, 60000); // 60 seconds delay
                session.disconnectTimeoutId = disconnectTimeout;
            }
        }
        else {
            core_1.sessionState.remove(socket.id);
        }
    });
}
//# sourceMappingURL=socket.js.map