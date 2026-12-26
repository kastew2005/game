import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/globals.css';
import { sfx } from './fx/audio';

const root = document.getElementById('root')!;

/** React смонтировался — прячем «анти-белый-экран» */
function clearBootError() {
  const box = document.getElementById('boot-error');
  if (box) {
    box.dataset.done = '1';
    box.hidden = true;
    box.style.display = 'none';
  }
}

/** падение дерева показываем текстом, а не белой страницей */
class Boundary extends Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error('[app] render crash', error);
    const box = document.getElementById('boot-error');
    const txt = document.getElementById('boot-error-text');
    if (box && txt) {
      box.hidden = false;
      box.style.display = 'grid';
      txt.textContent = error?.stack?.slice(0, 600) || String(error);
    }
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24, color: '#e8eefc', font: '14px/1.6 system-ui, sans-serif' }}>
          <div style={{ fontSize: 26 }}>🔌</div>
          <b>Упало при рендере</b>
          <pre style={{ whiteSpace: 'pre-wrap', opacity: 0.7, fontSize: 12 }}>{this.state.error.message}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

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
    <Boundary>
      <App />
    </Boundary>
  </StrictMode>,
);

requestAnimationFrame(() => setTimeout(clearBootError, 0));
