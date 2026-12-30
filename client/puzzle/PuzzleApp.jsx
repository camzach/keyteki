import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

import ErrorBoundary from '../Components/Site/ErrorBoundary';
import GameBoard from '../Components/GameBoard/GameBoard.jsx';
import { useGetCardsQuery, useGetFactionsQuery } from '../redux/api';
import { lobbyActions } from '../redux/slices/lobbySlice';
import { boardBackgroundUrl } from '../backgrounds';
import { puzzleConnectRequested } from './actions';
import Editor from './Editor';
import Header from './Header';
import Scenario from './Scenario';

const PuzzleApp = () => {
    const dispatch = useDispatch();
    const { i18n } = useTranslation();
    const location = useLocation();
    const bgRef = useRef(null);

    const currentGame = useSelector((state) => state.lobby.currentGame);
    const user = useSelector((state) => state.account.user);

    useGetCardsQuery();
    useGetFactionsQuery();

    // A detected tag such as "en-US" would be used as a card image directory
    useEffect(() => {
        if (i18n.resolvedLanguage && i18n.language !== i18n.resolvedLanguage) {
            i18n.changeLanguage(i18n.resolvedLanguage);
        }
    }, [i18n, i18n.language, i18n.resolvedLanguage]);

    useEffect(() => {
        dispatch(puzzleConnectRequested());

        const onFocusChange = (event) => {
            dispatch(
                event.type === 'blur' ? lobbyActions.windowBlur() : lobbyActions.windowFocus()
            );
        };

        window.addEventListener('focus', onFocusChange);
        window.addEventListener('blur', onFocusChange);

        return () => {
            window.removeEventListener('focus', onFocusChange);
            window.removeEventListener('blur', onFocusChange);
        };
    }, [dispatch]);

    const path = location?.pathname || '/';
    const gameBoardVisible = currentGame && currentGame.started && path === '/play';

    useEffect(() => {
        if (!bgRef.current) {
            return;
        }

        bgRef.current.style.backgroundImage =
            gameBoardVisible && user?.settings ? `url('${boardBackgroundUrl(user.settings)}')` : '';
    }, [gameBoardVisible, user]);

    return (
        <div className='site-bg h-full w-full bg-cover bg-center bg-no-repeat' ref={bgRef}>
            {!gameBoardVisible && <Header />}
            <div className={gameBoardVisible ? 'h-full w-full' : 'h-full w-full overflow-y-auto'}>
                <div
                    className={
                        gameBoardVisible
                            ? 'h-full w-full'
                            : 'mx-auto w-full px-3 pt-14 sm:px-4 lg:max-w-[92vw] lg:px-6 2xl:max-w-screen-2xl'
                    }
                >
                    <ErrorBoundary
                        errorPath={path}
                        message={"We're sorry - something's gone wrong."}
                    >
                        <Routes>
                            <Route path='/' element={<Scenario />} />
                            <Route path='/edit' element={<Editor />} />
                            <Route
                                path='/play'
                                element={
                                    currentGame?.started ? (
                                        <GameBoard />
                                    ) : (
                                        <Navigate
                                            to={{ pathname: '/', search: location.search }}
                                            replace
                                        />
                                    )
                                }
                            />
                            <Route
                                path='*'
                                element={
                                    <Navigate
                                        to={{ pathname: '/', search: location.search }}
                                        replace
                                    />
                                }
                            />
                        </Routes>
                    </ErrorBoundary>
                </div>
            </div>
        </div>
    );
};

PuzzleApp.displayName = 'PuzzleApp';

export default PuzzleApp;
