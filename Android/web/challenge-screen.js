'use strict';
window.challengeScreen=(()=>{
 const {n,button,icon,field,dialog,submit,confirm,close,group,showError}=cutUI;
 const {action,pageHeader,navRow,sectionTitle,collection}=components;
 const {store,today}=cutData,D=challengeData;
 const labels={discovery:'Discovery',ignition:'Ignition'},glyphs={discovery:'Compass',ignition:'Zap',forge:'Anvil'};
 const active=['accepted','running','completed'],states=D.labels;
 const captions={none:'No conseguí empezar',started:'Conseguí empezar',finished:'Realicé la actividad'};
 const shortDate=new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',dateStyle:'short',timeStyle:'short'});
 const fmt=value=>value?shortDate.format(new Date(value)):'—';
 const category=id=>scoreEngine.catalog().categories.find(c=>c.id===id);
 let root,host,routeOrigin=null,fromObjective=null,prefill='',renderId=0,flushDraft=null,clock;
 const isRoute=()=>/^#\/challenges(?:\/|$)/.test(location.hash);
 const page=()=>location.hash.replace(/^#\/challenges\/?/,'').split('/');
 const path=part=>'/challenges'+(part?'/'+part:'');
 const safe=(host,work)=>async e=>{try{await work(e);}catch(error){showError(host,error);}};
 function open(part='',link=null,text=''){
  if(!isRoute())routeOrigin=location.hash||'#/';
  fromObjective=link;
  prefill=text;
  location.hash=path(part);
 }
 function back(){
  if(!isRoute())return false;
  flushDraft?.();
  const [section]=page();
  if(section==='forge'){location.hash=routeOrigin||'/forge';routeOrigin=null;return true;}
  if(section&&section!=='item'){location.hash=fromObjective?routeOrigin||'/':path();fromObjective=null;return true;}
  if(section==='item'&&routeOrigin?.startsWith('#/donna')){location.hash=routeOrigin;return true;}
  location.hash=section?path():routeOrigin||'/';return true;
 }
 function buttonBar(parent,...buttons){const bar=n('div','ui-toolbar challenges-tools');bar.append(...buttons);parent.append(bar);return bar;}
 function selectedCategories(form,current){
  const box=n('details','challenge-categories');
  const summary=n('summary','','Categorías'+(current.length?' · '+current.length:''));box.append(summary);
  const checks=cutUI.categories().map(([id,name])=>[id,field(box,name,'checkbox',current.includes(id))]);
  form.append(box);
  return ()=>checks.filter(([,input])=>input.checked).map(([id])=>id);
 }
 function shownStatus(row,all){return states[D.state(row,all)];}
 function card(row,all){
  const node=button('Abrir '+row.title,()=>open('item/'+row.id));
  node.className='challenge-card ui-nav-row';node.dataset.status=D.state(row,all);
  const realm=scoreEngine.catalog().realms.find(r=>r.id===category(row.categories[0])?.realm);
  if(realm)node.style.setProperty('--challenge-realm',realm.color);
  const avatars=n('div','challenge-avatars');
  for(const id of row.categories.slice(0,2))avatars.append(components.avatar(id));
  if(!row.categories.length)avatars.append(icon(glyphs[row.family]));
  const copy=n('div','challenge-card-copy');
  copy.append(n('strong','',row.title),n('small','',labels[row.family]+' · '+D.modeName(all,row.family,row.modeId)+' · '+(row.minutes?row.minutes+' min':'Sin estimación')+' · '+shownStatus(row,all)),
   n('small','',row.categories.map(id=>category(id)?.name||id).join(' · ')),n('p','',row.modeId==='mystery'?row.purpose||row.requirements:row.description));
  if(row.rewards.length){
   const tokens=n('div','challenge-prizes');
   for(const reward of row.rewards)cutUI.reward(tokens,reward,true);
   copy.append(tokens);
  }
  node.replaceChildren(avatars,copy,icon('ChevronRight'));return node;
 }
 function activeRows(all){
  return D.rowsOf(all).filter(r=>{
    const state=D.state(r,all);
    return state==='completed'?(r.day||r.destination?.day)===today():['saved','accepted','running'].includes(state)||r.proactive&&state==='proposed';
   })
   .sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
 }
 function entryButtons(container){
  buttonBar(container,action('Discovery',()=>open('discovery'),'Compass','primary'),action('Ignition',()=>open('ignition'),'Zap'),
   action('Propuestas',()=>open(),'Inbox'));
 }
 function home(all){
  const rows=activeRows(all),accepted=rows.filter(r=>r.acceptedAt&&r.state!=='cancelled');
  const completed=accepted.filter(r=>D.state(r,all)==='completed').length;
  const details=n('details','cut-section'),body=n('div','cut-body challenge-home');
  components.homeDisclosure(details,'challenges');
  const summary=components.disclosure(details,{title:'Challenges',glyph:'Flag',color:'var(--color-accent)',done:completed,total:accepted.length,
   settings:()=>open('forge'),help:()=>helpCenter.contextual('challenges')});
  const configButton=summary.querySelector('[aria-label="Configurar Challenges"]');
  for(const family of ['discovery','ignition']){
   const shortcut=button(labels[family],e=>{e.preventDefault();open(family);},glyphs[family]);shortcut.title=labels[family];
   configButton.before(shortcut);
  }
  buttonBar(body,action('Propuestas',()=>open(),'Inbox'));
  if(!rows.length)body.append(n('p','ui-muted-text','Sin desafíos activos.'));
  for(const row of rows)body.append(card(row,all));
  details.append(body);return details;
 }
 function allCards(all,section){
  const rows=D.rowsOf(all).filter(r=>!section||r.family===section).filter(r=>r.state!=='cancelled').sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  if(!rows.length){host.append(n('p','ui-muted-text challenge-empty','Las propuestas guardadas aparecerán aquí.'));return;}
  const stack=n('div','challenge-cards'),groups=new Map();
  for(const row of rows){
   const key=row.requestId||row.id;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(row);
  }
  for(const alternatives of groups.values()){
   const batch=n('section','challenge-alternatives'),first=alternatives[0];
   if(first.requestId){
    const received=D.rowsOf(all).filter(row=>row.requestId===first.requestId).length;
    batch.append(n('p','challenge-batch-title',labels[first.family]+' · '+received+(received===1?' propuesta recibida':' propuestas recibidas')));
    if(received<3){
     batch.append(n('p','ui-muted-text','Respuesta incompleta · '+received+'/3'),
      action('Pedir más',()=>revise(first,'proposal.alternative',all),'Sparkles'));
    }
   }
   for(const row of alternatives)batch.append(card(row,all));
   stack.append(batch);
  }
  host.append(stack);
 }
 function requestComposer(all,family){
  const same=r=>JSON.stringify(r.link||null)===JSON.stringify(fromObjective||null);
  const existing=D.requestsOf(all).filter(r=>r.family===family&&r.state==='draft'&&!r.previous&&same(r)).at(-1);
  const draft=existing||D.draft(family,fromObjective);
  if(!existing&&fromObjective){
   const current=prefill||dailyPlan.recordFor(all,fromObjective.role,fromObjective.day)?.text||'';
   const key=family==='ignition'?'blocker':'purpose';draft[key]=current.slice(0,D.params[key]);
  }
  const form=n('form','challenge-form ui-block-form');
  const initial=JSON.stringify(draft),need=family==='ignition';
  const read={};
  const add=(key,label,kind='textarea')=>{read[key]=field(form,label,kind,draft[key]);read[key].maxLength=D.params[key];return read[key];};
  if(need)add('blocker','¿Qué se está atorando?').required=true;
  else add('purpose','¿Qué te gustaría explorar?');
  const options=D.config(all).modes[family].map(m=>[m.id,m.name]);
  const mode=field(form,'Modalidad','select',draft.modeId,need?options:[['','Automática'],...options]);
  const quick=field(form,'Tiempo','select',draft.minutes===null?'':[5,15,30].includes(draft.minutes)?String(draft.minutes):'custom',
   [['','Sin preferencia'],['5','5 min'],['15','15 min'],['30','30 min'],['custom','Tiempo libre']]);
  const length=field(form,'Minutos','number',draft.minutes||5);length.max='1440';length.min='1';length.step='1';
  function syncTime(){length.parentElement.hidden=length.disabled=quick.value!=='custom';}
  syncTime();quick.addEventListener('change',syncTime);
  if(need)add('context','Contexto adicional');
  else add('restrictions','Restricciones o condiciones');
  const categories=selectedCategories(form,draft.categories);
  if(draft.link)form.append(n('p','cut-context','Vínculo: '+dailyPlan.label(draft.link.role)+' · '+draft.link.day));
  const status=n('p','cut-context');status.setAttribute('role','status');
  const send=action(need?'Pedir intervención':'Sorpréndeme',null,glyphs[family],'primary');send.type='submit';
  form.append(send,status);host.append(form);
  let timer,busy=false;
  const payload=()=>({...draft,modeId:mode.value,minutes:quick.value==='custom'?(length.valueAsNumber||null):Number(quick.value)||null,
   categories:categories(),...Object.fromEntries(Object.entries(read).map(([key,el])=>[key,el.value.trim()]))});
  const persist=async()=>{
   clearTimeout(timer);
   const data=payload();
   if(!busy&&JSON.stringify(data)!==initial)await D.saveRequest(data);
  };
  flushDraft=()=>persist().catch(()=>{});
  form.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>persist().catch(e=>{status.textContent=e.message;}),220);});
  form.addEventListener('change',()=>{clearTimeout(timer);timer=setTimeout(()=>persist().catch(e=>{status.textContent=e.message;}),220);});
  form.onsubmit=async e=>{
   e.preventDefault();if(busy)return;
   clearTimeout(timer);
   try{
    await persist();
    if(!donna.canExchange()){
     await D.saveRequest(payload());status.textContent='Borrador guardado. Autoriza el envío en Conexión de Donna para solicitarlo.';return;
    }
    busy=true;send.disabled=true;
    await D.saveRequest(payload(),true);flushDraft=null;
    donna.sendChallenges();
    await draw();
   }catch(error){status.textContent=error.message;}
   finally{busy=false;send.disabled=false;}
  };
 }
 function requestList(all,family){
  const requests=D.requestsOf(all).filter(r=>r.family===family&&!['draft','received','cancelled'].includes(r.state));
  if(!requests.length)return;
  const queue=n('section','challenge-queue');
  queue.append(sectionTitle('Solicitudes','Inbox'),n('p','ui-muted-text','Pide a Dany que procese tus solicitudes de Challenges. La respuesta llega al leer el buzón.'));
  const readButton=action('Leer respuestas',safe(queue,async()=>{
   if(!donna.canExchange())throw Error('Revisa el permiso en Conexión de Donna');
   const feedback=await donna.readChallenges();
   if(feedback?.error)throw Error(feedback.text);
  }),'RefreshCw');
  queue.append(readButton);
  for(const r of requests.sort((a,b)=>b.createdAt.localeCompare(a.createdAt))){
   const row=n('div','challenge-queue-row');
   row.append(n('strong','',r.change||r.blocker||r.purpose||labels[r.family]),n('small','',states[r.state]+' · '+fmt(r.createdAt)));
   if(r.transportError)row.append(n('small','','El buzón rechazó el envío o no estaba disponible.'));
   if(['error','pending'].includes(r.state))row.append(action('Reintentar',safe(row,async()=>{
    if(!donna.canExchange())throw Error('Autoriza el envío en Conexión de Donna');
    await D.requestState(r.id,'pending');donna.sendChallenges();
   }),'RotateCw'));
   row.append(action('Cancelar solicitud',()=>confirm('Cancelar solicitud','Una respuesta tardía quedará descartada.',()=>D.requestState(r.id,'cancelled'),'Confirmar'),'X'));
   queue.append(row);
  }
  host.append(queue);
 }
 function editProposal(row,all){
  const form=dialog('Editar '+labels[row.family],{glyph:glyphs[row.family]});
  const options=D.config(all).modes[row.family].map(m=>[m.id,m.name]);
  const mode=field(form,'Modalidad','select',row.modeId,options),categories=selectedCategories(form,row.categories);
  const inputs={};
  for(const [key,label] of Object.entries({title:'Título',purpose:'Propósito',description:'Experiencia o instrucciones',
   success:'Criterio de éxito o finalización',start:'Primer movimiento',startCriterion:'Criterio de inicio',alternative:'Alternativa',
   requirements:'Restricciones y condiciones',character:'Personaje'})){
   const el=inputs[key]=field(form,label,key==='title'||key==='character'?'text':'textarea',row[key]);
   el.maxLength=D.texts[key];el.required=['title','description','success'].includes(key)||['start','startCriterion'].includes(key)&&row.family==='ignition';
  }
  const mins=field(form,'Duración en minutos','number',row.minutes);mins.required=false;mins.min='1';mins.max='1440';mins.step='1';
  const steps=field(form,'Pasos, uno por línea','textarea',row.steps.join('\n'));
  const editable=['proposed','saved'].includes(row.state);
  let read=null,rewardHost=null;
  if(editable){
   form.append(sectionTitle('Premio opcional','Gem'));
   rewardHost=n('div');form.append(rewardHost);
   read=collection(rewardHost,row.rewards,{positiveOnly:true});
   if(D.config(all).rewards.length)form.append(action('Usar premios de Forge',()=>{rewardHost.replaceChildren();read=collection(rewardHost,D.config(all).rewards.map(r=>({...r,id:crypto.randomUUID()})),{positiveOnly:true});},'Copy'));
   if(row.suggestions.length&&!row.rewards.length)form.append(action('Usar sugerencia de Donna',()=>{
    rewardHost.replaceChildren();
    read=collection(rewardHost,row.suggestions.map(r=>({...r,id:crypto.randomUUID(),penalty:0,normal:false,gold:0})),{positiveOnly:true});
   },'Gem'));
  }
  submit(form,'Guardar',()=>D.edit(row.id,{modeId:mode.value,categories:categories(),minutes:mins.value?mins.valueAsNumber:null,
   steps:steps.value.split('\n').map(s=>s.trim()).filter(Boolean),...Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value.trim()])),
   ...(read?{rewards:read()}:{} )}));
 }
 async function acceptProposal(row,all){
  all=await store.readAll();
  row=all.find(r=>r.key===D.challengeKey(row.id))||row;
  const form=dialog('Aceptar propuesta',{glyph:'Flag'}),days=today();
  const request=D.requestsOf(all).find(r=>r.id===row.requestId);
  const defaultRole=request?.link?.day===days?request.link.role:'';
  const type=field(form,'Destino','select',defaultRole?'objective':'independent',[
   ['independent','Challenge independiente'],['objective','Objetivo diario'],['task',"Today's To-Do"]
  ]);
  const role=field(form,'Objetivo de hoy','select',defaultRole,[['','Elegir objetivo'],...dailyPlan.slots.map(r=>r.slice(0,2))]);
  const impact=n('p','cut-context'),certain=field(form,'Confirmo el reemplazo de este objetivo','checkbox',false);
  form.append(impact);let expected=null;
  const save=submit(form,'Aceptar desafío',async()=>{
   if(type.value==='objective'&&!certain.checked)throw Error('Confirma el reemplazo');
   await D.accept(row.id,type.value,role.value,expected);
  }).querySelector('button[type=submit]');
  const sync=()=>{
   const target=type.value==='objective';
   role.parentElement.hidden=role.disabled=!target;
   role.nextElementSibling?.toggleAttribute('hidden',!target);
   certain.parentElement.hidden=!target;certain.checked=false;
   const existing=target&&role.value?(dailyPlan.recordFor(all,role.value,days)||dailyPlan.newDay(days).objectives[role.value]):null;
   expected=existing?JSON.stringify(existing):null;
   save.disabled=target&&(!existing||existing.completed===true||Boolean(existing.challengeId));
   const configured=existing&&(dailyPlan.rewardsFor(existing)||scoreEngine.defaultRewards(role.value,days,all));
   const before=configured?[configured.base,...configured.additional].map(r=>(category(r.categoryId)?.name||r.categoryId)+' +'+r.score+(r.penalty?' −'+r.penalty:'')+(r.gem?' · '+r.gem:'')).join(', '):'';
   const after=row.rewards.map(r=>(category(r.categoryId)?.name||r.categoryId)+' +'+r.points+(r.normal?' · normal':'')+(r.gold?' · dorada':'')).join(', ')||'sin premio explícito';
   impact.textContent=target?(existing?.completed===true||existing?.challengeId?'El objetivo ya está completado o vinculado. Selecciona otro destino.':
    existing?'Texto actual: '+(existing.text||'vacío')+' · Premios actuales: '+before+' · Nuevo: '+after+' · La propuesta sustituirá texto y siguiente paso sin penalización ni Pending.':'Elige uno de los seis objetivos.'):
    type.value==='task'?'Se creará una tarea opcional sin Pending, penalización ni Due.':'Se guardará como desafío opcional. Los premios elegidos se aplican al completar.';
  };
  type.addEventListener('change',sync);role.addEventListener('change',sync);sync();
 }
 function revise(row,kind,all){
  const label=kind==='proposal.revise'?'Reformular':'Otra idea';
  const form=dialog(label,{glyph:'Sparkles'});
  const source=D.requestsOf(all).find(r=>r.id===row.requestId);
  const draft=D.requestsOf(all).find(r=>r.state==='draft'&&r.previous===row.id&&r.type===kind)||
   {...D.draft(row.family,source?.link||null),type:kind,previous:row.id,categories:row.categories,modeId:row.modeId,
    minutes:row.minutes,purpose:row.purpose,restrictions:source?.restrictions||row.requirements,blocker:source?.blocker||'',
    context:source?.context||''};
  const input=field(form,'Qué quieres cambiar','textarea',draft.change);input.maxLength=D.params.change;
  input.required=kind==='proposal.revise';
  form.append(n('p','cut-context','La propuesta anterior quedará disponible.'));
  const save=()=>({...draft,change:input.value.trim()});
  input.addEventListener('change',()=>D.saveRequest(save()).catch(error=>showError(form,error)));
  submit(form,'Enviar solicitud',async()=>{
   const data=save();
   if(!donna.canExchange()){await D.saveRequest(data);throw Error('Borrador guardado. Revisa Conexión de Donna.');}
   await D.saveRequest(data,true);donna.sendChallenges();
  });
 }
 function review(row){
  const form=dialog('Valorar Discovery',{glyph:'Star'}),ratings={};
  for(const [id,label] of [['interest','Interés'],['enjoyment','Disfrute'],['utility','Utilidad']])
   ratings[id]=field(form,label,'select',row.feedback?.[id]||'',[['','Sin calificar'],...[1,2,3,4,5].map(x=>[String(x),String(x)])]);
  const note=field(form,'Comentario opcional','textarea',row.feedback?.comment);note.maxLength=1000;
  submit(form,'Guardar',()=>D.transition(row.id,'feedback',{...Object.fromEntries(Object.entries(ratings).map(([k,v])=>[k,Number(v.value)||null])),comment:note.value}));
 }
 function ignition(row){
  if(!row.startedAt||row.state==='cancelled')return;
  const area=n('section','challenge-result');area.append(sectionTitle('Resultado','Flag'));
  const result=buttonBar(area,...Object.entries(captions).map(([id,label])=>{
   const control=action(label,safe(area,()=>D.transition(row.id,'outcome',id)),null,row.outcome===id?'primary':'quiet');
   control.setAttribute('aria-pressed',String(row.outcome===id));return control;
  }));
  const allowed=row.modeId==='clock'||row.minutes>0;
  if(allowed&&!row.outcome){
   const timer=n('output','challenge-timer');timer.setAttribute('aria-label','Tiempo restante');
   if(row.timerUntil){
    const paint=()=>{const remaining=Math.max(0,Math.ceil((Date.parse(row.timerUntil)-Date.now())/1000));
     timer.textContent=remaining?Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):'Tiempo terminado';};
    paint();clock=setInterval(paint,500);
    result.append(timer,action('Cancelar temporizador',safe(area,()=>D.transition(row.id,'timer',null)),'X'));
   }else result.append(action('Iniciar temporizador',safe(area,()=>D.transition(row.id,'timer',row.minutes||5)),'Timer'));
  }
  host.append(area);
 }
 function detail(id,all){
  const row=all.find(r=>r.key===D.challengeKey(id));
  if(!row){host.append(n('p','ui-muted-text','La propuesta no está disponible.'));return;}
  if(row.discarded){host.append(n('p','ui-muted-text','Propuesta descartada.'));const feedback=donnaFeedback.rowOf(all),previous=donnaFeedback.latest(feedback,{targetType:'challengeProposal',proposalId:row.id});if(previous)donnaFeedback.editor(host,{targetType:'challengeProposal',proposalId:row.id,targetTitle:previous.targetTitle,targetBody:previous.targetBody},feedback);return;}
  const s=D.state(row,all),related=D.rowsOf(all).filter(p=>p.family===row.family&&p.state!=='cancelled'&&
   (row.requestId?p.requestId===row.requestId:p.id===row.id)).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  const at=related.findIndex(p=>p.id===row.id);
  if(at>=0&&related.length>1){
   const prev=button('Propuesta anterior',()=>open('item/'+related[at-1].id),'ChevronLeft');
   const next=button('Propuesta siguiente',()=>open('item/'+related[at+1].id),'ChevronRight');
   prev.disabled=at===0;next.disabled=at===related.length-1;
   const bar=buttonBar(host,prev,n('span','',(at+1)+'/'+related.length),next);bar.classList.add('challenge-pager');
  }
  const intro=n('article','challenge-detail ui-reading-copy');
  const cats=n('div','challenge-category-line');
  for(const id of row.categories){
   const cat=category(id),part=n('span','');part.append(components.avatar(id),n('span','',cat?.name||id));cats.append(part);
  }
  if(row.categories.length)intro.append(cats);
  intro.append(n('h2','',row.title),n('p','ui-muted-text',D.modeName(all,row.family,row.modeId)+' · '+shownStatus(row,all)+(row.minutes?' · '+row.minutes+' min':'')));
  if(row.destination)intro.append(n('p','ui-muted-text',row.destination.type==='task'?"Vinculado a Today's To-Do":'Vinculado a '+dailyPlan.label(row.destination.role)+' · '+row.destination.day));
  const linked=row.destination?.type==='task'?all.find(r=>r.key==='cutTask:'+row.destination.id):
   row.destination?.type==='objective'?dailyPlan.recordFor(all,row.destination.role,row.destination.day):null;
  if(linked)intro.append(n('p','ui-muted-text','Registro vinculado: '+(linked.text??[linked.name,linked.description].filter(Boolean).join(' — '))));
  const sourceRequest=D.requestsOf(all).find(r=>r.id===row.requestId);
  if(row.family==='ignition'&&sourceRequest?.link)intro.append(n('p','ui-muted-text','Intervención para '+dailyPlan.label(sourceRequest.link.role)+'. Su resultado no completa el objetivo.'));
  if(row.dataAt)intro.append(n('p','ui-muted-text','Datos de Donna · '+fmt(row.dataAt)+(Date.now()-Date.parse(row.dataAt)>6*3600000?' · Pueden estar desactualizados.':'')));
  if(row.proactive)intro.append(n('p','ui-muted-text','Sugerencia opcional de AutoDonna'));
  if(row.character)intro.append(n('p','','Personaje: '+row.character));
  const mystery=row.family==='discovery'&&row.modeId==='mystery';
  const movement=['Primer movimiento',!mystery||row.revealed?row.start:null];
  const body=[['Propósito',row.purpose],['Condiciones',row.requirements],
   ...(row.family==='ignition'?[movement,['Criterio de inicio',row.startCriterion]]:[]),
   ['Experiencia',!mystery||row.revealed?row.description:null],...(row.family==='discovery'?[movement]:[]),
   ['Éxito o finalización',row.success],['Alternativa',!mystery||row.revealed?row.alternative:null]];
  for(const [title,text] of body)if(text)intro.append(n('h3','',title),n('p','',text));
  const visible=mystery?row.steps.slice(0,row.revealed):row.steps;
  if(visible.length){const list=n('ol');for(const text of visible)list.append(n('li','',text));intro.append(list);}
  else if(mystery)intro.append(n('p','ui-muted-text','Los pasos se revelan al avanzar. Revisa las condiciones antes de aceptar.'));
  if(mystery&&active.includes(s)&&row.revealed<Math.max(1,row.steps.length))
   intro.append(action('Revelar siguiente paso',safe(intro,()=>D.transition(row.id,'reveal')),'Eye'));
  if(row.suggestions.length)intro.append(n('p','ui-muted-text','Sugerencia de Donna · '+row.suggestions.map(r=>(category(r.categoryId)?.name||r.categoryId)+' +'+r.points).join(' · ')));
  if(row.rewards.length){const awards=n('div','challenge-prizes');for(const rule of row.rewards)cutUI.reward(awards,rule,true);intro.append(awards);}
  donnaFeedback.editor(intro,donnaFeedback.proposalTarget(row),donnaFeedback.rowOf(all));
  host.append(intro);
  if(s==='cancelled')return;
  if(row.family==='ignition')ignition(row);
  const tool=(label,fn,glyph,style)=>action(label,safe(host,fn),glyph,style);
  const editLinked=()=>{
   if(row.destination.type==='objective')return dailyPlanUI.editLinked(row.destination.role,row.destination.day);
   if(linked)return cutHome.editTask(linked.day||today(),linked,draw);
  };
  const buttons=[row.destination?action('Editar destino',safe(host,editLinked),'SquarePen'):
   action('Editar',()=>editProposal(row,all),'SquarePen')];
  if(['proposed','saved'].includes(s)){
   buttons.unshift(row.family==='discovery'?action('Aceptar',()=>acceptProposal(row,all),'Check','primary'):
    tool('Iniciar ahora',()=>D.transition(row.id,'start'),'Play','primary'));
   if(s==='proposed')buttons.push(tool(row.family==='ignition'?'Guardar como Challenge':'Guardar',()=>D.transition(row.id,'save'),'Bookmark'));
  }
  if(active.includes(s)){
   if(row.family==='discovery'){
    if(s==='accepted'&&!row.destination)buttons.unshift(tool('Iniciar',()=>D.transition(row.id,'start'),'Play'));
    if(s==='completed')buttons.unshift(tool('Deshacer',()=>D.transition(row.id,'undo'),'Undo2'),action('Valorar',()=>review(row),'Star'));
    else buttons.unshift(tool('Completar',()=>D.transition(row.id,'complete'),'Check','primary'));
   }
   if(row.family==='ignition'&&s==='accepted'&&!row.startedAt)buttons.unshift(tool('Iniciar ahora',()=>D.transition(row.id,'start'),'Play','primary'));
  }
  buttons.push(action('Otra idea',()=>revise(row,'proposal.alternative',all),'Shuffle'),
   action('Reformular',()=>revise(row,'proposal.revise',all),'Sparkles'),
   action(active.includes(s)?'Cancelar desafío':'Descartar',()=>confirm(active.includes(s)?'Cancelar desafío':'Descartar propuesta',
    row.title,()=>D.transition(row.id,'cancel'),active.includes(s)?'Confirmar':'Descartar'),'X'));
  buttonBar(host,...buttons);
  requestList(all,row.family);
 }
 function modeEditor(family,mode){
  const form=dialog('Editar modalidad',{glyph:glyphs[family]});
  const name=field(form,'Nombre','text',mode.name);name.required=true;name.maxLength=80;
  const description=field(form,'Descripción','textarea',mode.description);description.maxLength=600;
  const rules=field(form,'Instrucciones de generación','textarea',mode.instructions);rules.required=true;rules.maxLength=1600;
  const readIcon=cutUI.iconPicker(form,mode.icon);
  submit(form,'Guardar',async()=>{
   const current=D.config(await store.readAll());
   const modes=current.modes[family].map(m=>m.id===mode.id?{...m,name:name.value.trim(),description:description.value.trim(),
    instructions:rules.value.trim(),icon:readIcon()}:m);
   await D.saveConfig({...current,modes:{...current.modes,[family]:modes}});
  });
 }
 function forge(all){
  const settings=D.config(all);
  const form=n('form','challenge-form ui-block-form'),visible=field(form,'Mostrar Challenges en Inicio','checkbox',displayPreferences.visible('challenges'));
  const count=field(form,'Máximo de sugerencias Discovery por día','number',settings.proactive);count.min='0';count.max='5';count.step='1';
  form.append(sectionTitle('Premios reutilizables','Gem'),n('p','cut-context','Puedes elegir estos premios al editar una propuesta.'));
  const awards=collection(form,settings.rewards,{positiveOnly:true});
  const save=action('Guardar configuración',null,'Check','primary');save.type='submit';form.append(save);host.append(form);
  const saveSettings=safe(form,async()=>{
   const current=D.config(await store.readAll());
   await D.saveConfig({...current,proactive:count.valueAsNumber,rewards:awards()});
   displayPreferences.setVisible('challenges',visible.checked);
  });
  form.onsubmit=e=>{e.preventDefault();saveSettings();};
  for(const [family,list] of Object.entries(settings.modes)){
   host.append(sectionTitle(labels[family],glyphs[family]));
   for(const mode of list)host.append(navRow(mode.name,mode.icon,()=>modeEditor(family,mode),mode.description));
  }
 }
 async function draw(){
  const ticket=++renderId;
  if(!root?.isConnected||!isRoute())return;
  const all=await store.readAll();
  if(ticket!==renderId||!root?.isConnected||!isRoute())return;
  const [section,id]=page();
  clearInterval(clock);host.replaceChildren();
  if(section==='forge'){forge(all);return;}
  if(section==='item'){detail(id,all);return;}
  if(labels[section]){requestComposer(all,section);requestList(all,section);allCards(all,section);return;}
  entryButtons(host);
  buttonBar(host,action('Conexión de Donna',()=>donna.settings(),'Settings'));
  allCards(all);
 }
 function mount(main){
  const [section]=page();
  root=n('section','ui-page');host=n('div','ui-page-body');
  root.append(pageHeader(labels[section]||(section==='forge'?'Challenges · The Forge':'Challenges'),glyphs[section]||'Flag',back,
   [button('Ayuda de Challenges',()=>helpCenter.contextual('challenges'),'CircleHelp')]),host);
  main.replaceChildren(root);draw().catch(e=>showError(host,e));
 }
 function refresh(){
  if(!isRoute()||!root?.isConnected)return;
  if(labels[page()[0]]&&host.querySelector('form')?.contains(document.activeElement)){
   const section=page()[0];
   host.querySelectorAll('.challenge-queue,.challenge-cards,.challenge-empty').forEach(node=>node.remove());
   store.readAll().then(all=>{if(root?.isConnected&&page()[0]===section){requestList(all,section);allCards(all,section);}}).catch(()=>{});
   return;
  }
  draw().catch(e=>showError(host,e));
 }
 window.addEventListener('gamify-challenges-changed',refresh);
 window.addEventListener('gamify-daily-changed',()=>{if(page()[0]==='item')refresh();});
 window.addEventListener('hashchange',()=>{clearInterval(clock);flushDraft?.();flushDraft=null;});
 return {open,back,mount,isRoute,home};
})();
