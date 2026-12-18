import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { workOffline } from './app/offline';
import './styles.css';

workOffline();
const root = createRoot(document.getElementById('root')!);
// The scene bench is for development only. The production build leaves it out.
if (import.meta.env.DEV && window.location.hash.startsWith('#bench')) {
  void import('./bench/Bench').then(({ Bench }) => root.render(<StrictMode><Bench /></StrictMode>));
} else {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
