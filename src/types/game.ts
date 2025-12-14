export type Role = 'Raja' | 'Mantri' | 'Chor' | 'Sipahi';
export type RoomStatus = 'waiting' | 'active' | 'completed';

export type PlayerPublic = {
  playerId: string;
  name: string;
};

export type Player = PlayerPublic & {
  role: Role | null;
  totalScore: number;
};

export type ResultPlayer = PlayerPublic & {
  role: Role;
  roundPoints: number;
  totalScore: number;
};

export type RoomResult = {
  round: number;
  correct: boolean;
  guessedPlayerId: string;
  chorPlayerId: string;
  mantriPlayerId: string;
  players: ResultPlayer[];
};

export type Room = {
  roomId: string;
  status: RoomStatus;
  round: number;

  /** All players who ever joined this room (for leaderboard persistence) */
  players: Player[];

  /** Exactly which players are playing the current round (max 4) */
  activePlayerIds: string[];

  /** FIFO queue of players waiting to play */
  waitlistPlayerIds: string[];

  guess:
    | {
        mantriPlayerId: string;
        guessedPlayerId: string;
        at: string;
      }
    | null;
  lastResult: RoomResult | null;
};
