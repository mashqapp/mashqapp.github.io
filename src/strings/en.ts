// Every piece of interface text lives here. The Urdu interface will be a copy of this file, translated.
// Prompts written FOR the AI (src/lib/prompts.ts) stay in English on purpose: AIs follow English instructions best.
import type { Issue, Repair } from '../lib/types';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const L = (i: number) => 'ABCDEF'[i] ?? '?';

export const en = {
  appName: 'Mashq',
  tagline: 'Roz ki mashq, pakki tayyari',
  common: {
    home: 'Home',
    homeAria: 'Mashq home',
    back: 'Back',
    backToPaste: '← Back to paste',
    backToQuizzes: '← Your quizzes',
    cancel: 'Cancel',
    delete: 'Delete',
    deleted: 'Deleted',
    copied: 'Copied — paste it into your AI',
    copyFailed: "Couldn't copy. Select the text and copy it yourself.",
    questionShort: (n: number) => `Q${n}`,
    questions: (n: number) => `${n} ${plural(n, 'question', 'questions')}`,
    settings: 'Settings',
    today: 'Today',
  },
  home: {
    pasteTitle: "Paste your AI's questions",
    pasteHelp: 'Copy the MCQs from ChatGPT, Claude, Gemini or any AI and paste them here. Small mistakes are fixed for you.',
    pasteAria: 'Paste questions',
    pastePlaceholder: 'Q1. What is $i^2$?\nA) 1\nB) -1\nC) i\nD) 0\nAnswer: B',
    pasteFirst: 'Paste your questions first',
    read: 'Read questions',
    sample: 'Try a sample',
    askTitle: 'Need questions? Ask any AI',
    moreOptions: 'More options & full mock papers →',
    askHelp: 'Describe what you want. Mashq writes a prompt that AIs follow without mistakes.',
    askWhat: 'What do you want?',
    askPlaceholder: 'e.g. Complex numbers for ECAT, exam level',
    askCount: 'Questions',
    askExplanations: 'Explanations',
    explOff: 'Off (fewer AI mistakes)',
    explLine: 'One line each',
    copyPrompt: 'Copy prompt',
    promptCopied: 'Prompt copied — paste it into your AI',
    libraryTitle: 'Your quizzes',
    libraryEmpty: 'Nothing yet. Paste some questions above, or try the sample.',
    last: (s: number, g: number) => `last ${s}/${g}`,
    best: (s: number, g: number) => `best ${s}/${g}`,
    start: 'Start',
    resume: 'Resume',
    results: 'Results',
    deleteAria: (title: string) => `Delete ${title}`,
    deleteTitle: 'Delete this quiz?',
    deleteBody: 'and all its results will be removed from this device. This can’t be undone.',
  },
  ask: {
    title: 'Get questions from any AI',
    intro: 'Pick what you want. Mashq writes the prompt so free AIs make fewer mistakes. Paste the reply back here.',
    tabPractice: 'Practice set',
    tabMock: 'Full mock paper',
    request: 'What do you want?',
    requestPlaceholder: 'e.g. Complex numbers for ECAT, exam level',
    exclude: 'Leave out (optional)',
    excludeHelp: 'AIs forget earlier chats. List topics or questions you’ve already done.',
    excludePlaceholder: 'e.g. De Moivre’s theorem, modulus basics',
    count: 'Number of questions',
    custom: 'Custom',
    difficulty: 'Difficulty',
    difficulties: { mixed: 'Mixed', easy: 'Easy', medium: 'Medium', hard: 'Hard', exam: 'Exam level' },
    examStyle: 'Exam style',
    general: 'General',
    explanations: 'Explanations',
    explanationsHelp: 'Off means fewer AI mistakes. You can ask about your mistakes after the test.',
    expl: { off: 'Off', line: 'One line', detailed: 'Detailed' },
    options: 'Options per question',
    notation: 'Maths notation',
    notations: { auto: 'Auto', on: 'Always', off: 'Plain text' },
    language: 'Language',
    languages: { en: 'English', ur: 'Urdu', both: 'Both' },
    moreOptions: 'More options',
    yourPrompt: 'Your prompt',
    yourPrompts: (n: number) => `Your prompts (${n} parts)`,
    splitHelp: 'Free AIs often stop around 25–30 questions, so this is split into parts. Send them one after another in the same chat, and paste every reply below.',
    part: (k: number, n: number) => `Part ${k} of ${n}`,
    partRange: (from: number, to: number, subject?: string) => `Q${from}–Q${to}${subject ? ` · ${subject}` : ''}`,
    copy: 'Copy',
    copied: 'Copied',
    copyPrompt: 'Copy prompt',
    openChatGPT: 'Open in ChatGPT',
    openClaude: 'Open in Claude',
    openHelp: 'Other AIs (Gemini, Copilot, DeepSeek…): copy and paste.',
    pasteTitle: 'Paste the AI’s reply',
    pasteTitleMany: 'Paste the AI’s replies',
    pasteHelp: 'Paste each reply here, one after another. Chatter between them is ignored.',
    read: 'Read questions',
    exam: 'Exam',
    stream: 'Stream',
    subject: 'Subject',
    questionsCol: 'Questions',
    total: 'Total',
    time: (min: number) => `${min} minutes`,
    marking: (c: number, w: number) => (w ? `+${c} right, −${w} wrong` : `${c} marks each, no negative marking`),
    noNegative: 'No negative marking',
    patternNote: 'Pattern from recent public guides; sources sometimes disagree. Check the official site before your exam:',
    mockTitle: (exam: string, stream: string) => `${exam} mock${stream && stream !== exam ? ` — ${stream}` : ''}`,
  },
  ready: {
    title: 'Ready-made tests',
    help: 'MCQs with answers and explanations, ready to take. No AI needed.',
    browse: 'Browse tests',
    intro: 'Open a test to choose the timer and marking. It is saved with your quizzes.',
    open: 'Open',
    openAria: (title: string) => `Open ${title}`,
    parts: 'Take one part',
    failed: "Couldn't load this test. Check your internet, reload the page and try again.",
  },
  library: {
    search: 'Search your quizzes',
    noMatch: 'No quizzes match.',
    other: 'Other',
  },
  doubleCheck: {
    button: 'Ask AI to double-check answers',
    help: 'AI answer keys are sometimes wrong. This asks the AI to solve every question again and send back only the ones it got wrong.',
    copied: 'Copied — paste it into your AI',
    applyTitle: 'Got corrections back?',
    applyHelp: 'Paste the AI’s reply. Questions are matched by number and updated.',
    apply: 'Apply corrections',
    allCorrect: 'The AI says all answers are correct',
    applied: (ns: number[]) => `Updated ${ns.map(n => 'Q' + n).join(', ')}`,
    nothingApplied: 'No matching questions found in that reply',
  },
  import: {
    nothingTitle: "Couldn't find any questions",
    nothingHelp: 'Copy this message for your AI. It asks the AI to resend the questions in a format Mashq can read.',
    copyIssue: 'Copy issue for AI',
    issueCopied: 'Message copied — paste it into your AI',
    title: 'Title',
    statQuestions: 'questions',
    statAnswered: 'with answers',
    statProblems: (n: number) => plural(n, 'problem', 'problems'),
    stillTake: 'You can still take the test. Questions without a usable answer aren’t scored.',
    minorNotes: (n: number) => `${n} small ${plural(n, 'note', 'notes')}`,
    fixedAuto: (n: number) => `Fixed automatically (${n})`,
    alreadyHave: 'Already in your quizzes',
    continue: 'Continue',
    preview: 'Preview',
    showAnswers: 'Show answers',
    showAll: (n: number) => `Show all ${n}`,
  },
  issue(i: Issue): string {
    const p = i.p ?? {};
    switch (i.code) {
      case 'nothing':
        return p.empty ? 'Paste some questions first.' : 'No questions found. Each question needs a number (Q1. or 1.) and options (A) B) C) D)) on their own lines.';
      case 'answer-not-option':
        return `Answer is “${p.answer}” but there ${Number(p.count) === 1 ? 'is only 1 option' : `are only ${p.count} options`}.`;
      case 'answer-unreadable':
        return `Couldn’t read the answer “${p.answer}”.`;
      case 'no-text':
        return 'This question has no text.';
      case 'cut-off':
        return `The last question looks cut off (${p.count} ${plural(Number(p.count), 'option', 'options')}). The AI may have stopped mid-reply.`;
      case 'cut-off-answer':
        return 'The last question has no answer. The AI may have stopped mid-reply.';
      case 'few-options':
        return `Only ${p.count} ${plural(Number(p.count), 'option', 'options')}, so it can’t be answered.`;
      case 'no-answer':
        return 'No answer given. This question won’t be scored.';
      case 'no-answers-at-all':
        return 'No answers were found, so nothing can be scored. You can still take it as practice, or ask the AI to resend with answers.';
      case 'fewer-than-asked':
        return `Found ${p.found} of the ${p.expected} questions asked for.`;
      case 'duplicate':
        return `Same question as Q${p.of}.`;
      case 'dup-option':
        return `Two options are the same (“${p.option}”).`;
      case 'empty-option':
        return 'An option is empty.';
      default:
        return i.msg;
    }
  },
  repair(r: Repair): string {
    switch (r.code) {
      case 'answer-key':
        return 'Read answers from an answer key at the end.';
      case 'marked-answer':
        return `Q${r.n}: took the answer from the option marked as correct.`;
      case 'text-before-json':
        return 'Ignored text before the JSON.';
      case 'text-after-json':
        return 'Ignored text after the JSON.';
      case 'latex-backslashes':
        return 'Fixed single backslashes in maths (LaTeX).';
      case 'json-repaired':
        return 'Repaired broken JSON (missing commas, quotes or brackets).';
      case 'json-as-text':
        return 'The JSON couldn’t be read, so it was read as plain text.';
      case 'title-from-q1':
        return 'No title given, so the start of Q1 was used. You can rename it.';
      default:
        return r.code;
    }
  },
  start: {
    notHere: 'This quiz isn’t on this device.',
    summary: (n: number, limit: string | null) => `${n} ${plural(n, 'question', 'questions')} · ${limit ? `${limit} total` : 'no time limit'}`,
    unfinished: 'You have an unfinished attempt.',
    resumeIt: 'Resume it',
    mode: 'Mode',
    test: 'Test',
    testHelp: 'Answers shown after you submit',
    practice: 'Practice',
    practiceHelp: 'See right or wrong after each answer',
    timer: 'Timer',
    timerQuiz: (t: string) => `As set by the quiz (${t})`,
    timer60: '1 minute per question (exam pace)',
    timer30: '30 seconds per question (target pace)',
    timer90: '1.5 minutes per question',
    timerNone: 'No time limit',
    shuffle: 'Shuffle question order',
    start: 'Start',
    startNew: 'Start a new attempt',
    edit: 'Edit details',
    editTitle: 'Quiz details',
    name: 'Name',
    subject: 'Subject',
    subjectPlaceholder: 'e.g. Physics',
    topics: 'Topics',
    topicsPlaceholder: 'e.g. Vectors, Motion (comma-separated)',
    save: 'Save',
    saved: 'Saved',
    marking: 'Marking',
    markingHelp: 'Wrong answers lose marks; skipped ones score 0.',
    markingOptions: { plain: '1 mark each, no negative marking', ecat: 'ECAT-style: 4 marks each, no negative marking', quarter: '+1 right, −0.25 wrong', third: '+1 right, −⅓ wrong', minus1: '+4 right, −1 wrong', custom: 'Custom' },
    marksRight: 'Marks per right answer',
    marksWrong: 'Marks lost per wrong answer',
    questionsTitle: 'Questions',
    addTitle: 'Add more questions',
    addHelp: 'Paste the next part of a big set, or new questions. A resent copy of a question (same number, same question) replaces the old one.',
    add: 'Add to quiz',
    added: (added: number, replaced: number[]) =>
      [added ? `Added ${added} ${plural(added, 'question', 'questions')}` : '', replaced.length ? `Replaced ${replaced.map(n => 'Q' + n).join(', ')}` : ''].filter(Boolean).join(' · '),
    addNothing: 'No questions found in that paste',
    addProblems: (n: number) => ` · ${n} ${plural(n, 'problem', 'problems')}: check the preview before your test`,
  },
  take: {
    notHere: 'This attempt isn’t on this device.',
    timeLeft: 'Time left',
    timeSpent: 'Time spent',
    submit: 'Submit',
    submitCount: (a: number, t: number) => `Submit ${a}/${t}`,
    modeLine: (practice: boolean, a: number, t: number) => `${practice ? 'Practice' : 'Test'} · ${a}/${t} answered`,
    nextUnanswered: 'next unanswered',
    allAnswered: 'All questions answered',
    mark: '☆ Mark',
    marked: '★ Marked',
    markTitle: 'Mark for review',
    questionAria: (n: number) => `Question ${n}`,
    optionAria: (i: number, text: string) => `${L(i)}: ${text}`,
    notScored: 'Not scored (no usable answer in the paste).',
    correct: 'Correct',
    rightAnswer: 'Right answer',
    wrongAnswer: 'Wrong answer',
    answerIs: (i: number) => `Answer: ${L(i)}`,
    timeUp: 'Time’s up — your answers were submitted',
    unansweredTitle: (n: number) => `${n} unanswered`,
    unansweredBody: 'Unanswered questions count as skipped.',
    submitAnyway: 'Submit anyway',
    keepGoing: 'Keep going',
  },
  result: {
    notHere: 'These results aren’t on this device.',
    percentAria: (p: number) => `${p} percent`,
    meta: (practice: boolean, attempt: number, time: string, per: string | null) =>
      `${practice ? 'Practice' : 'Test'} · attempt ${attempt} · ${time}${per ? ` · ${per} per answer` : ''}`,
    correct: 'correct',
    wrong: 'wrong',
    skipped: 'skipped',
    notScored: 'not scored',
    learnTitle: 'Learn from your mistakes',
    learnHelp: (similar: boolean) =>
      `Copy your mistakes and paste them into your AI. It explains each one${similar ? ' and writes new practice questions you can paste back here' : ''}.`,
    includeSkipped: 'Include skipped questions',
    askSimilar: 'Ask for similar practice questions',
    copyMistakes: (n: number) => `Copy ${n} ${plural(n, 'mistake', 'mistakes')} for AI`,
    mistakesCopied: 'Mistakes copied — paste them into your AI',
    noMistakes: 'No mistakes to send',
    retake: 'Retake',
    newQuestions: 'New questions',
    tabAll: (n: number) => `All ${n}`,
    tabWrong: (n: number) => `Wrong ${n}`,
    tabSkipped: (n: number) => `Skipped ${n}`,
    tabMarked: (n: number) => `Marked ${n}`,
    nothingHere: 'Nothing here.',
    status: { right: 'Correct', wrong: 'Wrong', skipped: 'Skipped', ungraded: 'Not scored' },
    yourAnswer: 'your answer',
    marks: (score: number, max: number, rule: string) => `${score} / ${max} marks (${rule})`,
    markingRule: (c: number, w: number) => (w ? `+${c} right, −${+w.toFixed(2)} wrong` : `${c} each`),
    keyWrong: 'Answer key wrong?',
    keyHelp: 'Tap the right answer, or leave the question out of your score. Every attempt is re-scored.',
    notSure: 'Not sure: don’t count it',
    askAI: 'Ask AI to check',
    askCopied: 'Copied — paste it into your AI',
    cancel: 'Cancel',
    keyChanged: (i: number) => `You changed the key to ${L(i)}`,
    keyDisputed: 'You left this out of the score',
    undo: 'Undo',
    rescored: 'Score updated',
    optionGone: (text: string) => `You picked “${text}”. That option was replaced when the question was corrected, so this counts as skipped.`,
  },
  settings: {
    title: 'Settings',
    appearance: 'Appearance',
    theme: 'Theme',
    themeSystem: 'Same as device',
    themeLight: 'Light',
    themeDark: 'Dark',
    textSize: 'Text size',
    sizes: { s: 'Small', m: 'Normal', l: 'Large', xl: 'Extra large' },
    preview: 'What is $i^2$? This is how questions will look.',
    help: 'Help',
    report: 'Report a problem',
    reportHelp: 'Copies details about your browser and any recent error, so you can send them to us. Your questions and answers are not included.',
    reportCopied: 'Details copied',
    data: 'Your data',
    dataHelp: 'Everything is saved on this device only. Export, import and reset are coming soon.',
    storageSafe: 'This browser has agreed to keep your data safe.',
    storageMaybe: 'Your browser may clear saved data if the device runs low on space. Export a backup now and then.',
    version: (v: string) => `Version ${v}`,
  },
  error: {
    title: 'Something went wrong',
    body: 'Your answers are saved after every tap, so nothing is lost. Try reloading the page.',
    reload: 'Reload',
    home: 'Go home',
    report: 'Copy error details',
  },
};

export type Strings = typeof en;
