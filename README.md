# Regexlab

A regular expression engine built from scratch, plus a live tester that shows matches, capture groups and what the engine is doing at every step.

![Dates](docs/screenshots/dates.png)

## How it works
1. `src/parser.js` turns the pattern into a syntax tree and reports errors with a position.
2. `src/nfa.js` compiles the tree to a Thompson NFA.
3. `src/match.js` runs it with a Pike VM: every possible path advances together, one character at a time.

Because paths never backtrack, matching takes time proportional to `text length x pattern size`. Patterns like `^(a+)+$` that freeze many engines finish instantly here.

## Supported syntax
Literals, `.`, classes `[a-z] [^0-9]`, `\d \w \s \D \W \S`, escapes, groups `( )` and `(?: )`, alternation `|`, quantifiers `* + ? {n} {n,} {n,m}` (greedy), anchors `^ $`.
Not supported on purpose: backreferences (they cannot be matched in linear time), lookaround and lazy quantifiers. Using them gives a clear error.

## API
```js
import { Regex } from './src/match.js';
const re = new Regex('(\\d{4})-(\\d{2})');
re.match('on 2026-11 ok');   // { index: 3, end: 10, text: '2026-11', groups: ['2026', '11'] }
re.matchAll(text);  re.test(text);  re.fullMatch(text);
```

## Run and test
```
npm start      # http://localhost:8700
npm test
```
Tests compare results with the built-in engine on safe patterns, check bounded repeats, captures, empty matches, syntax errors and run the worst-case pattern on 5,000 characters.

![Worst case](docs/screenshots/worst-case-dark.png)
