import { LOCATIONS } from '../../server/scenario/goal.mjs';
import {
    SCENARIO_VERSION,
    decodeScenario,
    encodeScenario,
    validateScenario
} from '../../server/scenario/payload.mjs';

export { LOCATIONS };

export const ZONES = ['inPlay', 'hand', 'deck', 'discard', 'purged', 'archives'];
export const KEY_COLORS = ['red', 'blue', 'yellow'];
export const TOKEN_FLAGS = ['ward', 'stun', 'enrage'];
export const BASIC_TOKENS = ['amber', 'power', ...TOKEN_FLAGS];
export const KNOWN_TOKENS = [
    'awakening',
    'corrosion',
    'disruption',
    'doom',
    'fuse',
    'hatch',
    'ignorance',
    'mineralize',
    'mutation',
    'paint',
    'time',
    'wisdom'
];

export const normaliseTokenName = (name) => (name || '').toLowerCase().replace(/[^a-z]/g, '');
export const MAX_HOUSES = 3;
const MAX_SEARCH_RESULTS = 8;

const blankPlayer = () => ({
    house: '',
    houses: [],
    amber: 0,
    chains: 0,
    keys: { red: false, blue: false, yellow: false },
    inPlay: [],
    hand: [],
    deck: [],
    discard: [],
    purged: [],
    archives: []
});

export const blankEditorState = () => ({
    title: '',
    author: '',
    description: '',
    player1: blankPlayer(),
    player2: blankPlayer(),
    goal: [],
    actions: []
});

export const toCount = (value, max = 99) =>
    Math.min(max, Math.max(0, Math.trunc(Number(value)) || 0));

// Collapses consecutive identical items into one run so the grid can show `Card ×N`.
export const groupRuns = (items, signature, keyOf) => {
    const runs = [];
    const seen = {};

    items.forEach((item, index) => {
        const sig = signature(item);
        const last = runs[runs.length - 1];

        if (last && last.sig === sig) {
            last.count += 1;
            return;
        }

        seen[sig] = (seen[sig] || 0) + 1;
        runs.push({
            item,
            index,
            count: 1,
            sig,
            key: keyOf ? keyOf(item) : `${sig}-${seen[sig]}`
        });
    });

    return runs;
};

export const moveSlice = (items, fromStart, count, toIndex) => {
    if (toIndex < 0 || toIndex > items.length) {
        return items;
    }

    const slice = items.slice(fromStart, fromStart + count);
    const rest = [...items.slice(0, fromStart), ...items.slice(fromStart + count)];
    const adjusted = toIndex > fromStart ? toIndex - count : toIndex;
    const clamped = Math.max(0, Math.min(rest.length, adjusted));

    return [...rest.slice(0, clamped), ...slice, ...rest.slice(clamped)];
};

let keyCounter = 0;

// Rows are keyed by this client-only id so their local state survives reordering and deletes. It is
// stripped before validation, which rejects unknown properties.
export const newKey = () => `row-${keyCounter++}`;

const toInPlayEntry = (entry) =>
    typeof entry === 'string' ? { _key: newKey(), card: entry } : { ...entry, _key: newKey() };

const editorPlayer = (player = {}) => {
    const result = { ...blankPlayer(), ...player, keys: { ...blankPlayer().keys, ...player.keys } };

    result.inPlay = (player.inPlay || []).map(toInPlayEntry);

    return result;
};

/** @param {object} scenario a validated scenario, as returned by `decodeScenario` */
export function editorFromScenario(scenario) {
    return {
        title: scenario.title || '',
        author: scenario.author || '',
        description: scenario.description || '',
        player1: editorPlayer(scenario.player1),
        player2: editorPlayer(scenario.player2),
        goal: (scenario.goal || []).map((condition) => ({ ...condition, _key: newKey() })),
        actions: scenario.actions || []
    };
}

/**
 * @param {string} code
 * @returns {{ state: object, error?: string }}
 */
export function loadCode(code) {
    if (!code) {
        return { state: blankEditorState() };
    }

    try {
        return { state: editorFromScenario(decodeScenario(code)) };
    } catch (err) {
        return { state: blankEditorState(), error: err.message };
    }
}

const cleanTokens = (tokens = {}) =>
    Object.fromEntries(
        Object.entries(tokens)
            .map(([type, count]) => [type, toCount(count)])
            .filter(([, count]) => count > 0)
    );

