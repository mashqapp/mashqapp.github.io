import { useState } from 'preact/hooks';
import { tests, type LibraryTest } from 'virtual:library';
import { t } from '../strings';
import { db } from '../lib/db';
import { quizFromLibrary } from '../lib/readyMade';
import { go, Header, toast } from '../ui';

const unique = (names: string[]) => [...new Set(names)];

export function Library() {
  const [busy, setBusy] = useState(false);

  const open = async (item: LibraryTest, section: string | null) => {
    setBusy(true);
    try {
      const quiz = quizFromLibrary((await item.load()).default, section, new Date().toISOString());
      // Already saved: keep the student's copy, with its marking, edits and results.
      if (!(await db.quizzes.get(quiz.id))) await db.quizzes.add(quiz);
      go('quiz', quiz.id);
    } catch {
      toast(t.ready.failed);
      setBusy(false);
    }
  };

  const row = (item: LibraryTest) => (
    <li key={item.title} class="card lib-item">
      <div class="lib-main">
        <h4 dir="auto">{item.title}</h4>
        <p class="muted small">{t.common.questions(item.count)}</p>
      </div>
      <div class="row lib-actions">
        <button class="btn primary" disabled={busy} aria-label={t.ready.openAria(item.title)} onClick={() => open(item, null)}>
          {t.ready.open}
        </button>
      </div>
      {item.sections.length > 0 && (
        <details class="more">
          <summary>{t.ready.parts}</summary>
          <ul class="part-list">
            {item.sections.map(s => (
              <li key={s.name}>
                <button class="btn" disabled={busy} onClick={() => open(item, s.name)}>
                  <span dir="auto">{s.name}</span>
                  <span class="muted small">{t.common.questions(s.count)}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );

  return (
    <>
      <Header />
      <main class="page">
        <a class="back" href="#/">
          {t.common.backToQuizzes}
        </a>
        <div>
          <h1>{t.ready.title}</h1>
          <p class="muted">{t.ready.intro}</p>
        </div>
        {unique(tests.map(x => x.collection)).map(collection => {
          const mine = tests.filter(x => x.collection === collection);
          return (
            <section key={collection}>
              <h2 class="section-h">{collection}</h2>
              {unique(mine.map(x => x.subject)).map(subject => (
                <div key={subject} class="lib-group">
                  <h3 class="lib-group-h">{subject}</h3>
                  <ul class="library">{mine.filter(x => x.subject === subject).map(row)}</ul>
                </div>
              ))}
            </section>
          );
        })}
      </main>
    </>
  );
}
