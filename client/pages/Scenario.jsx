import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, TextArea } from '@heroui/react';

import AlertPanel from '../Components/Site/AlertPanel';
import Panel from '../Components/Site/Panel';
import { codeFromInput, codeFromSearch } from '../scenario/code';
import { lobbyActions } from '../redux/slices/lobbySlice';
import { sendMessage } from '../redux/socketActions';

const Scenario = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const currentGame = useSelector((state) => state.lobby.currentGame);
    const gameError = useSelector((state) => state.lobby.gameError);
    const connected = useSelector((state) => state.lobby.connected);

    // A link such as /?code=<scenario code> starts the puzzle straight away.
    const [code, setCode] = useState(() => codeFromSearch(location.search));
    const [fromLink, setFromLink] = useState(() => code.trim().length > 0);
    const [isLaunching, setIsLaunching] = useState(false);
    // The game the user was already in when the link launched; it must not pull them to /play.
    const staleGameId = useRef();
    const launchedFromLink = useRef(false);

    useEffect(() => {
        if (currentGame?.started && currentGame.id !== staleGameId.current) {
            navigate('/play', { replace: true });
        }
    }, [currentGame, navigate]);

    useEffect(() => {
        if (gameError) {
            setIsLaunching(false);
            setFromLink(false);
        }
    }, [gameError]);

    useEffect(() => () => dispatch(lobbyActions.clearGameError()), [dispatch]);

    const launch = () => {
        setIsLaunching(true);
        dispatch(lobbyActions.clearGameError());
        dispatch(sendMessage('createscenariogame', code.trim()));
    };

    useEffect(() => {
        if (fromLink && connected && !launchedFromLink.current) {
            launchedFromLink.current = true;
            staleGameId.current = currentGame?.id;
            launch();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fromLink, connected]);

    if (fromLink) {
        return (
            <div className='mx-auto w-full max-w-5xl'>
                <Panel title={code ? 'Puzzle' : 'Scenario'}>
                    <p className='text-center'>Starting puzzle…</p>
                </Panel>
            </div>
        );
    }

    return (
        <div className='mx-auto w-full max-w-5xl'>
            <Panel title='Scenario'>
                <p className='mb-2 text-sm'>
                    Paste a scenario code to start a puzzle with a pre-built board.
                </p>
                <TextArea
                    className='w-full font-mono text-xs'
                    rows={5}
                    value={code}
                    placeholder='Paste a scenario code'
                    onChange={(event) => setCode(codeFromInput(event.target.value))}
                />

                {gameError && <AlertPanel type='danger' className='mt-3' message={gameError} />}

                <div className='mt-3 text-center'>
                    <Button
                        type='button'
                        variant='primary'
                        isDisabled={!code.trim() || !connected}
                        isPending={isLaunching}
                        onClick={launch}
                    >
                        Launch Scenario
                    </Button>
                </div>
            </Panel>
        </div>
    );
};

Scenario.displayName = 'Scenario';

export default Scenario;
