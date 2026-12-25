import { getSetting, setSetting } from '../../lib/db';
import { t } from '../../strings';
import { Dialog } from '../../ui';

const SEEN = 'paperRule'; // kv, with the other choices in a backup
export const ruleSeen = () => getSetting(SEEN, false);

/** Explains Paper. Before the first Paper test it asks to start (`onStart`); later it only tells. */
export function PaperRule({ open, onStart, onClose }: { open: boolean; onStart?: () => void; onClose: () => void }) {
  const done = () => {
    onClose();
    if (!onStart) return;
    setSetting(SEEN, true);
    onStart();
  };
  return (
    <Dialog open={open} title={t.paper.ruleTitle} confirm={onStart ? t.paper.start : t.keys.close} hideCancel={!onStart} onConfirm={done} onCancel={onClose}>
      <ul class="rules">
        {t.paper.rules.map(r => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </Dialog>
  );
}
