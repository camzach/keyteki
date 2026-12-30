const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const logger = require('../../../server/log.js');
const { decodeScenario } = require('../../../server/scenario/payload.mjs');
const { exportSpec, main, scenarioFromGame } = require('../../../server/scenario/export.js');

const EXAMPLE_SPEC_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'example-spec-'));
const EXAMPLE_SPEC = path.join(EXAMPLE_SPEC_DIR, 'Example.spec.js');

fs.writeFileSync(
    EXAMPLE_SPEC,
    [
        '// Puzzle: Example Puzzle',
        '// Objective: Forge a key this turn.',
        "describe('Example', function () {",
        '    beforeEach(function () {',
        "        this.setupTest({ player1: { house: 'brobnar', amber: 6, inPlay: ['troll'] } });",
        '    });',
        "    it('exports the board', function () {});",
        '});'
    ].join('\n')
);

const NO_FILLER_SPEC = path.join(EXAMPLE_SPEC_DIR, 'NoFiller.spec.js');

fs.writeFileSync(
    NO_FILLER_SPEC,
    [
        "describe('No filler', function () {",
        '    beforeEach(function () {',
        "        this.setupTest({ player1: { house: 'brobnar', hand: ['anger'], deck: ['bumpsy'] } });",
        '        this.player1.endTurn();',
        "        this.player2.clickPrompt('untamed');",
        '        this.player2.endTurn();',
        '    });',
        "    it('exports the board', function () {});",
        '});'
    ].join('\n')
);

afterAll(function () {
    fs.rmSync(EXAMPLE_SPEC_DIR, { recursive: true, force: true });
});

function fakePlayer(overrides = {}) {
    return {
        houses: ['brobnar', 'untamed', 'sanctum'],
        amber: 0,
        chains: 0,
        keys: { red: false, blue: false, yellow: false },
        cardsInPlay: [],
        hand: [],
        deck: [],
        discard: [],
        purged: [],
        archives: [],
        ...overrides
    };
}

function fakeCard(player, overrides = {}) {
    return {
        id: 'troll',
        name: 'Troll',
        owner: player,
        isToken: () => false,
        childCards: [],
        tokens: {},
        upgrades: [],
        exhausted: false,
        ...overrides
    };
}

function exportFake(player1, player2 = fakePlayer()) {
    return scenarioFromGame({ getPlayers: () => [player1, player2], activePlayer: player1 });
}

describe('scenario export CLI', function () {
    beforeEach(function () {
        vi.spyOn(logger, 'info').mockImplementation(() => {});
        this.log = vi.spyOn(console, 'log').mockImplementation(() => {});
        this.error = vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(function () {
        this.log.mockRestore();
        this.error.mockRestore();
    });

    it('prints a URL-safe code for a spec', function () {
        expect(main([EXAMPLE_SPEC])).toBe(0);

        const code = this.log.mock.calls[0][0];
        expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
        expect(decodeScenario(code).title).toBe('Example Puzzle');
    });

    it('prints standard base64 with --standard', function () {
        expect(main([EXAMPLE_SPEC, '--standard'])).toBe(0);

        const code = this.log.mock.calls[0][0];
        expect(decodeScenario(code).title).toBe('Example Puzzle');
        expect(code).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
    });

    it('prints usage and fails without a spec', function () {
        expect(main(['--standard'])).toBe(1);

        expect(this.error).toHaveBeenCalledWith(expect.stringContaining('Usage:'));
        expect(this.log).not.toHaveBeenCalled();
    });

    it('exports exact decks without setupTest filler', function () {
        const scenario = decodeScenario(exportSpec(NO_FILLER_SPEC));

        expect(scenario.player1.deck || []).toEqual([]);
        expect([...(scenario.player1.hand || [])].sort()).toEqual(['anger', 'bumpsy']);
    });
});

describe('scenarioFromGame snapshots', function () {
    it('captures exhaustion, upgrades, damage, tokens and the token card', function () {
        const player = fakePlayer({ activeHouse: 'brobnar', tokenCard: { id: 'grumpus' } });
        player.cardsInPlay.push(
            fakeCard(player, {
                exhausted: true,
                upgrades: [{ id: 'friendship', owner: player }],
                tokens: { damage: 2, ward: 1 }
            })
        );

        const scenario = exportFake(player);

        expect(scenario.player1).toMatchObject({
            house: 'brobnar',
            token: 'grumpus',
            inPlay: [
                {
                    card: 'troll',
                    exhausted: true,
                    damage: 2,
                    tokens: { ward: 1 },
                    upgrades: ['friendship']
                }
            ]
        });
    });

    it('exports an upgrade from the other player with its owner', function () {
        const player1 = fakePlayer();
        const player2 = fakePlayer();
        player1.cardsInPlay.push(
            fakeCard(player1, {
                upgrades: [
                    { id: 'friendship', owner: player1 },
                    { id: 'blood-of-titans', owner: player2 }
                ]
            })
        );

        expect(exportFake(player1, player2).player1.inPlay).toEqual([
            { card: 'troll', upgrades: ['friendship', { card: 'blood-of-titans', owner: 2 }] }
        ]);
    });

    it('captures cards under a card in play', function () {
        const player = fakePlayer();
        player.cardsInPlay.push(
            fakeCard(player, {
                id: 'cauldron',
                childCards: [{ id: 'refit', owner: player, facedown: false }]
            })
        );

        expect(exportFake(player).player1.inPlay).toEqual([{ card: 'cauldron', under: ['refit'] }]);
    });

    it('refuses facedown or opponent-owned cards under a card', function () {
        const player = fakePlayer();
        player.cardsInPlay.push(
            fakeCard(player, { name: 'Cauldron', childCards: [{ id: 'refit', facedown: true }] })
        );

        expect(() => exportFake(player)).toThrow('Cannot export "Cauldron"');
    });

    it('refuses token creatures in play', function () {
        const player = fakePlayer();
        player.cardsInPlay.push(fakeCard(player, { name: 'Grumpus', isToken: () => true }));

        expect(() => exportFake(player)).toThrow('Cannot export token creature "Grumpus"');
    });

    it('exports a card controlled by player 1 but owned by player 2', function () {
        const player1 = fakePlayer();
        const player2 = fakePlayer();
        player1.cardsInPlay.push(fakeCard(player2));

        const scenario = exportFake(player1, player2);

        expect(scenario.player1.inPlay).toEqual([{ card: 'troll', owner: 2 }]);
    });

    it('exports a card controlled by player 2 but owned by player 1', function () {
        const player1 = fakePlayer();
        const player2 = fakePlayer();
        player2.cardsInPlay.push(fakeCard(player1));

        const scenario = exportFake(player1, player2);

        expect(scenario.player2.inPlay).toEqual([{ card: 'troll', owner: 1 }]);
    });
});
