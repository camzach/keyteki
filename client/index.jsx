import 'core-js/stable';
import 'regenerator-runtime/runtime';
import './styles/tailwind.css';

import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { Toast } from '@heroui/react';
import configureStore from './configureStore.rtk';

import Application from './Application';
import ErrorBoundary from './Components/Site/ErrorBoundary';

import './i18n';
import { initializeTheme } from './theme';
import { keepPulsesInStep } from './pulseClock';

const isProd = import.meta.env.PROD;

keepPulsesInStep();

let ApplicationComponent = Application;
let root;
let store;

const render = async () => {
    initializeTheme();
    if (!store) {
        store = configureStore();
    }
    const App = ApplicationComponent;
    if (!root) {
        const container = document.getElementById('component');
        root = createRoot(container);
    }

    const content = isProd ? (
        <ErrorBoundary
            message={
                "We're sorry, a critical error has occured in the client and we're unable to show you anything. Please try refreshing your browser."
            }
        >
            <App />
        </ErrorBoundary>
    ) : (
        <App />
    );

    root.render(
        <Provider store={store}>
            <BrowserRouter>
                <div className='body'>
                    <Toast.Provider placement='top end' />
                    {content}
                </div>
            </BrowserRouter>
        </Provider>
    );
};

if (!isProd && import.meta.hot) {
    import.meta.hot.accept('./Application', (mod) => {
        ApplicationComponent = mod.default;
        setTimeout(render);
    });
}

render();
