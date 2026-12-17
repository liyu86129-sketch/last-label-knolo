// SPDX-License-Identifier: Apache-2.0
// One row represents one physical unit. Equal SKUs never merge identities.

function validate(records, field, pattern) {
  if (!Array.isArray(records) || records.length < 1 || records.length > 500) {
    throw new Error(field + ' list must contain 1 to 500 rows');
  }
  const ids = new Set();
  for (const [i, record] of records.entries()) {
    const where = field + ' row ' + (i + 1);
    if (!record || typeof record !== 'object' || Array.isArray(record) ||
        !Object.hasOwn(record, 'id') || typeof record.id !== 'string' || !record.id.trim()) {
      throw new Error(where + ' requires a nonblank string id');
    }
    if (ids.has(record.id)) throw new Error(where + ' repeats an id in this list');
    ids.add(record.id);
    if (!Object.hasOwn(record, field) || typeof record[field] !== 'string' ||
        !pattern.test(record[field])) throw new Error(where + ' has an invalid ' + field);
  }
}

function fits(mask, sku) {
  if (mask.length !== sku.length) return false;
  for (let k = 0; k < mask.length; k++) {
    if (mask[k] !== '?' && mask[k] !== sku[k]) return false;
  }
  return true;
}

// owner[j] is the observed row currently paired with expected row j.
// Search for a free endpoint and reassign only on the successful path.
// On failure every reached expected unit is occupied by a reached observation.
// The unpaired root is extra, so these sets witness a strict Hall deficit.
function extend(edges, owner, root, forbidden = -1) {
  const left = new Set();
  const right = new Set();
  function visit(i) {
    left.add(i);
    for (const j of edges[i]) {
      if (owner[j] === -1 && !(i === root && j === forbidden)) {
        owner[j] = i;
        return true;
      }
    }
    for (const j of edges[i]) {
      if (right.has(j) || (i === root && j === forbidden)) continue;
      right.add(j);
      if (visit(owner[j])) {
        owner[j] = i;
        return true;
      }
    }
    return false;
  }
  return visit(root) ? null : {left, right};
}

// Contract each matched pair into one vertex. An arc i -> owner[j] means
// observation i could take unit j if its current owner could move elsewhere.
// Tarjan's algorithm labels the strongly connected components in one pass.
function components(edges, owner) {
  const label = Array(edges.length).fill(-1);
  const index = Array(edges.length).fill(-1);
  const low = [];
  const stack = [];
  let next = 0;
  function visit(i) {
    index[i] = low[i] = next++;
    stack.push(i);
    for (const j of edges[i]) {
      const k = owner[j];
      if (index[k] === -1) {
        visit(k);
        low[i] = Math.min(low[i], low[k]);
      } else if (label[k] === -1) {
        low[i] = Math.min(low[i], index[k]);
      }
    }
    if (low[i] === index[i]) {
      let k;
      do {
        k = stack.pop();
        label[k] = i;
      } while (k !== i);
    }
  }
  for (let i = 0; i < edges.length; i++) if (index[i] === -1) visit(i);
  return label;
}

/**
 * Match two complete lists, each of 1 to 500 units, with no omissions.
 * Inputs: expected [{id, sku}], observed [{id, mask}]. IDs are unique
 * within each list. A '?' stands for exactly one unknown ASCII character.
 * candidates use only the local mask. possible requires a full bijection.
 * assignment and alternative are examples, never tie-breaking instructions.
 */
export function solve(expected, observed) {
  validate(expected, 'sku', /^[A-Z0-9_-]{1,64}$/);
  validate(observed, 'mask', /^[A-Z0-9_?-]{1,64}$/);
  const expectedId = j => expected[j].id;
  const edges = observed.map(({mask}) => {
    const matches = [];
    expected.forEach(({sku}, j) => { if (fits(mask, sku)) matches.push(j); });
    return matches;
  });
  const rows = observed.map(({id}, i) => ({
    id, candidates: edges[i].map(expectedId), possible: []
  }));
  const result = {status: 'count', rows, assignment: null, alternative: null, witness: null};
  if (expected.length !== observed.length) return result;

  const owner = Array(expected.length).fill(-1);
  for (let i = 0; i < observed.length; i++) {
    const deficit = extend(edges, owner, i);
    if (deficit) {
      result.status = 'impossible';
      result.witness = {
        observed: observed.filter((_, k) => deficit.left.has(k)).map(row => row.id),
        expected: expected.filter((_, j) => deficit.right.has(j)).map(row => row.id)
      };
      return result;
    }
  }

  // Two perfect matchings differ by alternating cycles. An edge can occur
  // exactly when it is matched already or lies on one of those cycles.
  const label = components(edges, owner);
  rows.forEach((row, i) => {
    row.possible = edges[i].filter(j => label[i] === label[owner[j]]).map(expectedId);
  });
  // Object.fromEntries preserves literal IDs such as "__proto__" as own keys.
  const snapshot = () => Object.fromEntries(owner.map((i, j) => [observed[i].id, expectedId(j)]));
  result.assignment = snapshot();
  const movable = rows.findIndex(row => row.possible.length > 1);
  result.status = movable === -1 ? 'unique' : 'ambiguous';
  if (movable !== -1) {
    // Force a different complete witness by forbidding one movable pairing.
    const previous = owner.indexOf(movable);
    owner[previous] = -1;
    if (extend(edges, owner, movable, previous)) throw new Error('Inconsistent cycle witness');
    result.alternative = snapshot();
  }
  return result;
}
