import { io } from 'socket.io-client';
import * as jsondiffpatch from 'jsondiffpatch';

import { createGameChannel } from '../redux/middleware/gameChannel';
import { gamesActions } from '../redux/slices/gamesSlice';
import { lobbyActions } from '../redux/slices/lobbySlice';
import { gameCloseRequested, gameSendMessage } from '../redux/socketActions';
import { puzzleConnectRequested, puzzleLaunchRequested, puzzleSessionReceived } from './actions';
import { rememberLaunchedCode } from './launchedCode';
import { getSessionToken } from './session';

let socket;
let channel;
let rootState;
const patcher = jsondiffpatch.create({
    objectHash: (obj, index) => obj.uuid || obj.name || obj.id || obj._id || '$$index:' + index
});

export const puzzleSocketMiddleware = (store) => (next) => (action) => {
    const result = next(action);

    if (puzzleConnectRequested.match(action)) {
        if (socket) {
            return result;
        }

        socket = io(window.location.origin, {
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            reconnectionAttempts: Infinity,
            auth: { token: getSessionToken() }
        });
        channel = createGameChannel({ store, emit: (...args) => socket.emit('game', ...args) });

        store.dispatch(lobbyActions.connecting({}));

        socket.on('connect', () => {
            rootState = undefined;
            channel.reset();
            store.dispatch(lobbyActions.connected());
            store.dispatch(gamesActions.socketReconnected());
        });

        socket.on('disconnect', (reason) => {
            rootState = undefined;
            channel.reset();
            store.dispatch(lobbyActions.disconnected());
            store.dispatch(
                gamesActions.socketDisconnected(
                    reason === 'io client disconnect' || !store.getState().lobby.currentGame
                        ? undefined
                        : reason
                )
            );
        });

        socket.on('session', ({ user }) => {
            store.dispatch(puzzleSessionReceived(user));
        });

        socket.on('gameerror', (error) => {
            store.dispatch(lobbyActions.messageReceived({ message: 'gameerror', args: [error] }));
        });

        socket.on('gamestate', (delta) => {
            rootState = rootState ? patcher.patch(jsondiffpatch.clone(rootState), delta) : delta;
            channel.receive(rootState);
        });

        socket.on('cleargamestate', () => {
            rootState = undefined;
            channel.reset();
            store.dispatch(lobbyActions.clearGameState());
        });
    }

    if (puzzleLaunchRequested.match(action) && socket) {
        socket.emit('createscenariogame', action.payload.code);
        rememberLaunchedCode(action.payload.code);
    }

    if (gameSendMessage.match(action) && socket?.connected) {
        const { message, args } = action.payload;
        channel.send(message, args);
    }

    if (gameCloseRequested.match(action)) {
        rootState = undefined;
        channel?.reset();
        store.dispatch(lobbyActions.gameSocketClosed());
    }

    return result;
};
