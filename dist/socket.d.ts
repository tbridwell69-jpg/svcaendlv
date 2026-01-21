import type { Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from './flow-types';
export declare function handleSocketConnection(socket: Socket<ClientToServerEvents, ServerToClientEvents>): Promise<void>;
//# sourceMappingURL=socket.d.ts.map