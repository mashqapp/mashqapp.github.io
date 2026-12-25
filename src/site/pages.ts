// The public pages: help, about, privacy, terms, licences and one page per aggregate calculator. Their words live here and
// not in strings/en.ts, because that file is part of the app and these pages are plain HTML made at build time
// (render.ts, used by vite.config.ts). Text may hold links as [words](address).
import { aggregate, FORMULAS, type Formula, isConfirmed, type MarkKey } from '../lib/aggregate.ts';
import { FEEDBACK_URL } from '../links.ts';
import { en } from '../strings/en.ts';

export interface Section {
  h: string;
  /** A string is a paragraph, a list of strings is a bulleted list. */
  body: (string | string[])[];
}

export interface Page {
  /** Also the address: `help` is /help/. */
  id: string;
  /** Browser tab and search results. */
  title: string;
  description: string;
  h1: string;
  lead?: string;
  sections: Section[];
  /** Id of the formula whose calculator is drawn above the text. */
  calculator?: string;
  /** The full licence texts follow. */
  licences?: true;
}

const contact: Section[] = FEEDBACK_URL ? [{ h: 'Contact', body: [`Questions, problems and ideas: [send feedback](${FEEDBACK_URL}).`] }] : [];

const TEXT_PAGES: Page[] = [
  {
    id: 'help',
    title: 'Help: how to use Mashq',
    description: 'How to get MCQs from an AI, paste them into Mashq, take a timed test, use it offline and keep your results safe.',
    h1: 'Help',
    lead: 'Short answers to common questions. You can also [see how it works](/mcqs/#/guide) in a three-question demo.',
    sections: [
      {
        h: 'How do I get questions?',
        body: [
          'There are three ways:',
          [
            'Write what you want in [Get questions](/mcqs/#/ask), copy the prompt, send it to any AI, and paste the reply into Mashq.',
            'Paste MCQs you already have. Each question needs its options, and an answer if you want a score.',
            'Open a [ready-made test](/mcqs/#/library).',
          ],
        ],
      },
      {
        h: 'Mashq says there is a problem with my questions',
        body: ['AIs make mistakes, such as leaving out an answer. Mashq fixes the small ones and lists the rest. Press **Copy issue for AI**, paste it into the same chat, and paste the corrected reply back into Mashq. You can also continue without fixing them.'],
      },
      {
        h: 'The AI’s answer is wrong',
        body: ['It happens, so check anything that looks odd in your book. On the result page you can correct the answer key, and your score is worked out again. Before a test, **Ask AI to double-check answers** gives you a prompt that makes an AI solve every question again.'],
      },
      {
        h: 'What is the difference between Test and Practice?',
        body: ['In Test, you see your score at the end. In Practice, you see whether each answer is right as soon as you choose it, and it can’t be changed.'],
      },
      {
        h: 'Can I stop and come back later?',
        body: ['Yes. Answers are saved as you go, and the clock stops while Mashq is closed or in the background. Open Mashq and press **Resume**.'],
      },
      {
        h: 'Does it work without internet?',
        body: [
          'Yes, after you have opened it once with internet and given it a minute. Your quizzes, ready-made tests, maths and results all work offline. You need internet to use an AI, and the first time you open a question in Urdu, to fetch the Urdu font.',
        ],
      },
      {
        h: 'How do I put Mashq on my home screen?',
        body: [
          ['**Android (Chrome):** open the menu, then Add to Home screen or Install app.', '**iPhone (Safari):** press Share, then Add to Home Screen.', '**Computer (Chrome or Edge):** press the install icon in the address bar.'],
          'On an iPhone, the home screen app may keep its own separate data. Choose one of the two and stay with it, or move your quizzes with a backup.',
        ],
      },
      {
        h: 'How do I move to another phone, or keep my results safe?',
        body: ['Everything is saved in your browser and nowhere else. If you clear the browser or lose the phone, it is gone. Save a file from [Your data](/mcqs/#/data) now and then, keep it in Google Drive or WhatsApp, and restore it on the other phone.'],
      },
      {
        h: 'How do I send a test to a friend?',
        body: ['Open the quiz and press **Share**. The questions travel inside the link itself. Your answers and score are not in it.'],
      },
      {
        h: 'How do I report a problem?',
        body: [
          'Open [Settings](/mcqs/#/settings) and press **Report a problem**. It copies details about your browser and any recent error, without your questions or answers.' +
            (FEEDBACK_URL ? ` Then paste them into the [feedback form](${FEEDBACK_URL}).` : ''),
        ],
      },
    ],
  },
  {
    id: 'about',
    title: 'About Mashq',
    description: 'Mashq turns questions from any AI into a real timed test. It is free and has no link with any university, board or testing body.',
    h1: 'About Mashq',
    lead: '“Mashq” means practice. Paste MCQs from any AI, take them as a proper timed test, and learn from what you got wrong.',
    sections: [
      { h: 'Why it exists', body: ['AIs can write endless practice questions, but answering them in a chat is nothing like sitting an exam. Mashq gives them a clock, a score and a memory for your mistakes.'] },
      {
        h: 'Not an official site',
        body: [
          'Mashq is independent. It is not affiliated with, endorsed by or connected to NUST, UET, PMDC, FAST, GIKI, PIEAS or any other university, board or testing body. Their names are used only to say which exam a test or calculator is for.',
          'Test looks and mock papers are practice versions. Exam patterns and merit formulas change, so always check the official page before you decide anything.',
        ],
      },
      {
        h: 'Where the numbers come from',
        body: ['Every calculator names its official source and the day it was checked. When an official page doesn’t confirm something, Mashq says so, or leaves it out.'],
      },
      { h: 'What it costs', body: ['Nothing. There are no ads and no accounts.'] },
      ...contact,
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy: what Mashq does with your data',
    description: 'Mashq has no accounts, no visitor statistics and no server of its own. Your quizzes and results stay in your browser.',
    h1: 'Privacy',
    lead: 'Your quizzes, answers and results stay in your browser. We can’t see them. Last updated 26 December 2026.',
    sections: [
      {
        h: 'What is saved, and where',
        body: [
          'Mashq saves your quizzes, tests, results, marks typed into the calculators and settings in this browser, on this device. It also keeps a copy of its own files, so it works offline.',
          'You can save, restore or erase all of it in [Your data](/mcqs/#/data). Clearing this site’s data in your browser erases it too.',
        ],
      },
      { h: 'What we collect', body: ['Nothing. There are no accounts, no cookies, no ads and no visitor statistics.'] },
      {
        h: 'What others may see',
        body: [
          [
            '**GitHub** hosts this site. Like any host, it receives your IP address when your browser asks for a page. See [GitHub’s privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).',
            '**AI services.** “Open in ChatGPT” and “Open in Claude” send the prompt to that service, and its own rules apply.',
            '**Shared links.** The questions are inside the link, in a part that browsers don’t send to our host. Anyone who has the link can read them, and so can the app you send it with.',
            '**Pictures.** If a question you paste contains the web address of a picture, your browser fetches it from that site.',
            ...(FEEDBACK_URL ? ['**The feedback form** is run by the service it opens in. It receives what you type there.'] : []),
          ],
        ],
      },
      { h: 'Problem reports', body: ['**Report a problem** only copies text on your device. Nothing is sent unless you paste it somewhere yourself.'] },
      { h: 'Changes', body: ['If any of this changes, this page will say so, with a new date at the top.'] },
      ...contact,
    ],
  },
  {
    id: 'terms',
    title: 'Terms of use for Mashq',
    description: 'The rules for using Mashq: it is free, comes without a guarantee, and you are responsible for what you paste and share.',
    h1: 'Terms of use',
    lead: 'By using Mashq you agree to this. Last updated 26 December 2026.',
    sections: [
      { h: 'Using Mashq', body: ['Mashq is free to use for your own study and for teaching others.'] },
      {
        h: 'No guarantee',
        body: [
          'Questions and answers written by an AI can be wrong. Scores, aggregates and mock papers are estimates for practice, not official results. Check anything important with your book, your teacher or the university.',
          'Mashq is provided as it is, without any warranty. As far as the law allows, we are not responsible for a loss that comes from using it, including lost data or a decision based on a score or an aggregate. Save backups.',
        ],
      },
      { h: 'What you paste and share', body: ['You are responsible for it. Share only questions you wrote or have permission to share. Questions copied from books and academies usually belong to them.'] },
      {
        h: 'Our work',
        body: ['The Mashq name, logo, design, code and ready-made tests are ours, with all rights reserved, except for the open-source parts listed under [licences](/licences/). Please ask before copying them to another site or app.'],
      },
      { h: 'Changes', body: ['We may change Mashq or these terms. The date at the top shows the latest version.'] },
      ...contact,
    ],
  },
  {
    id: 'licences',
    title: 'Licences: fonts and open-source software in Mashq',
    description: 'The fonts and open-source software used in Mashq, with their licences.',
    h1: 'Licences',
    lead: 'Mashq’s own code, design and questions: © 2026 Mashq, all rights reserved. It is built with the work below, and we are grateful for it.',
    sections: [{ h: 'Logo', body: ['The letters in the logo are drawn from [General Sans](https://www.fontshare.com/fonts/general-sans) by Indian Type Foundry. The font itself is not included.'] }],
    licences: true,
  },
];

/* --------------------------------------------------------- calculators */

const FULL: Record<string, string> = {
  'nust-net': 'NUST',
  ecat: 'UET Lahore (ECAT)',
  mdcat: 'MDCAT',
  fast: 'FAST-NUCES',
  giki: 'GIKI',
  pieas: 'PIEAS',
};
const day = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const partName = (f: Formula, key: MarkKey) => (key === 'test' ? en.aggregate.tests[f.id] : en.aggregate.parts[key]);
const EXAMPLE: Record<MarkKey, number> = { test: 70, hssc: 85, hssc1: 85, ssc: 90, olevel: 80, last: 80 };

function calculatorPage(f: (typeof FORMULAS)[number]): Page {
  const name = FULL[f.id];
  const id = `calculators/${f.id}`;
  if (!isConfirmed(f))
    return {
      id,
      title: `${name} aggregate formula: what UET says`,
      description: 'Why there is no single confirmed UET Lahore (ECAT) aggregate formula right now, and where to work out yours.',
      h1: `${name} aggregate`,
      sections: [
        { h: 'Not confirmed yet', body: [en.aggregate.unconfirmed, `[${en.aggregate.unconfirmedGo}](${f.source})`, `Checked ${day(f.checked)}.`] },
        { h: 'Other calculators', body: [others(f.id)] },
      ],
    };
  const list = (r: Formula['routes'][number]) => r.parts.map(p => `${partName(f, p.key)}: ${p.weight}%`);
  const main = f.routes[0];
  const total = aggregate(main, EXAMPLE)!;
  const sum = main.parts.map(p => `${EXAMPLE[p.key]} × ${p.weight / 100}`).join(' + ');
  const marks = main.parts.map(p => (p.key === 'test' && f.percentile ? `a test percentile of ${EXAMPLE.test}` : `${EXAMPLE[p.key]}% in ${partName(f, p.key)}`));
  return {
    id,
    title: `${name} aggregate calculator (merit formula)`,
    description: `Work out your ${name} aggregate: ${main.parts.map(p => `${partName(f, p.key)} ${p.weight}%`).join(', ')}. Formula checked on the official source.`,
    h1: `${name} aggregate calculator`,
    lead: 'Type your marks to see your aggregate. They are saved on this device only.',
    calculator: f.id,
    sections: [
      {
        h: 'The formula',
        body: f.routes.length === 1 ? [list(main)] : f.routes.flatMap(r => [`**${en.aggregate.routes[`${f.id}/${r.id}`]}**`, list(r)]),
      },
      { h: 'An example', body: [`With ${marks.slice(0, -1).join(', ')} and ${marks.at(-1)}: ${sum} = **${total.toFixed(2)}%**.`] },
      { h: 'Other calculators', body: [others(f.id)] },
    ],
  };
}
const others = (id: string) => FORMULAS.filter(f => f.id !== id && isConfirmed(f)).map(f => `[${FULL[f.id]} aggregate calculator](/calculators/${f.id}/)`);

export const PAGES: Page[] = [...TEXT_PAGES, ...FORMULAS.map(calculatorPage)];
export const calculatorLinks = FORMULAS.filter(isConfirmed).map(f => ({ href: `/calculators/${f.id}/`, name: en.aggregate.names[f.id] }));
