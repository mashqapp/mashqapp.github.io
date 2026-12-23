// Under the score: where the marks went, pace, what to do next, earlier attempts. All worked out from the saved attempts.
import { useEffect, useState } from 'preact/hooks';
import { aggregateWithMock, type AggregateMarks, readMarks } from '../lib/aggregate';
import { db, getSetting } from '../lib/db';
import { breakdown, markedScore, markingOf } from '../lib/grade';
import { loadPromptOptions, savePromptOptions } from '../lib/promptPrefs';
import { bySubject, byTopic, history, type HistoryPoint, type Pace, percent, weakest } from '../lib/stats';
import type { Attempt, Quiz } from '../lib/types';
import { t } from '../strings';
import { fmtDate, fmtTime, go } from '../ui';
import { ScoreBars, Trend } from './charts';

/** Topics listed before "Show all". */
const TOPICS_SHOWN = 5;
/** A quiz this long with several subjects is a mock paper; a short set says nothing about an aggregate. */
const MOCK_FROM = 30;

/** Fill the prompt builder with a weak spot and open it. */
export async function practise(request: string) {
  await savePromptOptions({ ...(await loadPromptOptions()), request });
  go('ask');
}

export function Insights({ quiz, attempt, pace, onShow }: { quiz: Quiz; attempt: Attempt; pace: Pace | null; onShow: (f: 'slow' | 'fast') => void }) {
  const [points, setPoints] = useState<HistoryPoint[]>([]);
  const [marks, setMarks] = useState<AggregateMarks | null>(null);
  // `quiz` changes when the answer key does, so earlier attempts are scored again too.
  useEffect(() => {
    let live = true;
    db.attempts
      .where('quiz_id')
      .equals(quiz.id)
      .toArray()
      .then(list => live && setPoints(history(quiz, list)));
    getSetting<unknown>('aggregate', null).then(m => live && setMarks(readMarks(m)));
    return () => {
      live = false;
    };
  }, [quiz]);

  const b = breakdown(quiz, attempt);
  const graded = b.correct + b.wrong + b.skipped;
  if (!graded) return null;

  const subjects = bySubject(quiz, attempt);
  const topics = byTopic(quiz, attempt);
  const manySubjects = subjects.filter(g => g.name).length >= 2;
  const manyTopics = topics.filter(g => g.name).length >= 2;
  const weak = (manyTopics ? weakest(topics) : null) ?? (manySubjects ? weakest(subjects) : null);

  const at = points.findIndex(p => p.id === attempt.id);
  const change = at > 0 ? points[at].pct - points[at - 1].pct : 0;

  const scored = markedScore(b, markingOf(attempt));
  const aggregate = marks && manySubjects && graded >= MOCK_FROM ? aggregateWithMock(quiz.exam, marks, scored.max ? (scored.score / scored.max) * 100 : 0) : null;
  const exam = t.aggregate.names[quiz.exam ?? ''];

  return (
    <>
      {(manySubjects || manyTopics) && (
        <section class="card insights">
          {manySubjects && (
            <>
              <h2>{t.insights.subjects}</h2>
              <ScoreBars groups={subjects} unnamed={t.insights.noSubject} note={g => t.insights.ofPaper(percent(g.total, graded))} />
            </>
          )}
          {manyTopics && (
            <>
              <h2>{t.insights.topics}</h2>
              <ScoreBars groups={topics.slice(0, TOPICS_SHOWN)} unnamed={t.insights.noTopic} />
              {topics.length > TOPICS_SHOWN && (
                <details class="more">
                  <summary>{t.insights.allTopics(topics.length)}</summary>
                  <ScoreBars groups={topics.slice(TOPICS_SHOWN)} unnamed={t.insights.noTopic} />
                </details>
              )}
            </>
          )}
          <h2>{t.insights.nextTitle}</h2>
          {weak ? (
            <>
              <p>{t.insights.nextWeak(weak.name!, weak.correct, weak.total)}</p>
              <button class="btn" onClick={() => practise(weak.name!)}>
                {t.insights.practise(weak.name!)}
              </button>
            </>
          ) : (
            <p>{t.insights.nextFine}</p>
          )}
        </section>
      )}

      {pace && (
        <section class="card">
          <h2>{t.insights.timeTitle}</h2>
          <p>{t.insights.usual(fmtTime(pace.usual))}</p>
          {pace.slowRight.length + pace.fastWrong.length === 0 ? (
            <p class="muted">{t.insights.steady}</p>
          ) : (
            <ul class="pace">
              {pace.slowRight.length > 0 && (
                <li>
                  <div>
                    <b>{t.insights.slow(pace.slowRight.length)}</b>
                    <span class="muted small">{t.insights.slowHelp}</span>
                  </div>
                  <button class="btn" onClick={() => onShow('slow')}>
                    {t.insights.showSlow}
                  </button>
                </li>
              )}
              {pace.fastWrong.length > 0 && (
                <li>
                  <div>
                    <b>{t.insights.fast(pace.fastWrong.length)}</b>
                    <span class="muted small">{t.insights.fastHelp}</span>
                  </div>
                  <button class="btn" onClick={() => onShow('fast')}>
                    {t.insights.showFast}
                  </button>
                </li>
              )}
            </ul>
          )}
        </section>
      )}

      {aggregate !== null && (
        <section class="card">
          <h2>{t.insights.aggregateTitle}</h2>
          <p>{aggregate === 'marks' ? t.insights.aggregateMarks(exam) : t.insights.aggregateWith(exam, aggregate.toFixed(1))}</p>
          <a class="btn" href={'#/aggregate/' + quiz.exam}>
            {aggregate === 'marks' ? t.insights.aggregateEnter : t.insights.aggregateOpen}
          </a>
        </section>
      )}

      {points.length > 1 && (
        <section class="card">
          <h2>{t.insights.historyTitle}</h2>
          <p class="muted">{at <= 0 ? t.insights.first : change > 0 ? t.insights.better(change) : change < 0 ? t.insights.lower(-change) : t.insights.same}</p>
          <Trend points={points} current={attempt.id} />
          <details class="more">
            <summary>{t.insights.allAttempts(points.length)}</summary>
            <ul class="attempts">
              {[...points].reverse().map(p => {
                const row = (
                  <>
                    <span>
                      {t.insights.attempt(p.attempt)}
                      <span class="muted small">
                        {' '}
                        {fmtDate(p.when)}
                        {p.practice ? ` · ${t.insights.practice}` : ''}
                        {p.id === attempt.id ? ` · ${t.insights.thisOne}` : ''}
                      </span>
                    </span>
                    <span class="bar-value">{t.insights.score(p.correct, p.graded, p.pct)}</span>
                  </>
                );
                return <li key={p.id}>{p.id === attempt.id ? <div aria-current="true">{row}</div> : <a href={'#/result/' + encodeURIComponent(p.id)}>{row}</a>}</li>;
              })}
            </ul>
          </details>
        </section>
      )}
    </>
  );
}
