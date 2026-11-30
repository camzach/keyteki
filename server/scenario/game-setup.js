// @ts-nocheck

/*
 * Shared scaffolding for the two ways a puzzle game is created: the export
 * runner (which replays a spec) and the loader (which rebuilds from a payload).
 */

const Game = require('../game/game.js');
const Settings = require('../settings.js');

function makeScenarioUser(username) {
    return Settings.getUserWithDefaultsSet({
        username,
        settings: { optionSettings: { orderForcedAbilities: true } }
    });
}

function createScenarioGame(details, { router, cardData }) {
    const game = new Game(details, { router, cardData });

    game.started = true;
    game.startedAt = new Date();
    for (const player of game.getPlayers()) {
        game.setWins(player.name, 0);
    }

    return game;
}

module.exports = { createScenarioGame, makeScenarioUser };
