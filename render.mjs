import {readFileSync,writeFileSync} from 'node:fs';
import {rules} from './cases.mjs';
const read = file=>readFileSync(new URL(file,import.meta.url),'utf8');
const cite = Object.fromEntries(rules.map(([id,q])=>[id,{
  query:q,
  ...JSON.parse(read('proof/'+id+'.verify.txt')),
  ...JSON.parse(read('proof/'+id+'.cite.txt'))
}]));
const js=['match.mjs','scan.mjs','cases.mjs','ui.js'].map(read).join('\n').replace(/^export /gm,'');
const html=read('layout.html').replace('/*APP*/',()=> 'const saved='+JSON.stringify(cite)+';\n'+js);
writeFileSync(new URL('Last-Label.html',import.meta.url),html);
