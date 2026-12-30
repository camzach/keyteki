// @ts-nocheck

/*
 * Builds a live Game from a validated scenario payload (see ./payload.mjs).
 *
 * The creator becomes player 1 (the active player); the opponent is an inert
 * placeholder with no socket, so scenarios should be solvable within one turn.
 */

const GiganticCard = require('../game/GiganticCard.js');
const cardClasses = require('../game/cards');
const logger = require('../log.js');
const { createScenarioGame, makeScenarioUser } = require('./game-setup.js');
const { describeCondition } = require('./goal.mjs');
const { applySetupTest } = require('../../test/helpers/setupTest.js');
const { buildFlow, cardsByCode, deckBuilder } = require('./runner.js');

const OPPONENT_NAME = 'Puzzle Opponent';
const DEFAULT_EXPANSION = 341;

// The payload keeps plain in-play cards as bare labels. Normalise them once at
// the boundary so the board-building helpers all see the same entry shape.
function normaliseSide(side = {}, playerNumber) {
    return {
        ...side,
        inPlay: (side.inPlay || []).map((entry) => {
            const normalised = typeof entry === 'string' ? { card: entry } : entry;
            const partner = giganticPartnerId(normalised.card);
            const upgrades = (normalised.upgrades || []).map((upgrade) =>
                typeof upgrade === 'string'
                    ? { card: upgrade, owner: playerNumber }
                    : { card: upgrade.card, owner: upgrade.owner || playerNumber }
            );

            return {
                ...normalised,
                upgrades,
                ...(partner ? { giganticPartner: partner } : {})
            };
        })
    };
}

// The id of the other half when the label is one half of a gigantic creature.
function giganticPartnerId(label) {
    const { id } = deckBuilder.getCard(label);
    const cardClass = cardClasses[id];

    if (!cardClass || !(cardClass.prototype instanceof GiganticCard)) {
        return undefined;
    }

    return id.endsWith('2') ? id.slice(0, -1) : `${id}2`;
}

/**
 * Convert one side of a payload into `setupTest` options. Upgrades, purged
 * cards and the other halves of gigantic creatures have no setupTest zone, so
 * they are added to the deck and moved later. An upgrade goes into its owner's
 * deck, which may be the other side's.
 */
function toSetupOptions(sides, playerNumber) {
    const side = sides[`player${playerNumber}`];
    const entries = side.inPlay;
    const ownedUpgrades = Object.values(sides).flatMap((source) =>
        source.inPlay.flatMap((entry) =>
            entry.upgrades.filter((upgrade) => upgrade.owner === playerNumber)
        )
    );
    const under = entries.flatMap((entry) => entry.under || []);
    const giganticPartners = entries.map((entry) => entry.giganticPartner).filter((id) => id);

    return {
        house: side.house,
        amber: side.amber,
        chains: side.chains,
        keys: side.keys,
        token: side.token,
        inPlay: entries.map((entry) => entry.card),
        hand: side.hand,
        discard: side.discard,
        archives: side.archives,
        deck: [
            ...(side.deck || []),
            ...ownedUpgrades.map((upgrade) => upgrade.card),
            ...under,
            ...(side.purged || []),
            ...giganticPartners
        ]
    };
}

// Mirrors the composition done by PutIntoPlayAction when a gigantic creature is played.
function composeGigantic(wrapper, card, partnerId) {
    const player = wrapper.player;
    const part = player.deck.find((c) => c.id === partnerId);
    const oldTopOfDeck = player.deck[0];

    player.removeCardFromPile(part);
    card.composedPart = part;
    card.image = card.compositeImageId || card.id;
    player.checkDeckAfterCardMove(oldTopOfDeck);
}

function attachUpgrade(ownerWrapper, upgradeLabel, parent) {
    const upgrade = ownerWrapper.findCardByName(upgradeLabel, 'deck');
    const player = ownerWrapper.player;
    const oldTopOfDeck = player.deck[0];

    player.removeCardFromPile(upgrade);
    upgrade.moveTo('play area');
    parent.upgrades.push(upgrade);
    upgrade.parent = parent;
    upgrade.updateEffectContexts();
    player.checkDeckAfterCardMove(oldTopOfDeck);
}

