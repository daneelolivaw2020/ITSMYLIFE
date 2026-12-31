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
      const actions=viewTemplates.node("bullet-journal-edit-actions");
      viewTemplates.place(actions, "bullet-journal-edit-actions-append", "append", components.action(label,()=>confirm(label,entry.text,async()=>{
        if(win)await developmentData.withdrawWin(entry.id||entry.key);
        else await scoreEngine.mutate(day,()=>store.change(()=>({remove:[entry.key]})),{silent:true});
        cutUI.close();cutUI.close();return false;
      },win?'Retirar':'Eliminar'),'Trash2'));
      viewTemplates.place(form, "bullet-journal-edit-content-append", "append", actions);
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
    const details=viewTemplates.node("bullet-journal-summary-details"),head=viewTemplates.node("bullet-journal-summary-head");
    details.open=summaryOpen;
    details.ontoggle=()=>{if(details.isConnected)summaryOpen=details.open;};
    viewTemplates.place(head, "bullet-journal-summary-head-append", "append", viewTemplates.node("bullet-journal-summary-strong"),viewTemplates.node("bullet-journal-summary-journal-net", { text: scoreUI.formatBalance(balance.dailyScore) }),icon('ChevronDown'));
    const indicators=viewTemplates.node("bullet-journal-summary-indicators");
    for(const [name,num] of [['Momentum',balance.momentum],['Resistance',balance.resistance],['normal',balance.normalGems],['gold',balance.goldenGems]]){
      const metric=viewTemplates.node("bullet-journal-summary-metric", { text: String(num) });
      if(['normal','gold'].includes(name)){viewTemplates.place(metric, "bullet-journal-summary-metric-prepend", "prepend", gemUI.icon(name));metric.setAttribute('aria-label',(name==='gold'?'Doradas ':'Normales ')+num);}
      else viewTemplates.place(metric, "bullet-journal-summary-metric-prepend-2", "prepend", name+' ');
      viewTemplates.place(indicators, "bullet-journal-summary-indicators-append", "append", metric);
    }
    viewTemplates.place(details, "bullet-journal-summary-details-append", "append", head);
    const body=viewTemplates.node("bullet-journal-summary-body");viewTemplates.place(body, "bullet-journal-summary-body-append", "append", indicators);
    const gems=Object.entries(balance.categories).filter(([,result])=>result.normal||result.gold)
      .map(([id,c])=>scoreEngine.catalog().categories.find(category=>category.id===id).name+' '+[c.normal?c.normal+' normal':null,c.gold?c.gold+' dorada'+(c.gold>1?'s':''):null].filter(Boolean).join(' / '));
    const tasks=scoreEngine.taskRows(rows,day);
    const linked=dailyPlan.slots.filter(([id])=>['transformation','task1','task2'].includes(id)).map(([id,name])=>{const entry=dailyPlan.recordFor(rows,id,day);return {name:entry?.text||name,done:entry?.completed===true};});
    const blocks=routineEngine.projectDay(rows,day);
    const trackers=list(rows,'cutTracker'),recorded=trackers.filter(t=>cutData.values(rows,t,day).recorded);
    const groups=[
      ['Gemas',gems.length?gems:['Sin gemas.']],
      ["Today's To-Do",[(tasks.filter(t=>t.done).length+linked.filter(t=>t.done).length)+'/'+(tasks.length+linked.length)+' completadas.',...[...tasks,...linked].map(t=>(t.done?'✓ ':'○ ')+t.name)]],
      ['Bloques',blocks.length?blocks.map(b=>b.name+' '+b.completed+'/'+b.total+(b.state==='applied'?' Applied':b.state==='denied'?' Denied':'')):['Sin bloques para esta fecha.']],
      ['Trackers',[recorded.length+'/'+trackers.length+' con registro',...recorded.map(t=>t.name)]]
    ];
    for(const [label,items] of groups){const line=viewTemplates.node("bullet-journal-summary-line"),list=viewTemplates.node("bullet-journal-summary-items");for(const text of items){const item=viewTemplates.node("bullet-journal-summary-item",{text});list.append(item);}viewTemplates.place(line, "bullet-journal-summary-line-append", "append", viewTemplates.node("bullet-journal-summary-summary", {text:label}),list);viewTemplates.place(body, "bullet-journal-summary-body-append-2", "append", line);}
    viewTemplates.place(body, "bullet-journal-summary-body-append-3", "append", objectiveList(rows,day,true),button('Explicar resultados',()=>scoreInsights.show(day)));
    viewTemplates.place(details, "bullet-journal-summary-details-append-2", "append", body);return details;
  }
  const folded=new Set();
  function section(title,glyph,add){
    const box=viewTemplates.node("bullet-journal-section-box"),head=viewTemplates.node("bullet-journal-section-head"),ul=viewTemplates.node("bullet-journal-section-ul");
    const toggle=button(title,()=>{if(folded.has(title))folded.delete(title);else folded.add(title);sync();});
    const chevron=button('Mostrar u ocultar '+title,toggle.onclick,'ChevronDown');
    viewTemplates.place(toggle, "bullet-journal-section-content-replace-children", "replaceChildren", icon(glyph),viewTemplates.node("bullet-journal-section-h2", { text: title }));
    function sync(){ul.hidden=folded.has(title);toggle.setAttribute('aria-expanded',String(!ul.hidden));chevron.setAttribute('aria-expanded',String(!ul.hidden));}
    sync();viewTemplates.place(head, "bullet-journal-section-head-append", "append", toggle);if(add)viewTemplates.place(head, "bullet-journal-section-head-append-2", "append", button('Añadir entrada',add,'Plus'));viewTemplates.place(head, "bullet-journal-section-head-append-3", "append", chevron);
    viewTemplates.place(box, "bullet-journal-section-box-append", "append", head,ul);return {box,ul};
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
      const li=viewTemplates.node("bullet-journal-objective-list-li"),copy=viewTemplates.node("bullet-journal-objective-list-copy");li.dataset.role=id;li.dataset.done=String(done);
      viewTemplates.place(copy, "bullet-journal-objective-list-copy-append", "append", viewTemplates.node("bullet-journal-objective-list-small", { text: name+(all?' · '+state:'') }),viewTemplates.node("bullet-journal-objective-list-span", { text: all?entry?.nextStep||'':entry?.text||'Sin texto' }));
      viewTemplates.place(li, "bullet-journal-objective-list-li-append", "append", components.avatar(reward.categoryId),copy,mark(done,missed));li.setAttribute('aria-label',name+' · '+state);viewTemplates.place(ul, "bullet-journal-objective-list-content-append", "append", li);
    }
    box.hidden=!ul.childElementCount;return box;
  }
  function goldList(rows,balance){
    const {box,ul}=section('Golden Gems','Diamond');
    const awards=balance.rewards.filter(r=>r.gem==='gold').map(r=>({...r,occurrence:scoreEngine.goldTime(rows,r)}));
    awards.sort((a,b)=>(a.occurrence?.local||'').localeCompare(b.occurrence?.local||'')||a.id.localeCompare(b.id));
    for(const item of awards){
      const li=viewTemplates.node("bullet-journal-gold-list-li"),category=scoreEngine.catalog().categories.find(c=>c.id===item.categoryId);
      const copy=viewTemplates.node("bullet-journal-gold-list-copy"),when=item.occurrence?.local.slice(11,16)||'Hora no registrada';
      viewTemplates.place(copy, "bullet-journal-gold-list-copy-append", "append", viewTemplates.node("bullet-journal-gold-list-small", { text: category.id+'. '+category.name+' · '+when }),viewTemplates.node("bullet-journal-gold-list-span", { text: item.description||item.sourceName }));
      viewTemplates.place(li, "bullet-journal-gold-list-li-append", "append", components.avatar(category.id),copy,gemUI.icon('gold'));viewTemplates.place(ul, "bullet-journal-gold-list-content-append", "append", li);
    }
    box.hidden=!awards.length;return box;
  }
  function tasksList(rows,day){
    const {box,ul}=section("Today's To-Do",'ListChecks');
    for(const task of scoreEngine.taskRows(rows,day).filter(t=>t.inJournal)){
      const li=viewTemplates.node("bullet-journal-tasks-list-li"),link=button(task.name,()=>window.openJournalTask(day,task.id));
      link.setAttribute('aria-description',task.done?'Completada':'Pendiente');
      viewTemplates.place(li, "bullet-journal-tasks-list-li-append", "append", mark(task.done),link);viewTemplates.place(ul, "bullet-journal-tasks-list-content-append", "append", li);
    }
    box.hidden=!ul.childElementCount;return box;
  }
  function entries(rows,day){
    const {box,ul:listNode}=section('Journal Entries','BookOpen',()=>edit(day));
    const items=rows.filter(r=>r.day===day&&(r.kind==='cutNote'||r.kind==='categoryWin'&&developmentData.winValid(rows,r)))
      .sort((a,b)=>(a.time||'').localeCompare(b.time||'')||a.id.localeCompare(b.id));
    for(const entry of items){
      const [label,glyph]=types[entry.kind==='categoryWin'?'win':entry.type]||types.note;
      const li=viewTemplates.node("bullet-journal-entries-li"),paragraph=viewTemplates.node("bullet-journal-entries-paragraph");li.dataset.entryType=entry.kind==='categoryWin'?'win':entry.type;
      viewTemplates.place(paragraph, "bullet-journal-entries-paragraph-append", "append", viewTemplates.node("bullet-journal-entries-journal-time", { text: entry.time||'Hora no registrada' }),icon(glyph),viewTemplates.node("bullet-journal-entries-strong", { text: label }),document.createTextNode(' · '+entry.text));
      viewTemplates.place(li, "bullet-journal-entries-li-append", "append", paragraph,button('Editar entrada: '+label,()=>edit(day,entry),'Pencil') );
      viewTemplates.place(listNode, "bullet-journal-entries-content-append", "append", li);
    }
    if(!items.length)viewTemplates.place(listNode, "bullet-journal-entries-content-append-2", "append", viewTemplates.node("bullet-journal-entries-journal-empty"));
    return box;
  }
  async function draw(){
    if(!active?.root.isConnected||!isRoute())return;
    const {root,body,day,review}=active,token=++revision,rows=await store.readAll();
    if(token!==revision||!root.isConnected||!isRoute())return;
    const context=scoreHistory.forDay(rows,day),balance=scoreEngine.resultFor(rows,day);
    const content=[summary(context,day,balance),objectiveList(context,day),goldList(rows,balance),tasksList(context,day),entries(rows,day)];
    if(review){
      const reviewRow=fact(rows,'cutReview','state',day),row=viewTemplates.node("bullet-journal-draw-row");
      const checked=field(row,'Día revisado','checkbox',reviewRow?.reviewed===true);
      checked.onchange=()=>store.change(()=>({put:[{key:key('cutReview','state',day),kind:'cutReview',id:'state',day,reviewed:checked.checked}]})).catch(e=>showError(row,e));
      content.unshift(row);
    }
    body.replaceChildren(...content);
  }
  async function mount(host){
    const params=new URLSearchParams(location.hash.split('?')[1]),requested=params.get('day');
    const day=validDay(requested)&&requested<=today()?requested:today(),review=params.get('review')==='1';
    const root=viewTemplates.node("bullet-journal-mount-root"),head=viewTemplates.node("bullet-journal-mount-head"),nav=viewTemplates.node("bullet-journal-mount-nav"),body=viewTemplates.node("bullet-journal-mount-body");
    viewTemplates.place(head, "bullet-journal-mount-head-append", "append", button('Volver',back,'ArrowLeft'),icon('BookOpen'),viewTemplates.node("bullet-journal-mount-h1"),button('Añadir entrada',()=>edit(day),'Plus'),button('Menú',e=>toolsDrawer.open(e.currentTarget),'Menu'));
    const previous=button('Día anterior',()=>open(shift(day,-1),review),'ChevronLeft'),next=button('Día siguiente',()=>open(shift(day,1),review),'ChevronRight');
    next.disabled=day>=today();
    const date=field(nav,'Fecha','date',day);date.max=today();
    const formatted=viewTemplates.node("bullet-journal-mount-formatted", { text: dateText(day) });
    viewTemplates.place(date.parentElement, "bullet-journal-mount-content-append", "append", formatted,icon('CalendarDays'));
    date.onchange=()=>{if(validDay(date.value)&&date.value<=today())open(date.value,review);else date.value=day;};
    viewTemplates.place(nav, "bullet-journal-mount-nav-prepend", "prepend", previous);viewTemplates.place(nav, "bullet-journal-mount-nav-append", "append", next);nav.setAttribute('aria-label','Fecha del Journal '+dateText(day));
    viewTemplates.place(root, "bullet-journal-mount-root-append", "append", head,nav,body);viewTemplates.place(host, "bullet-journal-mount-content-replace-children", "replaceChildren", root);active={root,body,day,review};await draw();
  }
  window.addEventListener('gamify-daily-changed',()=>draw().catch(e=>{if(active?.root.isConnected)showError(active.root,e);}));
  return {open,back,mount,isRoute};
})();
