// Progress over every finished test. Kind by rule: a missed day is never mentioned, and a broken streak simply isn't shown.
import { useEffect, useState } from 'preact/hooks';
import { db, getSetting, setSetting } from '../lib/db';
import { DEFAULT_GOAL, GOALS, MIN_SAMPLE, percent, type Progress as Data, progress, weakest } from '../lib/stats';
import { t } from '../strings';
import { Header } from '../ui';
import { ScoreBars } from './charts';
import { practise } from './Insights';

function Week({ week, goal }: { week: Data['week']; goal: number }) {
  const top = Math.max(goal, 1, ...week.map(d => d.answered));
  return (
    <div class="week">
      {goal > 0 && <div class="goal-line" style={{ bottom: `calc(${goal / top} * var(--plot))` }} aria-hidden="true" />}
      <ul>
        {week.map((d, i) => {
          const today = i === week.length - 1;
          return (
            <li key={d.day} class={today ? 'today' : ''}>
              <span class="visually-hidden">{t.progress.dayAria(d.date.toLocaleDateString([], { weekday: 'long' }), d.answered)}</span>
              <div class="col" aria-hidden="true">
                {d.answered > 0 && <span class="cap">{d.answered}</span>}
                <div style={{ height: `${(d.answered / top) * 100}%` }} />
              </div>
              <span class="day" aria-hidden="true">
                {today ? t.progress.today : d.date.toLocaleDateString([], { weekday: 'short' })}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Progress() {
  const [data, setData] = useState<Data | null>(null);
  const [goal, setGoal] = useState(DEFAULT_GOAL);

  useEffect(() => {
    const load = async () => {
      const [quizzes, attempts, saved] = await Promise.all([db.quizzes.toArray(), db.attempts.toArray(), getSetting<unknown>('dailyGoal', DEFAULT_GOAL)]);
      setGoal(typeof saved === 'number' && saved >= 0 && saved <= 1000 ? Math.round(saved) : DEFAULT_GOAL);
      setData(progress(quizzes, attempts));
    };
    load();
    // Left open overnight: "today" must be the new day when the student comes back.
    const back = () => !document.hidden && load();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);

  if (!data) return <Header />;
  const weak = data.subjects.filter(s => s.name).length >= 2 ? weakest(data.subjects) : null;

  return (
    <>
      <Header />
      <main class="page">
        <a class="back" href="#/">
          {t.common.backToQuizzes}
        </a>
        <h1>{t.progress.title}</h1>

        {data.tests === 0 ? (
          <section class="card">
            <p>{t.progress.empty}</p>
            <a class="btn primary" href="#/library">
              {t.progress.emptyGo}
            </a>
          </section>
        ) : (
          <>
            <section class="card">
              <h2>{t.progress.today}</h2>
              <p class="goal-count">{goal ? t.progress.goalOf(data.today, goal) : t.progress.goalNone(data.today)}</p>
              {goal > 0 && (
                <>
                  <div class="meter" role="meter" aria-label={t.progress.goalMeter} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(goal, data.today)}>
                    <div style={{ width: Math.min(100, percent(data.today, goal)) + '%' }} />
                  </div>
                  <p class="muted">{data.today >= goal ? t.progress.goalDone : data.today === 0 ? t.progress.goalStart : t.progress.goalLeft(goal - data.today)}</p>
                </>
              )}
              <label class="field inline goal-pick">
                <span>{t.progress.goalLabel}</span>
                <select
                  value={goal}
                  onChange={e => {
                    const g = +(e.target as HTMLSelectElement).value;
                    setGoal(g);
                    setSetting('dailyGoal', g);
                  }}
                >
                  {[...new Set([...GOALS, goal])]
                    .sort((a, b) => a - b)
                    .map(g => (
                      <option value={g}>{g ? t.progress.goalOption(g) : t.progress.goalOff}</option>
                    ))}
                </select>
              </label>
            </section>

            <div class="stats totals">
              <div>
                <b>{data.answered.toLocaleString()}</b>
                <span>{t.progress.questions}</span>
              </div>
              {data.scored > 0 && (
                <div>
                  <b>{percent(data.correct, data.scored)}%</b>
                  <span>{t.progress.accuracy}</span>
                </div>
              )}
              <div>
                <b>{t.progress.duration(Math.max(1, Math.round(data.seconds / 60)))}</b>
                <span>{t.progress.time}</span>
              </div>
              <div>
                <b>{data.streak || data.days}</b>
                <span>{data.streak ? t.progress.streak(data.streak) : t.progress.days(data.days)}</span>
              </div>
            </div>

            <section class="card">
              <h2>{t.progress.weekTitle}</h2>
              <p class="muted small">{goal ? t.progress.weekHelpGoal(goal) : t.progress.weekHelp}</p>
              <Week week={data.week} goal={goal} />
            </section>

            {data.subjects.some(s => s.name) && (
              <section class="card">
                <h2>{t.progress.subjectsTitle}</h2>
                <p class="muted small">{t.progress.subjectsHelp}</p>
                <ScoreBars groups={data.subjects} unnamed={t.insights.noSubject} note={g => (g.total < MIN_SAMPLE ? t.progress.few : null)} />
                {weak && (
                  <button class="btn" onClick={() => practise(weak.name!)}>
                    {t.insights.practise(weak.name!)}
                  </button>
                )}
              </section>
            )}
            <a class="btn" href="#/mistakes">
              {t.mistakes.link}
            </a>
            <p class="muted small">{t.progress.note}</p>
          </>
        )}
      </main>
    </>
  );
}
