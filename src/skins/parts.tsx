// Pieces of a question that every skin draws the same way.
import { gradeable } from '../lib/grade';
import type { Test } from '../lib/engine';
import type { Question } from '../lib/types';
import { t } from '../strings';
import { Dialog, Rich } from '../ui';

/** Practice: right or wrong, with the explanation. Also says when a question has no usable answer. */
export function Feedback({ q, choice, practice }: { q: Question; choice: number | null; practice: boolean }) {
  if (!gradeable(q)) return <p class="muted small">{t.take.notScored}</p>;
  if (!practice || choice === null) return null;
  const right = choice === q.answer;
  return (
    <div class={'feedback ' + (right ? 'good' : 'bad')}>
      <b>{right ? t.take.correct : t.take.answerIs(q.answer!)}</b>
      {q.explanation && <Rich as="div" text={q.explanation} />}
    </div>
  );
}

/** Asks before submitting with gaps. `unsaved`: an option is picked but not saved (one-question skins). */
export function SubmitDialog({ test, open, unsaved, onClose }: { test: Test; open: boolean; unsaved?: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      title={unsaved ? t.take.unsavedTitle : t.take.unansweredTitle(test.unanswered)}
      confirm={t.take.submitAnyway}
      cancel={t.take.keepGoing}
      onCancel={onClose}
      onConfirm={() => {
        onClose();
        test.submit();
      }}
    >
      {unsaved && <p>{t.take.unsavedBody}</p>}
      {test.unanswered > 0 && <p>{t.take.unansweredBody}</p>}
    </Dialog>
  );
}
