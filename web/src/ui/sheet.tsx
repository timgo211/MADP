import type { ReactNode } from 'react';
import { Drawer } from 'vaul';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/** Panneau qui monte depuis le bas de l'écran, à fermer en le glissant. */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  return (
    <Drawer.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-ink/30" />
        <Drawer.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-2xl border-t border-ink/15 bg-paper pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgb(31_27_22/0.15)] outline-none"
        >
          <Drawer.Handle className="mt-2.5 mb-1 shrink-0 bg-ink/25!" />
          <Drawer.Title className="sr-only">{title}</Drawer.Title>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
