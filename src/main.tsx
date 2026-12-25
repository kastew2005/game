import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/globals.css';
import { sfx } from './fx/audio';

const root = document.getElementById('root')!;

// первый жест разблокирует WebAudio (политика autoplay в мобильных браузерах)
const unlock = () => {
  sfx.unlock();
  window.removeEventListener('pointerdown', unlock);
  window.removeEventListener('keydown', unlock);
};
window.addEventListener('pointerdown', unlock, { once: true });

// не даём «резинке» iOS дёргать интерфейс
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
