const { validateScenario } = require('../../../server/scenario/payload.mjs');

describe('armor tokens in scenarios', function () {
    it('rejects an explicit armor token with an explanation', function () {
        const result = validateScenario({
            player1: { inPlay: [{ card: 'troll', tokens: { armor: 2 } }] }
        });

        expect(result.valid).toBe(false);
        expect(result.errors).toContain(
            'player1.inPlay[0].tokens.armor is derived and cannot be set'
        );
    });

    it('still accepts other absolute token counts', function () {
        const result = validateScenario({
            player1: { inPlay: [{ card: 'troll', tokens: { ward: 2 } }] }
        });

        expect(result.valid).toBe(true);
    });
});
