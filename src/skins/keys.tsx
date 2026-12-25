// Keyboard shortcuts shared by every skin, and the list of them.
import { useLayoutEffect, useRef } from 'preact/hooks';
import { t } from '../strings';
import { Dialog } from '../ui';

export interface KeyActions {
  /** Option number, from 0. */
  option: (i: number) => void;
  next: () => void;
  prev: () => void;
  mark: () => void;
  save?: () => void;
  nextOpen?: () => void;
  prevOpen?: () => void;
  help: () => void;
}

/** Off while `on` is false (a dialog is open), while typing in a box, and with Ctrl, Alt or Cmd held. */
export function useKeys(actions: KeyActions, on: boolean) {
  const now = useRef(actions);
  now.current = actions;
  // Before paint, so a key pressed the moment the test appears already works.
  useLayoutEffect(() => {
    if (!on) return;
    const press = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.isComposing || e.defaultPrevented) return;
      if ((e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]')) return;
      const a = now.current;
      const k = e.key.toLowerCase();
      const option = /^[a-f]$/.test(k) ? k.charCodeAt(0) - 97 : /^[1-6]$/.test(k) ? +k - 1 : -1;
      const run = option >= 0 ? () => a.option(option) : ({ n: a.next, p: a.prev, m: a.mark, s: a.save, j: a.nextOpen, k: a.prevOpen, '?': a.help } as Record<string, (() => void) | undefined>)[k];
      if (!run) return;
      e.preventDefault();
      run();
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [on]);
}

export function KeysHelp({ open, scroll, option, onClose }: { open: boolean; scroll: boolean; option?: string; onClose: () => void }) {
  const rows = [
    ['A–D, 1–4', option ?? t.keys.option],
    ...(scroll ? [] : [['S', t.keys.save]]),
    ['N', t.keys.next],
    ['P', t.keys.prev],
    ['M', t.keys.mark],
    ...(scroll ? [['J', t.keys.nextOpen], ['K', t.keys.prevOpen]] : []),
    ['?', t.keys.help],
  ];
  return (
    <Dialog open={open} title={t.keys.title} confirm={t.keys.close} hideCancel onConfirm={onClose} onCancel={onClose}>
      <dl class="keys">
        {rows.map(([key, what]) => (
          <div key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
