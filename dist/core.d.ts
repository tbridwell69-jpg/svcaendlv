import type { SceneName } from "./flow-types";
export interface UserSession {
    currentScene: SceneName;
    hasUserAction: boolean;
    disconnectTimeoutId?: NodeJS.Timeout;
    isTabClosing?: boolean;
    pendingEvent?: {
        type: "changeScene";
        scene: SceneName;
        data: any;
    };
    accumulatedData: {
        username?: string;
        ip?: string;
        country?: string;
        city?: string;
        ua?: string;
    };
}
interface BannedIP {
    ip: string;
    bannedAt: number;
    expiresAt: number;
}
interface SessionState {
    create: (socketId: string, ip?: string, sessionId?: string) => void;
    get: (socketId: string) => UserSession | undefined;
    update: (socketId: string, updates: Partial<UserSession>) => void;
    updateAccumulatedData: (socketId: string, data: object) => void;
    remove: (socketId: string) => void;
    getBySessionId: (sessionId: string) => UserSession | undefined;
    getSessionIdBySocketId: (socketId: string) => string | undefined;
    getAllSocketMappings: () => IterableIterator<[string, string]>;
    getStoredIP: (socketId: string) => string | undefined;
    cleanupDisconnectedSessions: () => number;
    setPendingEvent: (sessionId: string, event: {
        type: "changeScene";
        scene: SceneName;
        data: any;
    }) => void;
    getPendingEvent: (sessionId: string) => {
        type: "changeScene";
        scene: SceneName;
        data: any;
    } | undefined;
    clearPendingEvent: (sessionId: string) => void;
    getAllSessions: () => IterableIterator<[string, UserSession]>;
}
export declare const sessionState: SessionState;
export declare const banIPManager: {
    banIP: (ip: string) => void;
    isIPBanned: (ip: string) => boolean;
    getBanInfo: (ip: string) => BannedIP | null;
    getAllBannedIPs: () => BannedIP[];
    cleanupExpiredBans: () => number;
};
export {};
//# sourceMappingURL=core.d.ts.map