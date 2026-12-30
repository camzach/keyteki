import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@heroui/react';

import AlertPanel from '../Components/Site/AlertPanel';
import Field, { TextAreaField } from '../Components/Site/Field';
import Panel from '../Components/Site/Panel';
import { lobbyActions } from '../redux/slices/lobbySlice';
import { codeFromInput, codeFromSearch } from '../scenario/code';
import { createCardLookup, encodeEditor, loadCode, unknownCards } from '../scenario/editor';
import { puzzleLaunchRequested } from './actions';
import GoalEditor from './editor/GoalEditor';
import PlayerEditor from './editor/PlayerEditor';
import { getLaunchedCode } from './launchedCode';

const initialCode = (search) =>
    new URLSearchParams(search).get('from') === 'game' ? getLaunchedCode() : codeFromSearch(search);

const Editor = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const cards = useSelector((state) => state.cards.cards);
    const currentGame = useSelector((state) => state.lobby.currentGame);
    const connected = useSelector((state) => state.lobby.connected);
    const gameError = useSelector((state) => state.lobby.gameError);

    const [initial] = useState(() => loadCode(initialCode(location.search)));
    const [state, setState] = useState(initial.state);
    const [importError, setImportError] = useState(initial.error);
    const [importText, setImportText] = useState('');
    const [isLaunching, setIsLaunching] = useState(false);
    const [copied, setCopied] = useState(null);
    const staleGameIdRef = useRef(undefined);
    const copiedTimer = useRef(undefined);

    const lookup = useMemo(() => createCardLookup(cards), [cards]);
    const { code, errors } = useMemo(() => encodeEditor(state), [state]);
    const unknown = useMemo(
        () => (cards && Object.keys(cards).length > 0 ? unknownCards(state, lookup) : []),
        [cards, state, lookup]
    );

    useEffect(() => {
        if (isLaunching && currentGame?.started && currentGame.id !== staleGameIdRef.current) {
            navigate('/play', { replace: true });
        }
    }, [isLaunching, currentGame, navigate]);

    useEffect(() => {
        if (gameError) {
            setIsLaunching(false);
        }
    }, [gameError]);

    useEffect(
        () => () => {
            window.clearTimeout(copiedTimer.current);
            dispatch(lobbyActions.clearGameError());
        },
        [dispatch]
    );

    const set = (patch) => setState((current) => ({ ...current, ...patch }));

    const importCode = () => {
        const importCodeText = codeFromInput(importText);

        if (!importCodeText) {
            setImportError('No scenario code found in the pasted text.');
            return;
        }

        const result = loadCode(importCodeText);

        setImportError(result.error);
        if (!result.error) {
            setState(result.state);
            setImportText('');
        }
    };

    const copy = async (kind, text) => {
        window.clearTimeout(copiedTimer.current);
        try {
            await navigator.clipboard.writeText(text);
            setCopied(kind);
        } catch {
            setCopied('failed');
        }
        copiedTimer.current = window.setTimeout(() => setCopied(null), 1500);
    };

    const copyLabel = (kind, label) => {
        if (copied === 'failed') {
            return 'Copy failed';
        }

        return copied === kind ? 'Copied' : label;
    };

    const link = code ? `${window.location.origin}/?code=${code}` : '';

    const launch = () => {
        staleGameIdRef.current = currentGame?.id;
        setIsLaunching(true);
        dispatch(lobbyActions.clearGameError());
        dispatch(puzzleLaunchRequested(code));
    };

    return (
        <div className='mx-auto flex w-full max-w-5xl flex-col gap-3 pb-8'>
            <Panel title='Import'>
                <div className='flex flex-col gap-2'>
                    <TextAreaField
                        aria-label='Scenario code or link'
                        placeholder='Paste a scenario code or puzzle link to edit it'
                        className='font-mono text-xs'
                        minRows={2}
                        value={importText}
                        onValueChange={setImportText}
                    />
                    {importError && <AlertPanel type='danger' message={importError} />}
                    <div>
                        <Button
                            size='sm'
                            variant='primary'
                            isDisabled={!importText.trim()}
                            onPress={importCode}
                        >
                            Load Code
                        </Button>
                    </div>
                </div>
            </Panel>

            <Panel title='Details'>
                <div className='flex flex-col gap-2'>
                    <Field
                        label='Title'
                        value={state.title}
                        onValueChange={(title) => set({ title })}
                    />
                    <Field
                        label='Author'
                        value={state.author}
                        onValueChange={(author) => set({ author })}
                    />
                    <TextAreaField
                        label='Description'
                        minRows={3}
                        value={state.description}
                        onValueChange={(description) => set({ description })}
                    />
                </div>
            </Panel>

            <PlayerEditor
                title='Player 1 (you)'
                player={state.player1}
                lookup={lookup}
                onChange={(player1) => set({ player1 })}
            />
            <PlayerEditor
                title='Player 2 (opponent)'
                player={state.player2}
                lookup={lookup}
                onChange={(player2) => set({ player2 })}
            />

            <Panel title='Goal'>
                <GoalEditor goals={state.goal} onChange={(goal) => set({ goal })} />
            </Panel>

            <Panel title='Result'>
                <div className='flex flex-col gap-2'>
                    {errors.length > 0 && (
                        <AlertPanel type='danger' title='This puzzle is not valid yet'>
                            <ul className='list-disc pl-5'>
                                {errors.map((error) => (
                                    <li key={error}>{error}</li>
                                ))}
                            </ul>
                        </AlertPanel>
                    )}
                    {unknown.length > 0 && (
                        <AlertPanel
                            type='warning'
                            message={`Unknown cards: ${unknown.join(', ')}. The server will reject this puzzle.`}
                        />
                    )}
                    {gameError && <AlertPanel type='danger' message={gameError} />}
                    {state.actions.length > 0 && (
                        <AlertPanel
                            type='info'
                            message={`${state.actions.length} setup action(s) from the imported code are kept but cannot be edited here.`}
                        />
                    )}
                    <TextAreaField
                        aria-label='Scenario code'
                        className='font-mono text-xs'
                        minRows={4}
                        isReadOnly
                        value={code || ''}
                    />
                    <div className='flex flex-wrap gap-2'>
                        <Button
                            variant='primary'
                            isDisabled={!code || !connected || unknown.length > 0}
                            isPending={isLaunching}
                            onPress={launch}
                        >
                            Launch Puzzle
                        </Button>
                        <Button
                            variant='ghost'
                            isDisabled={!code}
                            onPress={() => copy('code', code)}
                        >
                            {copyLabel('code', 'Copy Code')}
                        </Button>
                        <Button
                            variant='ghost'
                            isDisabled={!code}
                            onPress={() => copy('link', link)}
                        >
                            {copyLabel('link', 'Copy Link')}
                        </Button>
                    </div>
                </div>
            </Panel>
        </div>
    );
};

Editor.displayName = 'Editor';

export default Editor;
