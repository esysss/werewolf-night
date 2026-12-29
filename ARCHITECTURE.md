# Architecture

Next.js on Vercel serves the pages and the API. Supabase Postgres stores games and carries live signals.

## Secrecy

- Browsers never read the database. Tables live in the `ww` schema, which the public API does not expose. The only entry points are `public.ww_*` functions, and each call needs `APP_SECRET`, which only the server has.
- The server builds each player's data from an allow-list in `lib/views.ts`: their own role, their own results and public facts. The host's view is separate and needs the host sign-in.
- Live signals carry only "something changed" and a version number, on an unguessable topic per player. The phone then asks the server for its own data.
- Roles are dealt with Node's `crypto.randomInt`.

Supabase's security advisor warns that the `ww_*` functions can be called with the public key. That is intended. Without `APP_SECRET` they refuse to run.

## Identity

- Host: `HOST_PASSWORD`, then a signed, HttpOnly cookie for 30 days. There is one host password; anyone who has it can run every game.
- Player: a random token per game in an HttpOnly cookie. Only its hash is stored. A rejoin link works once and signs out the old phone.
- Every change must come from the site itself (Origin check). Sign-in, joining and actions are rate limited.

## Data and flow

Each game is one JSON document with a version number. A command loads it, changes it with the pure rules engine in `lib/engine.ts`, and saves only if nobody else saved first; otherwise it retries. That is why simultaneous votes are not lost. Phones also poll every 12 seconds, or every 1.5 seconds if live signals are unavailable.

| Table in `ww` | Holds |
| --- | --- |
| `settings` | Hash of `APP_SECRET` |
| `rate_limits` | Attempt counters |
| `games` | One JSON document and version number per game |
| `sessions` | Hashed player and rejoin tokens |
| `presence` | When each player's phone was last seen |
| `history` | Finished games |

## Limits

- Automatic phase changes, which are off by default, work only while the host page is open.
- Deleting a game or its history cannot be undone.
