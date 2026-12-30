const Settings = require('../../../server/settings.js');
const { validateScenario } = require('../../../server/scenario/payload.mjs');
const { buildScenarioGame } = require('../../../server/scenario/builder.js');

function makeDetails() {
    const user = Settings.getUserWithDefaultsSet({ username: 'tester' });

    return {
        id: 'gigantic-board-game',
        name: 'Gigantic board',
        owner: user,
        players: { tester: { id: 'socket-id', name: 'tester', user } }
    };
}

describe('gigantic creatures in scenario boards', function () {
    it('composes the other half that was included in the deck', function () {
        const scenario = validateScenario({
            player1: { house: 'saurian', inPlay: ['deusillus'] }
        }).scenario;
        const game = buildScenarioGame(scenario, {
            router: { gameWon() {}, handleError() {} },
            details: makeDetails()
        });
        const player = game.getPlayerByName('tester');
        const card = player.cardsInPlay[0];

        expect(card.id).toBe('deusillus');
        expect(card.composedPart.id).toBe('deusillus2');
        expect(player.deck.some((c) => c.id === 'deusillus2')).toBe(false);
    });
});
