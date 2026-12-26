import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/* ============================================================
   PORTAL. Модалки, шиты и мини-игры рендерим в <body>:
   внутри экранов есть transform-анимации, и они сломали бы
   position:fixed (и обрезались бы скролл-контейнером).
   React-контекст через портал сохраняется → layoutId работает.
   ============================================================ */

export function Portal({ children }: { children: React.ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setHost(document.body);
  }, []);
  if (!host) return null;
  return createPortal(children, host);
}
