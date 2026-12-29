'use strict';
window.donna=(()=>{
 const {n,button,icon,field,dialog,group,submit,confirm,close,copyText}=cutUI;
 const legacyKey='donna-local',pauseKey='donna-pause',metaKey='donna-exchange-status';
 const errors={unconfigured:'Conexión sin configurar.',credential:'Credencial de Notion no válida.',
  access:'La integración necesita acceso al buzón privado.',privacy:'No se pudo confirmar el permiso o la privacidad del buzón.',
  payload:'El buzón no contiene JSON compatible.',size:'El intercambio supera el tamaño permitido.',
  network:'No hay conexión con Notion.',rate:'Notion pidió esperar.',storage:'No se pudo acceder al almacenamiento.'};
 const optionKeys=['names','objectives','health','logs'];
 const load=key=>{try{return JSON.parse(localStorage.getItem(key)||'{}');}catch{return {};}};
 const native=()=>window.DonnaNotion;
 const configured=()=>Boolean(native()?.configured());
 const isRoute=()=>location.hash==='#/donna';
 const clock=new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',dateStyle:'short',timeStyle:'short'});
 const compactClock=new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const fmt=value=>value&&Number.isFinite(Date.parse(value))?clock.format(new Date(value)):'—';
 const readCount=()=>inbox.messages.filter(m=>!m.read).length;
 const source=m=>m.mode==='auto'?'AutoDonna':'ManualDonna';
 const key=donnaData.empty().key;
 const requests=new Map();
 let inbox=donnaData.empty(),connection={enabled:false,pausePending:false,options:{}};
 let meta=load(metaKey),feedback={},origin='#/',host,selected,bodyScroll,shown;
 const busy={read:false,write:false};
 let ready=false,dirty=true,automaticRunning=false,resumeRequested=false,lastAutomaticRead=0,lastAttempt=0,priorityDone='',requestWrite=false;
 const priorityTimes=new Set(['07:59','13:59','16:59','21:59']);
 const priorityClock=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Mexico_City',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 function saveConnection(value){
  if(!native()?.saveConnectionSettings(JSON.stringify(value)))throw Error('storage');
  connection=value;
 }
 function getInbox(){return cutData.store.get(key).then(row=>row||donnaData.empty());}
 async function changeInbox(change){
  await cutData.store.change(rows=>{
   const old=rows.find(row=>row.key===key);
   const next=change(old||donnaData.empty(),old);
   return {put:next?[next]:[]};
  });
  inbox=await getInbox();update();
 }
 async function migrate(){
  const legacy=load(legacyKey);
  const nativeSettings=native()?.connectionSettings();
  if(nativeSettings)connection=JSON.parse(nativeSettings);
  else if(native()){
   const enabled=configured()&&legacy.live===true&&legacy.verified===true;
   saveConnection({enabled,pausePending:!enabled&&localStorage.getItem(pauseKey)==='1',
    options:Object.fromEntries(optionKeys.map(k=>[k,legacy.options?.[k]===true]))});
  }
  if(localStorage.getItem(legacyKey)){
   const discardedRead=new Set(Array.isArray(legacy.read)?legacy.read:[]);
   const recovered=(Array.isArray(legacy.messages)?legacy.messages:[]).flatMap(item=>{
    try{return donnaData.messages({schema:donnaData.output,messages:[item]}).map(m=>({...m,read:discardedRead.has(m.id)}));}
    catch{return [];}
   });
   if(recovered.length)await changeInbox(row=>donnaData.merge(row,{...donnaData.empty(),messages:recovered}));
   meta={read:meta.read||legacy.lastRead,write:meta.write||(legacy.lastSent?.mode==='live'?legacy.lastSent.at:null)};
   localStorage.setItem(metaKey,JSON.stringify(meta));
   if(native()){localStorage.removeItem(legacyKey);localStorage.removeItem(pauseKey);}
  }
 }
 function badge(){
  const link=document.querySelector('.hud-donna'),pill=link?.querySelector('.hud-badge');
  if(!pill)return;
  const count=readCount();pill.hidden=!count;pill.textContent=count;
  link.setAttribute('aria-label',count?'Donna · '+count+' sin leer':'Donna');
 }
 function update(){badge();if(host?.isConnected&&isRoute())draw();}
 function complete(ticket,value,error){
  const pending=requests.get(ticket);if(!pending)return;
  requests.delete(ticket);clearTimeout(pending.timer);error?pending.reject(Error(error)):pending.resolve(value);
 }
 function request(method,...args){
  return new Promise((resolve,reject)=>{
   const ticket=crypto.randomUUID(),timer=setTimeout(()=>complete(ticket,null,'network'),180000);
   requests.set(ticket,{resolve,reject,timer});
   try{native()[method](ticket,...args);}catch{complete(ticket,null,'network');}
  });
 }
 function success(kind,summary,manual){
  meta[kind]=new Date().toISOString();localStorage.setItem(metaKey,JSON.stringify(meta));
  if(manual||feedback[kind]?.error)feedback[kind]={text:summary};
 }
 function status(){
  if(connection.pausePending)return 'Pausa pendiente de confirmación en Notion.';
  if(!configured())return errors.unconfigured;
  return connection.enabled?'Publicación autorizada.':'Publicación pausada · autoriza datos reales en Conexión.';
 }
 const canExchange=()=>ready&&configured()&&connection.enabled&&!connection.pausePending;
 function sendChallenges(){
  if(!canExchange())return;
  requestWrite=true;dirty=true;
  return flushChallenges();
 }
 function flushChallenges(){
  if(!requestWrite||!canExchange()||busy.write||document.hidden)return;
  requestWrite=false;return perform('write');
 }
 async function perform(kind,{manual=false}={}){
  if(!ready||document.hidden||!configured()||busy[kind])return;
  if(kind==='write'&&!connection.enabled&&!connection.pausePending)return;
  const settingsAtStart=connection;
  busy[kind]=true;
  if(kind==='write'){dirty=false;lastAttempt=Date.now();}
  if(manual)feedback[kind]={text:kind==='read'?'Leyendo…':'Escribiendo…'};
  update();
  let sentRequests=[],sentFeedback=[],publicationAt=null;
  try{
   if(kind==='read'){
    const result=JSON.parse(await request('exchange','',true));
    if(result.readError||result.output===null)throw Error(result.readError||'payload');
    let received;
    try{received=donnaData.messages(result.output);}catch{throw Error('payload');}
    let invalidReceipts=false;
    if(connection.enabled){
      try{const prior=JSON.stringify(donnaFeedback.prepare(await cutData.store.readAll()));
       await donnaFeedback.ingest(result.output);
       dirty||=prior!==JSON.stringify(donnaFeedback.prepare(await cutData.store.readAll()));
      }catch{invalidReceipts=true;}
      try{
        const known=await challengeExchange.ingest(result.output);
        received=received.filter(m=>!m.challengeProposalId||known.has(m.challengeProposalId));
      }catch{
        received=received.filter(m=>!m.challengeProposalId);
      }
    }else received=received.filter(m=>!m.challengeProposalId);
    const before=JSON.stringify(donnaData.receipts(inbox));
    let newest=null;
    try{
     if(received.length||inbox.pending.length)await changeInbox(row=>{
      const pending=received.map(m=>m.id);
      const known=new Set([...row.messages,...row.discarded].map(m=>m.id));
      const fresh=received.filter(m=>!known.has(m.id));
      if(manual&&fresh.length)newest=fresh.at(-1).id;
      if(!fresh.length&&pending.length===row.pending.length&&pending.every(id=>row.pending.includes(id)))return;
      return {...donnaData.merge(row,{...donnaData.empty(),messages:fresh.map(m=>({...m,read:false}))}),pending};
     });
    }catch{throw Error('storage');}
    if(newest&&isRoute()){selected=newest;update();}
    dirty||=before!==JSON.stringify(donnaData.receipts(inbox));
    success(kind,'Lectura confirmada.',manual);
    if(invalidReceipts)feedback.read={error:true,text:'Mensajes recibidos · recibos de evaluación inválidos.'};
   }else{
    const pause=settingsAtStart.pausePending,day=cutData.today();
    let publication='pause',fingerprint='';
    if(!pause){
     const rows=await cutData.store.readAll();
     if(connection!==settingsAtStart){dirty=true;return;}
     const data=donnaData.project(rows,settingsAtStart.options);
     data.receivedMessageIds=donnaData.receipts(rows.find(row=>row.key===key)||donnaData.empty(),day);
     sentRequests=challengeExchange.prepare(rows,data);
     data.donnaFeedback=donnaFeedback.prepare(rows);sentFeedback=data.donnaFeedback.events.map(e=>e.id);
     const campaigns=campaignData.projection(rows);if(campaigns.length)data.campaignData={version:1,campaigns};
     publicationAt=data.publishedAt;
     const partitioned=Boolean(native()?.partitionedEnabled?.());
     const bytes=new TextEncoder().encode(JSON.stringify({...data,publishedAt:null,partitioned}));
     fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
     if(fingerprint===meta.fingerprint&&!native()?.partitionRecoveryPending?.()&&!manual)return;
     publication=JSON.stringify(partitioned?{...await donnaPartitions.prepare(data),verifyParts:manual}:data);
     if(!partitioned&&publication.length>188000)throw Error('size');
    }
    if(document.hidden||connection!==settingsAtStart){dirty=true;return;}
    const result=JSON.parse(await request('exchange',publication,false));
    if(!result.published)throw Error(result.writeError||'payload');
    if(pause&&connection===settingsAtStart)saveConnection({...connection,pausePending:false});
    else if(!pause){
     meta.fingerprint=fingerprint;meta.sentDay=day;
     await challengeExchange.finishWrite(sentRequests,publicationAt,null);
     await donnaFeedback.sent(sentFeedback,publicationAt);
    }
    success(kind,pause?'Pausa confirmada.':'Escritura confirmada.',manual);
   }
  }catch(error){
   feedback[kind]={error:true,text:errors[error.message]||errors.storage};
   if(kind==='write'){
    dirty=true;
    if(sentRequests.length)try{await challengeExchange.finishWrite(sentRequests,publicationAt,error.message);}catch{}
   }
  }finally{
   busy[kind]=false;update();
   if(kind==='write'&&connection!==settingsAtStart&&(connection.enabled||connection.pausePending))perform('write');
   if(kind==='write')flushChallenges();
  }
  return feedback[kind];
 }
 async function automatic(resume=false){
  resumeRequested||=resume;
  if(!ready||document.hidden||!configured()||automaticRunning||busy.read||busy.write)return;
  resume=resumeRequested;resumeRequested=false;
  automaticRunning=true;
  try{
   const now=Date.now(),day=cutData.today(),slot=priorityClock.format(now),priority=day+' '+slot;
   const atPriority=priorityTimes.has(slot)&&priorityDone!==priority;
   const read=async()=>{
    if(Date.now()-lastAutomaticRead<(resume?3000:90000))return;
    lastAutomaticRead=Date.now();
    await perform('read');
   };
   if(!atPriority)await read();
   const recent=Date.parse(meta.write)||0;
   const changed=dirty||!meta.fingerprint||meta.sentDay!==day||native()?.partitionRecoveryPending?.();
   const due=resume||atPriority||now-recent>=900000;
   if((connection.pausePending||changed&&due)&&(resume||now-lastAttempt>=30000)){
    await perform('write');
    if(atPriority&&!dirty)priorityDone=priority;
   }
   if(atPriority)await read();
  }finally{automaticRunning=false;}
 }
 async function start(){
  if(ready)return;
  try{await migrate();await challengeData.cleanDiscarded();inbox=await getInbox();}
  catch{feedback.read={error:true,text:errors.storage};update();return;}
  ready=true;update();
  window.addEventListener('gamify-daily-changed',()=>{dirty=true;});
  window.addEventListener('gamify-challenges-changed',()=>{dirty=true;});
  window.addEventListener('gamify-donna-feedback-changed',()=>{dirty=true;sendChallenges();});
  window.addEventListener('gamify-data-restored',async()=>{try{await challengeData.cleanDiscarded();inbox=await getInbox();update();}catch{feedback.read={error:true,text:errors.storage};update();}});
  for(const event of ['focus','online','donna-foreground'])window.addEventListener(event,()=>automatic(true));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)automatic(true);});
  setInterval(()=>automatic(),5000);automatic(true);
 }
 function open(){
  if(!isRoute()){origin=location.hash||'#/';location.hash='/donna';}
  else perform('read');
 }
 function back(){if(!isRoute())return false;host=null;location.hash=origin;return true;}
 function select(id){selected=id;update();}
 function markRead(id){
  if(document.hidden||!id)return;
  changeInbox(row=>{
   const item=row.messages.find(m=>m.id===id);
   if(item&&!item.read)return {...row,messages:row.messages.map(m=>m.id===id?{...m,read:true}:m)};
  }).catch(()=>{feedback.read={error:true,text:errors.storage};update();});
 }
 function mount(main,{preserveSelection=false}={}){
  const previousScroll=preserveSelection?bodyScroll?.scrollTop||0:0;
  const screen=viewTemplates.node("donna-mount-screen");
  const header=components.pageHeader('Donna','MessageCircle',back,[button('Ayuda de Donna',()=>helpCenter.contextual('donna'),'CircleHelp')]);
  host=viewTemplates.node("donna-mount-host");viewTemplates.place(screen, "donna-mount-screen-append", "append", header,host);viewTemplates.place(main, "donna-mount-content-replace-children", "replaceChildren", screen);
  if(!preserveSelection)selected=null;shown=null;bodyScroll=null;update();
  if(previousScroll)requestAnimationFrame(()=>{if(bodyScroll)bodyScroll.scrollTop=previousScroll;});perform('read');
 }
 function index(){
  const form=dialog('Índice de Donna',{glyph:'List'});
  form.classList.add('donna-index');
  for(const m of donnaData.sorted([...inbox.messages])){
   const title=m.title||m.body.replace(/\s+/g,' ').slice(0,96);
   form.append(components.navRow(title,m.read?'MailOpen':'Mail',()=>{close();select(m.id);},
    fmt(m.createdAt)+' · '+(m.read?'Leído':'No leído')));
  }
 }
 function action(label,glyph,handler,disabled=false){
  const node=button(label,handler,glyph);node.disabled=Boolean(disabled);return node;
 }
 function draw(){
  const items=donnaData.sorted([...inbox.messages]);
  const active=items.find(m=>m.id===selected)||items.findLast(m=>!m.read)||items.at(-1);
  const at=items.indexOf(active);
  selected=active?.id;
  const focused=host.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;
  const controls=viewTemplates.node("donna-draw-controls");
  for(const kind of ['read','write']){
   const unit=viewTemplates.node("donna-draw-unit");
   const label=kind==='read'?'Read':'Write';
   const task=action(label,null,()=>perform(kind,{manual:true}),!ready||!configured()||busy[kind]||kind==='write'&&!connection.enabled&&!connection.pausePending);
   task.className='ui-action ui-action-field';
   const text=feedback[kind]?.text||(kind==='write'&&connection.pausePending?'Pausa pendiente en Notion.':'');
   const stamp=fmt(meta[kind])==='—'?'—':compactClock.format(new Date(meta[kind]));
   const time=viewTemplates.node("donna-draw-time", { text: stamp });
   time.setAttribute('aria-label',(kind==='read'?'Última lectura: ':'Última escritura: ')+fmt(meta[kind]));
   viewTemplates.place(unit, "donna-draw-unit-append", "append", task,time);
   if(text){const note=viewTemplates.node("donna-draw-note", { text: text });viewTemplates.place(unit, "donna-draw-unit-append-2", "append", note);}
   viewTemplates.place(controls, "donna-draw-controls-append", "append", unit);
  }
  viewTemplates.place(controls, "donna-draw-controls-append-2", "append", action('Conexión de Donna','Settings',()=>settings()));
  const bar=viewTemplates.node("donna-draw-bar"),center=viewTemplates.node("donna-draw-center");
  viewTemplates.place(center, "donna-draw-center-append", "append", viewTemplates.node("donna-draw-strong", { text: active?fmt(active.createdAt):'Sin mensajes' }),viewTemplates.node("donna-draw-span", { text: active?source(active)+' · '+(at+1)+'/'+items.length:'0/0' }));
  viewTemplates.place(bar, "donna-draw-bar-append", "append", action('Mensaje anterior','ChevronLeft',()=>select(items[at-1].id),at<=0),center,
   action('Mensaje siguiente','ChevronRight',()=>select(items[at+1].id),at<0||at>=items.length-1));
  const actions=viewTemplates.node("donna-draw-actions"),list=action('Índice','List',index,!items.length);
  viewTemplates.place(list, "donna-draw-content-append", "append", viewTemplates.node("donna-draw-span-2"));
  viewTemplates.place(actions, "donna-draw-actions-append", "append", list,action('Copiar','Copy',async()=>{
   try{
    await copyText([active.title,fmt(active.createdAt)+' · '+source(active),active.sourcePublishedAt?'Datos del '+fmt(active.sourcePublishedAt):null,
     active.body,...active.suggestions.map(s=>s.text)].filter(Boolean).join('\n\n'));
    feedback.read={text:'Mensaje copiado.'};update();
   }catch(error){feedback.read={error:true,text:error.message};update();}
  },!active),action('Eliminar','Trash2',()=>{
   confirm('Eliminar mensaje','Se eliminará este mensaje de Donna.',async()=>{
    selected=(items[at+1]||items[at-1])?.id;
    await changeInbox(row=>{
     if(!row.messages.some(m=>m.id===active.id))return;
     return {...row,messages:row.messages.filter(m=>m.id!==active.id),discarded:[...row.discarded,{id:active.id,day:active.day}]};
    });
   });
  },!active));
  if(!bodyScroll)bodyScroll=viewTemplates.node("donna-draw-body-scroll");
  if(shown!==active?.id||!bodyScroll.childNodes.length){
   bodyScroll.replaceChildren();bodyScroll.scrollTop=0;shown=active?.id;
   if(active){
    const article=viewTemplates.node("donna-draw-article");
    if(active.title)viewTemplates.place(article, "donna-draw-article-append", "append", viewTemplates.node("donna-draw-h2", { text: active.title }));
    if(active.sourcePublishedAt)viewTemplates.place(article, "donna-draw-article-append-2", "append", viewTemplates.node("donna-draw-donna-meta", { text: 'Datos del '+fmt(active.sourcePublishedAt)+
     (active.day!==cutData.today()||Date.now()-Date.parse(active.sourcePublishedAt)>6*3600000?' · Pueden estar desactualizados.':'') }));
    if(active.sections?.length){
     const structured=viewTemplates.node("donna-draw-structured");viewTemplates.place(article, "donna-draw-article-append-3", "append", structured);
     cutData.store.readAll().then(rows=>{
      if(!structured.isConnected)return;
      for(const section of active.sections){const group=viewTemplates.node("donna-draw-callback-group");viewTemplates.place(group, "donna-draw-callback-group-append", "append", viewTemplates.node("donna-draw-callback-h3", { text: donnaFeedback.sections[section.kind] }));
       for(const item of section.items){const unit=viewTemplates.node("donna-draw-callback-unit");if(item.title)viewTemplates.place(unit, "donna-draw-callback-unit-append", "append", viewTemplates.node("donna-draw-callback-h4", { text: item.title }));viewTemplates.place(unit, "donna-draw-callback-unit-append-2", "append", markdownFragment(item.body));donnaFeedback.editor(unit,donnaFeedback.itemTarget(active,section,item),donnaFeedback.rowOf(rows));viewTemplates.place(group, "donna-draw-callback-group-append-2", "append", unit);}viewTemplates.place(structured, "donna-draw-structured-append", "append", group);}
     }).catch(()=>viewTemplates.place(structured, "donna-draw-structured-append-2", "append", viewTemplates.node("donna-draw-callback-p", { text: active.body })));
    }else viewTemplates.place(article, "donna-draw-article-append-4", "append", markdownFragment(active.body));
    for(const s of active.suggestions)viewTemplates.place(article, "donna-draw-article-append-5", "append", viewTemplates.node("donna-draw-p", { text: s.text }));
    if(active.challengeProposalId)viewTemplates.place(article, "donna-draw-article-append-6", "append", components.action('Abrir propuesta Discovery',()=>challengeScreen.open('item/'+active.challengeProposalId),'Compass'));
    viewTemplates.place(bodyScroll, "donna-draw-content-append-2", "append", article);
    if(!active.read)markRead(active.id);
   }else viewTemplates.place(bodyScroll, "donna-draw-content-append-3", "append", viewTemplates.node("donna-draw-ui-reading-copy", { text: configured()?'Aún no hay mensajes de Donna.':'Configura la conexión privada para recibir mensajes.' }));
  }
  if(bodyScroll.parentNode===host){
   [...host.children].slice(0,-1).forEach(el=>el.remove());viewTemplates.place(host, "donna-draw-content-prepend", "prepend", controls,bar,actions);
  }else viewTemplates.place(host, "donna-draw-content-replace-children", "replaceChildren", controls,bar,actions,bodyScroll);
  if(focused)[...host.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===focused)?.focus({preventScroll:true});
 }
 function settings(nested=false){
  const form=dialog('Conexión privada de Donna',{glyph:'Settings',nested});
  const hint=viewTemplates.node("donna-settings-hint", { text: status() });viewTemplates.place(form, "donna-settings-content-append", "append", hint);
  form.append(components.action(configured()?'Cambiar credencial':'Guardar credencial en Android',async()=>{
   if(!native()){hint.textContent='La integración privada se configura en Android.';return;}
   if(connection.enabled||connection.pausePending){hint.textContent='Confirma la pausa en Notion antes de cambiar la credencial.';return;}
   try{await request('configure');update();if(form.closest('dialog')?.open){close();settings(nested);}}
   catch(e){if(e.message!=='cancelled')hint.textContent=errors[e.message]||errors.storage;}
  },'KeyRound'));
  const enable=field(form,'Publicar datos reales','checkbox',connection.enabled);
  const extra=group(form,'Contenido opcional');
  const options=[
   ['names','Nombres propios de tareas, acciones, trackers y Wins'],
   ['objectives','Texto y siguiente paso de objetivos'],
   ['health','Resumen diario de salud'],
   ['logs','Totales diarios de comidas y gastos']
  ].map(([id,label])=>[id,field(extra,label,'checkbox',connection.options[id])]);
  viewTemplates.place(form, "donna-settings-content-append-2", "append", viewTemplates.node("donna-settings-cut-context"));
  submit(form,'Guardar',async()=>{
   if(enable.checked&&(!configured()||connection.pausePending))throw Error('Guarda la credencial o espera a que se confirme la pausa.');
   try{
    saveConnection({enabled:enable.checked,pausePending:connection.pausePending||connection.enabled&&!enable.checked,
     options:Object.fromEntries(options.map(([id,node])=>[id,node.checked]))});
   }catch{throw Error(errors.storage);}
   dirty=true;update();perform('write',{manual:true});
  });
 }
 return {start,open,back,mount,isRoute,settings,complete,badge,readCount,canExchange,sendChallenges,readChallenges:()=>canExchange()&&perform('read',{manual:true}),
  probePartitions:()=>request('probePartitions'),activatePartitions:async nonce=>{
   await request('activatePartitions',nonce);dirty=true;return perform('write',{manual:true});
  }};
})();
