// Builds a fresh folder. Never visits local agents, accounts, memories, or transcripts.
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync, copyFileSync, existsSync} from 'node:fs';
import {spawnSync, spawn} from 'node:child_process';
import {resolve, join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
import {rules} from './cases.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const target=resolve(process.argv[2] || 'fresh');
if (existsSync(target)) throw Error('Supply a new output directory');
const home=mkdtempSync(join(tmpdir(),'last-label-'));
const env={HOME:home,USERPROFILE:home,GROK_HOME:join(home,'empty'),PATH:process.env.PATH};
for(const k of ['SystemRoot','WINDIR','ComSpec','TEMP','TMP','LANG']) if(process.env[k]) env[k]=process.env[k];
const opts={cwd:home,env,windowsHide:true};
const bin=(pkg,name)=>join(root,'node_modules','@knolo',pkg,'bin',name+'.mjs');
const box=bin('box','knolo-box'), cli=bin('cli','knolo');
function run(...args){
  const r=spawnSync(process.execPath,args,{...opts,encoding:'utf8',timeout:30000});
  if(r.status!==0) throw Error(String(r.error||r.stderr||r.stdout));
  return r.stdout;
}
const dir=(...parts)=>join(home,...parts);
for(const d of ['empty','managed','export','audit'])mkdirSync(dir(d));
const cfg=dir('box.json'), mount=dir('mount.json');
run(box,'init','--config',cfg,'--skills',join(root,'skills'),'--managed-skills',dir('managed'),'--agent','demo');
run(box,'build','--config',cfg);
const boxDir=dir('.knolo','box');
const {scopes}=JSON.parse(readFileSync(join(boxDir,'pins.json')));
assert.deepEqual(Object.keys(scopes),['skills']);
const {sha256,stateRoot}=scopes.skills;
run(box,'export','--config',cfg,'--out',dir('export'),'--license','Apache-2.0');
const image=dir('export','skills.v5'),policy=join(boxDir,'policy.json');
run(cli,'verify',image);
run(cli,'mount','add','sha256:'+sha256,'--path',image,'--policy',policy,'--config',mount,'--id','skills','--agent','receiver','--audit-dir',dir('audit'));

const proc=spawn(process.execPath,[bin('mcp','knolo-mcp'),'--config',mount],{...opts,stdio:['pipe','pipe','inherit']});
const reader=createInterface({input:proc.stdout})[Symbol.asyncIterator]();
let seq=0;
function send(data){proc.stdin.write(JSON.stringify({jsonrpc:'2.0',...data})+'\n')}
async function request(method,params){
  const id=++seq;
  send({id,method,params});
  while(true){
    const line=await reader.next();
    if(line.done) throw Error('MCP server ended early');
    const message=JSON.parse(line.value);
    if(message.id!==id) continue;
    if(message.error||message.result?.isError) throw Error(JSON.stringify(message));
    return message.result;
  }
}
const timeout=setTimeout(()=>proc.kill(),60000);
const save=(name,txt)=>writeFileSync(join(target,name),txt,{flag:'wx'});
try{
  await request('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'last-label',version:'1.0.0'}});
  send({method:'notifications/initialized'});
  const tools=(await request('tools/list',{})).tools;
  assert.ok(tools.some(t=>t.name==='knolo_search'));
  const check=await request('tools/call',{name:'knolo_verify',arguments:{imageId:'skills'}});
  assert.ok(JSON.stringify(check.structuredContent).includes(stateRoot));
  mkdirSync(target);
  copyFileSync(image,join(target,'skills.v5'));
  copyFileSync(policy,join(target,'policy.json'));
  save('pin.json',JSON.stringify({sha256,stateRoot},null,2)+'\n');
  for(const [id,query] of rules){
    const result=await request('tools/call',{name:'knolo_search',arguments:{query,imageIds:['skills']}});
    const {hits,receipts}=result.structuredContent;
    assert.ok(hits.length>0 && hits[0].excerpt.includes(id),JSON.stringify(hits).slice(0,1200));
    const receiptId=receipts[0].receiptId;
    assert.match(receiptId,/^qr_[a-z0-9]+$/i);
    const file=join(target,id+'.json');
    run(cli,'receipt','export',receiptId,'--config',mount,'--out',file,'--redact');
    for(const verb of ['verify','cite']){
      const out=run(cli,'receipt',verb,file,'--pack',image);
      save(id+'.'+verb+'.txt',out);
    }
    console.log('Verified',id,query);
  }
  console.log(JSON.stringify({sha256,stateRoot}));
} finally { clearTimeout(timeout); proc.stdin.end(); proc.kill(); }
