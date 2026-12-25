// Prompt builder: a practice set or a full mock paper → prompts for any AI → paste the replies back.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { EXAMS, examById, streamTotal } from '../lib/exams';
import { setPending } from '../lib/pending';
import { loadMockChoice, loadPromptOptions, saveMockChoice, savePromptOptions, type MockChoice } from '../lib/promptPrefs';
import {
  buildMockParts,
  buildPracticeParts,
  DEFAULT_PROMPT_OPTIONS,
  openInChatGPT,
  openInClaude,
  type PromptOptions,
  type PromptPart,
} from '../lib/prompts';
import { t } from '../strings';
import { copyWithToast, go, Header, longDate, toast } from '../ui';

type Tab = 'practice' | 'mock';

function Seg<T extends string | number>(props: { legend: string; value: T; choices: [T, string][]; onChange: (v: T) => void; help?: string }) {
  return (
    <fieldset class="segmented">
      <legend>{props.legend}</legend>
      <div class="seg">
        {props.choices.map(([v, label]) => (
          <label class={props.value === v ? 'on' : ''}>
            <input type="radio" checked={props.value === v} onChange={() => props.onChange(v)} />
            {label}
          </label>
        ))}
      </div>
      {props.help && <p class="muted small seg-help">{props.help}</p>}
    </fieldset>
  );
}

function Parts({ parts, done, onCopied }: { parts: PromptPart[]; done: Set<number>; onCopied: (k: number) => void }) {
  const one = parts.length === 1;
  const copy = async (p: PromptPart) => {
    if (await copyWithToast(p.text, t.home.promptCopied)) onCopied(p.part);
  };
  return (
    <section class="card">
      <h2>{one ? t.ask.yourPrompt : t.ask.yourPrompts(parts.length)}</h2>
      {!one && <p class="muted small">{t.ask.splitHelp}</p>}
      <ol class="parts">
        {parts.map(p => (
          <li key={p.part} class={'part' + (done.has(p.part) ? ' done' : '')}>
            {!one && (
              <div class="part-head">
                <b>{t.ask.part(p.part, p.of)}</b>
                <span class="muted small">{t.ask.partRange(p.from, p.to, p.subject)}</span>
                {done.has(p.part) && <span class="tag right">✓ {t.ask.copied}</span>}
              </div>
            )}
            <div class="row wrap">
              <button class={'btn' + (one || !done.has(p.part) ? ' primary' : '')} onClick={() => copy(p)}>
                {one ? t.ask.copyPrompt : t.ask.copy}
              </button>
              <a class="btn ghost" href={openInChatGPT(p.text)} target="_blank" rel="noopener noreferrer" onClick={() => onCopied(p.part)}>
                {t.ask.openChatGPT}
              </a>
              <a class="btn ghost" href={openInClaude(p.text)} target="_blank" rel="noopener noreferrer" onClick={() => onCopied(p.part)}>
                {t.ask.openClaude}
              </a>
            </div>
          </li>
        ))}
      </ol>
      <p class="muted small">{t.ask.openHelp}</p>
    </section>
  );
}

