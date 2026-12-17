// Independently replay every shipped receipt. Never writes inside proof/.
import {readFileSync, writeFileSync, mkdtempSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {rules,cases} from './cases.mjs';
import {solve} from './match.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));
const dir=resolve(process.argv[2]||join(root,'proof'));
const image=join(dir,'skills.v5');
const read=name=>JSON.parse(readFileSync(join(dir,name),'utf8'));
const hash=data=>createHash('sha256').update(data).digest('hex');
const {sha256,stateRoot}=read('pin.json');
assert.equal(hash(readFileSync(image)),sha256);
const cli=join(root,'node_modules','@knolo','cli','bin','knolo.mjs');
const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8',windowsHide:true,timeout:20000});
const ok=r=>{assert.equal(r.status,0,r.stderr);return r.stdout;};
ok(run('verify',image));
for(const [id,query] of rules){
  const file=join(dir,id+'.json');
  const data=read(id+'.json');
  const v=JSON.parse(ok(run('receipt','verify',file,'--pack',image)));
  const c=JSON.parse(ok(run('receipt','cite',file,'--pack',image)));
  assert.deepEqual(v,read(id+'.verify.txt'));
  assert.deepEqual(c,read(id+'.cite.txt'));
  assert.equal(v.byteSha256,sha256);
  assert.equal(v.stateRoot,stateRoot);
  assert.equal(v.ok,true);
  assert.equal(v.decision,'allow');
  assert.equal(v.integrity,'record-and-replay');
  assert.equal(v.redactedCaller,true);
  assert.equal(c.bundleSha256,'sha256-'+hash(readFileSync(file)));
  assert.equal(data.receipt.query,query);
  assert.equal(data.receipt.hitCount,1);
  assert.deepEqual(data.policy,read('policy.json'));
  console.log(id,query,v.integrity,v.decision);
}
// Negative controls operate on fresh copies, never the original fixtures.
const scratch=mkdtempSync(join(tmpdir(),'last-label-negative-'));
const wrongImage=join(scratch,'wrong.v5'),wrongReceipt=join(scratch,'wrong.json');
const bytes=readFileSync(image);
bytes[bytes.length-1]^=1;
writeFileSync(wrongImage,bytes);
const bad=read('LL04.json');
bad.receipt.queryResult.plan.textQuery.terms[0].text='unrelated';
writeFileSync(wrongReceipt,JSON.stringify(bad));
for(const [file,pack] of [[join(dir,'LL04.json'),wrongImage],[wrongReceipt,image]]){
  const r=run('receipt','verify',file,'--pack',pack);
  assert.ok(r.status>0 && r.stderr.trim().length>0,'Corruption should fail verification');
}
console.log('Rejected a changed image and a changed search term.');
for(const [key,{expected,observed}] of Object.entries(cases)){
  const r=solve(expected,observed);
  assert.equal(r.status,key==='twins'?'ambiguous':key);
  console.log(key,'=>',r.status);
}
