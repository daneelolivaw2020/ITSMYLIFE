'use strict';
window.donnaFeedback=(()=>{
 const key='donna:feedback',store=cutData.store;
 const sections={psychological:'Psicológica',analytical:'Analítica',strategic:'Estratégica',predictive:'Predictiva',creative:'Creativa',transformative:'Transformadora',recuperative:'Recuperativa',adaptive:'Adaptativa'};
 const hypothesis=[['accurate','Acertada'],['partial','Parcialmente'],['incorrect','Incorrecta'],['unsure','No lo sé']];
 const proposal=[['useful','Útil'],['revise','Modificar'],['discard','Descartar'],['unsure','No lo sé']];
 const ratings={hypothesis,observation:hypothesis,interpretation:hypothesis,proposal,strategy:proposal,experiment:proposal,prediction:[['plausible','Plausible'],['partial','Parcialmente'],['implausible','No me parece'],['unsure','No lo sé']],challengeProposal:[['interested','Me interesa'],['revise','Modificar'],['discard','Descartar']]};
 const reasons=[['irrelevant','Irrelevante'],['impractical','Poco práctica'],['obvious','Obvia'],['repetitive','Repetitiva'],['other','Otro']];
 const empty=()=>({key,kind:'donnaFeedback',events:[],receipts:[]});
 const rowOf=rows=>rows.find(r=>r.key===key)||empty();
 const str=(v,max)=>typeof v==='string'&&v.length<=max&&!!v.trim();
 const id=v=>str(v,200);
 const instant=v=>typeof v==='string'&&/T.*(?:Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
 function parseSections(value){
  if(value===undefined)return undefined;
  if(!Array.isArray(value))throw Error('Secciones Donna inválidas');
  const ids=new Set(),kinds=new Set();
  return value.map(s=>{
   if(!Object.hasOwn(sections,s?.kind)||kinds.has(s.kind)||!Array.isArray(s.items))throw Error('Sección Donna inválida');
   kinds.add(s.kind);
   return {kind:s.kind,items:s.items.map(i=>{
    if(!id(i?.id)||ids.has(i.id)||i.kind==='challengeProposal'||!Object.hasOwn(ratings,i.kind)||typeof i.body!=='string'||!i.body.trim()||i.title!=null&&(typeof i.title!=='string'||i.title.length>180))throw Error('Aportación Donna inválida');
    ids.add(i.id);return {id:i.id,kind:i.kind,...(i.title?.trim()?{title:i.title}:{}),body:i.body};
   })};
  });
 }
 function itemTarget(message,section,item){return {targetType:'donnaItem',messageId:message.id,itemId:item.id,sectionKind:section.kind,itemKind:item.kind,...(item.title?{targetTitle:item.title}:{}),targetBody:item.body};}
 function proposalTarget(row){return {targetType:'challengeProposal',proposalId:row.id,targetTitle:row.title,
  targetBody:[row.purpose,row.description,row.requirements,row.start,row.startCriterion,row.success,row.alternative,...(row.steps||[])].filter(Boolean).join('\n\n')};}
 const sameTarget=(a,b)=>a.targetType===b.targetType&&(a.targetType==='donnaItem'?a.messageId===b.messageId&&a.itemId===b.itemId:a.proposalId===b.proposalId);
 const latest=(row,target)=>row.events.filter(e=>sameTarget(e,target)).at(-1);
 function checkEvent(e){
  if(!id(e?.id)||!instant(e.createdAt)||!['donnaItem','challengeProposal'].includes(e.targetType)||typeof e.targetBody!=='string'||!e.targetBody.trim()||e.targetTitle!=null&&!str(e.targetTitle,1000)||e.supersedesId!=null&&!id(e.supersedesId))throw Error('Feedback Donna inválido');
  const item=e.targetType==='donnaItem';
  if(item&&(!id(e.messageId)||!id(e.itemId)||!Object.hasOwn(sections,e.sectionKind)||e.itemKind==='challengeProposal'||!Object.hasOwn(ratings,e.itemKind))||!item&&!id(e.proposalId))throw Error('Destino de feedback inválido');
  if(e.rating!==null&&!ratings[item?e.itemKind:'challengeProposal'].some(([v])=>v===e.rating)||e.reason!==undefined&&(item||!reasons.some(([v])=>v===e.reason))||e.comment!==undefined&&typeof e.comment!=='string'||!e.rating&&!e.reason&&!e.comment?.trim())throw Error('Evaluación inválida');
 }
 function validateAck(a){if(!id(a?.id)||!id(a.feedbackId)||!instant(a.processedAt)||!str(a.summary,12000))throw Error('Recibo de feedback inválido');return {id:a.id,feedbackId:a.feedbackId,processedAt:a.processedAt,summary:a.summary};}
 function validateRecord(row){
  if(row.key!==key||row.kind!=='donnaFeedback'||!Array.isArray(row.events)||!Array.isArray(row.receipts))throw Error('Feedback local inválido');
  const seen=new Map(),ackIds=new Set();
  for(const e of row.events){checkEvent(e);if(seen.has(e.id)||e.supersedesId&&(!seen.has(e.supersedesId)||!sameTarget(seen.get(e.supersedesId),e)))throw Error('Corrección inválida');
   if(e.sentAt!==undefined&&!instant(e.sentAt))throw Error('Envío inválido');
   if(e.ack){const a=validateAck(e.ack);if(a.feedbackId!==e.id||ackIds.has(a.id))throw Error('Recibo duplicado');ackIds.add(a.id);}seen.set(e.id,e);}
  if(new Set(row.receipts).size!==row.receipts.length||row.receipts.some(v=>!ackIds.has(v)))throw Error('Confirmación de feedback inválida');
 }
 async function save(target,{rating=null,reason,comment=''}){
  comment=comment.trim();reason=reason||undefined;rating=rating||null;
  if(!rating&&!reason&&!comment)throw Error('Escribe una observación o selecciona una evaluación.');
  const result=await store.change(rows=>{
   const row=rowOf(rows),old=latest(row,target);
   if(old&&old.rating===rating&&old.reason===reason&&(old.comment||'')===comment)return {result:old};
   const event={...target,id:crypto.randomUUID(),createdAt:new Date().toISOString(),rating,...(reason?{reason}:{}),...(comment?{comment}:{}),...(old?{supersedesId:old.id}:{})};
   checkEvent(event);return {put:[{...row,events:[...row.events,event]}],result:event};
  });
  window.dispatchEvent(new Event('gamify-donna-feedback-changed'));return result;
 }
 function prepare(rows){const row=rowOf(rows);return {version:1,events:row.events.filter(e=>!e.ack).map(({sentAt,ack,...event})=>event),receivedFeedbackAckIds:row.receipts};}
 async function sent(ids,at){if(!ids.length)return;const wanted=new Set(ids);await store.change(rows=>{const row=rowOf(rows);const events=row.events.map(e=>wanted.has(e.id)&&!e.sentAt&&!e.ack?{...e,sentAt:at}:e);return events.some((e,i)=>e!==row.events[i])?{put:[{...row,events}]}:{};});window.dispatchEvent(new Event('gamify-donna-feedback-status'));}
 async function ingest(raw){
  const ext=(typeof raw==='string'?JSON.parse(raw):raw).donnaFeedback;
  if(ext!==undefined&&(ext.version!==1||!Array.isArray(ext.acknowledgements)))throw Error('Recibos Donna incompatibles');
  const incoming=(ext?.acknowledgements||[]).map(validateAck);
  await store.change(rows=>{
   const row=rowOf(rows),events=row.events.slice(),receipts=[],ackIds=new Set(events.flatMap(e=>e.ack?[e.ack.id]:[]));
   for(const ack of incoming){const i=events.findIndex(e=>e.id===ack.feedbackId);if(i<0)continue;const known=events[i].ack;
    if(known&&JSON.stringify(known)!==JSON.stringify(ack)||!known&&ackIds.has(ack.id))continue;
    if(!known){events[i]={...events[i],ack};ackIds.add(ack.id);}
    if(!receipts.includes(ack.id))receipts.push(ack.id);
   }
   return events.some((e,i)=>e!==row.events[i])||JSON.stringify(receipts)!==JSON.stringify(row.receipts)?{put:[{...row,events,receipts}]}:{};
  });window.dispatchEvent(new Event('gamify-donna-feedback-status'));
 }
 function merge(current=empty(),restored=empty()){
  const map=new Map(restored.events.map(e=>[e.id,e]));for(const e of current.events){const old=map.get(e.id);map.set(e.id,{...old,...e,ack:e.ack||old?.ack,sentAt:e.sentAt||old?.sentAt});}
  const events=[...map.values()];
  return {...empty(),events,receipts:[...new Set([...current.receipts,...restored.receipts])]};
 }
 function editor(host,target,row){
  const {n,field,button}=cutUI;const box=viewTemplates.node("donna-feedback-editor-box"),old=latest(row,target),kind=target.targetType==='donnaItem'?target.itemKind:'challengeProposal';
  let rating=old?.rating||null;
  const choices=viewTemplates.node("donna-feedback-editor-choices");
  for(const [value,label] of ratings[kind]){
   const choice=button(label,()=>{rating=rating===value?null:value;for(const b of choices.children)b.setAttribute('aria-pressed',String(b.dataset.rating===rating));});
   choice.textContent=value==='partial'?'Parcial':label;choice.dataset.rating=value;
   choice.dataset.tone=['accurate','useful','plausible','interested'].includes(value)?'positive':['partial','revise'].includes(value)?'middle':['incorrect','discard','implausible'].includes(value)?'negative':'neutral';
   choice.setAttribute('aria-pressed',String(rating===value));viewTemplates.place(choices, "donna-feedback-editor-choices-append", "append", choice);
  }viewTemplates.place(box, "donna-feedback-editor-box-append", "append", choices);
  const reason=kind==='challengeProposal'?field(box,'Motivo','select',old?.reason||'',[['','Sin motivo'],...reasons]):null;
  const comment=viewTemplates.node("donna-feedback-editor-comment");comment.value=old?.comment||'';viewTemplates.place(box, "donna-feedback-editor-box-append-2", "append", comment);
  const status=viewTemplates.node("donna-feedback-editor-status");
  const refresh=event=>{status.textContent=event?.ack?'Procesada · '+event.ack.summary:event?.sentAt?'Enviada':event?'Pendiente':'';};refresh(old);
  const updateStatus=async()=>{if(box.isConnected)refresh(latest(rowOf(await store.readAll()),target));};
  const listener=()=>{if(!box.isConnected){window.removeEventListener('gamify-donna-feedback-status',listener);return;}updateStatus();};window.addEventListener('gamify-donna-feedback-status',listener);
  const saveButton=button('Guardar evaluación',async()=>{saveButton.disabled=true;try{const saved=await save(target,{rating,reason:reason?.value,comment:comment.value});refresh(saved);}catch(e){status.textContent=e.message;}finally{saveButton.disabled=false;}});
  saveButton.textContent='Save';saveButton.className='ui-action ui-action-field donna-save';viewTemplates.place(box, "donna-feedback-editor-box-append-3", "append", status,saveButton);viewTemplates.place(host, "donna-feedback-editor-content-append", "append", box);
 }
 return {sections,parseSections,itemTarget,proposalTarget,rowOf,latest,save,prepare,sent,ingest,validateRecord,merge,editor};
})();
