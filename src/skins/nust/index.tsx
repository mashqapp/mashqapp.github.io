import { useEffect, useRef, useState } from 'preact/hooks';
import './skin.css';
import type { Test } from '../../lib/engine';
import { gradeable } from '../../lib/grade';
import { plain } from '../../lib/rich';
import { t } from '../../strings';
import { fmtTime, Rich, toast, Verdict } from '../../ui';
import { KeysHelp, useKeys } from '../keys';
import { Feedback, SubmitDialog } from '../parts';
import { FILTERS, type Filter, inFilter, sectionsOf, step } from './nav';

const L = (i: number) => 'ABCDEF'[i];

const ICONS = {
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  review: 'M6 3v18M6 4h11l-2.5 4L17 12H6',
  first: 'M6 5v14M18 5l-8 7 8 7',
  prev: 'M15 5l-8 7 8 7',
  next: 'M9 5l8 7-8 7',
  last: 'M18 5v14M6 5l8 7-8 7',
  prevSection: 'M12 5l-7 7 7 7M19 5l-7 7 7 7',
  nextSection: 'M12 5l7 7-7 7M5 5l7 7-7 7',
};

function Tool({ icon, label, onClick, disabled, on }: { icon: keyof typeof ICONS; label: string; onClick: () => void; disabled?: boolean; on?: boolean }) {
  return (
    <button class={'tool' + (on ? ' on' : '')} onClick={onClick} disabled={disabled} aria-pressed={on}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d={ICONS[icon]} />
      </svg>
      <span>{label}</span>
    </button>
  );
}

/**
 * One question at a time, with the rules of the computer-based test: picking an option isn't enough, it counts
 * only after Save; moving on without saving drops it; a question can be marked for review only once it is saved.
 */
