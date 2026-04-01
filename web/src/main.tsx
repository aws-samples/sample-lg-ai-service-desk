import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import App from './App.tsx';
import AgentViewer from './components/AgentViewer.tsx';
import { DebugPanel } from './components/DebugPanel.tsx';
import './config/amplify';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/agent-viewer" element={<AgentViewer />} />
        <Route path="/debug/:sessionId?" element={<DebugPanel />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
