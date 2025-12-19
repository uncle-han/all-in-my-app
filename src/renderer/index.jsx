import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import App from './App';
import './index.css';
import A1 from './pages/A1';
import A2 from './pages/A2';
import B2 from './pages/B2';

const container = document.getElementById('root');
const root = createRoot(container);

root.render(
  <React.StrictMode>
    <HashRouter>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<Navigate to="/a/1" replace />} />
          <Route path="a/1" element={<A1 />} />
          <Route path="a/2" element={<A2 />} />
          <Route path="b/2" element={<B2 />} />
        </Route>
      </Routes>
    </HashRouter>
  </React.StrictMode>
);