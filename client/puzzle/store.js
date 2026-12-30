import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';

import { api } from '../redux/api';
import account from '../redux/slices/accountSlice';
import auth from '../redux/slices/authSlice';
import cards from '../redux/slices/cardsSlice';
import games from '../redux/slices/gamesSlice';
import lobby from '../redux/slices/lobbySlice';
import user from '../redux/slices/userSlice';
import { puzzleSessionReceived } from './actions';
import { puzzleSocketMiddleware } from './socketMiddleware';

const accountWithSession = (state, action) =>
    puzzleSessionReceived.match(action)
        ? { ...state, user: action.payload }
        : account(state, action);

const rootReducer = combineReducers({
    account: accountWithSession,
    auth,
    cards,
    games,
    lobby,
    user,
    [api.reducerPath]: api.reducer
});

export default function configurePuzzleStore() {
    const store = configureStore({
        reducer: rootReducer,
        middleware: (getDefaultMiddleware) =>
            getDefaultMiddleware({
                serializableCheck: false,
                immutableCheck: false
            }).concat(puzzleSocketMiddleware, api.middleware),
        devTools: !import.meta.env.PROD
    });
    setupListeners(store.dispatch);
    return store;
}