function placeUnder(wrapper, label, parent) {
    const card = wrapper.findCardByName(label, 'deck');
    const player = wrapper.player;
    const oldTopOfDeck = player.deck[0];

    player.removeCardFromPile(card);
    card.controller = parent.controller;
    card.parent = parent;
    card.moveTo('under');
    parent.childCards.push(card);
    card.updateEffectContexts();
    player.checkDeckAfterCardMove(oldTopOfDeck);
}

function applyBoardDetails(wrapper, side, wrappers) {
    const entries = side.inPlay;
    const cardsInPlay = wrapper.inPlay.slice();

    if (cardsInPlay.length !== entries.length) {
        throw new Error(
            `${wrapper.name}: expected ${entries.length} cards in play but found ${cardsInPlay.length}`
        );
    }

    entries.forEach((entry, index) => {
        const card = cardsInPlay[index];

        if (card.gigantic && !card.composedPart) {
            composeGigantic(wrapper, card, entry.giganticPartner);
        }

        // Token counts are absolute, so they replace any printed values.
        // Armor is derived by checkGameState from armorTotal/armorUsed and is
        // recomputed on every token write, so it cannot be set here. Writes go
        // straight to the token map so the state check is deferred until the
        // whole board (including upgrades that may change power/armor) is in
        // place; buildScenarioGame performs that check once at the end.
        for (const [type, count] of Object.entries(entry.tokens || {})) {
            if (type !== 'armor') {
                card.tokens[type] = count;
            }
        }

        if (entry.damage) {
            card.tokens.damage = entry.damage;
        }

        if (entry.exhausted) {
            card.exhaust();
        }

        for (const upgrade of entry.upgrades) {
            attachUpgrade(wrappers[upgrade.owner - 1], upgrade.card, card);
        }

        for (const under of entry.under || []) {
            placeUnder(wrapper, under, card);
        }
    });

    // First entry is the top of the pile, so walk in reverse.
    for (const label of [...(side.purged || [])].reverse()) {
        wrapper.moveCard(wrapper.findCardByName(label, 'deck'), 'purged');
    }
}

// A card can be controlled by one player but owned by the other (e.g. Collar of
// Subordination). setupTest builds it from the controller's deck, so only the
// owner changes here: controller/defaultController must stay with the listed
// player or checkGameState would immediately move the card back.
function applyOwnership(wrappers, scenario) {
    wrappers.forEach((wrapper, index) => {
        const cardsInPlay = wrapper.inPlay.slice();

        (scenario[`player${index + 1}`]?.inPlay || []).forEach((entry, cardIndex) => {
            if (!entry.owner || entry.owner === index + 1) {
                return;
            }

            const card = cardsInPlay[cardIndex];
            const owner = wrappers[entry.owner - 1].player;

            card.owner = owner;
            if (card.composedPart) {
                card.composedPart.owner = owner;
            }
            card.updateEffectContexts();
        });
    });
}

function resolveArg(arg, actor, other) {
    if (arg === null || typeof arg !== 'object') {
        return arg;
    }

    const location = arg.location || 'any';
    for (const [wrapper, side] of [
        [actor, undefined],
        [actor, 'opponent'],
        [other, undefined]
    ]) {
        try {
            return wrapper.findCardByName(arg.card, location, side);
        } catch (err) {
            // try the next candidate
        }
    }

    throw new Error(`Could not find card "${arg.card}"`);
}

function runActions(actions = [], wrappers) {
    actions.forEach((step, index) => {
        const actor = wrappers[step.player - 1];
        const other = wrappers[2 - step.player];

        try {
            const args = (step.args || []).map((arg) => resolveArg(arg, actor, other));
            actor[step.action](...args);
        } catch (err) {
            throw new Error(`Setup action ${index + 1} (${step.action}) failed: ${err.message}`);
        }
    });
}

function makeOpponent() {
    return {
        id: 'scenario-opponent',
        name: OPPONENT_NAME,
        user: makeScenarioUser(OPPONENT_NAME)
    };
}

