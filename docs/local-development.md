# Local Development

Keyteki is a KeyForge puzzle server and client. The server (`server/`) hosts
puzzle games over socket.io and serves the React client (`client/`). There are
no accounts, databases or other services to run.

## Setup

```bash
npm ci
npm start        # dev server with Vite HMR on http://localhost:4000
```

Set `PORT` to change the port. With `NODE_ENV=production` the server serves
the built client from `dist/` instead (`npm run build` first).

## Sessions

There is no login. On first load the client generates a random token, keeps it
in `sessionStorage` and sends it when connecting. The server accepts any token
matching `/^[A-Za-z0-9_-]{16,128}$/` and names the player `Guest-` plus the
first six hex characters of its SHA-256. Reloading the page reconnects to the
same puzzle; a new tab or browser session is a new player.

## Commands

```bash
npm test                 # all tests (engine, cards, puzzles, scenario server)
npm run lint             # prettier + eslint
npm run typecheck:client
npm run build            # production client build into dist/
```

Card data is read from `master-vault-data/packs/*.json`. Card images are not in
git; download them into `public/img/cards/<id>.png` (about 750MB) with:

```bash
npm run images                 # every card, skipping ones already downloaded
npm run images -- anger troll  # only these card ids
npm run images -- --force      # download again
```

It also builds `public/img/cards/<id>-complete.png` for each gigantic creature from its two
halves; those are what the board shows once a gigantic creature is in play.

The board works without images, but cards show as blanks.

## Puzzle scenarios

Open the site, paste a base64 (or URL-safe base64) scenario code, and click
**Launch Scenario**. The server decodes and validates the code, builds the
board, and the player joins the game immediately as the active player. An
invalid code is reported in the form after launch fails.

A scenario code can also be passed in a link, e.g. `http://localhost:4000/?code=<code>`.
The puzzle starts immediately. If the code is invalid, the page falls back to the
form with the error. URL-safe codes (the default export) need no
escaping; for standard base64, percent-encode the code (`+` as `%2B`).

The opponent is an inert placeholder (`Puzzle Opponent`), so puzzles must be
solvable within the creator's turn. Puzzle games are private, never recorded, and
cannot be rematched.
A puzzle is solved when its `goal` is met (by default: forging a key beyond those
already forged at the start). The check runs only once everything has resolved and
you are back at the main action prompt, then a "Congrats!" prompt appears and
**Continue Playing** dismisses it.
Type `/restart` in the game chat to reset the board to its starting position.
It works without manual mode and only in puzzle games; the game id and
connections are kept.

## Payload format

A scenario is compact JSON using the same vocabulary as `setupTest`
(see [`server/scenario/payload.js`](../server/scenario/payload.js)). A JSON
Schema for it is served at `/scenario.schema.json` and generated from
[`server/scenario/schema.js`](../server/scenario/schema.js):

```json
{
    "version": 1,
    "title": "Example Puzzle",
    "author": "someone",
    "description": "Forge a key this turn.",
    "player1": {
        "house": "brobnar",
        "houses": ["brobnar", "untamed", "sanctum"],
        "amber": 4,
        "chains": 0,
        "keys": { "red": false },
        "token": "grumpus",
        "inPlay": [
            "bumpsy",
            {
                "card": "troll",
                "tokens": { "amber": 2 },
                "damage": 2,
                "exhausted": true,
                "upgrades": ["blood-of-titans"]
            },
            { "card": "cauldron", "under": ["refit"] }
        ],
        "hand": ["anger"],
        "deck": ["bumpsy"],
        "discard": [],
        "purged": [],
        "archives": []
    },
    "player2": { "inPlay": ["gub", { "card": "dew-faerie", "tokens": { "ward": 1 } }] },
    "goal": [
        { "type": "keys", "count": 1 },
        { "type": "card", "card": "gub", "location": "discard", "player": 2 }
    ],
    "actions": [{ "player": 2, "action": "clickPrompt", "args": ["untamed"] }]
}
```

-   Cards are referenced by id or exact name. `player1` is the creator.
-   `deck` lists the whole draw pile, top card first. Nothing is added, so an omitted `deck` means an empty draw pile. Scenario games disable filler and the opening shuffle, so the draw pile is shown and drawn in the authored order rather than alphabetised.
    `discard` and `purged` list the top of the pile first.
-   `tokens` are absolute counts. Armor cannot be set; it is derived from the card's printed armor minus damage.
-   `goal` is an optional list (or single object) of conditions that must all hold
    at once, checked whenever the game state changes. `player` is 1 (default, the
    creator) or 2. Without a goal, forging a key solves the puzzle.
    -   `{ "type": "keys", "count": n }`: the player has at least `n` forged keys.
    -   `{ "type": "amber", "min": n, "max": m }`: the player's amber is within the bounds.
    -   `{ "type": "card", "card": "troll", "location": "discard", "not": true }`: a
        card is (or with `not`, is not) in the player's `play area`, `hand`, `deck`,
        `discard`, `purged` or `archives`.
-   `actions` is an optional setup script restricted to an allow-list of
    `PlayerInteractionWrapper` methods (`clickPrompt`, `clickCard`, `moveCard`, ...).
-   `under` lists faceup cards under an in-play card (e.g. Cauldron). They belong to the
    same player as the controller of the card they are under. Facedown or
    opponent-owned cards under a card, and token creatures in play, cannot be
    represented yet.
-   `owner` is the player number (1 or 2) who owns an in-play card controlled by the
    other player, e.g. `{ "card": "dextre", "owner": 1 }` in `player2.inPlay`.
    Effects that return a card to its owner's hand or deck use this player.

## Exporting an existing puzzle

```bash
npm run scenario:export -- path/to/foo.spec.js
npm run scenario:export -- 'path/to/foo.spec.js#test name' --standard
```

This runs the spec's `beforeEach` hooks (not the test body), snapshots the board
and prints the code (URL-safe base64 unless `--standard` is given). The title and
description are taken from the spec's `// Puzzle:` and `// Objective:` comments.
From code, use `exportSpec`, `scenarioFromGame` or `scenarioFromSetupOptions` in
[`server/scenario/export.js`](../server/scenario/export.js), then `encodeScenario`.
