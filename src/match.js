import { compile } from './nfa.js';

const inSet = (n, ch) => { const hit = n.ranges.some(([lo, hi]) => ch >= lo && ch <= hi); return n.neg ? !hit : hit; };

// Pike VM: simulates every NFA thread in lock step, O(text * states), so there is no catastrophic backtracking.
// Leftmost match; thread priority gives greedy quantifiers. trace(pos, liveThreads) is optional.
export function exec(prog, text, from = 0, trace = null) {
  const { states } = prog; const nslots = (prog.groups + 1) * 2;
  const add = (list, seen, pc, pos, caps) => {
    if (seen.has(pc)) return; seen.add(pc);
    const s = states[pc];
    switch (s.t) {
      case 'jmp': add(list, seen, s.next, pos, caps); return;
      case 'split': add(list, seen, s.a, pos, caps); add(list, seen, s.b, pos, caps); return;
      case 'save': { const c = caps.slice(); c[s.slot] = pos; add(list, seen, s.next, pos, c); return; }
      case 'bol': if (pos === 0) add(list, seen, s.next, pos, caps); return;
      case 'eol': if (pos === text.length) add(list, seen, s.next, pos, caps); return;
      default: list.push({ pc, caps });
    }
  };
  for (let start = from; start <= text.length; start++) {
    let clist = []; let matched = null;
    const init = new Array(nslots).fill(-1); init[0] = start;
    add(clist, new Set(), prog.start, start, init);
    for (let pos = start; clist.length; pos++) {
      if (trace) trace(pos, clist.length);
      const nlist = []; const seen = new Set();
      for (const th of clist) {
        const s = states[th.pc];
        if (s.t === 'match') { matched = th.caps.slice(); matched[1] = pos; break; }
        if (pos >= text.length) continue;
        const ch = text[pos];
        const ok = s.t === 'char' ? ch === s.c : s.t === 'any' ? ch !== '\n' : inSet(s, ch);
        if (ok) add(nlist, seen, s.next, pos + 1, th.caps);
      }
      clist = nlist;
    }
    if (matched) return matched;
  }
  return null;
}

export class Regex {
  constructor(src) { this.prog = compile(src); this.source = src; }
  get stateCount() { return this.prog.states.length; }
  test(text) { return exec(this.prog, text) !== null; }
  match(text, from = 0) {
    const c = exec(this.prog, text, from); if (!c) return null;
    const groups = []; for (let g = 1; g <= this.prog.groups; g++) groups.push(c[2 * g] >= 0 && c[2 * g + 1] >= 0 ? text.slice(c[2 * g], c[2 * g + 1]) : null);
    return { index: c[0], end: c[1], text: text.slice(c[0], c[1]), groups };
  }
  matchAll(text) {
    const out = []; let from = 0;
    while (from <= text.length) { const m = this.match(text, from); if (!m) break; out.push(m); from = m.end > m.index ? m.end : m.end + 1; }
    return out;
  }
  fullMatch(text) { return new Regex('^(?:' + this.source + ')$').match(text); }
}
