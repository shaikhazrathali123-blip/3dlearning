// Turns a small TeX-like notation into MathML, which browsers draw natively. Knows \frac{}{}, \sqrt{}, _, ^, {} and "words".
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const TOKEN = /V\u0307|,\s+|[cL]\*|\\frac|\\sqrt|"[^"]*"|\d+(?:,\d{3})*(?:\.\d+)?|\s+|sin|cos|tan|ln|exp|[\s\S]/gu;
export function parse(src) {
  const t = src.match(TOKEN).filter((x) => x.trim()); let i = 0;
  const group = () => { if (t[i] !== '{') return atom(); i++; const r = row('}'); if (t[i] !== '}') throw new Error('Unclosed { in ' + src); i++; return r; };
  const atom = () => {
    const x = t[i++];
    if (x === undefined || x === '}') throw new Error('Unexpected end in ' + src);
    if (x === '\\frac') return `<mfrac>${group()}${group()}</mfrac>`;
    if (x === '\\sqrt') return `<msqrt>${group()}</msqrt>`;
    if (x === '{') { i--; return group(); }
    if (x === '(' || x === '[') { const end = x === '(' ? ')' : ']', r = row(end); if (t[i++] !== end) throw new Error(`Unclosed ${x} in ${src}`); return `<mrow><mo>${x}</mo>${r}<mo>${end}</mo></mrow>`; } // its own row, so brackets grow only as tall as what they hold
    if (x === 'V\u0307') return '<mover accent="true"><mi>V</mi><mo>\u02d9</mo></mover>';
    if (/^[cL]\*$/.test(x)) return `<msup><mi>${x[0]}</mi><mo>*</mo></msup>`;
    if (/^,\s/.test(x)) return '<mo>,</mo><mspace width=".7em"/>';
    if (x[0] === '"') return `<mtext>${esc(x.slice(1, -1)).replace(/^ | $/g, '&nbsp;')}</mtext>${/,"$/.test(x) ? '<mspace width=".7em"/>' : ''}`;
    if (/^\d/.test(x)) return `<mn>${x}</mn>`;
    if (/^(sin|cos|tan|ln|exp)$/.test(x)) return `<mi>${x}</mi><mspace width=".15em"/>`;
    if (/\p{L}/u.test(x)) return `<mi>${x}</mi>`;
    return `<mo>${esc(x === '-' ? '−' : x === '*' ? '·' : x)}</mo>`;
  };
  const row = (end) => { // reads up to `end`
    let out = '';
    while (i < t.length && t[i] !== end) {
      let a = atom(), sub = null, sup = null;
      while (t[i] === '_' || t[i] === '^') { if (t[i++] === '_') sub = group(); else sup = group(); }
      out += sub && sup ? `<msubsup><mrow>${a}</mrow>${sub}${sup}</msubsup>` : sub ? `<msub><mrow>${a}</mrow>${sub}</msub>` : sup ? `<msup><mrow>${a}</mrow>${sup}</msup>` : a;
    }
    return `<mrow>${out}</mrow>`;
  };
  const r = row(null); if (i < t.length) throw new Error('Unexpected } in ' + src); return r;
}
export const math = (src) => `<math display="block">${parse(src)}</math>`;
/** Number to n significant figures, without scientific notation. */
export const sig = (x, n = 3) => { if (!Number.isFinite(x)) return '–'; if (x === 0) return '0'; const d = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x)))); const r = Math.abs(x) >= 10 ** n ? Math.round(x / 10 ** (Math.floor(Math.log10(Math.abs(x))) - n + 1)) * 10 ** (Math.floor(Math.log10(Math.abs(x))) - n + 1) : x; return r.toLocaleString('en-US', { maximumFractionDigits: Math.min(d, 6), minimumFractionDigits: 0 }); };
