const {
    decodeScenario,
    encodeScenario,
    encodeValidatedScenario,
    validateScenario
} = require('../../../server/scenario/payload.mjs');

describe('encodeValidatedScenario', function () {
    it('produces the same code as encodeScenario for a compacted payload', function () {
        const scenario = validateScenario({ player1: { amber: 2, hand: ['troll'] } }).scenario;

        expect(encodeValidatedScenario(scenario)).toBe(encodeScenario(scenario));
        expect(decodeScenario(encodeValidatedScenario(scenario))).toEqual(scenario);
    });
});
