/** Dialogs, menus and toasts. Built into the page because browser alerts are blocked in an artifact. */
import { CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { dismissToast, useStore } from '../store/store';
import { Button, cx, IconButton } from './basics';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

let openDialogs = 0;

function useModal(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const box = ref.current;
    openDialogs++;
    document.body.style.overflow = 'hidden';
    const first = box?.querySelector<HTMLElement>('[autofocus],[data-autofocus]') ?? box;
    first?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (!box || !box.isConnected) return;
      // Only the top dialog reacts.
      const all = document.querySelectorAll('[data-modal]');
      if (all[all.length - 1] !== box) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        close.current();
      }
      if (e.key !== 'Tab') return;
      const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!items.length) return;
      const [start, end] = [items[0], items[items.length - 1]];
      if (e.shiftKey && (document.activeElement === start || document.activeElement === box)) {
        e.preventDefault();
        end.focus();
      } else if (!e.shiftKey && document.activeElement === end) {
        e.preventDefault();
        start.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      openDialogs--;
      if (!openDialogs) document.body.style.overflow = '';
      opener?.focus?.({ preventScroll: true });
    };
  }, [ref]);
}

export function Dialog({ title, hint, onClose, children, footer, wide, side }: {
  title: ReactNode; hint?: ReactNode; onClose: () => void; children?: ReactNode; footer?: ReactNode; wide?: boolean; side?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useModal(box, onClose);
  return createPortal(
    <div className={cx('fixed inset-0 z-50 flex animate-fade bg-black/45', side ? 'justify-end' : 'items-end justify-center sm:items-center sm:p-6')} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box} data-modal role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}
        className={cx(
          'flex w-full animate-rise flex-col bg-surface text-ink shadow-float outline-none',
          side ? 'h-full max-w-[460px]' : cx('max-h-[92dvh] rounded-t-3xl sm:rounded-3xl', wide ? 'sm:max-w-[820px]' : 'sm:max-w-[520px]'),
        )}
      >
        <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
          <div className="pt-1">
            <h2 id={id} className="text-[21px]">{title}</h2>
            {hint && <p className="mt-1 text-sm text-ink-2">{hint}</p>}
          </div>
          <IconButton icon={X} label="Close" onClick={onClose} className="-mr-2" />
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4 sm:px-6">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

export function Confirm({ title, children, confirm, danger, onConfirm, onClose }: { title: string; children?: ReactNode; confirm: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog
      title={title} onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} data-autofocus onClick={() => { onConfirm(); onClose(); }}>{confirm}</Button>
        </>
      }
    >
      <div className="text-ink-2">{children}</div>
    </Dialog>
  );
}

/** A small panel under a button. Closes on outside click, Escape or choosing something. */
export function Popover({ button, children, align = 'end', width = 'w-72', label }: {
  button: (props: { onClick: () => void; 'aria-expanded': boolean; 'aria-haspopup': 'dialog' }) => ReactNode; children: (close: () => void) => ReactNode; align?: 'start' | 'end'; width?: string; label: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      {button({ onClick: () => setOpen((o) => !o), 'aria-expanded': open, 'aria-haspopup': 'dialog' })}
      {open && (
        <div role="dialog" aria-label={label} className={cx('absolute top-full z-40 mt-2 max-w-[calc(100vw-24px)] animate-rise overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-float', width, align === 'end' ? 'right-0' : 'left-0')}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

const TOAST = { ok: CircleCheck, info: Info, warn: TriangleAlert };

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return createPortal(
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {toasts.map((t) => {
        const Icon = TOAST[t.tone];
        return (
          <div key={t.id} className="pointer-events-auto flex max-w-[560px] animate-rise items-center gap-3 rounded-2xl bg-panel py-2 pl-4 pr-2 text-sm text-on-panel shadow-float ring-1 ring-white/10">
            <Icon size={18} className={t.tone === 'warn' ? 'shrink-0 text-[#f5b94e]' : 'shrink-0 text-[#7fd69d]'} aria-hidden />
            <span className="py-1.5 leading-snug">{t.text}</span>
            {t.action && (
              <button type="button" onClick={() => { t.action!.run(); dismissToast(t.id); }} className="h-9 shrink-0 rounded-lg bg-brand px-3 font-semibold text-on-brand">
                {t.action.label}
              </button>
            )}
            <button type="button" aria-label="Dismiss" onClick={() => dismissToast(t.id)} className="grid size-9 shrink-0 place-items-center rounded-lg text-on-panel-2 hover:text-on-panel"><X size={16} aria-hidden /></button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
