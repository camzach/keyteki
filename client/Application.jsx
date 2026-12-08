import React, { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

import ErrorBoundary from './Components/Site/ErrorBoundary';
import GameBoard from './Components/GameBoard/GameBoard.jsx';
import Header from './Components/Header';
import Scenario from './pages/Scenario';
import { useGetCardsQuery, useGetFactionsQuery } from './redux/api';
import { connectRequested } from './redux/socketActions';
import { lobbyActions } from './redux/slices/lobbySlice';
import { boardBackgroundUrl } from './backgrounds';

const Application = () => {
    const dispatch = useDispatch();
    const location = useLocation();
    const bgRef = useRef(null);

    const currentGame = useSelector((state) => state.lobby.currentGame);
    const user = useSelector((state) => state.account.user);

    useGetCardsQuery();
    useGetFactionsQuery();

    useEffect(() => {
        dispatch(connectRequested());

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

        if (gameBoardVisible && user?.settings) {
            bgRef.current.style.backgroundImage = `url('${boardBackgroundUrl(user.settings)}')`;
            return;
        }

        bgRef.current.style.backgroundImage = '';
    }, [gameBoardVisible, user]);

    return (
        <div className='bg' ref={bgRef}>
            {!gameBoardVisible && <Header />}
            <div className={gameBoardVisible ? 'h-full w-full' : 'wrapper'}>
                <div
                    className={
                        gameBoardVisible
                            ? 'h-full w-full'
                            : 'mx-auto w-full pt-14 px-3 sm:px-4 lg:max-w-[92vw] lg:px-6 2xl:max-w-screen-2xl'
                    }
                >
                    <ErrorBoundary
                        errorPath={path}
                        message={"We're sorry - something's gone wrong."}
                    >
                        <Routes>
                            <Route path='/' element={<Scenario />} />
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

Application.displayName = 'Application';

export default Application;
