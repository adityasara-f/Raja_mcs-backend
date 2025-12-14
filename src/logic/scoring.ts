import type { Player, Role, RoomResult } from '../types/game';

const DEFAULT_POINTS: Record<Role, number> = {
  Raja: 1000,
  Mantri: 800,
  Sipahi: 500,
  Chor: 0,
};

export function computeRoundResult(params: {
  round: number;
  players: Player[];
  mantriPlayerId: string;
  guessedPlayerId: string;
}): RoomResult {
  const { round, players, mantriPlayerId, guessedPlayerId } = params;

  const chor = players.find((p) => p.role === 'Chor');
  if (!chor) throw new Error('Chor role missing');

  const correct = guessedPlayerId === chor.playerId;

  const perPlayerPoints = new Map<string, number>();

  if (correct) {
    for (const p of players) {
      if (!p.role) throw new Error('Role missing');
      perPlayerPoints.set(p.playerId, DEFAULT_POINTS[p.role]);
    }
  } else {
    // Raja always keeps 1000.
    const raja = players.find((p) => p.role === 'Raja');
    if (!raja) throw new Error('Raja role missing');

    perPlayerPoints.set(raja.playerId, DEFAULT_POINTS.Raja);

    // Chor steals Mantri + Sipahi points
    const stolen = DEFAULT_POINTS.Mantri + DEFAULT_POINTS.Sipahi;
    perPlayerPoints.set(chor.playerId, stolen);

    // Mantri & Sipahi get 0
    for (const p of players) {
      if (p.role === 'Mantri' || p.role === 'Sipahi') perPlayerPoints.set(p.playerId, 0);
    }
  }

  const resultPlayers = players.map((p) => {
    if (!p.role) throw new Error('Role missing');
    const roundPoints = perPlayerPoints.get(p.playerId);
    if (roundPoints === undefined) throw new Error('Round points missing');

    return {
      playerId: p.playerId,
      name: p.name,
      role: p.role,
      roundPoints,
      totalScore: p.totalScore + roundPoints,
    };
  });

  return {
    round,
    correct,
    guessedPlayerId,
    chorPlayerId: chor.playerId,
    mantriPlayerId,
    players: resultPlayers,
  };
}
