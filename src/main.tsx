import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { RedesignApp } from './redesign/RedesignApp';
import './styles/base.css';
import './styles/redesign.css';

const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing');
createRoot(root).render(
  <StrictMode>
    {new URLSearchParams(window.location.search).get('redesign')==='1'?<RedesignApp/>:<App/>}
  </StrictMode>,
);
