# Werewolf Night

**Play now: [werewolf-night-xi.vercel.app](https://werewolf-night-xi.vercel.app)**

Werewolf Night runs a game of Ultimate Werewolf for friends in the same room. The host uses one screen to run the game. Everyone else joins by scanning a QR code, gets a secret role on their phone, and uses it to act at night and vote by day. Players need no account and install nothing.

![Four phone screens: the lobby, a Werewolf role card, the Seer's night result and the game-over screen](docs/screenshots/players.jpg)

This is an unofficial, fan-made companion. It is not affiliated with or endorsed by the publisher of Ultimate Werewolf.

## Contents

- [The game in one minute](#the-game-in-one-minute)
- [Host a game](#host-a-game)
- [Join and play](#join-and-play)
- [How a round works](#how-a-round-works)
- [How each side wins](#how-each-side-wins)
- [Roles](#roles)
- [Rules and settings](#rules-and-settings)
- [Fixing problems during a game](#fixing-problems-during-a-game)
- [How secrets stay secret](#how-secrets-stay-secret)
- [For developers](#for-developers)
- [Known limits](#known-limits)
- [Credits](#credits)

## The game in one minute

Each player gets a secret role. A few are Werewolves, and everyone else is trying to find them.

- **At night,** the Werewolves choose a victim, and some villagers use special powers.
- **By day,** everyone talks, accuses and defends. Then they vote to remove one player.

This repeats until one side wins. The game takes **5 to 30 players, plus a host** who runs it and does not play.

## Host a game

Hosting on the live site needs its host password. To host with your own password, [set up your own copy](#set-up-your-own-copy).

1. Open [the site](https://werewolf-night-xi.vercel.app), tap **Host a game** and enter the password. That device stays signed in for 30 days.
2. Tap **Create a game** and give it a name.
3. Show the QR code. Players can also use the link or the 6-character code.
4. Choose the roles. **Simple**, **Classic** and **Wild** suggest a mix for your number of players, or you can build your own. Simple is best for beginners.
5. Put the player list in the order people sit, because some roles act on their neighbours.
6. Tap **Start game**. When everyone has read their role, begin the first night.

Every step shows a line to read aloud and a main button for what comes next. You see every role, so keep your screen away from the players. **Hide roles** covers them if someone walks past.

![The host's lobby with the QR code, game code, role list and players](docs/screenshots/host-lobby.jpg)

## Join and play

1. Scan the QR code and type your name.
2. Keep the page open. When the game starts, hide your screen and tap **Reveal My Role**.
3. Read your team, goal, powers and limits, then tap **I understand my role**. **My Role** opens it again at any time.
4. At night, stay silent and follow your screen. If you have no action, you get a harmless question, so every phone looks busy.
5. By day, talk, then vote once. You cannot change your vote.
6. If you are eliminated, stay silent. You can keep watching, but you see only public information.

Never show anyone your screen.

## How a round works

| Step | What happens |
| --- | --- |
| **Role reveal** | Each player privately turns over their card. |
| **Night** | Players with a power choose on their phones. The host sees who has acted and what will happen. |
| **Dawn** | The host announces the morning. Anyone killed is told on their phone. |
| **Discussion** | Everyone talks. The timer is 5 minutes by default. |
| **Voting** | Each player votes in secret. The host sees how many votes are in. |
| **Votes counted** | The host confirms or changes the result. |
| **Announcement** | The result appears on every phone. Then the next night begins, or the game ends. |

The host always decides when to move on, unless automatic timers are turned on.

![The host's night screen with each action, its result and the outcome](docs/screenshots/host-night.jpg)

### What the host can do

- Enter, change, skip or reopen any night action, and override who dies.
- **Kill** or **Vote Out** a player directly, and **Restore** them if it was a mistake.
- Start, pause, resume, reset or remove a timer.
- Send a message to everyone, or a private one to a single player.
- Change a player's role.
- End the game with any result, or keep playing after a side has won.
- Play again with the same players and code, and look back at past games.

## How each side wins

| Side | Wins when |
| --- | --- |
| **Village** | Every Werewolf, Vampire and other independent killer is gone. |
| **Werewolves** | They equal or outnumber everyone else. The host can require that only wolves remain. |
| **Vampires** | The Werewolves are gone, and the Vampires equal or outnumber everyone else. |
| **Lovers** | Two lovers from different teams are the last two alive. |
| **Independent roles** | Each has its own goal. The Tanner, for example, wins by dying. |

The app checks for a win after each event and tells the host, who confirms it.

## Roles

There are **57 built-in roles**, and you can write up to **3 of your own**. Full instructions for each are in the [role guide on the site](https://werewolf-night-xi.vercel.app/roles).

<details>
<summary><b>Werewolf</b></summary>

| Role | In short |
| --- | --- |
| **Werewolf** | Hunts with the pack each night. |

</details>

<details>
<summary><b>Special werewolf roles (10)</b></summary>

| Role | In short |
| --- | --- |
| **Wolf Cub** | If it dies, the pack takes two victims next night. |
| **Lone Wolf** | Hunts with the pack but wants to outlive it. |
| **Wolf Man** | A wolf that looks innocent to the Seer. |
| **Big Bad Wolf** | Can attack neighbours when the pack strikes beside it. |
| **Fruit Brute** | Loses its appetite if it is the last wolf. |
| **Dire Wolf** | Tied to a companion whose death kills it. |
| **Dream Wolf** | Sleeps until another wolf dies, then joins the pack. |
| **Black Wolf** | A wolf that can silence a player each day. |
| **Minion** | Knows the wolves and helps them, but is not one. |
| **Sorceress** | Searches for the Seer on behalf of the wolves. |

</details>

<details>
<summary><b>Villager</b></summary>

| Role | In short |
| --- | --- |
| **Villager** | No powers, just a sharp eye and a vote. |

</details>

<details>
<summary><b>Special village roles (37)</b></summary>

Most start on the Village team. Some can change sides during the game.

| Role | In short |
| --- | --- |
| **Seer** | Learns each night whether one player is a wolf. |
| **Apprentice Seer** | Takes over if the Seer dies. |
| **Aura Seer** | Senses who has a special role. |
| **Fortune Teller** | Sees a player's exact role each night. |
| **Beholder** | Knows who the Seer is. |
| **P.I.** | Checks three neighbours at once, one time. |
| **Bodyguard** | Protects one player each night (the Doctor role). |
| **Priest** | Blesses a player so the next attack on them fails. |
| **Witch** | One healing potion, one poison. |
| **Hunter** | Takes someone down with them. |
| **Cupid** | Links two players in love and in death. |
| **The Count** | Knows how many wolves are in each half of the circle. |
| **Diseased** | Wolves that eat it cannot feed the next night. |
| **Ghost** † | Dies first, then sends one-letter clues. |
| **Village Idiot** | Must always vote to eliminate someone. |
| **Insomniac** | Notices when a neighbour was active at night. |
| **Lycan** | A villager who looks like a wolf to the Seer. |
| **Martyr** † | Can die in another player's place. |
| **Mason** | Knows the other Masons. |
| **Mayor** | Can reveal themselves to get a double vote. |
| **Old Hag** | Sends one player away for the day. |
| **Old Man** | Will die of old age on a set night. |
| **Pacifist** | Cannot vote anyone out. |
| **Prince** | Survives being voted out. |
| **Spellcaster** | Silences one player each day. |
| **Tough Guy** | Survives a wolf attack for one extra day. |
| **Troublemaker** | Forces two votes in one day, once. |
| **Amulet Bearer** | Holds an Amulet that prevents death. |
| **The Thing** | Taps a neighbour in the dark. |
| **Cursed** | Becomes a wolf if the wolves attack. |
| **Doppelgänger** | Takes over another player's role when they die. |
| **Drunk** | Forgets who they really are until night three. |
| **Little Girl** † | May peek while the wolves are awake. |
| **Wild Child** | Becomes a wolf if their role model dies. |
| **Sasquatch** | Becomes a wolf if a day passes with no vote-out. |
| **Leprechaun** | Can redirect the wolves' attack. |
| **Bloody Mary** † | Returns each night for revenge on her killers. |

</details>

<details>
<summary><b>Independent roles (8)</b></summary>

These have their own way to win.

| Role | In short |
| --- | --- |
| **Vampire** | Marks a victim at night who dies after the day's vote. |
| **Tanner** | Wins by dying. |
| **Cult Leader** | Wins if everyone left alive is in the cult. |
| **Hoodlum** | Needs two chosen players dead, and to survive. |
| **White Wolf** | A traitor wolf who must be the only survivor. |
| **Chupacabra** | Hunts wolves first, then everyone else. |
| **Nostradamus** | Predicts the winning team. |
| **Bogeyman** | Kills when the wolves cannot decide. |

</details>

† **Partly run by the host.** The app deals the role and explains it, but the host handles part of its power by hand. Custom roles work the same way. Avoid these in a first game.

Some rules differ between editions of the game. This version follows the sources listed under [Credits](#credits).

## Rules and settings

The host can change these before the game, and most of them during it.

| Setting | Default |
| --- | --- |
| Maximum players | 30 |
| Vote on phones | On. Turn it off to vote aloud and record the result with **Vote Out**. |
| Vote for yourself | Off |
| Abstain | On |
| Show who voted for whom | Off |
| Tied vote | The host decides. Other choices: nobody is eliminated, or vote again. |
| Reveal a role when a player dies | Off |
| Reveal all roles at the end | On |
| Tell players which roles are in the game | Off |
| Eliminated players can watch | On |
| Werewolves kill on the first night | Off |
| Seers see results at once | On. Turn it off to deliver results at dawn. |
| Werewolves know each other | On |
| Masons know each other | On |
| Werewolves win when | They equal the others |
| Independent roles can win | On |
| Lovers from different teams can win together | On |
| Timers | Night: none. Discussion: 5 minutes. Voting: 90 seconds. |
| Move on when a timer ends | Off |

## Fixing problems during a game

| Problem | What to do |
| --- | --- |
| A phone loses its connection | Nothing. It reconnects with the same role. |
| A screen looks stuck | Refresh the page. Nothing is lost. |
| A phone dies or is swapped | The host taps the player's name, then **Help them rejoin on another phone**. |
| Someone makes a mistake at night | The host taps **Let them redo it**. |
| The site says the server is unavailable | The free database may be paused. Open the project in Supabase and choose **Resume project**. |

Supabase [pauses free projects](https://supabase.com/docs/guides/platform/free-project-pausing) after about a week of low activity, so open the site the day before you play. [HOW-TO-PLAY.md](HOW-TO-PLAY.md) is a shorter guide to share with players.

## How secrets stay secret

- **Each phone receives only its own secrets.** The server builds a separate view for every player from a fixed list of allowed facts. Roles are not merely hidden on the page; other players' roles are never sent, unless your settings or a role's power reveal them.
- **Browsers cannot read the database.** Every request goes through the server, which holds the only secret that unlocks the data.
- **Live updates carry no game information.** They only say that something changed. The phone then asks the server for its own view.
- **Seats cannot be guessed.** Each player has a random private token, and only its hash is stored. A rejoin link works once and signs out the old phone.
- **Roles are dealt on the server** with a cryptographic random generator.

[ARCHITECTURE.md](ARCHITECTURE.md) explains the design in more detail.

## For developers

**Built with:** Next.js, React, TypeScript and Tailwind CSS, hosted on Vercel. Supabase provides the Postgres database and live updates.

### Run it on your computer

You need Node.js 20.9 or newer. You do not need a database:

```bash
git clone https://github.com/esysss/werewolf-night.git
cd werewolf-night
npm install
APP_SECRET=any-text-of-at-least-32-characters HOST_PASSWORD=choose-a-password npm run dev
```

Open http://localhost:3000. On Windows, use WSL or Git Bash for the last command. Games disappear when you stop the server.

### Set up your own copy

1. Create a [Supabase](https://supabase.com) project. In its SQL editor, run the two files in `supabase/migrations`, in order.
2. Make a random secret with `openssl rand -hex 32`, then store its hash in the database:

   ```sql
   insert into ww.settings (secret_hash)
   values (encode(sha256(convert_to('YOUR_SECRET', 'UTF8')), 'hex'));
   ```

3. Import this repository in [Vercel](https://vercel.com) and add the variables below.
4. Deploy, then sign in at `/host`.

| Variable | What it is |
| --- | --- |
| `APP_SECRET` | The secret from step 2, at least 32 characters. If you change it, update the hash in the database too. |
| `HOST_PASSWORD` | The password hosts type, at least 12 characters. Changing it signs every host out after you redeploy. |
| `SUPABASE_URL` | Your Supabase project's URL. |
| `SUPABASE_ANON_KEY` | The publishable (anon) key. Never use the `service_role` key. |

`vercel.json` runs the server in Montréal (`yul1`). Change it to a region near your database.

Supabase will warn that the public can call the `ww_*` functions. That is intended: they refuse to run without `APP_SECRET`.

### Project layout

| Path | Contents |
| --- | --- |
| `app/` | Pages and API routes |
| `components/` | Shared interface pieces, the role guide and the settings editor |
| `lib/engine.ts` | The rules of the game |
| `lib/roles.ts` | Every role and its instructions |
| `lib/views.ts` | What the host and each player are allowed to see |
| `lib/db.ts`, `lib/http.ts` | Database access, sign-in and request checks |
| `supabase/migrations/` | Database setup |
| `tests/` | Automated tests |

### Tests

| Command | What it checks |
| --- | --- |
| `npm test` | Rules and secrecy, including 120 random full games |
| `node tests/e2e.mjs` | A full 8-player game in real browsers |
| `node tests/stress.mjs` | 30 players at once, forged requests, lost connections and host controls |

The browser tests need `npx playwright install chromium`, a running site, and `BASE` (its address) and `HOST_PASSWORD` set. They create and delete test games on that site. `stress.mjs` deletes any game named Thirty, Buttons, Spoken, Cabin test or Other room.

## Known limits

- There is one host password per site. Anyone who has it can run every game on that site and see its roles.
- Automatic timers work only while the host's page is open.
- Deleting a game or its history cannot be undone.
- The browser tests use simulated phones. The app has not yet been tested on a range of real devices.

## Credits

- **Rules:** checked against the [Ultimate Werewolf wiki](https://board-games.fandom.com/wiki/Ultimate_Werewolf/Roles) and a [published copy of the Ultimate Edition rules](https://www.rulespal.com/ultimate-werewolf-ultimate-edition/rulebook). The role descriptions here are original wording.
- **Icons:** [game-icons.net](https://game-icons.net) contributors, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- **Artwork:** AI-generated for this project.

No license has been chosen for this code yet.
