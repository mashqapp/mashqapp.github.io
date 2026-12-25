// The scrolling test page: every question in one column. Used by Default; other scrolling skins can reuse it
// and change only tokens and styles.
import { type ComponentChildren, Fragment } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Test } from '../lib/engine';
import { gradeable } from '../lib/grade';
import { plain } from '../lib/rich';
import { t } from '../strings';
import { fmtTime, Header, Rich, Verdict } from '../ui';
import { nextOpen, onScreen, type Spot } from './jump';
import { KeysHelp, useKeys } from './keys';
import { Feedback, SubmitDialog } from './parts';

const L = (i: number) => 'ABCDEF'[i];
const GAP = 12; // between the sticky header and a question that was jumped to
const SETTLE = 250; // ms without a scroll event before a jump counts as finished
const IN_VIEW = 80; // px of a question that must show for the keyboard to keep acting on it

/** What a skin may draw in its own way on this page. */
export interface Own {
  /** Replaces the list of options under a question. */
  answers: (qi: number, pos: number) => ComponentChildren;
  /** Beside the questions. `at` is the question being read. */
  aside?: (at: number, goTo: (pos: number) => void) => ComponentChildren;
  /** An option key was pressed. */
  onOption: (qi: number, i: number) => void;
  line: string;
  note: ComponentChildren;
  /** What the option keys do, for the list of shortcuts. */
  optionKeys: string;
  /** The skin has a dialog open. */
  paused: boolean;
}