/**
 * @param {object} scenario - a validated scenario (see decodeScenario)
 * @param {object} options
 * @param {object} options.router - GameServer (or compatible) used as the Game's router
 * @param {object} options.details - start-game details; the owner is the creator
 * @param {object} [options.cardData] - card data lookup passed to the Game
 * @returns {import('../game/game')}
 */
function buildScenarioGame(scenario, { router, details, cardData = cardsByCode }) {
    const creator = Object.values(details.players).find(
        (player) => player.user.username === details.owner.username
    );
    if (!creator) {
        throw new Error('Scenario creator is not part of the game');
    }

    const creatorName = creator.user.username;
    const game = createScenarioGame(
        {
            ...details,
            allowSpectators: false,
            players: [creator, makeOpponent()],
            spectators: {}
        },
        { router, cardData }
    );

    const playerNames = [creatorName, OPPONENT_NAME];
    const flow = buildFlow(game, playerNames);
    const creatorPlayer = game.getPlayerByName(creatorName);
    const sides = {
        player1: normaliseSide(scenario.player1, 1),
        player2: normaliseSide(scenario.player2, 2)
    };

    // Scripted actions need to be able to pick the order of forced abilities.
    const previousOrderSetting = creatorPlayer.optionSettings.orderForcedAbilities;
    creatorPlayer.optionSettings.orderForcedAbilities = true;

    try {
        applySetupTest(
            {
                noFiller: true,
                shuffle: false,
                player1: toSetupOptions(sides, 1),
                player2: toSetupOptions(sides, 2)
            },
            {
                game,
                player1: flow.player1,
                player2: flow.player2,
                startGame: flow.startGame,
                keepCards: flow.keepCards,
                deckBuilder,
                cardRegistry: {},
                playerNames,
                prepareDeck: (deck, idx) => {
                    const side = scenario[idx === 0 ? 'player1' : 'player2'] || {};
                    deck.expansion = deck.expansion || DEFAULT_EXPANSION;
                    deck.uuid = deck.uuid || `scenario-${game.id}-${idx + 1}`;
                    if (side.houses && side.houses.length > 0) {
                        deck.houses = [...new Set([...side.houses, ...deck.houses])].slice(0, 3);
                    }
                }
            }
        );

        applyBoardDetails(flow.player1, sides.player1, [flow.player1, flow.player2]);
        applyBoardDetails(flow.player2, sides.player2, [flow.player1, flow.player2]);
        applyOwnership([flow.player1, flow.player2], sides);
        game.checkGameState(true);

        runActions(scenario.actions, flow.allPlayers);
    } finally {
        creatorPlayer.optionSettings.orderForcedAbilities = previousOrderSetting;
    }

    // The placeholder opponent never connects; marking it disconnected lets the
    // server clean the game up as soon as the creator leaves.
    game.getPlayerByName(OPPONENT_NAME).disconnectedAt = new Date(0);
    creatorPlayer.lastEventAt = Date.now();

    // Kept so the game can be rebuilt by the /restart chat command.
    game.puzzleScenario = scenario;
    game.puzzleDetails = details;
    // Without an explicit goal the puzzle is solved by forging a key.
    game.puzzleGoal = {
        playerNames,
        conditions: scenario.goal || [{ type: 'keys', count: creatorPlayer.getForgedKeys() + 1 }]
    };
    game.puzzle = {
        title: scenario.title,
        author: scenario.author,
        description: scenario.description
    };

    game.gameChat.messages = [];
    game.addAlert('info', `Puzzle: ${scenario.title || 'Untitled'}`);
    if (scenario.author) {
        game.addAlert('info', `Author: ${scenario.author}`);
    }
    if (scenario.description) {
        game.addAlert('info', `Objective: ${scenario.description}`);
    }
    // The objective already tells the player what to do; only spell the goal out without one.
    if (scenario.goal && !scenario.description) {
        game.addAlert(
            'info',
            `Goal: ${game.puzzleGoal.conditions.map(describeCondition).join('; ')}`
        );
    }

    logger.info(`Scenario game ${game.id} built for ${creatorName}`);

    return game;
}

module.exports = { OPPONENT_NAME, buildScenarioGame, toSetupOptions };
