// Regex syntax -> AST. Supports: literals, ., [..] [^..] with ranges, \d \w \s \D \W \S, escapes,
// groups (..) and (?:..), alternation |, quantifiers * + ? {n} {n,} {n,m} (and lazy '?' suffix is rejected), ^ and $.
export class RegexError extends Error {
  constructor(message, pos) { super(`${message} at position ${pos}`); this.pos = pos; }
}

const CLASS_ESC = {
  d: [['0', '9']], w: [['a', 'z'], ['A', 'Z'], ['0', '9'], ['_', '_']], s: [[' ', ' '], ['\t', '\t'], ['\n', '\n'], ['\r', '\r']],
};

export function parse(src) {
  let i = 0, groups = 0;
  const peek = () => src[i];
  const more = () => i < src.length;

  function alt() {
    const branches = [seq()];
    while (peek() === '|') { i++; branches.push(seq()); }
    return branches.length === 1 ? branches[0] : { t: 'alt', branches };
  }
  function seq() {
    const items = [];
    while (more() && peek() !== '|' && peek() !== ')') items.push(quant());
    return { t: 'seq', items };
  }
  function quant() {
    let atom_ = atom();
    for (;;) {
      const c = peek(); let min, max;
      if (c === '*') { min = 0; max = Infinity; i++; }
      else if (c === '+') { min = 1; max = Infinity; i++; }
      else if (c === '?') { min = 0; max = 1; i++; }
      else if (c === '{' && /^\{\d+(,\d*)?\}/.test(src.slice(i))) {
        const m = /^\{(\d+)(?:(,)(\d*))?\}/.exec(src.slice(i)); i += m[0].length;
        min = +m[1]; max = m[2] ? (m[3] === '' ? Infinity : +m[3]) : min;
        if (max < min) throw new RegexError('bad repeat range', i);
        if (min > 100 || (max !== Infinity && max > 100)) throw new RegexError('repeat count too large (max 100)', i);
      } else return atom_;
      if (atom_.t === 'bol' || atom_.t === 'eol') throw new RegexError('nothing to repeat', i);
      if (peek() === '?' || peek() === '+') throw new RegexError('lazy and possessive quantifiers are not supported', i);
      atom_ = { t: 'rep', min, max, node: atom_ };
    }
  }
  function atom() {
    const c = src[i++];
    switch (c) {
      case '(': {
        let capture = true;
        if (src.startsWith('?:', i)) { capture = false; i += 2; } else if (peek() === '?') throw new RegexError('unsupported group syntax', i);
        const idx = capture ? ++groups : 0; const node = alt();
        if (peek() !== ')') throw new RegexError('missing )', i); i++;
        return { t: 'group', node, idx: capture ? idx : null };
      }
      case ')': throw new RegexError('unmatched )', i - 1);
      case '[': return charClass();
      case '.': return { t: 'any' };
      case '^': return { t: 'bol' };
      case '$': return { t: 'eol' };
      case '*': case '+': case '?': throw new RegexError('nothing to repeat', i - 1);
      case '\\': return escape();
      default: return { t: 'char', c };
    }
  }
  function escape() {
    if (!more()) throw new RegexError('trailing backslash', i);
    const e = src[i++];
    if (/[dws]/.test(e)) return { t: 'set', ranges: CLASS_ESC[e], neg: false };
    if (/[DWS]/.test(e)) return { t: 'set', ranges: CLASS_ESC[e.toLowerCase()], neg: true };
    if (/[1-9]/.test(e)) throw new RegexError('backreferences are not supported (they cannot be matched in linear time)', i - 1);
    return { t: 'char', c: { n: '\n', t: '\t', r: '\r' }[e] ?? e };
  }
  function charClass() {
    let neg = false; const ranges = [];
    if (peek() === '^') { neg = true; i++; }
    let first = true;
    while (more() && (peek() !== ']' || first)) {
      first = false;
      let lo = src[i++];
      if (lo === '\\') {
        const e = src[i++];
        if (/[dws]/.test(e)) { ranges.push(...CLASS_ESC[e]); continue; }
        lo = { n: '\n', t: '\t', r: '\r' }[e] ?? e;
      }
      if (peek() === '-' && src[i + 1] !== ']' && i + 1 < src.length) {
        i++; let hi = src[i++]; if (hi === '\\') { hi = src[i++]; hi = { n: '\n', t: '\t', r: '\r' }[hi] ?? hi; }
        if (hi < lo) throw new RegexError('bad range in class', i);
        ranges.push([lo, hi]);
      } else ranges.push([lo, lo]);
    }
    if (peek() !== ']') throw new RegexError('missing ]', i); i++;
    return { t: 'set', ranges, neg };
  }

  const ast = alt();
  if (more()) throw new RegexError('unmatched )', i);
  return { ast, groups };
}
