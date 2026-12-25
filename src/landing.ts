// The landing page. Its words and layout are plain HTML (index.html); this adds only what depends on this device.
import './base';
import './landing.css';
import './site/page.css';
import { paintBar } from './lib/bar';

paintBar();

/** "Continue your test", when one is unfinished. The storage code is fetched after the page is on screen. */
async function resume() {
  // The app writes this on its first visit. Without it there is nothing to look for, and no need to create a database.
  if (!localStorage.getItem('mashq.appearance')) return;
  const { db } = await import('./lib/db');
  const active = await db.attempts.where('status').equals('active').toArray();
  active.sort((a, b) => b.started.localeCompare(a.started));
  let found: { id: string; title: string } | undefined;
  for (const a of active) {
    const quiz = await db.quizzes.get(a.quiz_id);
    if (quiz) {
      found = { id: a.id, title: quiz.title };
      break;
    }
  }
  const box = document.getElementById('resume')!;
  if (found) {
    document.getElementById('resume-name')!.textContent = found.title;
    document.getElementById('resume-go')!.setAttribute('href', '/mcqs/#/take/' + encodeURIComponent(found.id));
  }
  box.hidden = !found;
  // One main button at a time.
  document.getElementById('start')!.classList.toggle('primary', !found);
}
const look = () => void resume().catch(() => {}); // private mode, blocked storage: the page works without it
look();
// Back from a test, the browser may show this page as it was left.
addEventListener('pageshow', e => e.persisted && look());
