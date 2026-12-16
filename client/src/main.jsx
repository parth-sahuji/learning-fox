import React from 'react';
import ReactDOM from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.jsx';
import './index.css';

const app = <React.StrictMode><App /><Analytics /></React.StrictMode>;
const root = document.getElementById('root');
root.hasChildNodes() ? ReactDOM.hydrateRoot(root, app) : ReactDOM.createRoot(root).render(app);
