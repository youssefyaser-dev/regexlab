import test from 'node:test';
import assert from 'node:assert/strict';
import { Regex } from '../src/match.js';
import { RegexError } from '../src/parser.js';

const m = (re, s) => new Regex(re).match(s);
const t = (re, s) => new Regex(re).test(s);

test('literals, dot and anchors', () => {
  assert.equal(m('abc', 'xxabcxx').index, 2);
  assert.equal(m('a.c', 'abc').text, 'abc');
  assert.equal(t('a.c', 'a\nc'), false);
  assert.equal(t('^abc$', 'abc'), true); assert.equal(t('^abc$', 'abcd'), false); assert.equal(t('^b', 'ab'), false);
});

test('quantifiers are greedy', () => {
  assert.equal(m('a*', 'aaab').text, 'aaa');
  assert.equal(m('a+b', 'xaaab').text, 'aaab');
  assert.equal(m('colou?r', 'color colour').text, 'color');
  assert.equal(m('<.*>', '<a><b>').text, '<a><b>');
});

test('bounded repeats', () => {
  assert.equal(m('a{3}', 'aaaaa').text, 'aaa');
  assert.equal(m('a{2,4}', 'aaaaa').text, 'aaaa');
  assert.equal(m('a{2,}', 'aaaaa').text, 'aaaaa');
  assert.equal(t('^a{2,3}$', 'a'), false); assert.equal(t('^a{2,3}$', 'aaaa'), false); assert.equal(t('^a{2,3}$', 'aaa'), true);
  assert.equal(t('^(ab){2}$', 'abab'), true);
  assert.equal(t('^x{0}y$', 'y'), true);
});

test('classes and escapes', () => {
  assert.equal(m('[a-c]+', 'xxabcabcxx').text, 'abcabc');
  assert.equal(m('[^0-9]+', '123abc456').text, 'abc');
  assert.equal(m('\\d+', 'ab 2026 cd').text, '2026');
  assert.equal(m('\\w+@\\w+\\.com', 'mail bob@site.com now').text, 'bob@site.com');
  assert.equal(m('\\S+', '  hey you').text, 'hey');
  assert.equal(m('[\\d.]+', 'v 3.14.1!').text, '3.14.1');
  assert.equal(t('^a\\.b$', 'a.b'), true); assert.equal(t('^a\\.b$', 'axb'), false);
});

test('alternation and groups with captures', () => {
  assert.equal(m('cat|dog', 'hotdog').text, 'dog');
  assert.deepEqual(m('(\\d+)-(\\d+)', 'range 10-25').groups, ['10', '25']);
  assert.deepEqual(m('(?:ab)+(c)', 'ababc').groups, ['c']);
  assert.deepEqual(m('(a)|(b)', 'b').groups, [null, 'b']);
  assert.equal(m('gr(a|e)y', 'grey').groups[0], 'e');
});

test('empty matches and matchAll', () => {
  assert.deepEqual(new Regex('\\d+').matchAll('a1b22c333').map((x) => x.text), ['1', '22', '333']);
  assert.equal(new Regex('x*').matchAll('ab').length, 3);
  assert.equal(t('', 'abc'), true);
});

test('fullMatch', () => {
  const r = new Regex('[a-z]+\\d*');
  assert.ok(r.fullMatch('abc123')); assert.equal(r.fullMatch('abc123!'), null);
});

test('no catastrophic backtracking', () => {
  const r = new Regex('^(a+)+$'); const s = 'a'.repeat(5000) + 'b';
  const t0 = Date.now(); assert.equal(r.test(s), false); assert.ok(Date.now() - t0 < 5000);
  assert.equal(new Regex('(x+x+)+y').test('x'.repeat(2000)), false);
});

test('syntax errors are reported with positions', () => {
  for (const bad of ['(ab', 'ab)', '*a', '[abc', 'a{3,1}', '\\1', '(?=x)', 'a+?', 'a{500}']) {
    assert.throws(() => new Regex(bad), RegexError, bad);
  }
  assert.throws(() => new Regex('(ab'), /position/);
});

test('agrees with the built-in engine on safe patterns', () => {
  const cases = [['a(b|c)*d', 'xxabcbcd'], ['[a-f0-9]{4}', 'zz-9fa1-'], ['^\\w+\\s\\w+$', 'hello world'], ['(foo|foobar)baz', 'foobarbaz'], ['\\d{2,3}x?', 'a1234']];
  for (const [re, s] of cases) {
    const a = new Regex(re).match(s), b = new RegExp(re).exec(s);
    assert.equal(a?.text ?? null, b?.[0] ?? null, re); assert.equal(a?.index ?? -1, b?.index ?? -1, re);
  }
});
