// Fixture for scenario/runner.js deck-order regression test.

describe('deck order', function () {
    it('keeps the authored draw pile order', function () {
        this.setupTest({
            player1: {
                deck: ['phase-shift', 'remote-access', 'key-of-darkness']
            },
            player2: {}
        });
    });
});
