import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { cn } from '../lib/cn.ts';

interface FloatingSheetProps {
  onClose: () => void;
  title: string;
  children: ReactNode;
}

const CLOSE_AFTER = 90;

/** Panneau du bas qui laisse la carte utilisable. (Un Drawer vaul masque le reste de la page aux lecteurs d'écran, même non modal.) */
export function FloatingSheet({ onClose, title, children }: FloatingSheetProps) {
  const start = useRef<number | null>(null);
  const [offset, setOffset] = useState(0);

  const onPointerDown = (event: PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = event.clientY;
  };
  const onPointerMove = (event: PointerEvent) => {
    if (start.current !== null) setOffset(Math.max(0, event.clientY - start.current));
  };
  const onPointerEnd = () => {
    start.current = null;
    if (offset > CLOSE_AFTER) onClose();
    else setOffset(0);
  };

  return (
    <section
      aria-label={title}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      style={offset > 0 ? { transform: `translateY(${offset}px)` } : undefined}
      className={cn(
        'fixed inset-x-0 bottom-0 z-30 flex max-h-[62dvh] flex-col rounded-t-2xl border-t border-ink/15 bg-paper pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgb(31_27_22/0.15)] starting:translate-y-full',
        offset === 0 && 'transition-[translate,transform] duration-300 ease-out',
      )}
    >
      <div
        aria-hidden
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        className="flex h-6 shrink-0 touch-none items-center justify-center"
      >
        <span className="h-1.5 w-8 rounded-full bg-ink/25" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
    </section>
  );
}
