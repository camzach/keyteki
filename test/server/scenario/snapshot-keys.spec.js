const { scenarioFromGame } = require('../../../server/scenario/export.js');

function fakePlayer(keys) {
    return {
        houses: ['brobnar', 'untamed', 'sanctum'],
        amber: 0,
        chains: 0,
        keys,
        cardsInPlay: [],
        hand: [],
        deck: [],
        discard: [],
        purged: [],
        archives: []
    };
}

describe('scenario export key snapshot', function () {
    it('keeps only forged keys', function () {
        const player = fakePlayer({ red: true, blue: false, yellow: false });
        const scenario = scenarioFromGame({
            getPlayers: () => [player, fakePlayer({ red: false, blue: false, yellow: false })],
            activePlayer: player
        });

        expect(scenario.player1.keys).toEqual({ red: true });
        expect(scenario.player2.keys).toBeUndefined();
    });
});