export function ScrollTest({ test, own }: { test: Test; own?: Own }) {
  const { quiz, att, practice, total, answered, unanswered, remaining, low, flags } = test;
  const [confirm, setConfirm] = useState(false);
  const [help, setHelp] = useState(false);
  const [can, setCan] = useState({ up: false, down: true });
  const [at, setAt] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  // Position in the test of the question last jumped to or focused; forgotten when the student scrolls.
  const cursor = useRef<number | null>(null);
  // Until when a jump is still on its way, so its question may be off screen.
  const jumping = useRef(0);

  const items = () => [...(list.current?.querySelectorAll<HTMLElement>('.question') ?? [])];
  const line = () => (bar.current?.getBoundingClientRect().bottom ?? 0) + GAP;
  const spots = (): Spot[] => {
    const y = line();
    return items().map((el, pos) => ({ top: el.getBoundingClientRect().top - y, open: test.choiceOf(att.order[pos]) === null }));
  };
  // However the page was scrolled (scrollbar, Space, a screen reader), a key must never answer a question that is out of sight.
  const settle = () => {
    if (cursor.current === null || performance.now() < jumping.current) return;
    const r = items()[cursor.current]?.getBoundingClientRect();
    const shown = r ? Math.min(r.bottom, innerHeight) - Math.max(r.top, line() - GAP) : 0;
    if (!r || shown < Math.min(IN_VIEW, r.height)) cursor.current = null;
  };
  const goTo = (pos: number, focus: boolean) => {
    const el = items()[pos];
    if (!el) return;
    if (focus) el.focus({ preventScroll: true });
    cursor.current = pos;
    jumping.current = performance.now() + SETTLE;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY - line(), behavior: calm ? 'auto' : 'smooth' });
    look();
  };
  const look = () => {
    settle();
    const s = spots();
    const up = nextOpen(s, -1, cursor.current) !== null;
    const down = nextOpen(s, 1, cursor.current) !== null;
    setCan(c => (c.up === up && c.down === down ? c : { up, down }));
    if (own?.aside) setAt(cursor.current ?? onScreen(s));
  };
  const jump = (dir: 1 | -1, focus = false) => {
    settle();
    const pos = nextOpen(spots(), dir, cursor.current);
    if (pos !== null) goTo(pos, focus);
  };

  const lookNow = useRef(look);
  lookNow.current = look;
  useEffect(() => {
    let frame = 0;
    const later = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        lookNow.current();
      });
    };
    const forget = () => {
      cursor.current = null;
      later();
    };
    const scrolled = () => {
      const now = performance.now();
      if (now < jumping.current) jumping.current = now + SETTLE;
      later();
    };
    const scrollKey = (e: KeyboardEvent) => {
      const space = e.key === ' ' && !(e.target as Element).closest?.('button, a, input, select, textarea'); // there it presses the control
      if (space || ['PageDown', 'PageUp', 'Home', 'End', 'ArrowDown', 'ArrowUp'].includes(e.key)) forget();
    };
    addEventListener('scroll', scrolled, { passive: true });
    addEventListener('resize', later);
    addEventListener('wheel', forget, { passive: true });
    addEventListener('touchmove', forget, { passive: true });
    addEventListener('keydown', scrollKey);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', scrolled);
      removeEventListener('resize', later);
      removeEventListener('wheel', forget);
      removeEventListener('touchmove', forget);
      removeEventListener('keydown', scrollKey);
    };
  }, []);
  useEffect(() => look(), [answered]);

  const here = () => {
    settle();
    return cursor.current ?? onScreen(spots());
  };
  useKeys(
    {
      option: i => {
        const pos = here();
        const qi = att.order[pos];
        if (i >= quiz.questions[qi].options.length) return;
        if (cursor.current === null) goTo(pos, true);
        (own?.onOption ?? test.choose)(qi, i);
      },
      next: () => {
        const pos = here();
        goTo(cursor.current === null ? pos : Math.min(total - 1, pos + 1), true);
      },
      prev: () => goTo(Math.max(0, here() - 1), true),
      mark: () => test.toggleFlag(att.order[here()]),
      nextOpen: () => jump(1, true),
      prevOpen: () => jump(-1, true),
      help: () => setHelp(true),
    },
    !confirm && !help && !own?.paused,
  );

  const finish = () => (unanswered ? setConfirm(true) : test.submit());
  let lastSection: string | undefined;
  const sameOrder = att.order.every((v, i) => v === i);

  return (
    <>
      <div class="stuck">
        <Header>
          <div class={'timer' + (low ? ' low' : '')} role="timer" aria-label={remaining !== null ? t.take.timeLeft : t.take.timeSpent}>
            {fmtTime(remaining ?? att.seconds)}
          </div>
          <button class="btn primary" onClick={finish}>
            {t.take.submit}
          </button>
        </Header>
        <div class="progress" aria-hidden="true" ref={bar}>
          <div style={{ width: `${(answered / total) * 100}%` }} />
        </div>
      </div>
      <div class="spread">
        <main class="page take">
          <div class="take-head">
            <h1>
              <span>{quiz.title}</span>
            </h1>
            <p class="muted small">
              {own ? own.line : t.take.modeLine(practice, answered, total)}
              {own?.note}
              <button class="link keys-link" onClick={() => setHelp(true)}>
                {t.keys.title}
              </button>
            </p>
          </div>
          <ol
            class="questions"
            ref={list}
            onFocusCapture={e => {
              const el = (e.target as Element).closest<HTMLElement>('.question');
              if (el) {
                cursor.current = items().indexOf(el);
                jumping.current = performance.now() + SETTLE; // the browser may still be scrolling it into view
              }
              look();
            }}
          >
            {att.order.map((qi, pos) => {
              const q = quiz.questions[qi];
              const choice = test.choiceOf(qi);
              const reveal = practice && choice !== null && gradeable(q);
              const short = q.options.every(o => o.length <= 28);
              const header = sameOrder && q.section && q.section !== lastSection ? q.section : null;
              lastSection = q.section;
              return (
                <Fragment key={qi}>
                  {header && (
                    <li class="section-title" aria-hidden="true">
                      <span>{header}</span>
                    </li>
                  )}
                  <li id={'q' + qi} tabIndex={-1} class={'card question' + (flags.has(qi) ? ' flagged' : '') + (choice !== null ? ' done' : '')}>
                    <div class="q-top">
                      <span class="q-num">{pos + 1}</span>
                      <button class={'flag' + (flags.has(qi) ? ' on' : '')} onClick={() => test.toggleFlag(qi)} aria-pressed={flags.has(qi)} title={t.take.markTitle}>
                        {flags.has(qi) ? t.take.marked : t.take.mark}
                      </button>
                    </div>
                    <Rich as="div" class="q-text" text={q.q} />
                    {q.image && <img class="q-img" src={q.image} alt="" loading="lazy" />}
                    {own ? (
                      own.answers(qi, pos)
                    ) : (
                      <div class={'options' + (short ? ' grid' : '')} role="radiogroup" aria-label={t.take.questionAria(pos + 1)}>
                        {q.options.map((o, i) => {
                          let cls = 'option';
                          if (choice === i) cls += ' chosen';
                          if (reveal && i === q.answer) cls += ' right';
                          else if (reveal && i === choice) cls += ' wrong';
                          return (
                            <button key={i} class={cls} role="radio" aria-checked={choice === i} aria-label={t.take.optionAria(i, plain(o))} onClick={() => test.choose(qi, i)}>
                              <span class="letter">{L(i)}</span>
                              <Rich class="opt-text" text={o} />
                              {reveal && (i === q.answer || i === choice) && <Verdict right={i === q.answer} />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <Feedback q={q} choice={choice} practice={practice} />
                  </li>
                </Fragment>
              );
            })}
          </ol>
          <div class="end-bar">
            <button class="btn primary big" onClick={finish}>
              {t.take.submitCount(answered, total)}
            </button>
          </div>
        </main>
        {own?.aside?.(at, pos => goTo(pos, true))}
      </div>
      <nav class="jump" aria-label={t.take.jumpAria}>
        <button class="btn icon" disabled={!can.up} onClick={() => jump(-1)} aria-label={t.take.jumpUp} title={t.take.jumpUp}>
          <Arrow up />
        </button>
        <span class="jump-count" aria-hidden="true">
          {t.take.left(unanswered)}
        </span>
        <button class="btn icon" disabled={!can.down} onClick={() => jump(1)} aria-label={t.take.jumpDown} title={t.take.jumpDown}>
          <Arrow />
        </button>
      </nav>
      <SubmitDialog test={test} open={confirm} onClose={() => setConfirm(false)} />
      <KeysHelp open={help} scroll option={own?.optionKeys} onClose={() => setHelp(false)} />
    </>
  );
}

function Arrow({ up }: { up?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={up ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6'} />
    </svg>
  );
}
