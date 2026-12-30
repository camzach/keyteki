import { createAction } from '@reduxjs/toolkit';

export const puzzleConnectRequested = createAction('puzzle/connectRequested');
export const puzzleSessionReceived = createAction('puzzle/sessionReceived');
export const puzzleLaunchRequested = createAction('puzzle/launchRequested', (code) => ({
    payload: { code }
}));
