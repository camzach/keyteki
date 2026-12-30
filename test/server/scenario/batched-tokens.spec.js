const Settings = require('../../../server/settings.js');
const { validateScenario } = require('../../../server/scenario/payload.mjs');
const { buildScenarioGame } = require('../../../server/scenario/builder.js');

function makeDetails() {
    const user = Settings.getUserWithDefaultsSet({ username: 'tester' });

    return {
        id: 'batched-tokens-game',
        name: 'Batched tokens',
        owner: user,
        players: { tester: { id: 'socket-id', name: 'tester', user } }
    };
}

describe('scenario board token writes', function () {
    it('applies an upgrade before checking whether damage destroyed a creature', function () {
        const scenario = validateScenario({
            player1: {
                inPlay: [{ card: 'bumpsy', damage: 5, upgrades: ['blood-of-titans'] }]
            }
        }).scenario;
        const game = buildScenarioGame(scenario, {
            router: { gameWon() {}, handleError() {} },
            details: makeDetails()
        });
        const bumpsy = game.getPlayerByName('tester').cardsInPlay[0];

        expect(bumpsy.power).toBe(10);
        expect(bumpsy.damage).toBe(5);
        expect(bumpsy.location).toBe('play area');
    });
});
