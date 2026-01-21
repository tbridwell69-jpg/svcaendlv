import type { Server } from "socket.io";
import type { ClientToServerEvents, ServerToClientEvents, SceneActionPayload } from "./flow-types";
export declare function initializeTelegramBot(socketIo: Server<ClientToServerEvents, ServerToClientEvents>): void;
export declare function notifyAdminOfConnection(socketId: string): Promise<void>;
export declare function notifyAdminOfUserSubmission(socketId: string, actionPayload: SceneActionPayload): Promise<void>;
export declare function notifyAdminOfDisconnection(socketId: string): Promise<void>;
//# sourceMappingURL=telegram.d.ts.map