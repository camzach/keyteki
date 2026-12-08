import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Spinner } from '@heroui/react';
import classNames from 'classnames';

import { connectRequested } from '../../redux/socketActions';

export const lostShownAfter = 750;

const useOnline = () => {
    const [online, setOnline] = useState(() => navigator.onLine !== false);
    useEffect(() => {
        const update = () => setOnline(navigator.onLine !== false);
        window.addEventListener('online', update);
        window.addEventListener('offline', update);
        return () => {
            window.removeEventListener('online', update);
            window.removeEventListener('offline', update);
        };
    }, []);
    return online;
};

const overlayButton = (primary) =>
    classNames(
        'rounded-sm border border-action px-4 py-1.5 text-sm font-medium text-ink transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        primary ? 'bg-action/25 enabled:hover:bg-action/35' : 'bg-panel/80 enabled:hover:bg-quiet'
    );

const ConnectionLost = () => {
    const { t } = useTranslation();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const connected = useSelector((state) => state.lobby.connected);
    const connecting = useSelector((state) => state.lobby.connecting);
    const currentGame = useSelector((state) => state.lobby.currentGame);
    const online = useOnline();

    if (connected || !currentGame) {
        return null;
    }

    return createPortal(
        <div
            role='alertdialog'
            aria-modal='true'
            aria-labelledby='connection-lost-title'
            className='fixed inset-0 z-1500 flex flex-col items-center justify-center gap-3 bg-panel/90 px-4 text-center backdrop-blur-[3px]'
        >
            <h2 id='connection-lost-title' className='font-display text-xl font-semibold text-gold'>
                {t('Connection lost')}
            </h2>
            <p className='max-w-full text-balance text-sm font-semibold leading-snug text-ink-dim'>
                {online
                    ? t('The connection to the game server dropped.')
                    : t('Your device is offline.')}
            </p>
            <p
                aria-live='polite'
                className='flex max-w-full items-center gap-2 rounded-full border border-danger/40 bg-panel/90 px-4 py-1.5 text-sm font-medium text-ink shadow-lg'
            >
                {connecting && (
                    <Spinner size='sm' color='current' className='size-3.5 text-warning' />
                )}
                {connecting ? t('Reconnecting…') : t('Disconnected')}
            </p>
            <div className='mt-1 flex flex-wrap justify-center gap-2'>
                <button
                    type='button'
                    className={overlayButton(true)}
                    disabled={connecting}
                    onClick={() => dispatch(connectRequested())}
                >
                    {t('Reconnect now')}
                </button>
                <button
                    type='button'
                    className={overlayButton(false)}
                    onClick={() => navigate('/')}
                >
                    {t('Go to home page')}
                </button>
            </div>
        </div>,
        document.body
    );
};

export default ConnectionLost;
