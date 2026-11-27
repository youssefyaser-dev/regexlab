import { parse } from './parser.js';

// Thompson construction. States: char/any/set consume one char; split has two exits;
// save records a group boundary; bol/eol are zero-width assertions; match ends.
export function compile(src) {
  const { ast, groups } = parse(src);
  const states = [];
  const add = (s) => { states.push(s); return states.length - 1; };
  // build returns { start, outs } where outs are [stateIndex, key] holes to patch.
  const patch = (holes, to) => holes.forEach(([s, k]) => { states[s][k] = to; });

  function build(n) {
    switch (n.t) {
      case 'char': case 'any': case 'set': { const s = add({ ...n, next: -1 }); return { start: s, outs: [[s, 'next']] }; }
      case 'bol': case 'eol': { const s = add({ t: n.t, next: -1 }); return { start: s, outs: [[s, 'next']] }; }
      case 'seq': {
        if (!n.items.length) { const s = add({ t: 'jmp', next: -1 }); return { start: s, outs: [[s, 'next']] }; }
        let frag = build(n.items[0]);
        for (let k = 1; k < n.items.length; k++) { const f = build(n.items[k]); patch(frag.outs, f.start); frag = { start: frag.start, outs: f.outs }; }
        return frag;
      }
      case 'alt': {
        const frags = n.branches.map(build); let cur = frags[frags.length - 1];
        for (let k = frags.length - 2; k >= 0; k--) { const s = add({ t: 'split', a: frags[k].start, b: cur.start }); cur = { start: s, outs: [...frags[k].outs, ...cur.outs] }; }
        return cur;
      }
      case 'group': {
        if (n.idx === null) return build(n.node);
        const open = add({ t: 'save', slot: n.idx * 2, next: -1 }); const f = build(n.node);
        const close = add({ t: 'save', slot: n.idx * 2 + 1, next: -1 }); states[open].next = f.start; patch(f.outs, close);
        return { start: open, outs: [[close, 'next']] };
      }
      case 'rep': return repeat(n);
    }
    throw new Error('unknown node ' + n.t);
  }
  function repeat({ min, max, node }) {
    let start = -1, outs = [];
    const skips = [];
    const chain = (f) => { if (start === -1) start = f.start; else patch(outs, f.start); outs = f.outs; };
    for (let k = 0; k < min; k++) chain(build(node));
    if (max === Infinity) {
      const f = build(node); const sp = add({ t: 'split', a: f.start, b: -1 });
      patch(f.outs, sp); chain({ start: sp, outs: [] }); skips.push([sp, 'b']);
    } else {
      for (let k = min; k < max; k++) {
        const f = build(node); const sp = add({ t: 'split', a: f.start, b: -1 });
        chain({ start: sp, outs: f.outs }); skips.push([sp, 'b']);
      }
    }
    if (start === -1) { const j = add({ t: 'jmp', next: -1 }); return { start: j, outs: [[j, 'next']] }; }
    return { start, outs: [...outs, ...skips] };
  }

  const frag = build(ast);
  const m = add({ t: 'match' }); patch(frag.outs, m);
  return { states, start: frag.start, groups, source: src };
}
