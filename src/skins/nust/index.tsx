import { useEffect, useRef, useState } from 'preact/hooks';
import './skin.css';
import type { Test } from '../../lib/engine';
import { gradeable } from '../../lib/grade';
import { plain } from '../../lib/rich';
import { t } from '../../strings';
import { Rich, toast, Verdict } from '../../ui';
import { KeysHelp, useKeys } from '../keys';
import { Feedback, SubmitDialog } from '../parts';
import { FILTERS, type Filter, inFilter, sectionsOf, step } from './nav';

const L = (i: number) => 'ABCDEF'[i];

/** Drawn for Mashq in the style of the test's buttons: solid shapes above the word. */
const ICONS = {
  save: <path fill-rule="evenodd" d="M4 3h13l3 3v15H4zM8 4.5v5h8v-5zM7.5 13v6.5h9V13zM13 5.5h2v3h-2z" />,
  next: <path d="M7 4l12 8-12 8z" />,
  prev: <path d="M17 4L5 12l12 8z" />,
  review: (
    <>
      <path fill-rule="evenodd" d="M3 1h13l3 3v8a6.5 6.5 0 0 0-6 10H3zM6 5v1.5h9V5zM6 9v1.5h9V9zM6 13v1.5h5V13z" />
      <path fill="none" stroke="currentColor" stroke-width="2.2" d="M21.5 16.5a4 4 0 1 0 .5 3M22.5 13.5v3.5H19" />
    </>
  ),
  nextSection: <path d="M14 3l8 7-8 7v-4C8 13 5 15 3 20 2 12 6 7 14 7z" />,
  prevSection: <path d="M10 3L2 10l8 7v-4c6 0 9 2 11 7 1-8-3-13-11-13z" />,
  first: <path d="M4 4h3v16H4zM20 4v16L8 12z" />,
  last: <path d="M17 4h3v16h-3zM4 4l12 8-12 8z" />,
};

function Tool({ icon, label, title, onClick, disabled, on }: { icon: keyof typeof ICONS; label: string; title?: string; onClick: () => void; disabled?: boolean; on?: boolean }) {
  return (
    <button class={'tool' + (on ? ' on' : '') + (icon.endsWith('Section') ? ' two' : '')} title={title} onClick={onClick} disabled={disabled} aria-pressed={on}>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        {ICONS[icon]}
      </svg>
      <span>{label}</span>
    </button>
  );
}

/** 00 : 09 : 56, hours always shown. */
const clock = (sec: number) => [sec / 3600, (sec % 3600) / 60, sec % 60].map(n => String(Math.floor(n)).padStart(2, '0'));

/**
 * One question at a time, with the rules of the computer-based test: picking an option isn't enough, it counts
 * only after Save; moving on without saving drops it; a question can be marked for review only once it is saved.
 */
export default function Nust({ test }: { test: Test }) {
  const { quiz, att, practice, total, unanswered, remaining, low, flags } = test;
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
  const reveal = practice && locked && gradeable(q);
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
  const time = clock(Math.max(0, Math.round(remaining ?? att.seconds)));
  // Like the test, the number restarts in each section; the list beside the clock counts through the whole paper.
  const from = sections[section]?.start ?? 0;
  const size = (sections[section + 1]?.start ?? total) - from;
  const jumps = list.includes(pos) ? list : [...list, pos].sort((a, b) => a - b);

  return (
    <main class="nust">
      <div class="frame" ref={top}>
        <header class="strip">
          <span class="subject">{sections[section]?.name ?? quiz.subject ?? ''}</span>
          <h1>{quiz.title}</h1>
          <p class="who">
            {t.nust.candidate}
            <span>({t.nust.candidateNote})</span>
          </p>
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
          <div class="top">
            <div class="ask">
              <h2 class="barline">
                {t.nust.questionNo} <b>{t.nust.of(pos - from + 1, size)}</b>
              </h2>
              <div class="asked">
                <span>{t.nust.question}</span>
                <div class="pane">
                  <Rich as="div" class="q-text" text={q.q} />
                  {q.image && <img class="q-img" src={q.image} alt="" />}
                </div>
              </div>
            </div>
            <div class="photo" aria-hidden="true">
              <span>{t.nust.photo}</span>
              <div>{t.nust.photoHere}</div>
            </div>
          </div>
          <h2 class="barline pick">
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
                  <span class="box">
                    {reveal && <span class="letter">{L(i)}</span>}
                    <Rich class="opt-text" text={o} />
                    {reveal && (i === q.answer || i === choice) && <Verdict right={i === q.answer} />}
                  </span>
                </button>
              );
            })}
          </div>
          <Feedback q={q} choice={saved} practice={practice} />
        </section>
        <div class="controls">
          <p class="state" role="status">
            {unsaved ? t.nust.notSaved : saved !== null ? (flagged ? t.nust.savedMarked : t.nust.saved) : t.nust.blank}
          </p>
          <div class="row">
            <div class="left">
              <div class={'clock' + (low ? ' low' : '')} role="timer" aria-label={remaining !== null ? t.take.timeLeft : t.take.timeSpent}>
                {time.join(' : ')}
              </div>
              <select class="goto" aria-label={t.nust.goTo} value={String(pos)} onChange={e => move(+(e.target as HTMLSelectElement).value)}>
                {jumps.map(p => (
                  <option key={p} value={String(p)}>
                    {p + 1}
                  </option>
                ))}
              </select>
              <select class="filter" aria-label={t.nust.show} value={filter} onChange={e => setFilter((e.target as HTMLSelectElement).value as Filter)}>
                {FILTERS.map(f => (
                  <option key={f} value={f}>
                    {t.nust.filters[f]}
                  </option>
                ))}
              </select>
            </div>
            <div class="tools">
              <Tool icon="save" label={t.nust.save} onClick={save} disabled={!unsaved || locked} />
              <Tool icon="next" label={t.nust.next} onClick={() => move(next)} disabled={next === null} />
              <Tool icon="prev" label={t.nust.prev} onClick={() => move(prev)} disabled={prev === null} />
              <Tool icon="review" label={t.nust.review} title={flagged ? t.nust.unmark : undefined} onClick={review} disabled={!canReview} on={flagged} />
              <Tool icon="nextSection" label={t.nust.nextSection} onClick={() => move(sections[section + 1].start)} disabled={section >= sections.length - 1} />
              <Tool icon="prevSection" label={t.nust.prevSection} onClick={() => move(sections[section - 1].start)} disabled={section < 1} />
              <Tool icon="first" label={t.nust.first} onClick={() => move(list[0])} disabled={!list.length} />
              <Tool icon="last" label={t.nust.last} onClick={() => move(list[list.length - 1])} disabled={!list.length} />
            </div>
          </div>
          <button class="link finish" onClick={finish}>
            {t.nust.finish[0]}
            <b>{t.nust.finish[1]}</b>
            {t.nust.finish[2]}
          </button>
        </div>
      </div>
      <p class="unofficial">
        {t.nust.notOfficial[0]}
        <u>{t.nust.notOfficial[1]}</u>
        {t.nust.notOfficial[2]}
      </p>
      <p class="foot">
        <a href="#/">{t.nust.leave}</a>
        <button class="link keys-link" onClick={() => setHelp(true)}>
          {t.keys.title}
        </button>
      </p>
      <SubmitDialog test={test} open={confirm} unsaved={unsaved} onClose={() => setConfirm(false)} />
      <KeysHelp open={help} scroll={false} onClose={() => setHelp(false)} />
    </main>
  );
}
