// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {solve} from './match.mjs';

const units = skus => skus.map((sku, i) => ({id: 'E' + (i + 1), sku}));
const labels = masks => masks.map((mask, i) => ({id: 'O' + (i + 1), mask}));
const match = (skus, masks) => solve(units(skus), labels(masks));

test('a damaged label can be forced by the rest of the batch', () => {
  const result = match(['001', '002', '012'], ['00?', '001', '0?2']);
  assert.deepEqual(result, {
    status: 'unique',
    rows: [
      {id: 'O1', candidates: ['E1', 'E2'], possible: ['E2']},
      {id: 'O2', candidates: ['E1'], possible: ['E1']},
      {id: 'O3', candidates: ['E2', 'E3'], possible: ['E3']}
    ],
    assignment: {O1: 'E2', O2: 'E1', O3: 'E3'},
    alternative: null, witness: null
  });
});

test('identical SKUs remain distinct units, while a different row is forced', () => {
  const result = match(['X-1', 'X-1', 'X_1'], ['X-1', 'X-1', 'X?1']);
  assert.equal(result.status, 'ambiguous');
  assert.deepEqual(result.rows.map(r => r.possible), [['E1', 'E2'], ['E1', 'E2'], ['E3']]);
  assert.equal(result.assignment.O3, 'E3');
  assert.equal(result.alternative.O3, 'E3');
  assert.notDeepEqual(result.assignment, result.alternative);
});

test('no partial assignment when two observations compete for the same unit', () => {
  const r = match(['A', 'B', 'C'], ['A', 'A', '?']);
  assert.equal(r.status, 'impossible');
  assert.deepEqual(r.witness, {observed: ['O1', 'O2'], expected: ['E1']});
  assert.ok(r.rows.every(row => !row.possible.length));
  assert.equal(r.assignment, null);
  assert.equal(r.alternative, null);
});

test('length, leading zeros and one-character wildcard matter', () => {
  for (const mask of ['7', '?', '07', '0?07']) {
    const r = match(['007'], [mask]);
    assert.equal(r.status, 'impossible');
    assert.deepEqual(r.witness, {observed: ['O1'], expected: []});
  }
  assert.equal(match(['007'], ['?07']).status, 'unique');
  assert.equal(match(['Z_0-'], ['?_??']).status, 'unique');
});

test('unequal counts in either direction leave only local candidates', () => {
  for (const r of [match(['A'], ['A', '?']), match(['A', 'B'], ['?'])]) {
    assert.equal(r.status, 'count');
    assert.ok(r.rows.every(row => row.candidates.length && !row.possible.length));
    assert.equal(r.assignment, null);
    assert.equal(r.alternative, null);
    assert.equal(r.witness, null);
  }
});

test('adversarial keys and shared names across lists are ordinary data', () => {
  const ids = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', '000', '0'];
  const expected = ids.map((id, i) => Object.freeze({id, sku: String(i)}));
  const observed = ids.map((id, i) => Object.freeze({id, mask: String(i)}));
  const result = solve(Object.freeze(expected), Object.freeze(observed));
  assert.equal(result.status, 'unique');
  assert.deepEqual(JSON.parse(JSON.stringify(result.assignment)), Object.fromEntries(ids.map(k => [k, k])));
});

test('reject malformed input, invalid ranges and duplicate IDs', () => {
  const e = units(['01']);
  const o = labels(['0?']);
  for (const bad of [null, undefined, {}, 'X', [], new Array(2), [null], [1], [{}], new Array(501)]) {
    assert.throws(() => solve(bad, o), Error);
    assert.throws(() => solve(e, bad), Error);
  }
  for (const id of [null, '', ' \t', {}, 1]) {
    assert.throws(() => solve([{id, sku: 'A'}], o), Error);
    assert.throws(() => solve(e, [{id, mask: 'A'}]), Error);
  }
  assert.throws(() => solve([...e, ...e], o), /repeats/);
  assert.throws(() => solve(e, [...o, ...o]), /repeats/);
  for (const bad of ['x', '1\n', 'A B', 'Ａ', '*', '', 'X'.repeat(65), 0, null, ['A']]) {
    assert.throws(() => match([bad], ['?']), Error);
    assert.throws(() => match(['A'], [bad]), Error);
  }
  assert.throws(() => match(['?'], ['?']), Error);
});

test('500 rows of maximum length, fully connected', () => {
  const r = match(Array(500).fill('9'.repeat(64)), Array(500).fill('?'.repeat(64)));
  assert.equal(r.status, 'ambiguous');
  assert.ok(r.rows.every(row => row.possible.length === 500));
  for (const pairing of [r.assignment, r.alternative]) {
    assert.equal(new Set(Object.values(pairing)).size, 500);
  }
});

test('every 3 by 3 bipartite graph agrees with a brute-force permutation oracle', () => {
  // Each SKU has one 1. A mask can independently accept or reject each SKU.
  const skus = ['100', '010', '001'];
  const permutations = [[0,1,2], [0,2,1], [1,0,2], [1,2,0], [2,0,1], [2,1,0]];
  const ids = ['E1', 'E2', 'E3'];
  for (let bits = 0; bits < 512; bits++) {
    const edge = (i, j) => Boolean(bits & (1 << (3 * i + j)));
    const masks = skus.map((_, i) => ids.map((_, j) => edge(i, j) ? '?' : '0').join(''));
    const solutions = permutations.filter(p => p.every((j, i) => edge(i, j)));
    const result = match(skus, masks);
    assert.equal(result.status, !solutions.length ? 'impossible' : solutions.length === 1 ? 'unique' : 'ambiguous');
    assert.equal(result.rows.length, 3);
    result.rows.forEach((row, i) => {
      assert.deepEqual(row.candidates, ids.filter((_, j) => edge(i, j)));
      assert.deepEqual(row.possible, ids.filter((_, j) => solutions.some(p => p[i] === j)));
    });
    if (!solutions.length) {
      const {observed, expected} = result.witness;
      const neighbors = ids.filter((_, j) => observed.some(id => edge(Number(id.slice(1)) - 1, j)));
      assert.deepEqual(expected, neighbors);
      assert.ok(new Set(observed).size > expected.length);
      assert.equal(result.assignment, null);
    } else {
      assert.equal(result.witness, null);
      assert.ok(solutions.some(p => p.every((j, i) => result.assignment['O' + (i + 1)] === ids[j])));
    }
    if (solutions.length > 1) {
      assert.notDeepEqual(result.assignment, result.alternative);
      assert.ok(solutions.some(p => p.every((j, i) => result.alternative['O' + (i + 1)] === ids[j])));
    } else assert.equal(result.alternative, null);
  }
});
