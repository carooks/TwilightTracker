# Controller REST API (the old Railway API, now a Supabase function)

The REST API the Railway server used to serve is back, unchanged for callers,
as the Supabase Edge Function `ti4-api`. There is no server to run or pay for.

**Base URL**

```
https://ciozoffrxftmlsnhdzcn.supabase.co/functions/v1/ti4-api
```

Once the site is redeployed with `public/_redirects`, the same API is also at
`https://unofficialtwilighttracker.netlify.app/api/...` (Netlify proxies it).

No API key or auth header is needed, the same as the old server. Send JSON with
`Content-Type: application/json`.

## Endpoints

Same paths, bodies and responses as `server/server.js` had:

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/health` | `{status:"ok", timestamp}` |
| POST | `/api/button` | `{controllerId, playerSlot, action, tableCode}` → `{ok:true}` (see below) |
| POST | `/api/register-controller` | `{controllerId, playerBindings, tableCode?}`; saved in Supabase |
| GET | `/api/bindings` | `{bindings, count}` |
| POST | `/api/rooms/create` | `{roomCode, roomId}`; creates a real Supabase room |
| POST | `/api/rooms/join` | `{roomCode, playerName}` → `{success, kind, playerId, roomId}` |
| POST | `/api/rooms/register` | `{roomCode}` → `{ok, room}` |
| GET | `/api/rooms`, `/api/rooms?roomcode=X`, `/api/rooms/:code` | room lookup / list of open rooms from the last 24 h |
| GET | `/api/rooms/:code/players` | players, `activePlayerId`, `speakerPlayerId` |
| POST | `/api/rooms/:code/state/init` | seed game state if missing |
| POST | `/api/rooms/:code/state/update` | batch update (players[], speaker, clearTurnTimer…) |
| POST | `/api/rooms/:code/players/update` | faction / color / isReady / isHost |
| POST | `/api/rooms/:code/speaker/set` · `/speaker/unset` | `{playerId}` (id or exact name) |
| POST | `/api/rooms/:code/strategy/set` · `/strategy/unset` | `{playerId, strategyId \| strategyCard}` |
| POST | `/api/rooms/:code/turn/end` | `{playerId}`; must be the active player |
| POST | `/api/rooms/:code/pass` · `/pass/unset` | `{playerId}` |
| POST | `/api/rooms/:code/pass/set-all` · `/reset-all` | bulk pass reset |
| GET/POST | `/api/metrics`, `/api/diagnostics/...` | need the `DIAGNOSTICS_TOKEN` function secret + `x-diagnostics-token` header |

Room endpoints edit `game_states.state_json` in Supabase; every open tracker in
that room updates through Supabase Realtime, as with the old server.

## `/api/button` and the table code

The one change: the site now listens for presses on a Supabase Realtime
channel per table, so `/api/button` needs to know the table. Give the table
code (shown in the tracker under **Hardware Controllers**, e.g.
`table-k3m9qx2a`) in any one of these ways:

- `"tableCode": "table-k3m9qx2a"` in the JSON body
- `?table=table-k3m9qx2a` on the URL (no body change at all)
- an `X-Table-Code` header
- once, with `/api/register-controller` (`tableCode` in that body); later
  presses from that `controllerId` use it

```bash
curl -X POST "https://ciozoffrxftmlsnhdzcn.supabase.co/functions/v1/ti4-api/api/button?table=table-k3m9qx2a" \
  -H "Content-Type: application/json" \
  -d '{"controllerId":"controller-1","playerSlot":0,"action":"ADVANCE_TURN"}'
# → {"ok":true}
```

`action` is `ADVANCE_TURN`, `PASS`, `START_TURN` or `END_TURN`. An optional
numeric `seq` lets the site drop retried duplicates.

## Not carried over

- The WebSocket endpoints `/ws` and `/hardware-ws` (the site no longer uses them).
- In-memory "legacy" rooms: every room is a Supabase room now.
- `/api/metrics` returns a pointer to the Supabase function logs instead of counters.

## Deploying

The function is in `supabase/functions/ti4-api/` (`api.ts` is the logic and is
unit-tested in `src/__tests__/legacyApi.test.ts`; `index.ts` wires Supabase).
Deploy with JWT verification off, since controllers send no key:

```bash
supabase functions deploy ti4-api --no-verify-jwt --project-ref ciozoffrxftmlsnhdzcn
```

It uses the `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` that Supabase injects;
nothing goes in the repo. The bindings table is `sql/supabase-controller-api-schema.sql`.
