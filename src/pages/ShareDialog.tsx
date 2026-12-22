// Share a quiz: a link (with the phone's share sheet where there is one), a QR code when the link is short enough
// to scan, and a file when it is too long for a link. Rules and limits: src/lib/share.ts.
import { useEffect, useState } from 'preact/hooks';
import { buildExport, downloadFile } from '../lib/dataFile';
import { APP_VERSION } from '../lib/report';
import { encodeShare, linkWorks, shareHow, shareUrl } from '../lib/share';
import type { Quiz } from '../lib/types';
import { t } from '../strings';
import { copyWithToast } from '../ui';

/** The quiz as a one-quiz backup file, without the student's notes or results. */
function quizFile(quiz: Quiz) {
  const { note: _n, ...clean } = quiz;
  const file = buildExport({ quizzes: [clean as Quiz], attempts: [], kv: [] }, ['quizzes'], new Date().toISOString(), APP_VERSION);
  const name = (quiz.title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'quiz') + '.mashq.json';
  return { name, text: JSON.stringify(file) };
}

/** A QR code as an SVG path in the current text colour; the library is fetched only when a code is shown. */
function Qr({ text }: { text: string }) {
  const [path, setPath] = useState<{ d: string; size: number } | null>(null);
  useEffect(() => {
    let live = true;
    import('qrcode-generator').then(({ default: qrcode }) => {
      const qr = qrcode(0, 'L');
      qr.addData(text);
      qr.make();
      const n = qr.getModuleCount();
      let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
      if (live) setPath({ d, size: n + 8 });
    });
    return () => {
      live = false;
    };
  }, [text]);
  return (
    <div class="qr">
      {path && (
        <svg viewBox={`0 0 ${path.size} ${path.size}`} role="img" aria-label={t.share.qrAria} shape-rendering="crispEdges">
          <path d={path.d} fill="currentColor" />
        </svg>
      )}
    </div>
  );
}

export function ShareDialog({ quiz, onClose }: { quiz: Quiz; onClose: () => void }) {
  const payload = encodeShare(quiz);
  const url = shareUrl(location.origin + location.pathname, payload);
  const byLength = shareHow(url.length);
  const how = byLength !== 'file' && !linkWorks(payload) ? 'file' : byLength;
  const canShare = typeof navigator.share === 'function';

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);

  const sendFile = async () => {
    const { name, text } = quizFile(quiz);
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: quiz.title });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    downloadFile(name, text);
  };

  return (
    <div class="scrim" onClick={e => e.target === e.currentTarget && onClose()}>
      <div class="dialog share-dialog" role="dialog" aria-modal="true" aria-label={t.share.title}>
        <h2>{t.share.title}</h2>
        {how === 'file' ? (
          <p>{byLength === 'file' ? t.share.tooLong(quiz.questions.length) : t.share.cantLink}</p>
        ) : (
          <>
            <p class="muted small">{t.share.help}</p>
            <input class="share-url" readOnly value={url} aria-label={t.share.copyLink} onFocus={e => (e.target as HTMLInputElement).select()} />
            <div class="row wrap">
              {canShare && (
                <button
                  class="btn primary"
                  onClick={() => navigator.share({ title: quiz.title, text: t.share.sharedText(quiz.title), url }).catch(() => {})}
                >
                  {t.share.shareLink}
                </button>
              )}
              <button class={'btn' + (canShare ? '' : ' primary')} onClick={() => copyWithToast(url, t.share.linkCopied)}>
                {t.share.copyLink}
              </button>
            </div>
            {how === 'link+qr' && (
              <>
                <p class="muted small">{t.share.qrHelp}</p>
                <Qr text={url} />
              </>
            )}
            <p class="muted small">{t.share.fileHelp}</p>
          </>
        )}
        <div class="row wrap">
          <button class={'btn' + (how === 'file' ? ' primary' : '')} onClick={sendFile}>
            {canShare ? t.share.shareFile : t.share.saveFile}
          </button>
        </div>
        <p class="muted small share-honest">{t.share.honest}</p>
        <div class="row end">
          <button class="btn ghost" onClick={onClose} autoFocus>
            {t.share.close}
          </button>
        </div>
      </div>
    </div>
  );
}