export function Ask() {
  const [tab, setTab] = useState<Tab>(() => (location.hash.includes('mock') ? 'mock' : 'practice'));
  const [o, setO] = useState<PromptOptions>(DEFAULT_PROMPT_OPTIONS);
  const [mock, setMock] = useState<MockChoice>({ exam: 'nust-net', stream: 'engineering' });
  const [custom, setCustom] = useState(false);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [reply, setReply] = useState('');
  // Show the form only once saved choices are in, so they can't overwrite what the user starts typing.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([loadPromptOptions(), loadMockChoice()]).then(([p, m]) => {
      setO(p);
      setCustom(![10, 20, 30, 50].includes(p.count));
      setMock(m);
      setReady(true);
    });
  }, []);

  const update = (p: Partial<PromptOptions>) => {
    setDone(new Set());
    setO(prev => {
      const next = { ...prev, ...p };
      savePromptOptions(next);
      return next;
    });
  };
  const updateMock = (p: Partial<MockChoice>) => {
    setDone(new Set());
    setMock(prev => {
      const exam = examById(p.exam ?? prev.exam) ?? EXAMS[0];
      const stream = exam.streams.find(s => s.id === (p.stream ?? (p.exam ? exam.streams[0].id : prev.stream))) ?? exam.streams[0];
      const next = { exam: exam.id, stream: stream.id };
      saveMockChoice(next);
      return next;
    });
  };

  const exam = examById(mock.exam) ?? EXAMS[0];
  const stream = exam.streams.find(s => s.id === mock.stream) ?? exam.streams[0];
  const total = streamTotal(stream);

  const parts = useMemo(
    () => (tab === 'practice' ? buildPracticeParts(o, examById(o.exam)?.promptName) : buildMockParts(exam, stream, o)),
    [tab, o, exam, stream],
  );

  const read = () => {
    if (!reply.trim()) return toast(t.home.pasteFirst);
    if (tab === 'practice') setPending(reply, { expected: o.count, ...(o.exam !== 'general' ? { exam: o.exam } : {}) });
    else
      setPending(reply, {
        title: t.ask.mockTitle(`${exam.name}-style`, exam.streams.length > 1 ? stream.name : ''),
        time_limit: stream.minutes * 60,
        exam: exam.id,
        ...(stream.marks ? { marking: stream.marks } : {}),
        expected: total,
      });
    go('import');
  };

  const sharedOptions = (
    <>
      <Seg
        legend={t.ask.explanations}
        value={o.explanations}
        choices={(['off', 'line', 'detailed'] as const).map(v => [v, t.ask.expl[v]])}
        onChange={v => update({ explanations: v })}
        help={t.ask.explanationsHelp}
      />
      <details class="more">
        <summary>{t.ask.moreOptions}</summary>
        <Seg legend={t.ask.options} value={o.options} choices={[[4, '4'], [5, '5']]} onChange={v => update({ options: v })} />
        <Seg legend={t.ask.notation} value={o.notation} choices={(['auto', 'on', 'off'] as const).map(v => [v, t.ask.notations[v]])} onChange={v => update({ notation: v })} />
        <Seg legend={t.ask.language} value={o.language} choices={(['en', 'ur', 'both'] as const).map(v => [v, t.ask.languages[v]])} onChange={v => update({ language: v })} />
        <label class="field">
          <span>{t.ask.exclude}</span>
          <input value={o.exclude} onInput={e => update({ exclude: (e.target as HTMLInputElement).value })} placeholder={t.ask.excludePlaceholder} />
          <small class="muted">{t.ask.excludeHelp}</small>
        </label>
      </details>
    </>
  );

  if (!ready) return <Header />;

  return (
    <>
      <Header />
      <main class="page">
        <a class="back" href="#/">
          {t.common.backToQuizzes}
        </a>
        <div>
          <h1>{t.ask.title}</h1>
          <p class="muted">{t.ask.intro}</p>
        </div>

        <div class="tabs" role="tablist">
          {(['practice', 'mock'] as const).map(k => (
            <button
              role="tab"
              aria-selected={tab === k}
              class={tab === k ? 'on' : ''}
              onClick={() => {
                setTab(k);
                setDone(new Set());
              }}
            >
              {k === 'practice' ? t.ask.tabPractice : t.ask.tabMock}
            </button>
          ))}
        </div>

        {tab === 'practice' ? (
          <section class="card">
            <label class="field">
              <span>{t.ask.request}</span>
              <textarea class="request" rows={2} value={o.request} onInput={e => update({ request: (e.target as HTMLTextAreaElement).value })} placeholder={t.ask.requestPlaceholder} />
            </label>
            <fieldset class="segmented">
              <legend>{t.ask.count}</legend>
              <div class="seg">
                {[10, 20, 30, 50].map(n => (
                  <label class={!custom && o.count === n ? 'on' : ''}>
                    <input
                      type="radio"
                      checked={!custom && o.count === n}
                      onChange={() => {
                        setCustom(false);
                        update({ count: n });
                      }}
                    />
                    {n}
                  </label>
                ))}
                <label class={custom ? 'on' : ''}>
                  <input type="radio" checked={custom} onChange={() => setCustom(true)} />
                  {t.ask.custom}
                </label>
              </div>
              {custom && (
                <input
                  class="count-input"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={300}
                  value={o.count}
                  aria-label={t.ask.count}
                  onInput={e => {
                    const n = Math.round(+(e.target as HTMLInputElement).value);
                    if (n >= 1 && n <= 300) update({ count: n });
                  }}
                />
              )}
            </fieldset>
            <label class="field">
              <span>{t.ask.difficulty}</span>
              <select value={o.difficulty} onChange={e => update({ difficulty: (e.target as HTMLSelectElement).value as PromptOptions['difficulty'] })}>
                {(['mixed', 'easy', 'medium', 'hard', 'exam'] as const).map(v => (
                  <option value={v}>{t.ask.difficulties[v]}</option>
                ))}
              </select>
            </label>
            <label class="field">
              <span>{t.ask.examStyle}</span>
              <select value={o.exam} onChange={e => update({ exam: (e.target as HTMLSelectElement).value })}>
                <option value="general">{t.ask.general}</option>
                {EXAMS.map(x => (
                  <option value={x.id}>{x.name}</option>
                ))}
              </select>
            </label>
            {sharedOptions}
          </section>
        ) : (
          <section class="card">
            <div class="row wrap two">
              <label class="field">
                <span>{t.ask.exam}</span>
                <select value={exam.id} onChange={e => updateMock({ exam: (e.target as HTMLSelectElement).value })}>
                  {EXAMS.map(x => (
                    <option value={x.id}>{x.name}</option>
                  ))}
                </select>
              </label>
              {exam.streams.length > 1 && (
                <label class="field">
                  <span>{t.ask.stream}</span>
                  <select value={stream.id} onChange={e => updateMock({ stream: (e.target as HTMLSelectElement).value })}>
                    {exam.streams.map(s => (
                      <option value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <table class="blueprint">
              <thead>
                <tr>
                  <th>{t.ask.subject}</th>
                  <th>{t.ask.questionsCol}</th>
                </tr>
              </thead>
              <tbody>
                {stream.sections.map(s => (
                  <tr>
                    <td>{s.subject}</td>
                    <td>{s.count}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>{t.ask.total}</td>
                  <td>{total}</td>
                </tr>
              </tfoot>
            </table>
            <p class="small">
              {t.ask.time(stream.minutes)} · {stream.marks ? t.ask.marking(stream.marks.correct, stream.marks.wrong) : stream.negative ? t.ask.negative[stream.negative] : t.ask.noNegative}
              {stream.note ? ` · ${stream.note}` : ''}
            </p>
            <p class="muted small">
              {exam.unconfirmed ? t.ask.unconfirmed[exam.id] : t.ask.patternNote(longDate(exam.checked))}{' '}
              <a href={exam.source} target="_blank" rel="noopener noreferrer">
                {t.ask.patternSource(exam.name)}
              </a>
            </p>
            <label class="field">
              <span>{t.ask.difficulty}</span>
              <select value={o.difficulty} onChange={e => update({ difficulty: (e.target as HTMLSelectElement).value as PromptOptions['difficulty'] })}>
                {(['mixed', 'easy', 'medium', 'hard', 'exam'] as const).map(v => (
                  <option value={v}>{v === 'mixed' ? t.ask.difficulties.exam : t.ask.difficulties[v]}</option>
                ))}
              </select>
            </label>
            {sharedOptions}
          </section>
        )}

        <Parts parts={parts} done={done} onCopied={k => setDone(prev => new Set(prev).add(k))} />

        <section class="card">
          <h2>{parts.length > 1 ? t.ask.pasteTitleMany : t.ask.pasteTitle}</h2>
          {parts.length > 1 && <p class="muted small">{t.ask.pasteHelp}</p>}
          <textarea class="paste" value={reply} onInput={e => setReply((e.target as HTMLTextAreaElement).value)} spellcheck={false} aria-label={t.ask.pasteTitle} />
          <button class="btn primary big" onClick={read}>
            {t.ask.read}
          </button>
        </section>
      </main>
    </>
  );
}
