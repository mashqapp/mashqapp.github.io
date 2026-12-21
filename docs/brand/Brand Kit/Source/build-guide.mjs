// Builds "Mashq Brand Guide.pdf". Run: node build-guide.mjs   (needs Edge, and General Sans + Vazirmatn installed)
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url)), kit = join(here, '..'), repo = join(here, '../../../..');
const { chromium } = createRequire(join(repo, 'package.json'))('@playwright/test');
const font = (pkg, file) => pathToFileURL(join(repo, 'node_modules/@fontsource', pkg, 'files', file)).href;
const DIR = { Logo: 'Full Logo', Icon: 'Icon', Tagline: 'With Tagline', Stacked: 'Stacked' };
const logo = (kind, tone, style = '') => `<img alt="" src="../Logo/${DIR[kind]}/Mashq ${kind} ${tone}.svg" style="${style}">`;
let n = 0;
const page = (title, body, cls = '') => { n++; return `<section class="p ${cls}">${title ? `<h1>${title}</h1>` : ''}${body}${cls.includes('bare') ? '' : `<footer><span>Mashq brand guide</span><span>${n}</span></footer>`}</section>`; };
const table = (head, rows) => `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const chip = (hex, name, rgb, cmyk, use, dark) => `<div class="chip" style="background:${hex};color:${dark ? '#0c1612' : '#fff'}"><b>${name}</b><div>${use}</div><dl><dt>HEX</dt><dd>${hex}</dd><dt>RGB</dt><dd>${rgb}</dd><dt>CMYK</dt><dd>${cmyk}</dd></dl></div>`;
const sw = (l, d, name, use) => `<div class="sw"><i style="background:${l}"></i><i style="background:${d}"></i><b>${name}</b><code>${l}<br>${d}</code><span>${use}</span></div>`;

const pages = [
page('', `${logo('Logo', 'White', 'width:190mm;margin-left:-10.3mm')}<p class="tag">Roz ki mashq, pakki tayyari</p><p class="foot">Brand guide<br>Version 1, December 2026</p>`, 'cover bare'),

page('About Mashq', `<div class="two"><div><p class="lead">Mashq turns questions from any AI into a proper timed test, free, on your own phone.</p>
<p>It is for students in Pakistan preparing for entry tests, mostly on Android phones, often on mobile data, often at night. They paste questions, take a timed test and see what went wrong.</p>
<p>The question is always the loudest thing on the page. The brand stays quiet around it.</p></div>
<div><div class="urdu big">مشق</div><p><b>Mashq means practice.</b> It is also the sheet a calligrapher practises letters on.</p></div></div>
<div class="three low"><div><h3>The name</h3><p>One capital: Mashq. Not MASHQ, mashq or MashQ. The <i>a</i> is short, like the <i>u</i> in “cup”. In Urdu text, use <span class="urdu in">مشق</span> only.</p></div>
<div><h3>The tagline</h3><p><b>Roz ki mashq, pakki tayyari</b><br>Daily practice, solid preparation. Always in Roman Urdu, one capital, no full stop.</p></div>
<div><h3>Words that guide us</h3><p>Hand-marked, focused, honest, warm, local.</p></div></div>`),

page('The logo', `<div class="hero">${logo('Logo', 'Light', 'width:180mm')}</div>
<div class="three low"><div><h3>The tick</h3><p>A thick pen tick that swells as it rises, in a tile with soft corners. It is the mark on a right answer.</p></div>
<div><h3>Mash</h3><p>General Sans Bold with a capital M. Plain and sturdy, as heavy as the tick.</p></div>
<div><h3>The ق</h3><p>The Urdu letter qaf in Vazirmatn Black, in place of the q. It is the one part with its own colour.</p></div></div>
<p class="note">In plain text the name is always “Mashq”: page titles, links, app stores and screen readers. The ق belongs to the logo only.</p>`),

page('Four arrangements', `<div class="grid22">
<figure><div>${logo('Logo', 'Light', 'height:27mm')}</div><figcaption><b>Full logo.</b> The first choice. Headers, documents, videos.</figcaption></figure>
<figure><div>${logo('Icon', 'Light', 'height:24mm')}</div><figcaption><b>Icon.</b> Small or square spaces where the name is already close by.</figcaption></figure>
<figure><div>${logo('Tagline', 'Light', 'height:36mm')}</div><figcaption><b>With tagline.</b> Posters and first introductions, with room to read it.</figcaption></figure>
<figure><div>${logo('Stacked', 'Light', 'height:42mm')}</div><figcaption><b>Stacked.</b> Square or tall spaces where the name is needed.</figcaption></figure></div>`),

page('Which version on which background', `<div class="grid4">
${[['#ffffff', 'Light', 'White and page colour', 'Light version', 1], ['#0c1612', 'Dark', 'Dark page', 'Dark version', 0], ['#0f3d2f', 'White', 'Bottle green', 'White version', 0], ['#16805a', 'White', 'Emerald', 'White version', 0], ['#4fc98a', 'Black', 'Mint and other light colours', 'Black version', 1], ['#ffffff', 'Black', 'One-colour print, stamps', 'Black version', 1]].map(([bg, t, a, b, e]) => `<figure><div class="${bg == '#ffffff' ? 'edge' : ''}" style="background:${bg}">${logo('Logo', t, 'width:66mm')}</div><figcaption><b>${a}</b><br>${b}</figcaption></figure>`).join('')}</div>
<p class="note">In the black and white versions the tick is cut out, so the background shows through it. On a photo, use the white version on a calm, dark area. Avoid mid-grey: every version fades on it.</p>`),

page('Space and size', `<div class="two wide"><div><svg viewBox="0 -14 809.29 292" style="width:100%">
<rect x=".5" y=".5" width="808.3" height="263" fill="#eff8f3" stroke="#16805a" stroke-dasharray="5 4"/><rect x="44" y="44" width="721.3" height="176" fill="#fff"/>
<image href="../Logo/Full Logo/Mashq Logo Light.svg" width="809.29" height="264"/>
<g stroke="#b3261e" stroke-width="1"><path d="M232 76H790M232 188H790"/></g>
<g font-family="Andika" font-size="15" fill="#4c675c" text-anchor="middle"><text x="22" y="137">¼</text><text x="787" y="137">¼</text><text x="404" y="28">¼ tile</text><text x="404" y="248">¼ tile</text></g></svg>
<p>Keep a space of <b>a quarter of the tile</b> clear on every side. The SVG and PNG files already include it, except the icon files, which are cut to the tile.</p>
<p>The dots of the ق reach the top of the M. Its bowl hangs below the line and ends level with the tile. Never crop it.</p></div>
<div>${table(['Smallest size', 'Screen', 'Print'], [['Icon', '16 px', '5 mm'], ['Full logo', '24 px high', '7 mm high'], ['Stacked', '56 px high', '16 mm high'], ['With tagline', '64 px high', '18 mm high']])}
<p class="small">Heights are measured on the artwork, without the clear space.</p>
<div class="sizes">${logo('Icon', 'Light', 'height:16px')}${logo('Icon', 'Light', 'height:24px')}${logo('Icon', 'Light', 'height:48px')}</div><div class="sizes">${logo('Logo', 'Light', 'height:36px;margin-left:-6px')}</div><p class="small">Icon at 16, 24 and 48 px. Full logo at 24 px.</p></div></div>`),

page('Please don’t', `<div class="grid4 donts">${[
['Stretch or squash it', logo('Logo', 'Light', 'width:46mm;transform:scale(1.15,.55)')],
['Tilt it', logo('Logo', 'Light', 'width:58mm;transform:rotate(-12deg)')],
['Change the colours', `<span style="filter:hue-rotate(110deg) saturate(2.6) brightness(1.5)">${logo('Logo', 'Light', 'width:62mm')}</span>`],
['Add shadows or effects', logo('Logo', 'Light', 'width:62mm;filter:drop-shadow(1.4mm 1.6mm 1mm rgba(0,0,0,.5))')],
['Put it on mid-grey or a weak background', logo('Logo', 'Light', 'width:62mm'), '#7b8782'],
['Retype it in another font', `<span style="display:flex;gap:3mm;align-items:center">${logo('Icon', 'Light', 'height:10mm')}<span style="font:700 8.5mm Georgia;white-space:nowrap">Mashق</span></span>`],
['Crop any part, above all the ق', `<span style="display:block;height:12.4mm;width:56mm;overflow:hidden">${logo('Logo', 'Light', 'width:56mm;margin-top:-1mm')}</span>`],
['Swap the order or move parts', `<span style="display:flex;gap:3mm;align-items:center"><span style="font:700 9mm General Sans;white-space:nowrap">Mash<span style="font-family:Vazirmatn;font-weight:900;color:#16805a">ق</span></span>${logo('Icon', 'Light', 'height:11mm')}</span>`],
].map(([c, x, bg]) => `<figure><div class="edge" style="background:${bg || '#fff'}">${x}</div><figcaption><b class="bad">✗</b> ${c}</figcaption></figure>`).join('')}</div>`),

page('Main colours', `<p class="lead narrow">Each colour is a pen with one job. Bottle green is what the student writes. Emerald is for things to press, and for the ق.</p>
<div class="chips">${chip('#0f3d2f', 'Bottle', '15 61 47', '99 48 84 65', 'Text, tile, “Mash”')}${chip('#16805a', 'Emerald', '22 128 90', '87 25 77 11', 'Buttons, links, the ق')}${chip('#4fc98a', 'Mint', '79 201 138', '65 0 61 0', 'Emerald’s place in dark mode', 1)}</div>
<div class="chips small3">${chip('#eaf4ef', 'Soft white', '234 244 239', '10 1 9 0', 'Text and tile in dark mode', 1)}${chip('#0c1612', 'Night', '12 22 18', '91 79 62 98', 'Dark page')}<div class="chip edge" style="background:#f6faf8;color:#0f3d2f"><b>Paper</b><div>Light page. Cards are plain white.</div><dl><dt>HEX</dt><dd>#f6faf8</dd><dt>RGB</dt><dd>246 250 248</dd><dt>CMYK</dt><dd>4 2 4 0</dd></dl></div></div>
<p class="note">CMYK values are close matches for coated paper (FOGRA39). Bright greens look duller in print, so ask the printer for a proof first.</p>`),

page('Marking colours', `<div class="two wide"><div><p>These are the marker’s pens. Use them for marking and warnings only, never as decoration, and never without a tick, a cross or a word beside them. Some students can’t tell red from green.</p>
<div class="sws">${sw('#14703f', '#72d79b', 'Right', 'Right answers only')}${sw('#b3261e', '#f4938b', 'Wrong', 'Wrong answers, deleting')}${sw('#835400', '#f2c14e', 'Warning', 'Warnings, marked for later')}${sw('#4c675c', '#a2b9ae', 'Quiet text', 'Less important text')}</div><p class="small">First colour for light backgrounds, second for dark.</p></div>
<div><h3>Can it be read?</h3>${table(['Text on background', 'Contrast'], [['Bottle on white', '12.1'], ['White on emerald', '4.9'], ['Emerald on white', '4.9'], ['Soft white on Night', '16.4'], ['Mint on Night', '8.8']])}<p class="small">Text needs 4.5 or more. Never put white text on mint.</p>
<div class="ans"><p class="ok"><b>✓ C</b> 5<span>Right answer</span></p><p class="no"><b>✗ D</b> 7<span>Your answer</span></p></div></div></div>`),

page('Type', `<div class="types">
<div><div class="spec gs">Practise. Check. Repeat.</div><h3>General Sans Bold</h3><p>The logo, and headlines on posters, posts and documents. Short lines only.</p></div>
<div><div class="spec an">If z = 3 + 4i, what is&nbsp;|z|?</div><h3>Andika Regular and Bold</h3><p>All reading text and every question. Made for learners: I, l and 1 look different.</p></div>
<div><div class="spec urdu">روز کی مشق، پکی تیاری</div><h3>Noto Nastaliq Urdu</h3><p>All Urdu text. Give it about twice the line height of English, and never add letter spacing.</p></div></div>
<div class="two low2"><div>${table(['Use', 'Font', 'A4 page', 'Phone screen'], [['Headline', 'General Sans Bold', '28 to 40 pt', '30 to 40 px'], ['Small heading', 'General Sans Bold', '13 to 16 pt', '19 to 23 px'], ['Text', 'Andika', '10 to 12 pt', '16 px'], ['Notes', 'Andika', '8 to 9 pt', '13 to 14 px']])}</div>
<div><p><b>Vazirmatn Black</b> is for the ق in the logo and nothing else.</p><p><b>In the app</b>, headings are set in Alegreya Sans ExtraBold for now.</p><p class="small">Andika, Noto Nastaliq Urdu, Alegreya Sans and Vazirmatn are free under the SIL Open Font License. General Sans is free from Fontshare under its own licence: check that licence before sharing the font files.</p></div></div>`),

page('Voice', `<p class="lead narrow">Like a senior who already passed the test: plain, kind and straight to the point.</p>
${table(['Say this', 'Not that'], [['3 of 8 right. Copy your mistakes for AI.', 'Oops! Better luck next time!'], ['No answer given. This question won’t be scored.', 'Error: null answer key'], ['Paste your questions first.', 'Invalid input.'], ['A timed test from your own questions, free.', 'Guaranteed marks! The No. 1 app for entry tests!']])}
<div class="three low2"><div><h3>Always</h3><p>Say what happened, then what to do next. Use short, everyday words. Use “aap” in Urdu and Roman Urdu.</p></div><div><h3>Never</h3><p>Shame a low score, a missed day or a skipped question. Promise results. Use “tu” or “tum”.</p></div><div><h3>Other people’s names</h3><p>Write “ECAT-style” or “NUST NET-style”. No university logos, and no hint that they approve of Mashq.</p></div></div>
<p class="note">Local comes from the Urdu letter, the Roman Urdu line and knowing the exams. Not from flags, crescents or truck art.</p>`),

page('In use', `<div class="use">
<div class="phone"><div class="bar">${logo('Logo', 'Light', 'height:11mm;margin-left:-1.8mm')}</div><div class="card"><b>Paste your AI’s questions</b><p>Copy the MCQs from any AI and paste them here.</p><span class="btn">Read questions</span></div><div class="card"><b>Your quizzes</b><p>Complex numbers<br>last 6/8</p></div></div>
<div class="mid"><div class="tab"><span>${logo('Icon', 'Light', 'height:4.4mm')} Mashq</span></div><div class="post"><small>Question of the day</small><b>If z = 3 + 4i, what is&nbsp;|z|?</b><p>A) 3 &nbsp; B) 4 &nbsp; C) 5 &nbsp; D) 7</p>${logo('Logo', 'White', 'width:36mm;margin-left:-2mm')}</div></div>
<div class="poster"><b>Paste. Practise. Pass it on.</b><p>Turn questions from any AI into a timed test. Free, on your own phone.</p>${logo('Tagline', 'Light', 'width:66mm;margin-left:-3.6mm')}<small>mashqapp.github.io</small></div></div>
<p class="note">Examples of the look, not finished templates. One logo on each piece, plenty of plain space, and the question as the loudest thing.</p>`),

page('The files', `<div class="two wide"><div>${table(['Folder', 'What’s inside'], [['Logo', '<b>Mashq Logo Master.ai</b>: all 16 versions with live text, for editing<br><b>Mashq Logo Outlined.eps</b>: the same with text as shapes, for printers'], ['Logo / Full Logo', 'Light, Dark, Black, White'], ['Logo / Icon', 'Light, Dark, Black, White'], ['Logo / With Tagline', 'Light, Dark, Black, White'], ['Logo / Stacked', 'Light, Dark, Black, White'], ['Source', 'The script that builds this guide']])}</div>
<div><h3>Which file type?</h3><p><b>SVG</b> for websites and design apps. Sharp at any size.</p><p><b>PNG</b> for Word, WhatsApp, video and social media. The background is see-through.</p><p><b>EPS</b> for print shops.</p><p><b>AI</b> to change something. Install General Sans and Vazirmatn first.</p></div></div>`),
];

const css = `
@font-face{font-family:'General Sans';font-weight:700;src:local('General Sans Bold'),local('GeneralSans-Bold')}
@font-face{font-family:Vazirmatn;font-weight:900;src:local('Vazirmatn Black'),local('Vazirmatn-Black')}
@font-face{font-family:Andika;src:url('${font('andika', 'andika-latin-400-normal.woff2')}')}
@font-face{font-family:Andika;font-weight:700;src:url('${font('andika', 'andika-latin-700-normal.woff2')}')}
@font-face{font-family:Nastaliq;src:url('${font('noto-nastaliq-urdu', 'noto-nastaliq-urdu-arabic-400-normal.woff2')}')}
@page{size:297mm 210mm;margin:0}*{box-sizing:border-box}body{margin:0;font:11pt/1.5 Andika,Vazirmatn;color:#0f3d2f;-webkit-print-color-adjust:exact}
.p{width:297mm;height:210mm;padding:17mm 20mm 20mm;position:relative;overflow:hidden;break-after:page;background:#fff}.p:last-child{break-after:auto}
h1{font:700 30pt/1.1 'General Sans',Vazirmatn;margin:0 0 10mm;letter-spacing:-.01em}h3{font:700 13pt/1.25 'General Sans',Vazirmatn;margin:0 0 1.5mm}p{margin:0 0 3mm}
footer{position:absolute;left:20mm;right:20mm;bottom:9mm;display:flex;justify-content:space-between;font-size:8.5pt;color:#4c675c}
.cover{background:#0f3d2f;color:#fff;padding:52mm 30mm}.cover .tag{font:700 21pt 'General Sans';margin:3mm 0 0}.cover .foot{position:absolute;left:30mm;bottom:20mm;margin:0}
.lead{font:700 17pt/1.35 'General Sans',Vazirmatn}.narrow{max-width:205mm;margin-bottom:7mm}.two{display:grid;grid-template-columns:1fr 1fr;gap:16mm}.wide{grid-template-columns:1.35fr 1fr}.three{display:grid;grid-template-columns:repeat(3,1fr);gap:11mm}
.low{margin-top:12mm}.low2{margin-top:8mm}.urdu{font-family:Nastaliq;direction:rtl}.big{font-size:62pt;line-height:2.1;text-align:left;margin:-16mm 0 1mm}.in{font-size:10pt;line-height:1}
.note{position:absolute;left:20mm;right:20mm;bottom:17mm;margin:0;color:#4c675c;font-size:10pt;max-width:225mm}.small{font-size:9pt;color:#4c675c;margin-top:2mm}
.hero{background:#eff8f3;border-radius:3mm;display:grid;place-items:center;height:78mm}.hero+.low{margin-top:9mm}
figure{margin:0}figure>div{display:grid;place-items:center;border-radius:3mm;overflow:hidden}figcaption{margin-top:2mm;font-size:10pt;line-height:1.4}
.grid22{display:grid;grid-template-columns:1fr 1fr;gap:6mm 10mm}.grid22 figure>div{background:#eff8f3;height:56mm}
.grid4{display:grid;grid-template-columns:repeat(3,1fr);gap:7mm 9mm}.grid4 figure>div{height:43mm}.edge{border:.3mm solid #d3e1da}
.donts{grid-template-columns:repeat(4,1fr);gap:9mm 6mm}.donts figure>div{height:48mm}.donts figure>div>*{max-width:58mm}.donts img{max-width:56mm}.bad{color:#b3261e}
table{border-collapse:collapse;width:100%;font-size:10.5pt}th{text-align:left;font:700 10pt 'General Sans';padding:0 4mm 2mm 0;border-bottom:.5mm solid #0f3d2f}td{padding:2.2mm 4mm 2.2mm 0;border-bottom:.25mm solid #d3e1da;vertical-align:top}
.sizes{display:flex;gap:7mm;align-items:end;margin-top:5mm}
.chips{display:grid;grid-template-columns:1.6fr 1.2fr 1fr;gap:5mm;margin-bottom:5mm}.chip{border-radius:3mm;padding:5mm;min-height:53mm;display:flex;flex-direction:column;font-size:10pt}.chip b{font:700 15pt 'General Sans'}.chip dl{margin:auto 0 0;display:grid;grid-template-columns:14mm 1fr;font-size:9.5pt}.chip dd{margin:0}.small3{grid-template-columns:repeat(3,1fr)}.small3 .chip{min-height:38mm}
.sws{display:grid;gap:4mm;margin-top:6mm}.sw{display:grid;grid-template-columns:16mm 16mm 27mm 22mm 1fr;align-items:center;gap:3mm}.sw i{height:16mm;border-radius:2mm}.sw code{font:9pt/1.5 Consolas}.sw span{font-size:10pt}
.ans{margin-top:7mm}.ans p{border-radius:2mm;padding:2.6mm 4mm;display:flex;gap:5mm;margin:0 0 2mm}.ans span{margin-left:auto;font-size:9pt}.ok{background:#dcf2e4;color:#14703f}.no{background:#fbe5e3;color:#b3261e}
.types{display:grid;grid-template-columns:repeat(3,1fr);gap:9mm}.spec{height:42mm;display:flex;align-items:center;border-bottom:.5mm solid #0f3d2f;margin-bottom:4mm;font-size:23pt;line-height:1.25}.gs{font-family:'General Sans';font-weight:700}.spec.urdu{font-size:21pt;line-height:2}
.use{display:grid;grid-template-columns:62mm 84mm 1fr;gap:11mm;height:128mm;align-items:start}.phone{border:1.6mm solid #0c1612;border-radius:7mm;height:126mm;padding:6mm 4mm;background:#f6faf8;font-size:8.5pt}.phone .bar{margin-bottom:2mm}.card{background:#fff;border:.3mm solid #d3e1da;border-radius:2.4mm;padding:3.5mm;margin-bottom:3mm}.card b{font:700 10.5pt 'General Sans'}.card p{margin:1mm 0 2.5mm;line-height:1.4}.btn{display:block;background:#16805a;color:#fff;text-align:center;border-radius:1.6mm;padding:2mm;font-weight:700}
.tab{background:#d3e1da;border-radius:2.4mm;padding:2.2mm 2.2mm 0;margin-bottom:7mm}.tab span{display:inline-flex;gap:2mm;align-items:center;background:#fff;padding:2mm 9mm 2mm 3mm;border-radius:1.8mm 1.8mm 0 0;font-size:9pt}
.post{background:#0f3d2f;color:#fff;width:84mm;height:84mm;padding:8mm;display:flex;flex-direction:column}.post b{font:700 20pt/1.2 'General Sans';margin:3mm 0 4mm}.post img{margin-top:auto;margin-bottom:-2mm}.post small{color:#4fc98a;font-size:10pt}
.poster{border:.3mm solid #d3e1da;height:126mm;width:89mm;padding:9mm;display:flex;flex-direction:column;background:#fff}.poster b{font:700 25pt/1.12 'General Sans';margin-bottom:5mm}.poster img{margin-top:auto}.poster small{font-size:10pt;margin-top:1mm}`;

const tmp = join(here, '.guide.html');
writeFileSync(tmp, `<!doctype html><html lang="en"><meta charset="utf-8"><title>Mashq brand guide</title><style>${css}</style><body>${pages.join('')}</body></html>`);
const b = await chromium.launch({ channel: 'msedge' });
try {
  const p = await b.newPage({ viewport: { width: 1123, height: 794 } });
  await p.goto(pathToFileURL(tmp).href); await p.evaluate(() => document.fonts.ready);
  const bad = await p.evaluate(() => {
    const out = [...document.images].filter(i => !i.naturalWidth).map(i => 'missing ' + i.src);
    document.querySelectorAll('.p').forEach((s, i) => { const r = s.getBoundingClientRect(), f = s.querySelector('footer'), note = s.querySelector('.note'), lim = (note || f)?.getBoundingClientRect().top ?? r.bottom;
      s.querySelectorAll('*').forEach(e => { if (e.closest('footer,.note,.donts,.cover')) return; const q = e.getBoundingClientRect(); if (q.bottom > lim + 1 || q.right > r.right - 40) out.push(`page ${i + 1}: ${e.tagName}.${e.className} past the edge by ${Math.round(Math.max(q.bottom - lim, q.right - r.right + 75))}`); }); });
    return [...document.fonts].filter(x => x.status != 'loaded').map(x => 'font ' + x.family + ' ' + x.weight + ' ' + x.status).concat(out); });
  console.log(bad.length ? bad.join('\n') : 'layout ok');
  await p.pdf({ path: join(kit, 'Mashq Brand Guide.pdf'), preferCSSPageSize: true, printBackground: true });
  if (process.argv[2]) { const s = await p.$$('.p'); for (let i = 0; i < s.length; i++) await s[i].screenshot({ path: join(process.argv[2], `g${String(i + 1).padStart(2, '0')}.png`) }); }
} finally { await b.close(); unlinkSync(tmp); }
console.log(n + ' pages');
