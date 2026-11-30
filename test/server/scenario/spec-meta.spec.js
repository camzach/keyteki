/* global afterAll */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { scenarioFromSpec } = require('../../../server/scenario/export.js');

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-meta-'));
const SPEC = path.join(DIR, 'Author.spec.js');

fs.writeFileSync(
    SPEC,
    [
        '// Puzzle: Gale',
        '// Author: Captain Gale',
        "describe('Gale', function () {",
        '    beforeEach(function () {',
        "        this.setupTest({ player1: { house: 'brobnar', inPlay: ['troll'] } });",
        '    });',
        "    it('exports the board', function () {});",
        '});'
    ].join('\n')
);

afterAll(function () {
    fs.rmSync(DIR, { recursive: true, force: true });
});

describe('spec header metadata', function () {
    it('exports the Author field', function () {
        expect(scenarioFromSpec(SPEC).author).toBe('Captain Gale');
    });
});