const cleanInPlayEntry = (entry) => {
    const { _key, tokens, damage, ...rest } = entry; // eslint-disable-line no-unused-vars
    const result = { ...rest, tokens: cleanTokens(tokens), damage: toCount(damage) };

    if (!result.exhausted) {
        delete result.exhausted;
    }

    return result;
};

const cleanPlayer = (player) => {
    const result = {
        amber: toCount(player.amber),
        chains: toCount(player.chains, 24),
        keys: player.keys,
        houses: player.houses
    };

    for (const field of ['house', 'token']) {
        if (player[field]) {
            result[field] = player[field];
        }
    }

    for (const zone of ZONES) {
        result[zone] =
            zone === 'inPlay' ? player.inPlay.map(cleanInPlayEntry) : [...(player[zone] || [])];
    }

    return result;
};

const optionalCount = (value, max) =>
    value === '' || value === undefined ? undefined : toCount(value, max);

const cleanCondition = (condition) => {
    const result = { type: condition.type };

    if (condition.player === 2) {
        result.player = 2;
    }

    if (condition.type === 'keys') {
        result.count = toCount(condition.count, 3);
    } else if (condition.type === 'amber') {
        const min = optionalCount(condition.min);
        const max = optionalCount(condition.max);

        if (min !== undefined) {
            result.min = min;
        }
        if (max !== undefined) {
            result.max = max;
        }
    } else {
        result.card = condition.card || '';
        result.location = condition.location;
        if (condition.not) {
            result.not = true;
        }
    }

    return result;
};

export function scenarioFromEditor(state) {
    const scenario = {
        version: SCENARIO_VERSION,
        player1: cleanPlayer(state.player1),
        player2: cleanPlayer(state.player2)
    };

    for (const field of ['title', 'author', 'description']) {
        if (state[field]) {
            scenario[field] = state[field];
        }
    }

    if (state.goal.length > 0) {
        scenario.goal = state.goal.map(cleanCondition);
    }

    if (state.actions.length > 0) {
        scenario.actions = state.actions;
    }

    return scenario;
}

/**
 * @returns {{ code?: string, errors: string[] }}
 */
export function encodeEditor(state) {
    const scenario = scenarioFromEditor(state);
    const result = validateScenario(scenario);

    if (!result.valid) {
        return { errors: result.errors };
    }

    return { code: encodeScenario(scenario), errors: [] };
}

/**
 * Resolves a card id or exact name, the same way the server does.
 *
 * @param {Record<string, { id: string, name: string }>} cards
 * @returns {(label: string) => object | undefined}
 */
export function createCardLookup(cards = {}) {
    const byName = new Map();

    for (const card of Object.values(cards)) {
        const name = (card.name || '').toLowerCase();

        if (name && !byName.has(name)) {
            byName.set(name, card);
        }
    }

    return (label) => {
        const wanted = (label || '').toLowerCase();

        return cards[wanted] || byName.get(wanted);
    };
}

export function searchCards(cards, query) {
    const wanted = (query || '').trim().toLowerCase();

    if (!wanted) {
        return [];
    }

    const matches = Object.values(cards || {}).filter(
        (card) => card.id?.includes(wanted) || (card.name || '').toLowerCase().includes(wanted)
    );
    const rank = (card) => {
        if (card.id === wanted || (card.name || '').toLowerCase() === wanted) {
            return 0;
        }

        return (card.name || '').toLowerCase().startsWith(wanted) ? 1 : 2;
    };

    return matches
        .sort((a, b) => rank(a) - rank(b) || (a.name || '').localeCompare(b.name || ''))
        .slice(0, MAX_SEARCH_RESULTS);
}

const cardLabels = (scenario) => {
    const labels = [];

    for (const key of ['player1', 'player2']) {
        const player = scenario[key];

        if (player.token) {
            labels.push(player.token);
        }

        for (const zone of ZONES) {
            for (const entry of player[zone]) {
                if (typeof entry === 'string') {
                    labels.push(entry);
                    continue;
                }

                labels.push(entry.card, ...(entry.under || []));
                labels.push(...(entry.upgrades || []).map((up) => up.card || up));
            }
        }
    }

    labels.push(...(scenario.goal || []).filter((c) => c.type === 'card').map((c) => c.card));

    return labels.filter(Boolean);
};

/** Card labels the lookup cannot resolve, so the editor can warn before launching. */
export function unknownCards(state, lookup) {
    return [...new Set(cardLabels(scenarioFromEditor(state)).filter((label) => !lookup(label)))];
}
