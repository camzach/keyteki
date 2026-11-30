// @ts-nocheck
/* eslint no-console:0 */

/*
 * Helpers for turning an existing puzzle spec or `setupTest` options into a
 * shareable scenario code.
 *
 *   node server/scenario/export.js path/to/foo.spec.js
 *   node server/scenario/export.js path/to/foo.spec.js#test name --standard
 */

const fs = require('fs');
const path = require('path');

const DeckBuilder = require('../../test/helpers/deckbuilder.js');
const { encodeScenario, SCENARIO_VERSION, validateScenario } = require('./payload.js');

const SETUP_FIELDS = [
    'house',
    'houses',
    'amber',
    'chains',
    'keys',
    'token',
    'inPlay',
    'hand',
    'deck',
    'discard',
    'purged',
    'archives'
];

function cardId(card) {
    return card.id;
}

function snapshotInPlayCard(card, player, ownerNumber) {
    if (card.isToken()) {
        throw new Error(`Cannot export token creature "${card.name}" in play`);
    }

    if (card.childCards.some((child) => child.facedown || child.owner !== player)) {
        throw new Error(
            `Cannot export "${card.name}": facedown or opponent-owned cards under it are not supported`
        );
    }

    const { damage, ...tokens } = card.tokens;
    const entry = { card: cardId(card) };

    if (Object.keys(tokens).length > 0) {
        entry.tokens = { ...tokens };
    }
    if (damage) {
        entry.damage = damage;
    }
    if (card.exhausted) {
        entry.exhausted = true;
    }
    if (card.upgrades.length > 0) {
        entry.upgrades = card.upgrades.map(cardId);
    }
    if (card.childCards.length > 0) {
        entry.under = card.childCards.map(cardId);
    }
    if (card.owner !== player) {
        entry.owner = ownerNumber;
    }

    return entry;
}

const FILLER_IDS = new Set(Object.values(DeckBuilder.defaultFiller));

// `setupTest` pads every deck with filler cards, and specs that end turns draw
// them into hands; they are not part of the puzzle.
function withoutTrailingFiller(cards) {
    const ids = cards.map(cardId);

    while (ids.length > 0 && FILLER_IDS.has(ids[ids.length - 1])) {
        ids.pop();
    }

    return ids;
}

function snapshotPlayer(player, { includeHouse, playerNumber }) {
    const ownerNumber = playerNumber === 1 ? 2 : 1;
    const snapshot = {
        houses: [...player.houses],
        amber: player.amber,
        chains: player.chains,
        keys: { ...player.keys },
        inPlay: player.cardsInPlay.map((card) => snapshotInPlayCard(card, player, ownerNumber)),
        hand: withoutTrailingFiller(player.hand),
        deck: withoutTrailingFiller(player.deck),
        discard: player.discard.map(cardId),
        purged: player.purged.map(cardId),
        archives: player.archives.map(cardId)
    };

    if (includeHouse && player.activeHouse) {
        snapshot.house = player.activeHouse;
    }

    if (player.tokenCard) {
        snapshot.token = cardId(player.tokenCard);
    }

    return snapshot;
}

/**
 * Snapshot a running game's board. The active player becomes `player1`.
 * Throws if the board uses state a scenario cannot represent.
 *
 * @param {import('../game/game')} game
 * @param {{ title?: string, author?: string, description?: string }} [meta]
 * @returns {object} a scenario object
 */
function scenarioFromGame(game, meta = {}) {
    const players = game.getPlayers();
    const first = game.activePlayer || players[0];
    const second = players.find((player) => player !== first);

    const scenario = {
        version: SCENARIO_VERSION,
        ...meta,
        player1: snapshotPlayer(first, { includeHouse: true, playerNumber: 1 }),
        player2: snapshotPlayer(second, { includeHouse: false, playerNumber: 2 })
    };

    return validateScenarioOrThrow(scenario);
}

/**
 * Convert `setupTest` options (as passed in a spec) to a scenario object.
 * Only the fields a scenario understands are kept.
 *
 * @param {object} options
 * @param {{ title?: string, author?: string, description?: string }} [meta]
 * @returns {object} a scenario object
 */
