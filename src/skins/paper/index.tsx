import { useEffect, useRef, useState } from 'preact/hooks';
import './paper.css';
import type { Test } from '../../lib/engine';
import { plain } from '../../lib/rich';
import { t } from '../../strings';
import { Rich, toast } from '../../ui';
import { type Own, ScrollTest } from '../scroll';
import { inkPath, RING, SPIRAL } from './ink';
import { PaperRule } from './Rule';

const L = (i: number) => 'ABCDEF'[i];
/** Decided by the owner, 26 December 2026: long enough that a tap or the start of a scroll never leaves ink. */
const HOLD = 400;
/** px the finger may drift while holding. */
const DRIFT = 10;
/** How long the first key press waits for the second. */
const ARMED = 4000;

interface Armed {
  qi: number;
  i: number;
}

/**
 * One row of bubbles. Press and hold fills one, for good. From the keyboard or a screen reader there is nothing
 * to hold, so the same bubble is pressed twice. That ink is final is the engine's rule, not this row's.
 */
function Bubbles({ test, qi, pos, armed, press, fill }: { test: Test; qi: number; pos: number; armed: Armed | null; press: (qi: number, i: number) => void; fill: (qi: number, i: number) => void }) {
  const [holding, setHolding] = useState<number | null>(null);
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const filled = useRef(false); // the hold that just ended left ink, so the click after it is not a short tap
  const choice = test.choiceOf(qi);
  const options = test.quiz.questions[qi].options;

  const stop = () => {
    if (hold.current) clearTimeout(hold.current.timer);
    hold.current = null;
    setHolding(null);
  };
  useEffect(() => () => clearTimeout(hold.current?.timer), []);

  return (
    <div class="bubbles" role="radiogroup" aria-label={t.take.questionAria(pos + 1)}>
      {options.map((o, i) => (
        <button
          key={i}
          type="button"
          class={'bubble' + (choice === i ? ' inked' : '') + (holding === i ? ' holding' : '') + (armed?.qi === qi && armed.i === i ? ' armed' : '')}
          role="radio"
          aria-checked={choice === i}
          aria-disabled={choice !== null}
          aria-label={t.take.optionAria(i, plain(o))}
          onContextMenu={e => e.preventDefault()} // a long press must not open the phone's menu
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            stop();
            filled.current = false;
            if (choice !== null) return;
            setHolding(i);
            const timer = window.setTimeout(() => {
              filled.current = true;
              stop();
              fill(qi, i);
            }, HOLD);
            hold.current = { timer, x: e.clientX, y: e.clientY };
          }}
          onPointerMove={e => {
            const h = hold.current;
            if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > DRIFT) stop();
          }}
          onPointerUp={stop}
          onPointerLeave={stop}
          onPointerCancel={stop} // the page started to scroll
          onClick={e => {
            if (e.detail === 0) return press(qi, i); // keyboard or screen reader
            if (filled.current) return void (filled.current = false);
            toast(choice === null ? t.paper.holdHint : t.paper.final);
          }}
        >
          <svg viewBox="-16 -16 32 32" aria-hidden="true">
            <circle class="ring" r={RING} />
            <text y="4">{L(i)}</text>
            {choice === i ? <path class="ink" d={inkPath(qi, i)} /> : <path class="pen" d={SPIRAL} pathLength={1} />}
          </svg>
        </button>
      ))}
    </div>
  );
}

const WIDE = '(min-width: 900px)';
function useWide() {
  const [wide, setWide] = useState(() => matchMedia(WIDE).matches);
  useEffect(() => {
    const m = matchMedia(WIDE);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

/** The separate answer sheet on wide screens. It keeps the question being read in view. */
function Sheet({ test, at, goTo, row }: { test: Test; at: number; goTo: (pos: number) => void; row: (qi: number, pos: number) => preact.ComponentChildren }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const r = el?.querySelector<HTMLElement>('.at');
    if (!el || !r) return;
    const a = el.getBoundingClientRect();
    const b = r.getBoundingClientRect();
    if (b.top < a.top) el.scrollTop -= a.top - b.top + b.height;
    else if (b.bottom > a.bottom) el.scrollTop += b.bottom - a.bottom + b.height;
  }, [at]);
  return (
    <aside class="sheet" aria-label={t.paper.sheet}>
      <div class="sheet-head">
        <h2>{t.paper.sheet}</h2>
        <span>{t.paper.filled(test.answered, test.total)}</span>
      </div>
      <div class="sheet-rows" ref={box}>
        {test.att.order.map((qi, pos) => (
          <div key={qi} class={'sheet-row' + (pos === at ? ' at' : '') + (test.flags.has(qi) ? ' flagged' : '')}>
            <button class="sheet-n" onClick={() => goTo(pos)} aria-label={t.paper.goTo(pos + 1)}>
              {pos + 1}
            </button>
            {row(qi, pos)}
          </div>
        ))}
      </div>
    </aside>
  );
}

/** A printed paper and a pen: no second chances. */
export default function Paper({ test }: { test: Test }) {
  const wide = useWide();
  const [armed, setArmed] = useState<Armed | null>(null);
  const [rule, setRule] = useState(false);
  const wait = useRef(0);
  useEffect(() => () => clearTimeout(wait.current), []);

  const arm = (a: Armed | null) => {
    clearTimeout(wait.current);
    setArmed(a);
    if (a) wait.current = window.setTimeout(() => setArmed(null), ARMED);
  };
  const fill = (qi: number, i: number) => {
    arm(null);
    test.answer(qi, i);
  };
  const press = (qi: number, i: number) => {
    if (test.locked(qi)) return toast(t.paper.final);
    if (armed?.qi === qi && armed.i === i) return fill(qi, i);
    arm({ qi, i });
    toast(t.paper.again(i));
  };
  const row = (qi: number, pos: number) => <Bubbles test={test} qi={qi} pos={pos} armed={armed} press={press} fill={fill} />;

  const own: Own = {
    answers: (qi, pos) => (
      <>
        <ol class="printed">
          {test.quiz.questions[qi].options.map((o, i) => (
            <li key={i}>
              <span aria-hidden="true">{L(i)})</span>
              <Rich class="opt-text" text={o} />
            </li>
          ))}
        </ol>
        {!wide && row(qi, pos)}
      </>
    ),
    aside: wide ? (at, goTo) => <Sheet test={test} at={at} goTo={goTo} row={row} /> : undefined,
    onOption: press,
    line: t.paper.line(test.answered, test.total),
    note: (
      <button class="link rule-link" onClick={() => setRule(true)}>
        {t.paper.how}
      </button>
    ),
    optionKeys: t.paper.keys,
    paused: rule,
  };
  return (
    <>
      <ScrollTest test={test} own={own} />
      <PaperRule open={rule} onClose={() => setRule(false)} />
    </>
  );
}
