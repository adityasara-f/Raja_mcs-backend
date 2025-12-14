# Raja–Mantri–Chor–Sipahi (Backend)
Backend-only API for the Raja–Mantri–Chor–Sipahi game.

## Tech
- Node.js + Express + TypeScript
- In-memory storage (data resets on server restart)

## Setup
```bash
npm.cmd install
npm.cmd run dev
```
Server runs on `http://localhost:3000` by default.

## API
### Create room
`POST /room/create`
```json
{ "playerName": "Aditya" }
```
Response:
```json
{ "roomId": "...", "playerId": "..." }
```

### Join room
`POST /room/join`
```json
{ "roomId": "...", "playerName": "P2" }
```
Response:
```json
{ "roomId": "...", "playerId": "..." }
```

### List players (no roles)
`GET /room/players/:roomId`
Response:
```json
{
  "roomId": "...",
  "active": [{"playerId":"...","name":"..."}],
  "waitlist": [{"playerId":"...","name":"..."}]
}
```

### Room state (debug-friendly)
`GET /room/state/:roomId`
Returns status/round plus active + waitlist.

### Assign roles (system)
`POST /room/assign/:roomId`
- Requires exactly 4 **active** players in the room.

### Get my role (private)
`GET /role/me/:roomId/:playerId`

### Submit guess (Mantri only)
`POST /guess/:roomId`
```json
{ "playerId": "<mantriPlayerId>", "guessedPlayerId": "<someActivePlayerId>" }
```

### Get result
`GET /result/:roomId`
Returns roles + round points + updated total scores (for the active 4 players).

### Next round (multi-round)
`POST /room/next-round/:roomId`
- Allowed only after `result` exists (room status `completed`).
- If the waitlist has **>= 4** players, the next round uses the next 4 from the waitlist and pushes previous players to the end of the waitlist.
- Otherwise, the same 4 players play the next round again.

### Leaderboard
`GET /leaderboard/:roomId`

## Typical Postman flow (single round)
1. `POST /room/create` (Player 1)
2. `POST /room/join` x3 (Players 2–4)
3. `POST /room/assign/:roomId`
4. Each active player calls `GET /role/me/:roomId/:playerId` to see their own role
5. The Mantri calls `POST /guess/:roomId`
6. Everyone calls `GET /result/:roomId`
7. Optional: `GET /leaderboard/:roomId`

## Testing waitlist
- Join more than 4 players: the 5th+ players will be returned as `{ queued: true, position: N }`.
- `GET /room/players/:roomId` will show them under `waitlist`.

## Testing multiple rounds
1. Finish a round (through `/guess` and `/result`).
2. Call `POST /room/next-round/:roomId`.
3. Call `POST /room/assign/:roomId` again.
4. Repeat guess/result.
Totals accumulate in `/leaderboard/:roomId`.

## WebSocket (real-time notifications)
Connect to:
- `ws://localhost:3000/ws?roomId=<roomId>` (spectator: public events only)
- `ws://localhost:3000/ws?roomId=<roomId>&playerId=<playerId>` (player: public events + private `role_assigned`)

Events you’ll receive (JSON messages):
- `player_joined`
- `roles_assigned`
- `role_assigned` (private to that playerId)
- `guess_submitted`
- `result_ready`
- `round_started`

## Error format
Errors are returned as:
```json
{ "error": { "code": "SOME_CODE", "message": "Human readable message" } }
```