function scenarioFromSetupOptions(options, meta = {}) {
    const scenario = { version: SCENARIO_VERSION, ...meta };

    for (const key of ['player1', 'player2']) {
        scenario[key] = {};
        for (const field of SETUP_FIELDS) {
            if (options[key] && options[key][field] !== undefined) {
                scenario[key][field] = options[key][field];
            }
        }
    }

    return validateScenarioOrThrow(scenario);
}

function validateScenarioOrThrow(scenario) {
    const result = validateScenario(scenario);
    if (!result.valid) {
        throw new Error(`Invalid scenario: ${result.errors.join('; ')}`);
    }

    return result.scenario;
}

/**
 * Reads a `// Label: text` field from a spec's header comment. The text may
 * continue on following `//` lines, until a blank `//` line or the next field.
 */
function readCommentField(lines, label) {
    const start = lines.findIndex((line) => line.startsWith(`// ${label}:`));
    if (start === -1) {
        return undefined;
    }

    const parts = [lines[start].slice(`// ${label}:`.length).trim()];
    for (const line of lines.slice(start + 1)) {
        const text = line.replace(/^\/\/\s?/, '').trim();
        if (!line.startsWith('//') || text === '' || /^[A-Z][A-Za-z ]{0,30}:(\s|$)/.test(text)) {
            break;
        }

        parts.push(text);
    }

    return parts.join(' ').trim();
}

function metaFromSpecSource(specPath) {
    const lines = fs.readFileSync(specPath, 'utf8').split('\n');
    const meta = {};

    const title = readCommentField(lines, 'Puzzle');
    const objective = readCommentField(lines, 'Objective');
    const goal = readCommentField(lines, 'Goal');

    meta.title = title || path.basename(specPath).replace(/\.spec\.js$/, '');
    if (objective) {
        meta.description = objective;
    }
    if (goal) {
        try {
            meta.goal = JSON.parse(goal);
        } catch (err) {
            throw new Error(`${specPath}: the "// Goal:" comment is not valid JSON`);
        }
    }

    return meta;
}

/**
 * Run the `beforeEach` hooks of a spec test (without its body) and snapshot the
 * resulting board.
 *
 * @param {string} specPath - path/to/foo.spec.js[#test name]
 * @param {{ title?: string, author?: string, description?: string }} [meta] overrides
 * @returns {object} a scenario object
 */
function scenarioFromSpec(specPath, meta = {}) {
    // Loaded lazily: the runner pulls in the whole game engine.
    const { runScenario } = require('./runner.js');

    const rawPath = specPath.split('#')[0];
    const game = runScenario(specPath, {
        router: { gameWon() {}, handleError() {} },
        hooksOnly: true
    });

    return scenarioFromGame(game, { ...metaFromSpecSource(rawPath), ...meta });
}

/**
 * @param {string} specPath - path/to/foo.spec.js[#test name]
 * @param {{ title?: string, author?: string, description?: string }} [meta]
 * @param {{ urlSafe?: boolean }} [encodeOptions]
 * @returns {string} the base64 scenario code
 */
function exportSpec(specPath, meta = {}, encodeOptions = {}) {
    return encodeScenario(scenarioFromSpec(specPath, meta), encodeOptions);
}

function main(argv) {
    const args = argv.filter((arg) => !arg.startsWith('--'));
    const flags = argv.filter((arg) => arg.startsWith('--'));

    if (args.length === 0) {
        console.error('Usage: node server/scenario/export.js <spec.js[#test name]> [--standard]');
        return 1;
    }

    console.log(exportSpec(args.join(' '), {}, { urlSafe: !flags.includes('--standard') }));

    return 0;
}

module.exports = {
    exportSpec,
    main,
    scenarioFromGame,
    scenarioFromSetupOptions,
    scenarioFromSpec
};

if (require.main === module) {
    try {
        process.exitCode = main(process.argv.slice(2));
    } catch (err) {
        console.error(err.message);
        process.exitCode = 1;
    }
}
