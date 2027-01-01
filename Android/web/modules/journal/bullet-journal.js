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
      const actions=viewTemplates.clone('journal-edit-actions');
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
    const details=viewTemplates.clone('journal-summary'),hook=name=>viewTemplates.hook(details,name);
    details.open=summaryOpen;details.ontoggle=()=>{if(details.isConnected)summaryOpen=details.open;};
    hook('net').textContent=scoreUI.formatBalance(balance.dailyScore);hook('chevron').replaceWith(icon('ChevronDown'));
    const indicators=hook('indicators');
    for(const [name,num] of [['Momentum',balance.momentum],['Resistance',balance.resistance],['normal',balance.normalGems],['gold',balance.goldenGems]]){
      const metric=viewTemplates.clone('journal-indicator'),label=viewTemplates.hook(metric,'label');
      if(['normal','gold'].includes(name)){label.replaceWith(gemUI.icon(name));metric.setAttribute('aria-label',(name==='gold'?'Doradas ':'Normales ')+num);}
      else label.replaceWith(document.createTextNode(name+' '));
      viewTemplates.hook(metric,'value').replaceWith(document.createTextNode(String(num)));indicators.append(metric);
    }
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
    const groupSlot=hook('groups');
    for(const [label,items] of groups){const line=viewTemplates.clone('journal-metric'),list=viewTemplates.hook(line,'items');viewTemplates.hook(line,'label').textContent=label;
      for(const text of items){const item=viewTemplates.clone('journal-metric-item');item.textContent=text;list.append(item);}groupSlot.before(line);}
    groupSlot.remove();hook('objectives').replaceWith(objectiveList(rows,day,true));hook('explain').replaceWith(button('Explicar resultados',()=>scoreInsights.show(day)));return details;
  }
  const folded=new Set();
  function section(title,glyph,add){
    const box=viewTemplates.clone('journal-section'),hook=name=>viewTemplates.hook(box,name),ul=hook('items');
    const toggle=button(title,()=>{if(folded.has(title))folded.delete(title);else folded.add(title);sync();});
    const chevron=button('Mostrar u ocultar '+title,toggle.onclick,'ChevronDown'),label=viewTemplates.fragment('journal-section-label');
    viewTemplates.hook(label,'icon').replaceWith(icon(glyph));viewTemplates.hook(label,'title').textContent=title;toggle.replaceChildren(label);
    function sync(){ul.hidden=folded.has(title);toggle.setAttribute('aria-expanded',String(!ul.hidden));chevron.setAttribute('aria-expanded',String(!ul.hidden));}
    sync();hook('toggle').replaceWith(toggle);if(add)hook('add').replaceWith(button('Añadir entrada',add,'Plus'));else hook('add').remove();hook('chevron').replaceWith(chevron);return {box,ul};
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
      const li=categoryLine(reward.categoryId,name+(all?' · '+state:''),all?entry?.nextStep||'':entry?.text||'Sin texto',mark(done,missed));
      li.dataset.role=id;li.dataset.done=String(done);li.setAttribute('aria-label',name+' · '+state);ul.append(li);
    }
    box.hidden=!ul.childElementCount;return box;
  }
  function categoryLine(categoryId,label,text,mark){
    const row=viewTemplates.clone('journal-category-line'),hook=name=>viewTemplates.hook(row,name);
    hook('avatar').replaceWith(components.avatar(categoryId));hook('label').textContent=label;hook('text').textContent=text;hook('mark').replaceWith(mark);return row;
  }
  function goldList(rows,balance){
    const {box,ul}=section('Golden Gems','Diamond');
    const awards=balance.rewards.filter(r=>r.gem==='gold').map(r=>({...r,occurrence:scoreEngine.goldTime(rows,r)}));
    awards.sort((a,b)=>(a.occurrence?.local||'').localeCompare(b.occurrence?.local||'')||a.id.localeCompare(b.id));
    for(const item of awards){
      const category=scoreEngine.catalog().categories.find(c=>c.id===item.categoryId),when=item.occurrence?.local.slice(11,16)||'Hora no registrada';
      ul.append(categoryLine(category.id,category.id+'. '+category.name+' · '+when,item.description||item.sourceName,gemUI.icon('gold')));
    }
    box.hidden=!awards.length;return box;
  }
  function tasksList(rows,day){
    const {box,ul}=section("Today's To-Do",'ListChecks');
    for(const task of scoreEngine.taskRows(rows,day).filter(t=>t.inJournal)){
      const li=viewTemplates.clone('journal-task-line'),link=button(task.name,()=>window.openJournalTask(day,task.id));
      link.setAttribute('aria-description',task.done?'Completada':'Pendiente');
      viewTemplates.hook(li,'mark').replaceWith(mark(task.done));viewTemplates.hook(li,'task').replaceWith(link);ul.append(li);
    }
    box.hidden=!ul.childElementCount;return box;
  }
  function entries(rows,day){
    const {box,ul:listNode}=section('Journal Entries','BookOpen',()=>edit(day));
    const items=rows.filter(r=>r.day===day&&(r.kind==='cutNote'||r.kind==='categoryWin'&&developmentData.winValid(rows,r)))
      .sort((a,b)=>(a.time||'').localeCompare(b.time||'')||a.id.localeCompare(b.id));
    for(const entry of items){
      const [label,glyph]=types[entry.kind==='categoryWin'?'win':entry.type]||types.note;
      const li=viewTemplates.clone('journal-entry'),hook=name=>viewTemplates.hook(li,name);li.dataset.entryType=entry.kind==='categoryWin'?'win':entry.type;
      hook('time').textContent=entry.time||'Hora no registrada';hook('icon').replaceWith(icon(glyph));hook('type').textContent=label;hook('text').replaceWith(document.createTextNode(' · '+entry.text));hook('edit').replaceWith(button('Editar entrada: '+label,()=>edit(day,entry),'Pencil'));listNode.append(li);
    }
    if(!items.length)listNode.append(viewTemplates.clone('journal-empty'));
    return box;
  }
  async function draw(){
    if(!active?.root.isConnected||!isRoute())return;
    const {root,body,day,review}=active,token=++revision,rows=await store.readAll();
    if(token!==revision||!root.isConnected||!isRoute())return;
    const context=scoreHistory.forDay(rows,day),balance=scoreEngine.resultFor(rows,day);
    const content=[summary(context,day,balance),objectiveList(context,day),goldList(rows,balance),tasksList(context,day),entries(rows,day)];
    if(review){
      const reviewRow=fact(rows,'cutReview','state',day),row=viewTemplates.clone('journal-review');
      const checked=field(row,'Día revisado','checkbox',reviewRow?.reviewed===true);
      checked.onchange=()=>store.change(()=>({put:[{key:key('cutReview','state',day),kind:'cutReview',id:'state',day,reviewed:checked.checked}]})).catch(e=>showError(row,e));
      content.unshift(row);
    }
    body.replaceChildren(...content);
  }
  async function mount(host){
    const params=new URLSearchParams(location.hash.split('?')[1]),requested=params.get('day');
    const day=validDay(requested)&&requested<=today()?requested:today(),review=params.get('review')==='1';
    const root=viewTemplates.clone('journal-page'),hook=name=>viewTemplates.hook(root,name),nav=hook('nav'),body=hook('body');
    const head=components.pageHeader('Bullet Journal','BookOpen',back,[button('Añadir entrada',()=>edit(day),'Plus')]);head.className='journal-header';hook('header').replaceWith(head);
    const previous=button('Día anterior',()=>open(shift(day,-1),review),'ChevronLeft'),next=button('Día siguiente',()=>open(shift(day,1),review),'ChevronRight');
    next.disabled=day>=today();
    const dateField=hook('date-field'),date=cutUI.bindField(dateField,'Fecha','date',day);date.max=today();
    hook('formatted').textContent=dateText(day);hook('calendar').replaceWith(icon('CalendarDays'));
    date.onchange=()=>{if(validDay(date.value)&&date.value<=today())open(date.value,review);else date.value=day;};
    hook('previous').replaceWith(previous);hook('next').replaceWith(next);nav.setAttribute('aria-label','Fecha del Journal '+dateText(day));
    host.replaceChildren(root);active={root,body,day,review};await draw();
  }
  window.addEventListener('gamify-daily-changed',()=>draw().catch(e=>{if(active?.root.isConnected)showError(active.root,e);}));
  return {open,back,mount,isRoute};
})();
