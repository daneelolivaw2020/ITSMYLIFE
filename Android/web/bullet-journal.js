'use strict';
window.bulletJournal=(()=>{
  const {n,icon,button,field,categories,dialog,submit,confirm,showError,time}=cutUI;
  const {store,key,list,fact,validDay,today,shift}=cutData;
  const types={
    'morning-reflection':['Morning Reflection','Sunrise'],
    'evening-reflection':['Evening Reflection','Moon'],
    win:['Daily Win','Trophy'],event:['Event','Calendar'],insight:['Insight','Lightbulb'],
    emotion:['Emotion','Heart'],resistance:['Resistance','ShieldAlert'],decision:['Decision','Signpost'],
    observation:['Observation','Eye'],experience:['Experience','Sparkles'],
    note:['Nota','StickyNote'],reflection:['Reflexión','BookOpen'],obstacle:['Obstáculo','ShieldAlert']
  };
  const isRoute=()=>location.hash.split('?')[0]==='#/journal';
  let active,origin=null,summaryOpen=false,revision=0;
  function open(day=null,review=false){
    if(!isRoute())origin={hash:location.hash||'#/',scroll:scrollY};
    summaryOpen=false;
    location.hash='/journal'+(day?'?day='+day+(review?'&review=1':''):'');
  }
  function back(){
    if(!isRoute())return false;
    const previous=origin;origin=null;active=null;
    location.hash=previous?.hash||'/';
    if(previous?.scroll)requestAnimationFrame(()=>scrollTo(0,previous.scroll));
    return true;
  }
  function dateText(day){return day.slice(8)+'/'+day.slice(5,7)+'/'+day.slice(0,4);}
  function edit(day,entry=null){
    const form=dialog(entry?'Editar entrada':'Añadir entrada',{glyph:'BookOpen'});
    const win=entry?.kind==='categoryWin';
    const existing=win?'win':entry?.type;
    const options=Object.entries(types).filter(([id])=>!['note','reflection','obstacle'].includes(id)||id===existing).map(([id,[label]])=>[id,label]);
    const type=field(form,'Tipo','select',existing||'observation',options);
    const clock=field(form,'Hora','time',entry?.time??(entry?null:time()));
    const category=field(form,'Categoría del Win','select',entry?.categoryId||'26',categories());
    const content=field(form,'Texto','textarea',entry?.text);content.required=true;
    if(win){type.disabled=true;category.disabled=true;}
    function sync(){category.parentElement.hidden=type.value!=='win';clock.required=type.value!=='win'&&(!entry||Boolean(entry.time));}
    const defaultTime=clock.value;
    type.onchange=()=>{if(type.value==='win'&&clock.value===defaultTime&&!entry)clock.value='';sync();};
    sync();
    if(entry){
      const label=win?'Retirar Win':'Eliminar entrada';
      const actions=n('div','ui-toolbar');
      actions.append(components.action(label,()=>confirm(label,entry.text,async()=>{
        if(win)await developmentData.withdrawWin(entry.id||entry.key);
        else await scoreEngine.mutate(day,()=>store.change(()=>({remove:[entry.key]})),{silent:true});
        cutUI.close();cutUI.close();return false;
      },win?'Retirar':'Eliminar'),'Trash2'));
      form.append(actions);
    }
    submit(form,'Guardar entrada',()=>{
      const text=content.value.trim();
      if(type.value==='win')return developmentData.saveWin({
        ...(win?{key:entry.key}:{}),title:text,day,categoryId:category.value,time:clock.value||null
      },{replaceNote:!win&&entry?entry.key:null,silent:true});
      return scoreEngine.mutate(day,()=>store.change(rows=>{
        const id=entry?.id||crypto.randomUUID();
        const row={key:key('cutNote',id),kind:'cutNote',id,day,text,type:type.value,time:clock.value};
        cutData.validateRecord(row,rows);return {put:[row]};
      }),{silent:true});
    });
  }
  function summary(rows,day,balance){
    const details=n('details','journal-summary'),head=n('summary');
    details.open=summaryOpen;
    details.ontoggle=()=>{if(details.isConnected)summaryOpen=details.open;};
    head.append(n('strong','','Daily Summary'),n('b','journal-net',scoreUI.formatBalance(balance.dailyScore)),icon('ChevronDown'));
    const indicators=n('span','journal-indicators');
    for(const [name,num] of [['Momentum',balance.momentum],['Resistance',balance.resistance],['normal',balance.normalGems],['gold',balance.goldenGems]]){
      const metric=n('span','',String(num));
      if(['normal','gold'].includes(name)){metric.prepend(gemUI.icon(name));metric.setAttribute('aria-label',(name==='gold'?'Doradas ':'Normales ')+num);}
      else metric.prepend(name+' ');
      indicators.append(metric);
    }
    details.append(head);
    const body=n('div','journal-summary-body');body.append(indicators);
    const gems=Object.entries(balance.categories).filter(([,result])=>result.normal||result.gold)
      .map(([id,c])=>scoreEngine.catalog().categories.find(category=>category.id===id).name+' '+[c.normal?c.normal+' normal':null,c.gold?c.gold+' dorada'+(c.gold>1?'s':''):null].filter(Boolean).join(' / '));
    const tasks=scoreEngine.taskRows(rows,day);
    const linked=dailyPlan.slots.filter(([id])=>['transformation','task1','task2'].includes(id)).map(([id])=>dailyPlan.recordFor(rows,id,day)?.completed===true);
    const blocks=routineEngine.projectDay(rows,day);
    const trackers=list(rows,'cutTracker'),recorded=trackers.filter(t=>cutData.values(rows,t,day).recorded);
    const groups=[
      ['Gemas',gems.join(' · ')||'Sin gemas.'],
      ["Today's To-Do",(tasks.filter(t=>t.done).length+linked.filter(Boolean).length)+'/'+(tasks.length+linked.length)+' completadas.'],
      ['Bloques',blocks.map(b=>b.name+' '+b.completed+'/'+b.total+(b.state==='applied'?' Applied':b.state==='denied'?' Denied':'')).join(' · ')||'Sin bloques para esta fecha.'],
      ['Trackers',recorded.length+'/'+trackers.length+' con registro'+(recorded.length?': '+recorded.map(t=>t.name).join(', '):'.')]
    ];
    for(const [label,text] of groups){const line=n('details','journal-metric');line.append(n('summary','',label),n('p','',text));body.append(line);}
    body.append(objectiveList(rows,day,true),button('Explicar resultados',()=>scoreInsights.show(day)));
    details.append(body);return details;
  }
  const folded=new Set();
  function section(title,glyph,add){
    const box=n('section','journal-section'),head=n('div','journal-entries-header'),ul=n('ul','journal-inline-list');
    const toggle=button(title,()=>{if(folded.has(title))folded.delete(title);else folded.add(title);sync();});
    const chevron=button('Mostrar u ocultar '+title,toggle.onclick,'ChevronDown');
    toggle.replaceChildren(icon(glyph),n('h2','',title));
    function sync(){ul.hidden=folded.has(title);toggle.setAttribute('aria-expanded',String(!ul.hidden));chevron.setAttribute('aria-expanded',String(!ul.hidden));}
    sync();head.append(toggle);if(add)head.append(button('Añadir entrada',add,'Plus'));head.append(chevron);
    box.append(head,ul);return {box,ul};
  }
  function mark(done,missed=false){
    const symbol=icon(done?'Check':missed?'X':'Circle');
    symbol.classList.add(done?'journal-done':missed?'journal-miss':'journal-todo');return symbol;
  }
  function objectiveList(rows,day,all=false){
    const {box,ul}=section(all?'Detalle de objetivos':'Objectives','Target');
    const started=rows.find(r=>r.kind==='cutMeta')?.day;
    for(const [id,name] of dailyPlan.slots){
      const entry=dailyPlan.recordFor(rows,id,day),done=entry?.completed===true;
      
      const defined=Boolean(entry?.text.trim());
      const missed=defined&&!done&&day<today()&&(started&&day>=started||entry?.completed===false);
      const state=done?'Completado':!defined?'Sin registro':day===today()?'Pendiente':missed?'Incumplido':'Sin registro';
      const reward=(dailyPlan.rewardsFor(entry)||scoreEngine.defaultRewards(id,day,rows)).base;
      const li=n('li','journal-line'),copy=n('span');li.dataset.role=id;li.dataset.done=String(done);
      copy.append(n('small','',name+(all?' · '+state:'')),n('span','',all?entry?.nextStep||'':entry?.text||'Sin texto'));
      li.append(components.avatar(reward.categoryId),copy,mark(done,missed));li.setAttribute('aria-label',name+' · '+state);ul.append(li);
    }
    box.hidden=!ul.childElementCount;return box;
  }
  function goldList(rows,balance){
    const {box,ul}=section('Golden Gems','Diamond');
    const awards=balance.rewards.filter(r=>r.gem==='gold').map(r=>({...r,occurrence:scoreEngine.goldTime(rows,r)}));
    awards.sort((a,b)=>(a.occurrence?.local||'').localeCompare(b.occurrence?.local||'')||a.id.localeCompare(b.id));
    for(const item of awards){
      const li=n('li','journal-line'),category=scoreEngine.catalog().categories.find(c=>c.id===item.categoryId);
      const copy=n('span'),when=item.occurrence?.local.slice(11,16)||'Hora no registrada';
      copy.append(n('small','',category.id+'. '+category.name+' · '+when),n('span','',item.description||item.sourceName));
      li.append(components.avatar(category.id),copy,gemUI.icon('gold'));ul.append(li);
    }
    box.hidden=!awards.length;return box;
  }
  function tasksList(rows,day){
    const {box,ul}=section("Today's To-Do",'ListChecks');
    for(const task of scoreEngine.taskRows(rows,day).filter(t=>t.inJournal)){
      const li=n('li','journal-line'),link=button(task.name,()=>window.openJournalTask(day,task.id));
      link.setAttribute('aria-description',task.done?'Completada':'Pendiente');
      li.append(mark(task.done),link);ul.append(li);
    }
    box.hidden=!ul.childElementCount;return box;
  }
  function entries(rows,day){
    const {box,ul:listNode}=section('Journal Entries','BookOpen',()=>edit(day));
    const items=rows.filter(r=>r.day===day&&(r.kind==='cutNote'||r.kind==='categoryWin'&&developmentData.winValid(rows,r)))
      .sort((a,b)=>(a.time||'').localeCompare(b.time||'')||a.id.localeCompare(b.id));
    for(const entry of items){
      const [label,glyph]=types[entry.kind==='categoryWin'?'win':entry.type]||types.note;
      const li=n('li','journal-entry'),paragraph=n('p');li.dataset.entryType=entry.kind==='categoryWin'?'win':entry.type;
      paragraph.append(n('span','journal-time',entry.time||'Hora no registrada'),icon(glyph),n('strong','',label),document.createTextNode(' · '+entry.text));
      li.append(paragraph,button('Editar entrada: '+label,()=>edit(day,entry),'Pencil') );
      listNode.append(li);
    }
    if(!items.length)listNode.append(n('p','journal-empty','Sin entradas manuales.'));
    return box;
  }
  async function draw(){
    if(!active?.root.isConnected||!isRoute())return;
    const {root,body,day,review}=active,token=++revision,rows=await store.readAll();
    if(token!==revision||!root.isConnected||!isRoute())return;
    const context=scoreHistory.forDay(rows,day),balance=scoreEngine.resultFor(rows,day);
    const content=[summary(context,day,balance),objectiveList(context,day),goldList(rows,balance),tasksList(context,day),entries(rows,day)];
    if(review){
      const reviewRow=fact(rows,'cutReview','state',day),row=n('div','journal-review');
      const checked=field(row,'Día revisado','checkbox',reviewRow?.reviewed===true);
      checked.onchange=()=>store.change(()=>({put:[{key:key('cutReview','state',day),kind:'cutReview',id:'state',day,reviewed:checked.checked}]})).catch(e=>showError(row,e));
      content.unshift(row);
    }
    body.replaceChildren(...content);
  }
  async function mount(host){
    const params=new URLSearchParams(location.hash.split('?')[1]),requested=params.get('day');
    const day=validDay(requested)&&requested<=today()?requested:today(),review=params.get('review')==='1';
    const root=n('section','bullet-journal'),head=n('div','journal-header'),nav=n('div','journal-date-nav'),body=n('div','journal-body');
    head.append(button('Volver',back,'ArrowLeft'),icon('BookOpen'),n('h1','','Bullet Journal'),button('Añadir entrada',()=>edit(day),'Plus'),button('Menú',e=>toolsDrawer.open(e.currentTarget),'Menu'));
    const previous=button('Día anterior',()=>open(shift(day,-1),review),'ChevronLeft'),next=button('Día siguiente',()=>open(shift(day,1),review),'ChevronRight');
    next.disabled=day>=today();
    const date=field(nav,'Fecha','date',day);date.max=today();
    const formatted=n('span','journal-date-label',dateText(day));formatted.setAttribute('aria-hidden','true');
    date.parentElement.append(formatted,icon('CalendarDays'));
    date.onchange=()=>{if(validDay(date.value)&&date.value<=today())open(date.value,review);else date.value=day;};
    nav.prepend(previous);nav.append(next);nav.setAttribute('aria-label','Fecha del Journal '+dateText(day));
    root.append(head,nav,body);host.replaceChildren(root);active={root,body,day,review};await draw();
  }
  window.addEventListener('gamify-daily-changed',()=>draw().catch(e=>{if(active?.root.isConnected)showError(active.root,e);}));
  return {open,back,mount,isRoute};
})();
