# Werewolf Night

A phone companion for hosting Ultimate Werewolf in person. Fan-made and unofficial. Icons by [game-icons.net](https://game-icons.net) contributors, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

Playing or hosting? Read [HOW-TO-PLAY.md](HOW-TO-PLAY.md). How it works: [ARCHITECTURE.md](ARCHITECTURE.md).

## Run it on your computer

Needs Node 20 or newer. No database is needed:

    npm install
    APP_SECRET=any-text-of-at-least-32-characters HOST_PASSWORD=choose-a-password npm run dev

Open http://localhost:3000. Games disappear when you stop it.

## Set it up from scratch

1. Create a Supabase project. Run the two files in `supabase/migrations`, in order, in the SQL editor.
2. Make a random secret: `openssl rand -hex 32`. Store its hash in the database:
   `insert into ww.settings (secret_hash) values (encode(sha256(convert_to('YOUR_SECRET', 'UTF8')), 'hex'));`
3. In Vercel, import this folder and add the four variables from `.env.example`.
4. Deploy. Open `/host` and sign in with `HOST_PASSWORD`.

To change the host password, edit `HOST_PASSWORD` in Vercel (Project > Settings > Environment Variables) and redeploy. Every host is signed out. If you change `APP_SECRET`, also update the hash in `ww.settings`.

## Tests

- `npm test`: rules and secrecy, including 120 random full games.
- `node tests/e2e.mjs`: a full game in real browsers. Set `BASE` and `HOST_PASSWORD`.
- `node tests/stress.mjs`: 30 players at once, forged requests, lost connections and host controls. It deletes games named Thirty, Buttons, Spoken, Cabin test and Other room.

The browser tests need `npx playwright install chromium`.
