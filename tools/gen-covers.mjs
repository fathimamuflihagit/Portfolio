// Poster-style project covers in the site palette, each with a hook headline and
// a small chart. Optional: you only need this to make new covers.
// Run: npm install sharp, install Plus Jakarta Sans on your computer, then
// node tools/gen-covers.mjs. Each cover's alt text is in data/projects.json (cover_alt).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = require('sharp');

const OUT = new URL('../assets/img/projects/', import.meta.url).pathname;
// Wine and champagne palette. The old colour names are kept as roles so each
// cover's drawing code still reads the same: plum = bordo, peony = champagne,
// lemon = champagne, sky = caramel, olive = caramel, rose = warm caramel, blue = caramel.
const P = {
  sky: '#E8B57E', thunder: '#7A6A66', peony: '#F2D3B3', plum: '#6C151E', linen: '#F5E9DC', olive: '#D9A06A', lemon: '#F2D3B3',
  deepThunder: '#2A0A0E', deepOlive: '#2A0A0E', rose: '#E9A15B', blue: '#E8B57E', cream: '#FFF6EC', ink: '#1A1412',
};
// Every project has its own gradient from the wine family (deep enough for light text):
// wine, deep bordo, coffee, copper, caramel and bronze.
const GRADS = {
  'rocky-mountain-bikes-power-bi': ['#4a0e15', '#9e2a35'],
  'retailco-aws-analytics-architecture': ['#1a0a0c', '#5a1018'],
  'corner-cup-store-performance': ['#2e0a0e', '#7a3a1e'],
  'ai-credit-risk-monitoring-project-plan': ['#140608', '#6c151e'],
  'freshmart-predictive-analytics': ['#3a1a14', '#9a5f28'],
  'retail-sales-dashboard': ['#6c151e', '#2a0a0e'],
  'customer-churn-analysis': ['#1a0a0c', '#4a2a2c'],
  'marketing-campaign-roi': ['#5a1018', '#a4492c'],
  'stock-portfolio-tracker': ['#2b1714', '#7d5a3a'],
  'ttc-bus-delays': ['#2a060a', '#6c151e'],
  'hr-attrition-analytics': ['#3a0a10', '#7a1f2b'],
  'delivery-performance': ['#3a1a10', '#a0662e'],
  'ecommerce-database-design': ['#241614', '#5a4632'],
  'aws-data-pipeline': ['#140608', '#8e2430'],
};
// Each cover keeps its own accent (from its old background) on one shared midnight base.
const ACCENT = { '#2B3590': '#6C7CFF', '#0B1020': '#22D3C5', '#E6E9F2': '#A78BFA', '#22D3C5': '#22D3C5', '#A5AEFF': '#A5AEFF', '#FFB547': '#FFB547', '#A78BFA': '#A78BFA' };

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const W = 1200, H = 675;

function frame(spec, visual, id) {
  const [g1, g2] = GRADS[id] || ['#4a0e15', '#2a0a0e'];
  const accent = '#F2D3B3';
  const bg = 'url(#bgGrad)', ink = '#FFF6EC', sub = 'rgba(255,246,236,0.84)', chip = '#F2D3B3', chipInk = g1, glow = '#F2D3B3';
  const { kicker, lines, note } = spec;
  const size = spec.size || (lines.some((l) => l.length > 15) ? 72 : 84);
  const lh = size * 1.04;
  const top = 250 - ((lines.length - 2) * lh) / 2;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  s += `<defs><radialGradient id="g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${glow}" stop-opacity="0.55"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>`;
  s += `<linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g1}"/><stop offset="1" stop-color="${g2}"/></linearGradient>`;
  s += `<radialGradient id="shade" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#000000" stop-opacity="0.35"/><stop offset="1" stop-color="#000000" stop-opacity="0"/></radialGradient></defs>`;
  s += `<rect width="${W}" height="${H}" fill="${bg}"/>`;
  s += `<circle cx="980" cy="60" r="520" fill="url(#g)" opacity="0.28"/>`;
  s += `<circle cx="60" cy="760" r="520" fill="url(#shade)" opacity="0.9"/>`;
  // glass panel behind the chart
  s += `<rect x="690" y="70" width="470" height="540" rx="28" fill="#140608" fill-opacity="0.22" stroke="#F2D3B3" stroke-opacity="0.24"/>`;
  // accent line under the headline area
  s += `<rect x="70" y="${H - 40}" width="120" height="5" rx="2.5" fill="${accent}"/>`;
  // dotted plotting grid on the right
  let dots = '';
  for (let x = 700; x <= 1160; x += 40) for (let y = 80; y <= 600; y += 40) dots += `<circle cx="${x}" cy="${y}" r="1.6"/>`;
  s += `<g fill="${ink}" fill-opacity="0.12">${dots}</g>`;
  // kicker pill
  const kw = kicker.length * 13.2 + 44;
  s += `<rect x="70" y="70" width="${kw}" height="46" rx="23" fill="${chip}"/>`;
  s += `<text x="${70 + kw / 2}" y="101" text-anchor="middle" font-family="Plus Jakarta Sans" font-weight="700" font-size="22" fill="${chipInk}">${esc(kicker)}</text>`;
  // headline
  lines.forEach((line, i) => {
    s += `<text x="66" y="${top + i * lh}" font-family="Plus Jakarta Sans" font-weight="800" font-size="${size}" letter-spacing="-2.5" fill="${ink}">${esc(line)}</text>`;
  });
  // note
  if (note) s += `<text x="70" y="${Math.min(612, top + (lines.length - 1) * lh + 72)}" font-family="Plus Jakarta Sans" font-weight="500" font-size="27" fill="${sub}">${esc(note)}</text>`;
  s += visual;
  s += `</svg>`;
  return s;
}

