describe('client scenario code helpers', function () {
    beforeEach(async function () {
        this.client = await import('../../../client/scenario/code.js');
        // '>>>' encodes to 'Pj4+', so the standard alphabet contains a '+'.
        this.code = 'Pj4+Pj4+Pj4+Pg';
    });

    describe('codeFromSearch', function () {
        it('reads the code from the query string', function () {
            expect(this.client.codeFromSearch('?code=eyJ2ZXJzaW9uIjoxfQ')).toBe(
                'eyJ2ZXJzaW9uIjoxfQ'
            );
        });

        it('keeps a literal + that the query parser turned into a space', function () {
            expect(this.client.codeFromSearch(`?code=${this.code}`)).toBe(this.code);
        });

        it('reads a percent-encoded code', function () {
            const search = `?code=${encodeURIComponent(this.code)}&other=1`;

            expect(this.client.codeFromSearch(search)).toBe(this.code);
        });

        it('returns an empty string when there is no code', function () {
            expect(this.client.codeFromSearch('')).toBe('');
            expect(this.client.codeFromSearch('?other=1')).toBe('');
        });
    });

    describe('codeFromInput', function () {
        it('returns a plain code unchanged', function () {
            expect(this.client.codeFromInput('  abc_-123 ')).toBe('abc_-123');
        });

        it('extracts the code from a pasted puzzle link', function () {
            expect(this.client.codeFromInput('https://example.fly.dev/play?code=abc_-123')).toBe(
                'abc_-123'
            );
            expect(this.client.codeFromInput('https://example.fly.dev/?x=1&code=abc#top')).toBe(
                'abc'
            );
        });
    });
});
