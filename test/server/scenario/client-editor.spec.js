describe('client scenario editor helpers', function () {
    beforeEach(async function () {
        this.editor = await import('../../../client/scenario/editor.js');
        this.payload = await import('../../../server/scenario/payload.mjs');
    });

    describe('encodeEditor', function () {
        it('encodes a blank board into a code the server decoder accepts', function () {
            const { code, errors } = this.editor.encodeEditor(this.editor.blankEditorState());

            expect(errors).toEqual([]);
            expect(this.payload.decodeScenario(code)).toEqual({
                version: 1,
                player1: {},
                player2: {}
            });
        });

        it('round-trips a populated board through a code', function () {
            const state = this.editor.blankEditorState();
            state.title = 'Round trip';
            state.player1.amber = '3';
            state.player1.houses = ['brobnar', 'logos', 'untamed'];
            state.player1.house = 'brobnar';
            state.player1.inPlay = [
                { card: 'troll', damage: '2', tokens: { ward: 1, amber: 0 }, exhausted: true }
            ];
            state.player1.hand = ['anger'];
            state.goal = [{ type: 'amber', min: '6', max: '' }];

            const { code, errors } = this.editor.encodeEditor(state);
            const decoded = this.payload.decodeScenario(code);

            expect(errors).toEqual([]);
            expect(decoded.title).toBe('Round trip');
            expect(decoded.player1.amber).toBe(3);
            expect(decoded.player1.inPlay).toEqual([
                { card: 'troll', damage: 2, tokens: { ward: 1 }, exhausted: true }
            ]);
            expect(decoded.player1.hand).toEqual(['anger']);
            expect(decoded.goal).toEqual([{ type: 'amber', min: 6 }]);
        });

        it('round-trips mechanic tokens such as fuse and time', function () {
            const state = this.editor.blankEditorState();
            state.player1.inPlay = [
                { card: 'the-big-one', tokens: { fuse: 3 } },
                { card: 'ancestral-timekeeper', tokens: { time: '2', ward: 1 } }
            ];

            const { code, errors } = this.editor.encodeEditor(state);
            const decoded = this.payload.decodeScenario(code);

            expect(errors).toEqual([]);
            expect(decoded.player1.inPlay[0].tokens).toEqual({ fuse: 3 });
            expect(decoded.player1.inPlay[1].tokens).toEqual({ time: 2, ward: 1 });
        });

        it('rejects an invalid token name', function () {
            const state = this.editor.blankEditorState();
            state.player1.inPlay = [{ card: 'troll', tokens: { 'bad name': 1 } }];

            expect(this.editor.encodeEditor(state).errors.length).toBeGreaterThan(0);
        });

        it('normalises custom token names to lowercase letters', function () {
            expect(this.editor.normaliseTokenName(' Fuse! ')).toBe('fuse');
            expect(this.editor.normaliseTokenName('')).toBe('');
        });

        it('reports validation errors instead of a code', function () {
            const state = this.editor.blankEditorState();
            state.player1.houses = ['Not A House'];

            const result = this.editor.encodeEditor(state);

            expect(result.code).toBeUndefined();
            expect(result.errors.length).toBeGreaterThan(0);
        });

        it('rejects a card goal with no card chosen', function () {
            const state = this.editor.blankEditorState();
            state.goal = [{ type: 'card', card: '', location: 'play area' }];

            expect(this.editor.encodeEditor(state).errors.length).toBeGreaterThan(0);
        });

        it('keeps the setup actions of an imported scenario', function () {
            const actions = [{ player: 2, action: 'clickPrompt', args: ['untamed'] }];
            const state = this.editor.blankEditorState();
            state.actions = actions;

            const { code } = this.editor.encodeEditor(state);

            expect(this.payload.decodeScenario(code).actions).toEqual(actions);
        });
    });

    describe('groupRuns', function () {
        const sig = (item) => item;

        it('collapses consecutive identical items and reports where each run starts', function () {
            const runs = this.editor.groupRuns(['a', 'a', 'b', 'a'], sig);

            expect(runs.map((r) => [r.item, r.index, r.count])).toEqual([
                ['a', 0, 2],
                ['b', 2, 1],
                ['a', 3, 1]
            ]);
        });

        it('gives repeated non-adjacent runs distinct keys', function () {
            const runs = this.editor.groupRuns(['a', 'b', 'a'], sig);

            expect(new Set(runs.map((r) => r.key)).size).toBe(3);
        });

        it('returns no runs for an empty list', function () {
            expect(this.editor.groupRuns([], sig)).toEqual([]);
        });
    });

    describe('moveSlice', function () {
        it('moves a run forward past the next item', function () {
            expect(this.editor.moveSlice(['a', 'a', 'b', 'c'], 0, 2, 3)).toEqual([
                'b',
                'a',
                'a',
                'c'
            ]);
        });

        it('moves a run back before the previous item', function () {
            expect(this.editor.moveSlice(['a', 'b', 'b', 'c'], 1, 2, 0)).toEqual([
                'b',
                'b',
                'a',
                'c'
            ]);
        });

        it('moves a run to the very end', function () {
            expect(this.editor.moveSlice(['a', 'b', 'c'], 0, 1, 3)).toEqual(['b', 'c', 'a']);
        });

        it('leaves the list alone for an out-of-range target', function () {
            const items = ['a', 'b'];

            expect(this.editor.moveSlice(items, 0, 1, -1)).toBe(items);
            expect(this.editor.moveSlice(items, 0, 1, 5)).toBe(items);
        });
    });

    describe('row keys', function () {
        it('never sends client-only keys to the encoded scenario', function () {
            const state = this.editor.blankEditorState();
            state.player1.inPlay = [{ _key: this.editor.newKey(), card: 'troll' }];
            state.goal = [{ _key: this.editor.newKey(), type: 'keys', count: 1 }];

            const scenario = this.editor.scenarioFromEditor(state);
            const { code, errors } = this.editor.encodeEditor(state);

            expect(errors).toEqual([]);
            expect(JSON.stringify(scenario)).not.toContain('_key');
            expect(JSON.stringify(this.payload.decodeScenario(code))).not.toContain('_key');
        });

        it('gives loaded rows distinct keys and round-trips them unchanged', function () {
            const code = this.payload.encodeScenario({
                player1: { inPlay: ['troll', 'troll'] },
                goal: [{ type: 'keys', count: 1 }]
            });

            const { state } = this.editor.loadCode(code);
            const keys = state.player1.inPlay.map((entry) => entry._key);

            expect(new Set(keys).size).toBe(2);
            expect(state.goal[0]._key).toBeDefined();
            expect(this.editor.encodeEditor(state).code).toBe(code);
        });
    });

    describe('loadCode', function () {
        it('loads an encoded scenario into editor state', function () {
            const code = this.payload.encodeScenario({
                player1: { inPlay: ['troll'], amber: 2 },
                goal: { type: 'keys', count: 1 }
            });

            const { state, error } = this.editor.loadCode(code);

            expect(error).toBeUndefined();
            expect(state.player1.amber).toBe(2);
            expect(state.player1.inPlay[0].card).toBe('troll');
            expect(state.goal[0].type).toBe('keys');
            expect(state.goal[0].count).toBe(1);
        });

        it('returns a blank board and an error for a bad code', function () {
            const { state, error } = this.editor.loadCode('not a code!');

            expect(error).toBeDefined();
            expect(state).toEqual(this.editor.blankEditorState());
        });

        it('returns a blank board without an error for no code', function () {
            const { state, error } = this.editor.loadCode('');

            expect(error).toBeUndefined();
            expect(state).toEqual(this.editor.blankEditorState());
        });
    });

    describe('card helpers', function () {
        beforeEach(function () {
            this.cards = {
                troll: { id: 'troll', name: 'Troll', house: 'brobnar', type: 'creature' },
                'troll-scout': { id: 'troll-scout', name: 'Troll Scout' },
                anger: { id: 'anger', name: 'Anger' }
            };
        });

        it('resolves a card by id or exact name, case-insensitively', function () {
            const lookup = this.editor.createCardLookup(this.cards);

            expect(lookup('troll').id).toBe('troll');
            expect(lookup('Troll Scout').id).toBe('troll-scout');
            expect(lookup('nothing')).toBeUndefined();
        });

        it('searches with exact matches first', function () {
            const ids = this.editor.searchCards(this.cards, 'troll').map((card) => card.id);

            expect(ids).toEqual(['troll', 'troll-scout']);
            expect(this.editor.searchCards(this.cards, '  ')).toEqual([]);
        });

        it('lists cards the lookup cannot resolve, including upgrades and goals', function () {
            const state = this.editor.blankEditorState();
            state.player1.hand = ['anger', 'ghost-card'];
            state.player1.inPlay = [{ card: 'troll', upgrades: ['missing-upgrade'] }];
            state.goal = [{ type: 'card', card: 'missing-goal', location: 'discard' }];

            const unknown = this.editor.unknownCards(
                state,
                this.editor.createCardLookup(this.cards)
            );

            expect(unknown.sort()).toEqual(['ghost-card', 'missing-goal', 'missing-upgrade']);
        });
    });
});