export default function Nust({ test }: { test: Test }) {
  const { quiz, att, practice, total, answered, unanswered, remaining, low, flags } = test;
  const [pos, setPos] = useState(() => {
    const was = att.current === undefined ? -1 : att.order.indexOf(att.current);
    const open = att.order.findIndex(qi => test.choiceOf(qi) === null);
    return was >= 0 ? was : Math.max(0, open);
  });
  const [picked, setPicked] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [confirm, setConfirm] = useState(false);
  const [help, setHelp] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const qi = att.order[pos];
  const q = quiz.questions[qi];
  const saved = test.choiceOf(qi);
  const locked = test.locked(qi);
  const choice = picked ?? saved;
  const unsaved = picked !== null && picked !== saved;
  const flagged = flags.has(qi);
  const reveal = locked && gradeable(q);
  const list = att.order.map((_, p) => p).filter(p => inFilter(filter, test.choiceOf(att.order[p]) !== null, flags.has(att.order[p])));
  const sections = sectionsOf(quiz, att.order);
  const section = sections.findIndex((s, i) => pos >= s.start && (i === sections.length - 1 || pos < sections[i + 1].start));

  useEffect(() => test.show(qi), [qi]);

  const move = (to: number | null | undefined) => {
    if (to === null || to === undefined || to === pos) return;
    if (unsaved) toast(t.nust.dropped(pos + 1));
    setPicked(null);
    setPos(to);
    // On a phone the page may be scrolled down to the buttons: start the next question from its top.
    const y = top.current?.getBoundingClientRect().top ?? 0;
    if (y < 0) scrollTo({ top: y + scrollY });
  };
  const pick = (i: number) => {
    if (!locked && i < q.options.length) setPicked(i);
  };
  const save = () => {
    if (!unsaved || locked) return;
    test.answer(qi, picked!);
    setPicked(null);
  };
  const canReview = saved !== null || flagged;
  const review = () => (canReview ? test.toggleFlag(qi) : toast(t.nust.reviewFirst));
  const prev = step(list, pos, -1);
  const next = step(list, pos, 1);

  useKeys({ option: pick, save, next: () => move(next), prev: () => move(prev), mark: review, help: () => setHelp(true) }, !confirm && !help);

  const finish = () => (unanswered || unsaved ? setConfirm(true) : test.submit());
  const secs = remaining ?? att.seconds;
  const time = remaining !== null && low ? fmtTime(secs) : t.nust.minutes(remaining !== null ? Math.ceil(secs / 60) : Math.floor(secs / 60));

  return (
    <main class="nust">
      <div class="frame" ref={top}>
        <header class="strip">
          <span class="subject">{sections[section]?.name ?? quiz.subject ?? ''}</span>
          <h1>{quiz.title}</h1>
          <a href="#/">{t.nust.leave}</a>
        </header>
        <section
          class="question"
          aria-label={t.take.questionAria(pos + 1)}
          onTouchStart={e => {
            // Wide maths scrolls sideways by itself: that isn't a swipe.
            const wide = (e.target as Element).closest('.katex-display');
            touch.current = e.touches.length === 1 && !(wide && wide.scrollWidth > wide.clientWidth) ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
          }}
          onTouchEnd={e => {
            const from = touch.current;
            touch.current = null;
            if (!from) return;
            const dx = e.changedTouches[0].clientX - from.x;
            const dy = e.changedTouches[0].clientY - from.y;
            if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) / 2) return;
            // A swipe is easy to make by accident, so unlike Next it never drops an answer.
            if (unsaved) return toast(t.nust.saveFirst);
            move(dx < 0 ? next : prev);
          }}
        >
          <h2 class="barline">
            {t.nust.questionNo} <b>{t.nust.of(pos + 1, total)}</b>
          </h2>
          <div class="pane">
            <Rich as="div" class="q-text" text={q.q} />
            {q.image && <img class="q-img" src={q.image} alt="" />}
          </div>
          <h2 class="barline">
            {t.nust.answer} <span>{t.nust.pickOne}</span>
          </h2>
          <div class="options" role="radiogroup" aria-label={t.take.questionAria(pos + 1)}>
            {q.options.map((o, i) => {
              let cls = 'option';
              if (choice === i) cls += ' chosen';
              if (reveal && i === q.answer) cls += ' right';
              else if (reveal && i === choice) cls += ' wrong';
              return (
                <button key={`${qi}-${i}`} class={cls} role="radio" aria-checked={choice === i} aria-label={t.take.optionAria(i, plain(o))} onClick={() => pick(i)}>
                  <span class="dot" aria-hidden="true" />
                  <span class="letter">{L(i)}</span>
                  <Rich class="opt-text" text={o} />
                  {reveal && (i === q.answer || i === choice) && <Verdict right={i === q.answer} />}
                </button>
              );
            })}
          </div>
          <Feedback q={q} choice={saved} practice={practice} />
        </section>
        <div class="controls">
          <p class={'state' + (unsaved ? ' unsaved' : '')} role="status">
            {unsaved ? t.nust.notSaved : saved !== null ? (flagged ? t.nust.savedMarked : t.nust.saved) : t.nust.blank}
          </p>
          <div class="tools">
            <Tool icon="save" label={t.nust.save} onClick={save} disabled={!unsaved || locked} />
            <Tool icon="review" label={t.nust.review} onClick={review} disabled={!canReview} on={flagged} />
            <Tool icon="prev" label={t.nust.prev} onClick={() => move(prev)} disabled={prev === null} />
            <Tool icon="next" label={t.nust.next} onClick={() => move(next)} disabled={next === null} />
            <Tool icon="first" label={t.nust.first} onClick={() => move(list[0])} disabled={!list.length || list[0] === pos} />
            <Tool icon="last" label={t.nust.last} onClick={() => move(list[list.length - 1])} disabled={!list.length || list[list.length - 1] === pos} />
            {sections.length > 1 && (
              <>
                <Tool icon="prevSection" label={t.nust.prevSection} onClick={() => move(sections[section - 1].start)} disabled={section < 1} />
                <Tool icon="nextSection" label={t.nust.nextSection} onClick={() => move(sections[section + 1].start)} disabled={section === sections.length - 1} />
              </>
            )}
          </div>
          <div class="under">
            <div class={'clock' + (low ? ' low' : '')} role="timer" aria-label={remaining !== null ? t.take.timeLeft : t.take.timeSpent}>
              {time}
            </div>
            <label class="show">
              <span>{t.nust.show}</span>
              <select value={filter} onChange={e => setFilter((e.target as HTMLSelectElement).value as Filter)}>
                {FILTERS.map(f => (
                  <option key={f} value={f}>
                    {t.nust.filters[f]}
                  </option>
                ))}
              </select>
            </label>
            <button class="link finish" onClick={finish}>
              {t.nust.finish}
            </button>
          </div>
        </div>
      </div>
      <details class="palette">
        <summary>{t.nust.palette(answered, total)}</summary>
        <p class="muted small">{t.nust.paletteHelp}</p>
        <ol>
          {att.order.map((x, p) => {
            const done = test.choiceOf(x) !== null;
            const mark = flags.has(x);
            return (
              <li key={x} hidden={!list.includes(p)}>
                <button class={(done ? 'done' : '') + (mark ? ' marked' : '')} aria-current={p === pos ? 'true' : undefined} aria-label={t.nust.paletteAria(p + 1, done, mark)} onClick={() => move(p)}>
                  {p + 1}
                </button>
              </li>
            );
          })}
        </ol>
        {!list.length && <p class="muted small">{t.nust.none}</p>}
      </details>
      <p class="foot muted small">
        {t.nust.notOfficial}{' '}
        <button class="link keys-link" onClick={() => setHelp(true)}>
          {t.keys.title}
        </button>
      </p>
      <SubmitDialog test={test} open={confirm} unsaved={unsaved} onClose={() => setConfirm(false)} />
      <KeysHelp open={help} scroll={false} onClose={() => setHelp(false)} />
    </main>
  );
}
