import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, MemoryRouter } from 'react-router-dom';
import { isShowcase } from './lib/supabase';
import App from './App';
import './styles.css';

// The shared demo page can't use #/paths in its address, so it keeps its place in memory instead.
const Router = isShowcase ? MemoryRouter : HashRouter;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router>
      <App />
    </Router>
  </React.StrictMode>,
);