const T = (x, y, txt, { size = 24, weight = 700, fill = P.ink, anchor = 'start' } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Plus Jakarta Sans" font-weight="${weight}" font-size="${size}" fill="${fill}">${esc(txt)}</text>`;

const covers = [
  {
    id: 'freshmart-predictive-analytics',
    alt: 'Cover: 14% to 18%, and it is not luck. Two bars compare loyalty sign-up rates for the old and new checkout, beside a rising revenue trend line.',
    spec: { bg: P.deepThunder, ink: '#FFFFFF', sub: P.sky, chip: P.lemon, chipInk: P.plum, glow: P.rose, kicker: 'Excel \u00b7 Python \u00b7 R', lines: ['14% \u2192 18%.', 'And it\u2019s', 'not luck.'], size: 84, note: 'Forecasts and an A/B test for a grocer' },
    visual: (() => {
      let v = '';
      // revenue trend in the background
      const ys = [324.6,322.6,331.6,342.2,348.1,359,366.5,364.7,369.6,368.8,387.6,408.5,380,378.2,385.8,391.6,407.2,414.4,422.3,420.4,426.5,422.5,444.3,472.1];
      const X = (i) => 720 + (i / 23) * 410, Y = (val) => 300 - (val - 320) * 1.15;
      v += `<path d="${ys.map((val, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(val).toFixed(1)}`).join('')}" fill="none" stroke="${P.sky}" stroke-width="4" stroke-linejoin="round" opacity="0.85"/>`;
      v += `<path d="M${X(0)} ${Y(325.3)} L${X(26 * 23 / 23)} ${Y(462)}" stroke="${P.lemon}" stroke-width="3" stroke-dasharray="10 8" opacity="0.9"/>`;
      // A/B bars
      v += `<rect x="790" y="${560 - 14 * 14}" width="120" height="${14 * 14}" rx="12" fill="${P.sky}" fill-opacity="0.55"/>`;
      v += `<rect x="970" y="${560 - 18 * 14}" width="120" height="${18 * 14}" rx="12" fill="${P.peony}"/>`;
      v += T(850, 395, '14%', { size: 30, weight: 800, anchor: 'middle', fill: '#FFFFFF' });
      v += T(1030, 340, '18%', { size: 30, weight: 800, anchor: 'middle', fill: P.plum });
      v += T(850, 598, 'Old checkout', { size: 19, anchor: 'middle', fill: P.sky });
      v += T(1030, 598, 'New checkout', { size: 19, anchor: 'middle', fill: P.peony });
      v += `<rect x="985" y="250" width="92" height="34" rx="17" fill="${P.lemon}"/>` + T(1031, 274, 'p = 0.0075', { size: 16, anchor: 'middle', fill: P.plum });
      return v;
    })(),
  },
  {
    id: 'rocky-mountain-bikes-power-bi',
    alt: 'Cover: 73% of sales, 8% of profit. Two bars compare resellers’ share of sales with their share of profit.',
    spec: { bg: P.plum, ink: '#FFFFFF', sub: P.peony, chip: P.lemon, chipInk: P.plum, glow: P.rose, kicker: 'Power BI case study', lines: ['73% of sales.', '8% of profit.'], note: 'Where a bike company’s money really goes' },
    visual: (() => {
      let v = '';
      // two tall bars
      v += `<rect x="790" y="150" width="120" height="400" rx="14" fill="#FFFFFF" fill-opacity="0.12"/>`;
      v += `<rect x="790" y="${550 - 400 * 0.734}" width="120" height="${400 * 0.734}" rx="14" fill="${P.peony}"/>`;
      v += `<rect x="970" y="150" width="120" height="400" rx="14" fill="#FFFFFF" fill-opacity="0.12"/>`;
      v += `<rect x="970" y="${550 - 400 * 0.076}" width="120" height="${400 * 0.076}" rx="10" fill="${P.lemon}"/>`;
      v += T(850, 590, 'Sales', { size: 24, anchor: 'middle', fill: '#FFFFFF' });
      v += T(1030, 590, 'Profit', { size: 24, anchor: 'middle', fill: '#FFFFFF' });
      v += T(850, 245, '73%', { size: 36, weight: 800, anchor: 'middle', fill: '#2A0A0E' });
      v += T(1030, 505, '8%', { size: 36, weight: 800, anchor: 'middle', fill: '#FFFFFF' });
      return v;
    })(),
  },
  {
    id: 'retailco-aws-analytics-architecture',
    alt: 'Cover: 550 GB of sales data for CA$349 a month. A data pipeline from 50 stores to a dashboard, with a budget gauge.',
    spec: { bg: P.deepThunder, ink: '#FFFFFF', sub: P.sky, chip: P.lemon, chipInk: P.plum, glow: P.blue, kicker: 'AWS architecture', lines: ['550 GB of sales', 'for CA$349', 'a month'], size: 70, note: 'A serverless design, 30% under budget' },
    visual: (() => {
      let v = '';
      const xs = [760, 860, 960, 1060];
      v += `<path d="M720 330H1110" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="4" stroke-dasharray="10 10"/>`;
      const labels = ['S3', 'Glue', 'Athena', 'Dash'];
      xs.forEach((x, i) => {
        v += `<circle cx="${x}" cy="330" r="40" fill="${P.deepThunder}" stroke="${i === 3 ? P.lemon : P.sky}" stroke-width="5"/>`;
        v += T(x, 338, labels[i], { size: i === 2 ? 17 : 20, anchor: 'middle', fill: '#FFFFFF' });
      });
      // 50 store dots
      for (let r = 0; r < 5; r++) for (let c = 0; c < 10; c++) v += `<circle cx="${740 + c * 38}" cy="${130 + r * 22}" r="6" fill="${P.peony}" fill-opacity="${0.45 + ((r + c) % 4) * 0.15}"/>`;
      // budget gauge
      v += `<rect x="740" y="480" width="360" height="26" rx="13" fill="#FFFFFF" fill-opacity="0.15"/><rect x="740" y="480" width="${360 * 0.7}" height="26" rx="13" fill="${P.lemon}"/>`;
      v += T(740, 545, 'CA$349', { size: 24, fill: P.lemon });
      v += T(1100, 545, 'budget CA$500', { size: 20, weight: 600, anchor: 'end', fill: P.sky });
      return v;
    })(),
  },
  {
    id: 'corner-cup-store-performance',
    alt: 'Cover: Why do some coffee shops earn 4 times more? A scatter plot of shops with a rising trend line.',
    spec: { bg: P.linen, ink: P.plum, sub: P.thunder, chip: P.plum, chipInk: '#FFFFFF', glow: P.peony, kicker: 'Excel · Python · R', lines: ['Why do some', 'shops earn', '4× more?'], size: 82, note: '12 coffee shops, one clear answer' },
    visual: (() => {
      let v = `<rect x="730" y="120" width="400" height="430" rx="22" fill="#FFFFFF" fill-opacity="0.75"/>`;
      v += `<path d="M770 510H1100M770 510V160" stroke="${P.thunder}" stroke-opacity="0.4" stroke-width="3"/>`;
      v += `<path d="M780 480L1090 190" stroke="${P.plum}" stroke-width="4" stroke-dasharray="12 9"/>`;
      const pts = [[800, 470, 0], [830, 455, 0], [860, 440, 0], [880, 430, 0], [905, 405, 0], [930, 410, 0], [960, 360, 1], [985, 330, 1], [1010, 300, 1], [1040, 280, 1], [1060, 240, 1], [1080, 300, 1]];
      pts.forEach(([x, y, u]) => (v += `<circle cx="${x}" cy="${y}" r="13" fill="${u ? P.olive : P.rose}" stroke="#FFFFFF" stroke-width="3"/>`));
      v += T(1100, 545, 'Revenue →', { size: 18, weight: 600, anchor: 'end', fill: P.thunder });
      return v;
    })(),
  },
  {
    id: 'ai-credit-risk-monitoring-project-plan',
    alt: 'Cover: A CA$2M plan to spot risky loans before they go bad. A risk line rising past an alert threshold.',
    spec: { bg: P.deepOlive, ink: '#FFFFFF', sub: P.lemon, chip: P.peony, chipInk: P.plum, glow: P.lemon, kicker: 'Project management', lines: ['Spot risky loans', 'before they', 'go bad'], size: 76, note: 'A 52-week, CA$2M plan, start to finish' },
    visual: (() => {
      let v = `<path d="M720 260H1130" stroke="${P.peony}" stroke-width="3" stroke-dasharray="12 10"/>`;
      v += T(720, 240, 'Alert threshold', { size: 19, weight: 600, fill: P.peony });
      v += `<path d="M720 470 C780 460 810 440 850 450 S920 420 960 380 S1030 300 1060 230 L1110 170" fill="none" stroke="${P.lemon}" stroke-width="6" stroke-linecap="round"/>`;
      v += `<circle cx="1047" cy="260" r="16" fill="${P.rose}" stroke="#FFFFFF" stroke-width="4"/>`;
      v += `<g transform="translate(1000 360)" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linejoin="round"><path d="M0 70V40a40 40 0 0 1 80 0v30l12 12H-12z"/><path d="M28 96a12 12 0 0 0 24 0"/></g>`;
      return v;
    })(),
  },
  {
    id: 'retail-sales-dashboard',
    alt: 'Cover: Your Monday KPIs, in one screen. Dashboard tiles with a bar chart.',
    spec: { bg: P.sky, ink: P.ink, sub: P.deepThunder, chip: P.deepThunder, chipInk: '#FFFFFF', glow: '#FFFFFF', kicker: 'SQL · Power BI · In progress', lines: ['Your Monday', 'KPIs, in', 'one screen'], size: 80, note: 'From raw orders to a regional dashboard' },
    visual: (() => {
      let v = `<rect x="720" y="110" width="420" height="460" rx="22" fill="#FFFFFF" fill-opacity="0.85"/>`;
      [['$2.3M', 'Sales'], ['12.5%', 'Margin'], ['+8%', 'YoY']].forEach(([a, b], i) => {
        v += `<rect x="${745 + i * 132}" y="135" width="118" height="90" rx="12" fill="${P.linen}"/>`;
        v += `<rect x="${760 + i * 132}" y="158" width="${60 + i * 12}" height="20" rx="6" fill="${[P.plum, P.blue, P.deepOlive][i]}"/>`;
        v += T(760 + i * 132, 208, b, { size: 17, weight: 600, fill: P.thunder });
      });
      [180, 250, 150, 300, 220, 270, 330].forEach((h, i) => (v += `<rect x="${750 + i * 54}" y="${540 - h}" width="38" height="${h}" rx="7" fill="${i === 6 ? P.rose : P.blue}"/>`));
      return v;
    })(),
  },
  {
    id: 'customer-churn-analysis',
    alt: 'Cover: Who is about to leave? A grid of customer icons, some fading away.',
    spec: { bg: P.peony, ink: P.plum, sub: P.plum, chip: P.plum, chipInk: '#FFFFFF', glow: '#FFFFFF', kicker: 'Python · R · In progress', lines: ['Who’s about', 'to leave?'], note: 'Finding the customers at risk of churning' },
    visual: (() => {
      let v = '';
      for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
        const x = 760 + c * 64, y = 150 + r * 86;
        const gone = (r * 6 + c) % 7 === 3 || (r * 6 + c) % 11 === 5;
        const op = gone ? 0.25 : 1;
        const col = gone ? '#FFFFFF' : P.blue;
        v += `<g opacity="${op}"><circle cx="${x}" cy="${y}" r="14" fill="${col}"/><path d="M${x - 22} ${y + 44}a22 22 0 0 1 44 0z" fill="${col}"/></g>`;
      }
      return v;
    })(),
  },
  {
    id: 'marketing-campaign-roi',
    alt: 'Cover: Did the ad really work? Two bars compare a test group and a control group.',
    spec: { bg: P.lemon, ink: P.plum, sub: P.deepThunder, chip: P.plum, chipInk: '#FFFFFF', glow: '#FFFFFF', kicker: 'A/B testing · Coming soon', lines: ['Did the ad', 'really work?'], note: 'Real lift, or just noise?' },
    visual: (() => {
      let v = '';
      v += `<rect x="790" y="250" width="130" height="300" rx="14" fill="${P.thunder}"/>`;
      v += `<rect x="970" y="180" width="130" height="370" rx="14" fill="${P.rose}"/>`;
      v += T(1035, 150, '?', { size: 54, weight: 800, anchor: 'middle', fill: '#FFFFFF' });
      v += T(855, 595, 'Control', { size: 22, anchor: 'middle', fill: '#EAD8C4' });
      v += T(1035, 595, 'With ad', { size: 22, anchor: 'middle', fill: '#EAD8C4' });
      return v;
    })(),
  },
  {
    id: 'stock-portfolio-tracker',
    alt: 'Cover: Return vs risk in one view. A rising portfolio line with a shaded risk band.',
    spec: { bg: P.deepThunder, ink: '#FFFFFF', sub: P.sky, chip: P.peony, chipInk: P.plum, glow: P.olive, kicker: 'Finance model · Coming soon', lines: ['Return vs risk,', 'in one view'], size: 76, note: 'What-if scenarios for a small portfolio' },
    visual: (() => {
      let v = `<path d="M720 470 L790 430 L850 450 L910 380 L970 400 L1030 310 L1090 330 L1130 250 L1130 330 L1090 400 L1030 380 L970 470 L910 450 L850 510 L790 490 L720 520Z" fill="${P.sky}" fill-opacity="0.25"/>`;
      v += `<path d="M720 495 L790 460 L850 480 L910 415 L970 435 L1030 345 L1090 365 L1130 290" fill="none" stroke="${P.lemon}" stroke-width="6" stroke-linejoin="round"/>`;
      v += `<circle cx="1130" cy="290" r="12" fill="${P.lemon}"/>`;
      return v;
    })(),
  },
  {
    id: 'ttc-bus-delays',
    alt: 'Cover: When are Toronto buses late? A heatmap of delays by hour and day.',
    spec: { bg: P.plum, ink: '#FFFFFF', sub: P.peony, chip: P.lemon, chipInk: P.plum, glow: P.rose, kicker: 'Toronto open data · Coming soon', lines: ['When are', 'Toronto buses', 'late?'], size: 80, note: 'Delays by hour, day and route' },
    visual: (() => {
      let v = '';
      const shades = [0.12, 0.25, 0.45, 0.7, 1];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 8; c++) {
        const peak = (c === 2 || c === 6) && r < 5 ? 4 : (c === 3 || c === 5) && r < 5 ? 3 : (r + c) % 3;
        v += `<rect x="${740 + c * 50}" y="${150 + r * 54}" width="44" height="48" rx="8" fill="${peak >= 3 ? P.peony : P.sky}" fill-opacity="${shades[peak]}"/>`;
      }
      v += T(740, 560, '6 am', { size: 18, weight: 600, fill: P.peony });
      v += T(1130, 560, '8 pm', { size: 18, weight: 600, anchor: 'end', fill: P.peony });
      return v;
    })(),
  },
  {
    id: 'hr-attrition-analytics',
    alt: 'Cover: Who is leaving, and why? Bars of attrition by team with one team highlighted.',
    spec: { bg: P.linen, ink: P.plum, sub: P.thunder, chip: P.thunder, chipInk: '#FFFFFF', glow: P.lemon, kicker: 'HR analytics · Coming soon', lines: ['Who’s leaving,', 'and why?'], note: 'Attrition by team, tenure and pay' },
    visual: (() => {
      let v = '';
      [['Sales', 0.82], ['Support', 0.55], ['Ops', 0.4], ['Tech', 0.3], ['Finance', 0.22]].forEach(([n, w], i) => {
        v += T(730, 200 + i * 80, n, { size: 21, weight: 600, fill: '#EAD8C4' });
        v += `<rect x="850" y="${176 + i * 80}" width="270" height="34" rx="17" fill="#FFFFFF" fill-opacity="0.7"/>`;
        v += `<rect x="850" y="${176 + i * 80}" width="${270 * w}" height="34" rx="17" fill="${i === 0 ? P.rose : P.thunder}"/>`;
      });
      return v;
    })(),
  },
  {
    id: 'delivery-performance',
    alt: 'Cover: Where do deliveries get stuck? A route with on-time stops and delayed stops.',
    spec: { bg: P.olive, ink: '#FFFFFF', sub: P.linen, chip: P.plum, chipInk: '#FFFFFF', glow: P.lemon, kicker: 'Supply chain · Coming soon', lines: ['Where do', 'deliveries', 'get stuck?'], size: 80, note: 'On-time rates and delay hot spots' },
    visual: (() => {
      let v = `<path d="M740 520 C820 520 820 420 900 420 S980 320 1060 320 S1120 200 1120 160" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-dasharray="2 16" stroke-linecap="round"/>`;
      [[740, 520, 0], [900, 420, 0], [985, 360, 1], [1060, 320, 0], [1120, 160, 1]].forEach(([x, y, late]) => {
        v += `<circle cx="${x}" cy="${y}" r="${late ? 22 : 15}" fill="${late ? P.plum : P.lemon}" stroke="#FFFFFF" stroke-width="4"/>`;
        if (late) v += T(x, y + 7, '!', { size: 22, weight: 800, anchor: 'middle', fill: '#FFFFFF' });
      });
      return v;
    })(),
  },
  {
    id: 'ecommerce-database-design',
    alt: 'Cover: 10 business questions, 1 clean database. Linked database tables.',
    spec: { bg: P.sky, ink: P.ink, sub: P.deepThunder, chip: P.plum, chipInk: '#FFFFFF', glow: '#FFFFFF', kicker: 'MySQL · In progress', lines: ['10 questions.', '1 clean', 'database.'], size: 80, note: 'A normalized e-commerce schema' },
    visual: (() => {
      let v = '';
      const tbl = (x, y, name, rows, col) => {
        let t = `<rect x="${x}" y="${y}" width="170" height="${50 + rows * 30}" rx="12" fill="#FFFFFF"/>`;
        t += `<rect x="${x}" y="${y}" width="170" height="42" rx="12" fill="${col}"/><rect x="${x}" y="${y + 30}" width="170" height="12" fill="${col}"/>`;
        t += T(x + 16, y + 29, name, { size: 20, fill: '#FFFFFF' });
        for (let i = 0; i < rows; i++) t += `<rect x="${x + 16}" y="${y + 56 + i * 30}" width="${90 + (i * 23) % 50}" height="12" rx="6" fill="${P.linen}"/>`;
        return t;
      };
      v += `<path d="M900 200H950M1035 300V350M900 420H950" stroke="${P.deepThunder}" stroke-width="4"/>`;
      v += tbl(730, 140, 'customers', 4, P.plum);
      v += tbl(950, 140, 'orders', 4, P.blue);
      v += tbl(730, 360, 'products', 4, P.deepThunder);
      v += tbl(950, 360, 'order_items', 4, P.rose);
      return v;
    })(),
  },
  {
    id: 'aws-data-pipeline',
    alt: 'Cover: From raw files to a dashboard, end to end. A pipeline of four stages.',
    spec: { bg: P.peony, ink: P.plum, sub: P.plum, chip: P.deepThunder, chipInk: '#FFFFFF', glow: '#FFFFFF', kicker: 'AWS · Power BI · Coming soon', lines: ['Raw files to', 'dashboard,', 'end to end'], size: 78, note: 'A small cloud pipeline, built for real' },
    visual: (() => {
      let v = '';
      const steps = ['Files', 'S3', 'Athena', 'Power BI'];
      steps.forEach((n, i) => {
        const y = 140 + i * 110;
        v += `<rect x="790" y="${y}" width="300" height="80" rx="16" fill="${i === 3 ? P.plum : '#FFFFFF'}"/>`;
        v += T(940, y + 50, n, { size: 26, anchor: 'middle', fill: i === 3 ? '#FFFFFF' : P.plum });
        if (i < 3) v += `<path d="M940 ${y + 84}v22M930 ${y + 96}l10 10 10-10" stroke="${P.plum}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      });
      return v;
    })(),
  },
];

for (const c of covers) {
  const svg = frame(c.spec, c.visual, c.id);
  await sharp(Buffer.from(svg)).webp({ quality: 86, effort: 6 }).toFile(`${OUT}${c.id}.webp`);
}
console.log('done', covers.length);
