// The score as a picture: preview, share sheet where the phone has one, else save.
import { useEffect, useState } from 'preact/hooks';
import { downloadFile } from '../lib/dataFile';
import { breakdown } from '../lib/grade';
import { plain } from '../lib/rich';
import { drawScoreCard } from '../lib/scoreCard';
import { bySubject, percent } from '../lib/stats';
import type { Attempt, Quiz } from '../lib/types';
import { t } from '../strings';
import { toast } from '../ui';

export function ScoreCardDialog({ quiz, attempt, onClose }: { quiz: Quiz; attempt: Attempt; onClose: () => void }) {
  const b = breakdown(quiz, attempt);
  const graded = b.correct + b.wrong + b.skipped;
  const pct = percent(b.correct, graded);
  const subjects = bySubject(quiz, attempt).filter(g => g.name);
  const [withSubjects, setWithSubjects] = useState(true);
  const [pic, setPic] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);

  useEffect(() => {
    let live = true;
    let url = '';
    drawScoreCard({
      title: plain(quiz.title),
      pct,
      line: t.card.correct(b.correct, graded),
      meta: `${attempt.mode === 'practice' ? t.card.practice : t.card.test} · ${new Date(attempt.submitted ?? attempt.started).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`,
      subjects: withSubjects && subjects.length > 1 ? subjects.map(g => ({ name: g.name!, pct: percent(g.correct, g.total) })) : [],
      tagline: t.tagline,
      site: location.host,
    })
      .then(blob => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setPic({ file: new File([blob], 'mashq-score.png', { type: 'image/png' }), url });
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [withSubjects]);

  const canShare = !!pic && !!navigator.canShare?.({ files: [pic.file] });
  const save = () => {
    downloadFile(pic!.file.name, pic!.file);
    toast(t.card.saved);
  };
  const share = async () => {
    try {
      await navigator.share({ files: [pic!.file] });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') save();
    }
  };

  return (
    <div class="scrim" onClick={e => e.target === e.currentTarget && onClose()}>
      <div class="dialog share-dialog" role="dialog" aria-modal="true" aria-label={t.card.title}>
        <h2>{t.card.title}</h2>
        <p class="muted small">{t.card.help}</p>
        {failed ? <p role="alert">{t.card.failed}</p> : <div class="score-card">{pic && <img src={pic.url} alt={t.card.alt(quiz.title, pct)} width={1080} height={1920} />}</div>}
        {subjects.length > 1 && !failed && (
          <label class="check">
            <input type="checkbox" checked={withSubjects} onChange={e => setWithSubjects((e.target as HTMLInputElement).checked)} />
            {t.card.subjects}
          </label>
        )}
        <div class="row end">
          <button class="btn ghost" onClick={onClose} autoFocus>
            {t.card.close}
          </button>
          {!failed && (
            <button class={'btn' + (canShare ? '' : ' primary')} disabled={!pic} onClick={save}>
              {t.card.save}
            </button>
          )}
          {canShare && (
            <button class="btn primary" onClick={share}>
              {t.card.share}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
