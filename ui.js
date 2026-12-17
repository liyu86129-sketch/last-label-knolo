const el=id=>document.getElementById(id);
let zh=!location.hash.includes('en'), sample='ambiguous', report=null, rule='LL04';
const t=(cn,en)=>zh?cn:en;
const text=(id,value)=>el(id).textContent=value;
const names=()=>({unique:t('唯一匹配','Unique'),ambiguous:t('标签模糊','Blurred'),impossible:t('候选冲突','Conflict'),twins:t('同款两件','Same SKU'),count:t('数量不符','Missing unit')});
const labels=()=>({LL01:t('核对前提','Intake'),LL02:t('冲突','Deficit'),LL03:t('唯一性','Forced pairs'),LL04:t('多解','Ambiguity'),LL05:t('验证范围','Limits')});
function tabs(){
  el('tabs').innerHTML='<span>'+t('示例','Examples')+'</span>';
  for(const [id,label] of Object.entries(names())){
    const button=document.createElement('button');
    button.textContent=label;
    button.setAttribute('aria-pressed',id===sample);
    button.onclick=()=>loadCase(id);
    el('tabs').append(button);
  }
}
function showRule(key){
  rule=key;
  const data=saved[key];
  text('raw',key+'  /  '+labels()[key]+'\n'+data.query+'\n'+data.receiptId+'  ·  '+data.integrity+'  ·  '+data.decision+'\n\nSHA-256   '+data.byteSha256+'\nstateRoot '+data.stateRoot+'\nBundle    '+data.bundleSha256);
}
function staticCopy(){
  document.documentElement.lang=t('zh-CN','en');
  text('note',t('离线运行 · 数据留在本机','Offline · Local data only'));
  text('lang',t('English','中文版'));
  text('title',t('退件标签核对','Match damaged return labels'));
  document.title='Last Label · '+el('title').textContent;
  text('subtitle',t('用 ? 代替看不清的一位字符，核对同一批退件与预报清单。','Use one ? per unreadable character. Compare one complete batch with its manifest.'));
  text('save',t('导出核对记录 ↓','Save JSON ↓'));
  el('obsLbl').innerHTML=t('实收标签 <small>托盘编号，标签</small>','Received <small>Tray ID, mask</small>');
  el('expLbl').innerHTML=t('预报清单 <small>单件编号，SKU</small>','Manifest <small>Unit ID, SKU</small>');
  text('help',t('每行一件，最多 500 行，无表头。可直接粘贴两列，用逗号、空格或制表符分隔。SKU 限大写英文字母、数字、连字符和下划线，保留前导零。','Paste up to 500 rows per list, without headers. Separate columns with a comma, space or tab. Use A–Z, digits, hyphens and underscores for SKUs. Keep leading zeroes.'));
  text('check',t('核对整批退件 →','Check entire batch →'));
  text('prooftitle',t('核对依据 · 5 份 Knolo 查询回执','Rule references · 5 Knolo receipts'));
  text('explain',t('这里展示随包保存的验证结果，证明查询命中了指定版本的规则。回执无法证明标签读数或匹配结论正确。要独立复核，请在源码包中运行 node replay.mjs。','These are saved verification results for rule retrieval. They do not certify the labels or matching decisions. Run node replay.mjs in the source package to verify the files independently.'));
  el('rulelist').replaceChildren();
  for(const [id,label] of Object.entries(labels())){
    const b=document.createElement('button');
    b.textContent=id+' · '+label;
    b.onclick=()=>showRule(id);
    el('rulelist').append(b);
  }
  text('end',t('仅适用于预报无误、每件恰好收到一次、可见字符抄录准确的封闭批次。任一前提存疑时，请暂停处理并复核实物。请用匿名编号，工具不连接店铺，不执行退款或入库。','Use only if the manifest is accurate, every unit arrived exactly once and each visible character was transcribed correctly. Otherwise hold and inspect. Use anonymous IDs. This tool has no store connection and cannot issue refunds or change stock.'));
  tabs();
  showRule(rule);
}
function loadCase(id){
  sample=id;
  const {expected,observed}=cases[id];
  el('obs').value=observed.map(row=>row.id+',  '+row.mask).join('\n');
  el('exp').value=expected.map(row=>row.id+',  '+row.sku).join('\n');
  tabs();
  calculate();
}
function parse(id,key){
  const rows=el(id).value.trim().split(/\r?\n/);
  if(rows.length>500 || !rows[0]) throw Error(t('每份清单应有 1 至 500 行。','Use 1 to 500 rows in each list.'));
  const seen=new Set();
  return rows.map((row,i)=>{
    const a=row.trim().split(/\s*[,，]\s*|\s+/);
    const prefix=(id==='obs'?t('实收','Tray'):t('预报','Manifest'))+' · '+(i+1)+'  ';
    if(a.length!==2||!/^[a-zA-Z0-9_-]{1,32}$/.test(a[0]))throw Error(prefix+t('编号限 1–32 位英文字母、数字、连字符或下划线，每行应有两列。','Use two columns. IDs allow 1–32 letters, digits, hyphens or underscores.'));
    if(seen.has(a[0]))throw Error(prefix+t('该编号已使用。','Repeated ID.'));
    seen.add(a[0]);
    if(!(key==='mask'?/^[A-Z0-9_?-]{1,64}$/:/^[A-Z0-9_-]{1,64}$/).test(a[1]))throw Error(prefix+t('标签或 SKU 格式不符，长度应为 1 至 64 位。','Invalid label or SKU. Use 1–64 characters.'));
    return {id:a[0],[key]:a[1]};
  });
}
const joinIds=a=>a.length?a.join(', '):'—';
function diagram(expected,observed,r){
  if(expected.length!==observed.length||observed.length>10||observed.some(o=>o.mask.length>8||o.id.length>6)||expected.some(e=>e.sku.length>8||e.id.length>6))return '';
  const status=new Map();
  let paths=[[],[],[]];
  r.rows.forEach((row,i)=>{
    for(const target of row.candidates){
      const j=expected.findIndex(e=>e.id===target);
      const type=!row.possible.includes(target)?0:row.possible.length>1?1:2;
      const y=26+52*i, z=26+52*j;
      paths[type].push('<path d="M0 '+y+' C40 '+y+' 60 '+z+' 100 '+z+'" fill="none" stroke="'+['#bbc9c6','#c47a13','#138262'][type]+'" stroke-width="'+[1.3,2.1,2.6][type]+'" vector-effect="non-scaling-stroke" '+(!type?'stroke-dasharray="4 4"':'')+'/>');
      if(type===1)status.set(target,'hot');
    }
  });
  const nodes=(list,left)=>'<div class="nodes">'+list.map((item,i)=>{
    const bad=r.witness && (left?r.witness.observed:r.witness.expected).includes(item.id);
    const cls=bad?'bad':left?(r.rows[i].possible.length>1?'hot':''):(status.get(item.id)||'');
    return '<div class="node '+cls+'"><small>'+item.id+'</small><span>'+(item.sku||item.mask)+'</span></div>';
  }).join('')+'</div>';
  return '<div class="ends"><span>'+t('实收标签','Trays')+'</span><span>'+t('预报单件','Units')+'</span></div><div class="diagram">'+nodes(observed,true)+'<svg style="height:'+(52*observed.length)+'px" aria-hidden="true" viewBox="0 0 100 '+(52*observed.length)+'" preserveAspectRatio="none">'+paths.flat().join('')+'</svg>'+nodes(expected,false)+'</div><div class="legend"><span><i></i>'+t('可确定','Forced')+'</span><span><i class="alt"></i>'+t('待复核','Possible')+'</span><span><i class="no"></i>'+t('仅局部吻合','Local only')+'</span></div>';
}
function calculate(){
  report=null;
  el('save').disabled=true;
  let observed,expected;
  try{ observed=parse('obs','mask');expected=parse('exp','sku'); }
  catch(error){
    el('result').innerHTML='<div class="band error"><h2>'+t('请检查输入','Check input')+'</h2><p id="error"></p></div>';
    text('error',error.message);showRule('LL01');return;
  }
  const r=solve(expected,observed), hint=rescan(expected,observed,r);
  const forced=r.rows.filter(row=>row.possible.length===1).length;
  const n=observed.length;
  let body='',title='',summary='',buttons='';
  if(r.status==='ambiguous'){
    title=t('有多种匹配方式','Multiple assignments fit');
    summary=t(n+' 件中有 '+forced+' 件可确定，另外 '+(n-forced)+' 件需复核。',forced+' of '+n+' forced. Recheck '+(n-forced)+' before acting.');
    if(hint){
      body=t('优先重看 '+hint.id+' 标签的第 '+hint.position+' 位。可行字符为 '+hint.symbols.join(' 或 ')+'。点击字符可模拟重新辨认。','Recheck character '+hint.position+' of '+hint.id+'. Feasible readings include '+hint.symbols.join(' / ')+'. Try one to simulate a rescan.');
      buttons=hint.symbols.map(ch=>'<button class="switch" data-char="'+ch+'">'+hint.id+' → '+ch+'</button>').join('');
    }else body=t('候选单件的 SKU 相同。请核对独立序列号或原包装上的单件编号。','The remaining units share a SKU. Check an independent serial number or the original unit label.');
    showRule('LL04');
  }else if(r.status==='unique'){
    title=t('整批只有一种匹配','One assignment fits');
    summary=t('全部 '+n+' 件均能一一对应。','All '+n+' trays match exactly one unit across the batch.');
    body=t('检查可见字符是否抄对、退件是否属于同一批次。一个抄错的字符也可能产生唯一但错误的对应关系。','Confirm the batch and the legible characters. A single mistranscription can still produce a unique but wrong answer.');
    showRule('LL03');
  }else if(r.status==='impossible'){
    const w=r.witness;
    title=t('整批无法一一对应','No complete assignment');
    summary=t(w.observed.length+' 个托盘只有 '+w.expected.length+' 件可选。',w.observed.length+' tray(s) compete for '+w.expected.length+' unit(s).');
    body=t('复核托盘 '+joinIds(w.observed)+'。它们的全部候选为 '+joinIds(w.expected)+'。请重读标签并清点整批，暂缓处理。','Recheck '+joinIds(w.observed)+'. Their complete candidate set is '+joinIds(w.expected)+'. Hold this batch and recount.');
    showRule('LL02');
  }else{
    title=t('数量不一致','Count mismatch');
    summary=t('实收 '+n+' 件，预报 '+expected.length+' 件。',n+' received, '+expected.length+' expected.');
    body=t('核实漏扫、重复扫码或混批后再核对。即使个别标签完全清晰，也不能据此确认整批对应关系。','Check for skipped scans, repeat scans or mixed batches before matching any units.');
    showRule('LL01');
  }
  const diagramHTML=diagram(expected,observed,r);
  const table='<table><thead><tr>'+[t('托盘','Tray'),t('局部候选','Candidates'),t('整批可行','Feasible'),...(r.alternative?[t('示例 A','Example A'),t('示例 B','Example B')]:[])].map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+r.rows.map(row=>'<tr><td>'+row.id+'</td><td>'+joinIds(row.candidates)+'</td><td>'+joinIds(row.possible)+'</td>'+(r.alternative?'<td>'+r.assignment[row.id]+'</td><td>'+r.alternative[row.id]+'</td>':'')+'</tr>').join('')+'</tbody></table>';
  el('result').innerHTML='<div class="band '+r.status+'"><h2>'+title+'</h2><p>'+summary+'</p></div><div class="inside">'+diagramHTML+'<div class="call"><b>'+t('复核建议','What to check')+'</b>'+body+'<div>'+buttons+'</div></div><details '+(!diagramHTML?'open':'')+'><summary>'+t('逐件核对明细','Unit-by-unit evidence')+'</summary>'+table+'</details><p class="mini">'+rule+' · '+labels()[rule]+' / LL05 · '+labels().LL05+'</p></div>';
  for(const b of el('result').querySelectorAll('button[data-char]'))b.onclick=()=>{
    const updated=structuredClone(observed);
    const row=updated.find(row=>row.id===hint.id);
    row.mask=row.mask.slice(0,hint.position-1)+b.dataset.char+row.mask.slice(hint.position);
    el('obs').value=updated.map(o=>o.id+',  '+o.mask).join('\n');
    sample='';tabs();calculate();
  };
  report={version:1,expected,observed,result:r,rescan:hint,ruleReferences:['LL01',rule,'LL05'].filter((v,i,a)=>a.indexOf(v)===i).map(k=>({rule:k,bundle:saved[k].bundleSha256})),notice:'Rule retrieval only. The receipts do not certify inputs or results.'};
  el('save').disabled=false;
}
el('save').onclick=()=>{
  if(!report)return;
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  link.download='last-label-'+report.result.status+'.json';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
el('check').onclick=calculate;
for(const id of ['obs','exp'])el(id).oninput=()=>{
  sample='';tabs();report=null;el('save').disabled=true;
  el('result').innerHTML='<div class="inside">'+t('已修改，点击“核对整批退件”生成新结果。','Inputs changed. Check the batch again to refresh the result.')+'</div>';
};
el('lang').onclick=()=>{zh=!zh;staticCopy();calculate()};
staticCopy();loadCase(sample);
