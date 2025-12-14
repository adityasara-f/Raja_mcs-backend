import { EventEmitter } from 'events';

export type RoomPlayerJoinedEvent = {
  roomId: string;
  playerId: string;
  name: string;
  queued: boolean;
  position?: number;
  activeCount: number;
  waitlistCount: number;
};

export type RoomRolesAssignedEvent = {
  roomId: string;
  round: number;
  activePlayers: { playerId: string; name: string }[];
};

export type PlayerRoleAssignedEvent = {
  roomId: string;
  round: number;
  playerId: string;
  role: 'Raja' | 'Mantri' | 'Chor' | 'Sipahi';
};

export type RoomGuessSubmittedEvent = {
  roomId: string;
  round: number;
  mantriPlayerId: string;
  guessedPlayerId: string;
};

export type RoomResultReadyEvent = {
  roomId: string;
  round: number;
  correct: boolean;
};

export type RoomRoundStartedEvent = {
  roomId: string;
  round: number;
  activePlayers: { playerId: string; name: string }[];
  waitlistCount: number;
};

export type Events = {
  'room:player_joined': (payload: RoomPlayerJoinedEvent) => void;
  'room:roles_assigned': (payload: RoomRolesAssignedEvent) => void;
  'player:role_assigned': (payload: PlayerRoleAssignedEvent) => void;
  'room:guess_submitted': (payload: RoomGuessSubmittedEvent) => void;
  'room:result_ready': (payload: RoomResultReadyEvent) => void;
  'room:round_started': (payload: RoomRoundStartedEvent) => void;
};

class TypedEventBus extends EventEmitter {
  override on<K extends keyof Events>(event: K, listener: Events[K]): this {
    return super.on(event, listener);
  }
  override emit<K extends keyof Events>(event: K, ...args: Parameters<Events[K]>): boolean {
    return super.emit(event, ...args);
  }
}

export const bus = new TypedEventBus();
