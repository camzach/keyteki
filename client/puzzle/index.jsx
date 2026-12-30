import 'core-js/stable';
import 'regenerator-runtime/runtime';
import '../styles/tailwind.css';

import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { Toast } from '@heroui/react';

import ErrorBoundary from '../Components/Site/ErrorBoundary';
import '../i18n';
import { initializeTheme } from '../theme';
import { keepPulsesInStep } from '../pulseClock';
import PuzzleApp from './PuzzleApp';
import configurePuzzleStore from './store';

keepPulsesInStep();
initializeTheme();

const store = configurePuzzleStore();

createRoot(document.getElementById('component')).render(
    <Provider store={store}>
        <BrowserRouter>
            <div className='body'>
                <Toast.Provider placement='top end' />
                <ErrorBoundary
                    message={
                        "We're sorry, a critical error has occured in the client and we're unable to show you anything. Please try refreshing your browser."
                    }
                >
                    <PuzzleApp />
                </ErrorBoundary>
            </div>
        </BrowserRouter>
    </Provider>
);
