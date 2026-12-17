import test from 'node:test';
import assert from 'node:assert/strict';
import {solve} from './match.mjs';
import {cases} from './cases.mjs';
import {rescan} from './scan.mjs';
for (const [name,{expected,observed}] of Object.entries(cases)){
  test('Replay '+name,()=>{
    const r=solve(expected,observed);
    assert.equal(r.status,name==='twins'?'ambiguous':name);
    const check=rescan(expected,observed,r);
    if (name==='ambiguous'){
      assert.deepEqual(check,{id:'T1',position:4,symbols:['0','1'],worst:1,reduction:1});
      for (const ch of check.symbols){
        const revised=structuredClone(observed);
        revised[0].mask='010'+ch;
        assert.equal(solve(expected,revised).status,'unique');
      }
      assert.deepEqual(r.rows[3].candidates,['R2','R3','R4']);
      assert.deepEqual(r.rows[3].possible,['R4']);
    }else assert.equal(check,null);
    if (name==='impossible'){
      const {observed:left,expected:right}=r.witness;
      assert.deepEqual(left,['T1','T2','T3']);
      assert.deepEqual(right,['R1','R2']);
      assert.ok(r.rows.every(row=>row.candidates.length && !row.possible.length));
      assert.equal(new Set(r.rows.flatMap(row=>row.candidates)).size,expected.length);
    }
  });
}
test('A valid-looking transcription can reverse the identity of two units',()=>{
  const a=cases.unique, b=structuredClone(a);
  b.observed[0].mask='0101';
  const first=solve(a.expected,a.observed),second=solve(b.expected,b.observed);
  assert.equal(first.status,'unique');
  assert.equal(second.status,'unique');
  assert.notEqual(first.assignment.T1,second.assignment.T1);
  assert.notEqual(first.assignment.T2,second.assignment.T2);
});
