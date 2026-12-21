'use strict';
window.campaignData=(()=>{
 const store=cutData.store, schema='itsmylife.campaign.v1';
 const tables={Caminos:'paths',Nodos:'nodes',Pasos:'steps',Relaciones:'edges',Vínculos:'bindings',Estándares:'standards','Canvas y motor':'canvasSpec',Niveles:'levels',Recompensas:'rewards',Tarjetas:'cards',Layout:'layout',Reglas:'rules'};
 const engines=['CHECKLIST','MILESTONE','COUNT_DISTINCT_DAY','TRACKER_VALUE','TRACKER_RECORD','MANUAL_CONFIRM','COUNT_DISTINCT_EVENT','EVENT_COUNT','STREAK','COMPOSITE','MAINTENANCE'];
 const statuses=['draft','active','paused','concluded','archived'];
 const relation={prerrequisito:'prerequisite',facilita:'facilitates',contiene:'contains',relacionado:'related',prerequisite:'prerequisite',facilitates:'facilitates',contains:'contains',related:'related'};
 const optionalColumns={Nodos:['categoryId','purpose','bigDream','axes'],Relaciones:['mode','group','levelId'],'Vínculos':['mode','condition','sourceDay'],Niveles:['operator','windowDays','sourceDay'],Reglas:['operator','windowDays','sourceDay']};
 const required=s=>s.required==='Sí'||s.required==='required'||s.required===true;
 const conditional=s=>s.required==='No (si ocurre)'||s.required==='conditional';
 const id=v=>typeof v==='string'&&/^[A-Za-z0-9._-]{1,200}$/.test(v);
 const validDate=cutData.validDay, fail=m=>{throw Error(m);},require=(ok,m)=>{if(!ok)fail(m);};
 const categories=value=>String(value||'').split(',').map(x=>x.trim()).filter(Boolean);
 const key=id=>'campaignDesign:'+id, stateKey=id=>'campaignState:'+id;
 const designs=rows=>rows.filter(r=>r.kind==='campaignDesign').sort((a,b)=>(a.order||0)-(b.order||0));
 const get=(rows,id)=>rows.find(r=>r.key===key(id))?.design;
 const blankState=id=>({key:stateKey(id),kind:'campaignState',id,status:'draft',evidence:{},applicable:{},approvedRules:{},approvedBindings:{},approvedRewards:{},conquests:{},cards:{},layout:{},share:false,activatedAt:null});
 const state=(rows,id)=>rows.find(r=>r.key===stateKey(id))||blankState(id);
 const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))),b=>b.toString(16).padStart(2,'0')).join('');
 function metadata(fields){const m=Object.fromEntries(fields.map(r=>[r.field,r.value]));return {id:m.campaignId,name:m.Nombre,start:m.Inicio,end:m.Fin,timezone:m.Zona||'America/Mexico_City',principal:m['Categoría principal']||'01',fields};}
 function fromTables(input){
  const content={};for(const [name,fields] of Object.entries(campaignColumns)){
   const rows=input[name];require(Array.isArray(rows)&&rows.length>0,'Falta pestaña '+name);
   const header=rows.findIndex(r=>r[1]===campaignHeaders[name][1]);require(header>=0,'Encabezado no encontrado: '+name);
   require(campaignHeaders[name].every((v,i)=>i===0||String(rows[header][i]||'')===v),'Columnas incompatibles: '+name);
   const extras=(optionalColumns[name]||[]).filter(f=>rows[header].includes(f));
   content[name]=rows.slice(header+1).filter(r=>String(r[1]??'').trim()).map(r=>Object.fromEntries([...fields.map((f,i)=>[f,r[i+1]??'']),...extras.map(f=>[f,r[rows[header].indexOf(f)]??''])]));
  }
  const d={schema,metadata:metadata(content.Campaña)};for(const [name,field] of Object.entries(tables))d[field]=content[name];
  d.metadata.categories=[...new Set([d.metadata.principal,...d.paths.flatMap(p=>categories(p.categories)),...d.nodes.map(n=>n.categoryId).filter(Boolean)])];d.metadata.milestones=d.nodes.filter(n=>n.engine==='MILESTONE').map(n=>n.id);
  validate(d);return d;
 }
 function parseCSV(text){
  text=text.replace(/^\uFEFF/,'');const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else quoted=false;}else cell+=c;}else if(c==='"'&&!cell)quoted=true;else if(c===','){row.push(cell);cell='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}else cell+=c;}
  require(!quoted,'CSV con comillas incompletas');if(cell||row.length){row.push(cell);rows.push(row);}return rows;
 }
 const csv=rows=>rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
 function toTables(d){
  const output={};for(const [name,fields] of Object.entries(campaignColumns)){
   const meta={campaignId:d.metadata.id,Nombre:d.metadata.name,Inicio:d.metadata.start,Fin:d.metadata.end,Zona:d.metadata.timezone,Estado:'draft','Categoría principal':d.metadata.principal};
   const list=name==='Campaña'?[...d.metadata.fields.map(r=>({...r,value:meta[r.field]??r.value})),...Object.entries(meta).filter(([key])=>!d.metadata.fields.some(r=>r.field===key)).map(([field,value])=>({field,value,criterion:''}))]:d[tables[name]];
   const extra=(optionalColumns[name]||[]).filter(f=>list.some(r=>Object.hasOwn(r,f)));
   output[name+'.csv']=csv([[],[],[],[],[...campaignHeaders[name],...extra],...list.map(r=>['',...[...fields,...extra].map(f=>r[f]??'')])]);
  }return output;
 }
 function validate(d){
  require(d&&d.schema===schema&&d.metadata&&id(d.metadata.id)&&typeof d.metadata.name==='string'&&d.metadata.name.trim()&&validDate(d.metadata.start)&&validDate(d.metadata.end)&&d.metadata.start<=d.metadata.end&&d.metadata.timezone==='America/Mexico_City','Campaña inválida');
  require(cutData.validCategory(d.metadata.principal)&&Array.isArray(d.metadata.categories)&&d.metadata.categories.every(cutData.validCategory)&&Array.isArray(d.metadata.fields)&&Array.isArray(d.metadata.milestones),'Metadatos de campaña inválidos');
  const arrays=Object.values(tables);require(Object.keys(d).every(k=>['schema','metadata',...arrays].includes(k)),'Campos de diseño desconocidos');
  for(const field of arrays){const list=d[field];require(Array.isArray(list),'Falta '+field);const seen=new Set();for(const r of list){const k=r?.id??r?.nodeId;require(id(k)&&!seen.has(k),'ID inválido o duplicado en '+field+': '+k);seen.add(k);require(Object.values(r).every(v=>v===null||['string','number','boolean'].includes(typeof v)),'Valor complejo no permitido en '+field);}}
  const path=new Set(d.paths.map(p=>p.id)),nodes=new Set(d.nodes.map(n=>n.id)),steps=new Map(d.steps.map(s=>[s.id,s])),levels=new Map(d.levels.map(l=>[l.id,l]));
  for(const p of d.paths)require(p.name&&categories(p.categories).every(cutData.validCategory),'Camino inválido '+p.id);
  for(const n of d.nodes)require(path.has(n.pathId)&&n.name&&engines.includes(n.engine)&&(!n.categoryId||cutData.validCategory(n.categoryId)),'Nodo inválido '+n.id);
  for(const s of d.steps)require(nodes.has(s.nodeId)&&s.text&&Number.isFinite(Number(s.order)),'Paso inválido '+s.id);
  const edgeKeys=new Set();
  for(const e of d.edges){const signature=[e.from,e.to,relation[e.type],e.levelId||''].join(':');require(nodes.has(e.from)&&nodes.has(e.to)&&e.from!==e.to&&relation[e.type]&&(!e.levelId||levels.get(e.levelId)?.nodeId===e.from)&&(!e.mode||['AND','OR'].includes(e.mode))&&!edgeKeys.has(signature),'Relación inválida o duplicada '+e.id);edgeKeys.add(signature);}
  const incoming=new Map();for(const e of d.edges.filter(e=>['prerequisite','contains'].includes(relation[e.type]))){if(!incoming.has(e.from))incoming.set(e.from,[]);incoming.get(e.from).push(e.to);}const seen=new Set(),stack=new Set();function visit(n){require(!stack.has(n),'Dependencia circular: '+n);if(seen.has(n))return;stack.add(n);for(const x of incoming.get(n)||[])visit(x);stack.delete(n);seen.add(n);}for(const n of nodes)visit(n);
  for(const b of d.bindings)require(nodes.has(b.nodeId)&&(!b.stepId||steps.get(b.stepId)?.nodeId===b.nodeId)&&typeof b.sourceType==='string'&&(!b.sourceId||typeof b.sourceId==='string'),'Vínculo inválido '+b.id);
  for(const l of d.levels)require(nodes.has(l.nodeId)&&engines.includes(l.engine)&&l.name&&Number(l.target)>0&&Number.isFinite(Number(l.target)),'Nivel inválido '+l.id);
  for(const r of d.rewards)require(nodes.has(r.nodeId)&&(!r.levelId||levels.get(r.levelId)?.nodeId===r.nodeId)&&['gold','symbolic','personal','points'].includes(r.type)&&Number.isFinite(Number(r.amount))&&Number(r.amount)>=0&&(r.type!=='gold'||Number.isSafeInteger(+r.amount)&&+r.amount>0)&&cutData.validCategory(r.categoryId),'Premio inválido '+r.id);
  for(const c of d.cards)require(nodes.has(c.nodeId)&&(!c.stepId||steps.get(c.stepId)?.nodeId===c.nodeId)&&c.text&&Number.isFinite(Number(c.minutes))&&Number(c.minutes)>=0,'Tarjeta inválida '+c.id);
  for(const l of d.layout)require(nodes.has(l.nodeId)&&path.has(l.pathId)&&['x','y','width','height'].every(k=>Number.isFinite(Number(l[k]))&&Math.abs(Number(l[k]))<=100000)&&Number(l.width)>0&&Number(l.height)>0,'Posición inválida '+l.nodeId);
  for(const r of d.rules)require(nodes.has(r.nodeId)&&engines.includes(r.engine)&&typeof r.expression==='string','Regla inválida '+r.nodeId);
  for(const r of [...d.rules,...d.levels])require((!r.operator||['=','<','<=','>','>='].includes(r.operator))&&(!r.windowDays||Number.isSafeInteger(Number(r.windowDays))&&Number(r.windowDays)>0)&&(!r.sourceDay||validDate(r.sourceDay)),'Parámetros de evaluación inválidos');
  require(d.metadata.milestones.every(n=>nodes.has(n))&&new Set(d.metadata.milestones).size===d.metadata.milestones.length,'Hitos inválidos');return d;
 }
 function validateRecord(row,all){
  if(row.kind==='campaignDesign'){require(row.key===key(row.id)&&row.id===row.design.metadata.id,'Identidad de campaña inválida');validate(row.design);return;}
  if(row.kind==='campaignState'){require(row.key===stateKey(row.id)&&get(all,row.id)&&statuses.includes(row.status)&&typeof row.share==='boolean','Estado de campaña inválido');for(const f of ['evidence','applicable','approvedRules','approvedBindings','approvedRewards','conquests','cards','layout'])require(row[f]&&typeof row[f]==='object'&&!Array.isArray(row[f]),'Estado incompleto '+f);for(const e of Object.values(row.evidence))require(validDate(e.day)&&e.done===true,'Evidencia inválida');return;}
  require(row.kind==='campaignAward'&&row.key==='campaignAward:'+row.id&&cutData.validId(row.id)&&get(all,row.campaignId)&&validDate(row.day)&&cutData.validCategory(row.categoryId)&&Number.isFinite(row.points)&&row.points>=0&&Number.isSafeInteger(row.gold)&&row.gold>=0&&typeof row.withdrawn==='boolean','Recompensa de campaña inválida');
 }
 const counts=d=>Object.fromEntries(Object.values(tables).map(k=>[k,d[k].length]));
 async function decode(text){require(typeof text==='string'&&text.length<=32*1024*1024,'Archivo demasiado grande');let d=JSON.parse(text);if(d.tables){const parsed=Object.fromEntries(Object.entries(d.tables).map(([k,v])=>[k.replace(/\.csv$/i,''),parseCSV(v)]));return fromTables(parsed);}if(d.sha256){const {sha256,...payload}=d;require(sha256.toLowerCase()===await digest(payload),'SHA-256 incorrecto');d=payload;}return validate(d);}
 async function exportDesign(d,s){const copy={...d,layout:d.layout.map(l=>({...l,...s.layout[l.nodeId]}))};for(const row of Object.values(s.layout))if(!copy.layout.some(l=>l.nodeId===row.nodeId))copy.layout.push(row);return JSON.stringify({...copy,sha256:await digest(copy)},null,2);}
 function preview(rows,d){const old=get(rows,d.metadata.id);return {existing:!!old,counts:counts(d),additions:old?Object.values(tables).reduce((n,k)=>n+d[k].filter(x=>!old[k].some(y=>(y.id??y.nodeId)===(x.id??x.nodeId))).length,0):Object.values(counts(d)).reduce((a,b)=>a+b,0),conflicts:old?Object.values(tables).reduce((n,k)=>n+d[k].filter(x=>old[k].some(y=>(y.id??y.nodeId)===(x.id??x.nodeId)&&JSON.stringify(x)!==JSON.stringify(y))).length,0):0};}
 function notify(){dailyEngine.notifyChanged('changed',{kind:'campaign'});window.dispatchEvent(new Event('gamify-campaigns-changed'));}
 async function importDesign(d,replace=false){validate(d);const result=await store.change(rows=>{const old=get(rows,d.metadata.id),s=state(rows,d.metadata.id);let merged=d;
  if(old){merged={...old,metadata:replace?d.metadata:old.metadata};for(const k of Object.values(tables)){const map=new Map(old[k].map(x=>[x.id??x.nodeId,x]));for(const x of d[k])if(replace||!map.has(x.id??x.nodeId))map.set(x.id??x.nodeId,x);merged[k]=[...map.values()];}validate(merged);}
  const oldRow=rows.find(r=>r.key===key(d.metadata.id));return {put:[{key:key(d.metadata.id),kind:'campaignDesign',id:d.metadata.id,order:oldRow?.order??designs(rows).length,design:merged},...(!old?[s]:[])],result:merged};});notify();return result;}
 function historyFor(d,s,rows,nodeId){const ids=[nodeId,...d.steps.filter(x=>x.nodeId===nodeId).map(x=>x.id),...d.levels.filter(x=>x.nodeId===nodeId).map(x=>x.id)];return ids.some(x=>s.evidence[x]||s.conquests[x])||rows.some(a=>a.kind==='campaignAward'&&a.campaignId===d.metadata.id&&a.nodeId===nodeId);}
 async function edit(id,fn,{confirmed=false}={}){await store.change(rows=>{const row=rows.find(r=>r.key===key(id));require(row,'Campaña no disponible');const old=row.design,design=fn(structuredClone(old)),s=structuredClone(state(rows,id));validate(design);
   const changed=(before,after)=>JSON.stringify(before)!==JSON.stringify(after);
   for(const node of old.nodes){const next=design.nodes.find(n=>n.id===node.id),historical=historyFor(old,s,rows,node.id);require(next||!historical,'El nodo tiene evidencia o premios históricos');
    const subset=(d,k)=>d[k].filter(x=>x.nodeId===node.id);
    const affects=changed(old.rules.find(x=>x.nodeId===node.id),design.rules.find(x=>x.nodeId===node.id))||['steps','bindings','levels','rewards'].some(k=>changed(subset(old,k),subset(design,k)))||changed(old.edges.filter(e=>e.to===node.id&&relation[e.type]==='prerequisite'),design.edges.filter(e=>e.to===node.id&&relation[e.type]==='prerequisite'));
    if(affects){require(!historical||confirmed,'Este cambio afecta evidencia o progreso histórico. Confirma su impacto.');delete s.approvedRules[node.id];}
    for(const k of ['steps','levels','rewards'])for(const item of subset(old,k)){const replacement=design[k].find(x=>x.id===item.id);const award=rows.some(a=>a.kind==='campaignAward'&&a.campaignId===id&&(a.rewardId===item.id||a.levelId===item.id));require(replacement||!s.evidence[item.id]&&!s.conquests[item.id]&&!award,'No se puede borrar un elemento con evidencia o premio');if(k==='rewards'&&changed(item,replacement))delete s.approvedRewards[item.id];}
    for(const b of subset(old,'bindings'))if(changed(b,design.bindings.find(x=>x.id===b.id)))delete s.approvedBindings[b.id];
    if(!next){delete s.layout[node.id];delete s.approvedRules[node.id];}
    else if(s.layout[node.id]&&next.pathId!==node.pathId)s.layout[node.id].pathId=next.pathId;
   }
   if(!confirmed&&old.nodes.some(n=>historyFor(old,state(rows,id),rows,n.id))){
    const before=project(old,state(rows,id),rows),after=project(design,s,rows);
    for(const n of old.nodes.filter(n=>historyFor(old,state(rows,id),rows,n.id))){
     const a=before.nodes[n.id],b=after.nodes[n.id];
     require(b&&!changed([a.complete,a.blocked,a.value,a.levels.map(l=>l.complete)],[b.complete,b.blocked,b.value,b.levels.map(l=>l.complete)]),'Este cambio afecta evidencia o progreso histórico. Confirma su impacto.');
    }
   }
   return {put:[{...row,design},s]};});notify();}
 async function changeState(id,fn){await store.change(rows=>{require(get(rows,id),'Campaña no disponible');const before=state(rows,id),next=fn(structuredClone(before),rows);validateRecord(next,rows);return {put:[next]};});notify();}
 function sourceExists(rows,type,source){if(!source)return false;const kinds={action:'cutAction',tracker:'cutTracker',task:'cutTask',block:'cutBlock',win:'categoryWin'};return type==='objective'?!!dailyPlan.identity(source):!!kinds[type]&&rows.some(r=>r.kind===kinds[type]&&r.id===source&&!r.deleted);}
 function sourceList(rows){return rows.filter(r=>['cutAction','cutTracker','cutTask','cutBlock','categoryWin'].includes(r.kind)&&!r.deleted).map(r=>({type:{cutAction:'action',cutTracker:'tracker',cutTask:'task',cutBlock:'block',categoryWin:'win'}[r.kind],id:r.id,name:r.name||r.title||r.id,categoryId:r.categoryId,blockId:r.blockId,mode:r.mode,unit:r.unit,scope:r.scope,done:r.done})).concat(dailyPlan.slots.map(([id,name])=>({type:'objective',id,name})));}
 function dates(d){const end=cutData.today()<d.metadata.end?cutData.today():d.metadata.end;const result=[];for(let day=d.metadata.start;day<=end&&result.length<3660;day=cutData.shift(day,1))result.push(day);return result;}
 function readSource(rows,type,id,day){const context=scoreHistory.forDay(rows,day),find=cutData.find;
  if(type==='action'){const a=find(context,'cutAction',id);return a?scoreEngine.occurrence(context,a,day).value:undefined;}
  if(type==='tracker'){const t=find(context,'cutTracker',id);if(!t)return undefined;const v=cutData.values(context,t,day);return v;}
  if(type==='block')return cutData.fact(context,'cutBlockDay',id,day)?.state==='applied';
  if(type==='objective')return dailyPlan.recordFor(context,id,day)?.completed;
  if(type==='task'){const t=find(context,'cutTask',id);return t?.done&&(t.completedDay||t.day)===day||cutData.fact(context,'cutTaskDay',id,day)?.done===true;}
  if(type==='win'){const w=find(rows,'categoryWin',id);return w?.day===day&&developmentData.winValid(rows,w);}
 }
 function expression(raw){const match=String(raw||'').trim().match(/^((?:action|tracker|task|objective|block|win):[A-Za-z0-9._-]+(?:\s+AND\s+(?:action|tracker|task|objective|block|win):[A-Za-z0-9._-]+)*)(?:\s*;\s*(true|explicit=0)|=(true))?$/);if(!match)return null;return {refs:match[1].split(/\s+AND\s+/).map(x=>x.split(':')),condition:match[2]||match[3]||'true'};}
 const explicitZero=v=>v?.recorded===true&&v.value===0&&(v.record?.value===0||v.record?.eventAdjustment!==undefined||v.record?.confirmed===true);
 function metric(rule,rows,days){const engine=rule.engine==='EVENT_COUNT'?'COUNT_DISTINCT_EVENT':rule.engine,raw=rule.expression??rule.source,parsed=expression(raw);let target=rule.target===''||rule.target==null?null:Number(rule.target),value=0,refs=[],unresolved=[];
  if(rule.sourceDay&&validDate(rule.sourceDay))days=days.filter(day=>day===rule.sourceDay);
  if(rule.windowDays!==undefined&&rule.windowDays!==''){const window=Number(rule.windowDays);if(!Number.isSafeInteger(window)||window<1)return {value:null,target,complete:false,unresolved:['Ventana inválida']};days=days.slice(-window);}
  if(['COUNT_DISTINCT_DAY','STREAK','MAINTENANCE'].includes(engine)){
   if(!parsed)return {value:0,target,complete:false,unresolved:['Expresión pendiente de validar']};
   unresolved=parsed.refs.filter(([t,id])=>!sourceExists(rows,t,id)).map(([t,id])=>t+':'+id);let streak=0;
   for(const day of days){const pass=parsed.refs.every(([t,id])=>{const v=readSource(rows,t,id,day);return parsed.condition==='explicit=0'?t==='tracker'&&explicitZero(v):t==='tracker'?v?.value===true:v===true;});if(pass){refs.push(day);streak++;}else streak=0;}value=engine==='STREAK'?streak:refs.length;
  }else if(['TRACKER_RECORD','TRACKER_VALUE','COUNT_DISTINCT_EVENT'].includes(engine)){
   const tracker=String(raw||'').replace(/^tracker:/,'');if(!sourceExists(rows,'tracker',tracker))return {value:0,target,complete:false,unresolved:[tracker||'Tracker pendiente']};
   const events=new Set();if(engine==='TRACKER_VALUE')value=null;for(const day of days){const v=readSource(rows,'tracker',tracker,day);if(v?.recorded){refs.push(day);if(engine==='TRACKER_VALUE'&&typeof v.value==='number')value=v.value;for(const e of v.activeEvents||[])if(!e.voidedAt&&(e.amount??0)>(e.reversedAmount??0))events.add(e.id);}}
   if(engine==='TRACKER_RECORD')value=refs.length;if(engine==='COUNT_DISTINCT_EVENT')value=events.size;
   if(engine==='TRACKER_VALUE'&&!refs.length)value=null;
  }
  if(target===null||!Number.isFinite(target))unresolved.push('Umbral pendiente de configurar');
  const operator=rule.operator||'>=',compare={'=':(a,b)=>a===b,'>':(a,b)=>a>b,'>=':(a,b)=>a>=b,'<':(a,b)=>a<b,'<=':(a,b)=>a<=b}[operator];if(!compare)unresolved.push('Operador pendiente de validar');
  return {value,target,refs,complete:!unresolved.length&&target!==null&&value!==null&&compare(value,target),unresolved};
 }
 function project(d,s,rows,previewEvidence={}){
  const daysList=dates(d),memo=new Map(),evidence=s.status==='draft'?previewEvidence:s.evidence,preview=s.status==='draft';
  function stepDone(step,node){const linked=d.bindings.filter(b=>b.stepId===step.id&&b.mode!=='reference');if(step.evidenceType==='Automático')return linked.length>0&&linked.every(b=>b.sourceId&&(preview||s.approvedBindings[b.id])&&daysList.some(day=>{if(b.sourceDay&&b.sourceDay!==day)return false;const v=readSource(rows,b.sourceType,b.sourceId,day);return b.sourceType==='tracker'?b.condition==='explicit=0'?explicitZero(v):b.condition==='true'?v?.recorded&&v.value===true:v?.recorded:v===true;}));return evidence[step.id]?.done===true;}
  function node(id){if(memo.has(id))return memo.get(id);const n=d.nodes.find(n=>n.id===id),rule=d.rules.find(r=>r.nodeId===id)||{engine:n.engine,expression:'',target:n.target},steps=d.steps.filter(x=>x.nodeId===id),needed=steps.filter(x=>required(x)||conditional(x)&&s.applicable[x.id]);
   const done=needed.filter(x=>stepDone(x,n)).length,edges=d.edges.filter(e=>e.to===id&&relation[e.type]==='prerequisite'),groups=new Map();for(const e of edges){const k=e.group||e.id;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(e);}const blocked=[];for(const group of groups.values()){const pass=e=>{const p=node(e.from);return e.levelId?p.levels.some(l=>l.id===e.levelId&&l.complete):p.complete;};if(!(group[0].mode==='OR'?group.some(pass):group.every(pass)))blocked.push(...group.filter(e=>!pass(e)).map(e=>e.from));}
   let result={value:done,target:needed.length,complete:needed.length>0&&done===needed.length,unresolved:[]};
   if(rule.engine==='MANUAL_CONFIRM')result={value:Number(evidence[id]?.done===true),target:1,complete:evidence[id]?.done===true,unresolved:[]};
   else if(!['CHECKLIST','MILESTONE','COMPOSITE'].includes(rule.engine))result=metric(rule,rows,daysList);
   if(rule.engine==='COMPOSITE'){const ids=String(rule.expression).split(/\s+(?:AND|OR)\s+/).map(x=>x.replace(/^node:/,''));const valid=ids.every(x=>d.nodes.some(n=>n.id===x)&&x!==id&&edges.some(e=>e.from===x));result={value:valid?ids.filter(x=>node(x).complete).length:0,target:rule.expression.includes(' OR ')?1:Number(rule.target)||ids.length,complete:false,unresolved:valid?[]:['Composición requiere prerrequisitos válidos']};result.complete=!result.unresolved.length&&result.value>=result.target;}
   const levels=d.levels.filter(l=>l.nodeId===id).sort((a,b)=>+a.order-+b.order).map(l=>({...l,...metric({...l,expression:l.source+(['COUNT_DISTINCT_DAY','STREAK','MAINTENANCE'].includes(l.engine)&&l.condition?'; '+l.condition:'')},rows,daysList)}));
   const sourcePending=d.bindings.filter(b=>b.nodeId===id&&(!sourceExists(rows,b.sourceType,b.sourceId)||!preview&&!s.approvedBindings[b.id])).map(b=>b.id+': '+(b.sourceId||b.name||'sin fuente'));
   const metricRefs=expression(rule.expression)?.refs||[['tracker',String(rule.expression||'').replace(/^tracker:/,'')]];
   const unapprovedBinding=d.bindings.some(b=>b.nodeId===id&&metricRefs.some(([type,source])=>b.sourceType===type&&b.sourceId===source)&&!s.approvedBindings[b.id]);
   const needsApproval=!preview&&!['CHECKLIST','MILESTONE','MANUAL_CONFIRM'].includes(rule.engine)&&(!s.approvedRules[id]||unapprovedBinding);const unresolved=[...result.unresolved,...(needsApproval?['Regla o vínculo sin aprobar']:[])];
   const levelApproved=l=>{if(preview)return true;const refs=expression(l.source)?.refs||[['tracker',String(l.source||'').replace(/^tracker:/,'')]];return s.approvedRules[id]&&refs.every(([type,source])=>d.bindings.some(b=>b.nodeId===id&&b.sourceType===type&&b.sourceId===source&&s.approvedBindings[b.id]));};
   const complete=!blocked.length&&!unresolved.length&&Boolean(result.complete),value={...result,complete,unresolved,blocked,sourcePending,levels:levels.map(l=>({...l,complete:l.complete&&!needsApproval&&!blocked.length&&levelApproved(l)})),historical:s.conquests[id]||null,steps:steps.map(x=>({...x,done:stepDone(x,n),required:needed.includes(x)}))};memo.set(id,value);return value;
  }for(const n of d.nodes)node(n.id);const milestones=d.metadata.milestones;return {nodes:Object.fromEntries(memo),done:milestones.filter(id=>memo.get(id)?.complete).length,total:milestones.length};
 }
 async function evidence(id,target,done,day=cutData.today(),note=''){await changeState(id,s=>{require(s.status==='active','Activa la campaña para guardar evidencia real');if(done)s.evidence[target]={done:true,day,note};else delete s.evidence[target];return s;});}
 async function claim(id,rewardId){const rows=await store.readAll(),d=get(rows,id),s=state(rows,id),r=d.rewards.find(r=>r.id===rewardId),hash=await digest([id,rewardId]),awardId='campaign-'+hash,day=cutData.today();require(s.status==='active'&&r&&s.approvedRewards[rewardId],'Premio sin autorización');return scoreEngine.mutate(day,()=>store.change(all=>{
   const live=get(all,id),current=state(all,id),reward=live.rewards.find(x=>x.id===rewardId);require(current.status==='active'&&current.approvedRewards[rewardId]&&reward&&JSON.stringify(reward)===JSON.stringify(r),'La recompensa cambió');const p=project(live,current,all).nodes[r.nodeId];require(r.levelId?p.levels.some(l=>l.id===r.levelId&&l.complete):p.complete,'Faltan evidencias o requisitos');const prior=all.find(x=>x.key==='campaignAward:'+awardId);if(prior)return {};const award={key:'campaignAward:'+awardId,kind:'campaignAward',id:awardId,campaignId:id,nodeId:r.nodeId,rewardId,levelId:r.levelId||null,day,at:new Date().toISOString(),categoryId:r.categoryId,points:r.type==='points'?+r.amount:0,gold:r.type==='gold'?+r.amount:0,name:r.description,withdrawn:false,evidenceRefs:p.refs||p.steps.filter(x=>x.done).map(x=>x.id)};current.conquests[r.levelId||r.nodeId]={day,refs:award.evidenceRefs};validateRecord(award,all);return {put:[award,current]};}));}
 function projection(rows){return designs(rows).filter(r=>state(rows,r.id).share).map(r=>{const d=r.design,s=state(rows,r.id),p=project(d,s,rows);return {campaignId:r.id,name:d.metadata.name,period:{start:d.metadata.start,end:d.metadata.end},status:s.status,progress:{done:p.done,total:p.total},paths:d.paths.map(path=>({id:path.id,name:path.name,total:d.metadata.milestones.filter(id=>d.nodes.find(n=>n.id===id)?.pathId===path.id).length,done:d.metadata.milestones.filter(id=>d.nodes.find(n=>n.id===id)?.pathId===path.id&&p.nodes[id].complete).length})),nodes:d.nodes.map(n=>{const v=p.nodes[n.id];return {id:n.id,name:n.name,condition:n.condition,value:v.value,target:v.target,complete:v.complete,blocked:v.blocked,unresolved:v.unresolved,levels:v.levels.map(l=>({id:l.id,value:l.value,target:l.target,complete:l.complete})),sources:d.bindings.filter(b=>b.nodeId===n.id).map(b=>({type:b.sourceType,id:b.sourceId})),historical:v.historical};}),cards:Object.entries(s.cards).map(([id,v])=>({id,...v})),awards:rows.filter(a=>a.kind==='campaignAward'&&a.campaignId===r.id).map(a=>({id:a.id,nodeId:a.nodeId,rewardId:a.rewardId,day:a.day,gold:a.gold,points:a.points,withdrawn:a.withdrawn})),next:d.nodes.filter(n=>!p.nodes[n.id].complete&&!p.nodes[n.id].blocked.length).map(n=>n.id)};});}
 return {schema,engines,statuses,relation,required,conditional,key,stateKey,designs,get,state,blankState,validate,validateRecord,fromTables,toTables,decode,exportDesign,preview,importDesign,edit,changeState,sourceExists,sourceList,project,evidence,claim,projection,digest,counts,notify,historyFor,readSource,metric};
})();
