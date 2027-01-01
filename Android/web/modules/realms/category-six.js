'use strict';
window.categorySix=(()=>{
  const {n,icon,button,confirm,heading,run}=cutUI;
  const {today,find}=cutData;
  const strategicTasks=(rows,id)=>cutData.list(rows,'cutTask').filter(task=>task.scope==='strategic'&&task.categoryId===id&&!task.deleted);
  function line(host,label,value){const row=viewTemplates.clone('six-line');viewTemplates.hook(row,'label').textContent=label;viewTemplates.hook(row,'value').textContent=String(value);host.append(row);return row;}
  function link(host,label,href){const a=viewTemplates.clone('six-link');a.textContent=label;a.href=href;host.append(a);}
  function metric(host,label,value){const item=viewTemplates.clone('six-metric');viewTemplates.hook(item,'label').textContent=label;viewTemplates.hook(item,'value').textContent=String(value);host.append(item);}
  async function overview(current,panel,choose,refresh){
    const {rows,history,model}=await current.read(),id=current.category.id,day=current.selectedDay;
    if(!panel.isConnected)return;
    const intro=(rows.find(r=>r.kind==='section'&&r.id==='introduction'&&r.categoryId===id)?.text??current.document.intro).replace(/^# .*(\r?\n|$)/,'').trim();
    const result=history.result(day),policy=find(scoreHistory.forDay(rows,day),'cutCategory',id);
    const status=extraTools.normalStatus(id,result,policy?.threshold??5),own=status.balance;
    const first=intro.split(/\r?\n\r?\n/).find(p=>p.trim()&&!p.startsWith('#'));
    const direction=viewTemplates.clone('six-overview-direction');
    if(first){viewTemplates.hook(direction,'text').replaceWith(current.markdownFragment(first));viewTemplates.hook(direction,'empty').remove();}else viewTemplates.hook(direction,'text').remove();
    const daily=viewTemplates.clone('six-overview-daily'),h=name=>viewTemplates.hook(daily,name),balance=h('balance');
    h('day').textContent=day;metric(balance,'Momentum',own.momentum);metric(balance,'Resistance',own.resistance);metric(balance,'Neto',scoreUI.formatBalance(own.net));metric(balance,'Umbral',status.threshold);
    h('status').textContent=status.label;h('explain').replaceWith(button('Explicar resultados',()=>scoreInsights.show(day,id)));
    const opportunities=h('opportunities');
    if(day===today()){const possibilities=extraTools.opportunities(rows,day,id,result);h('title').textContent='Oportunidades · '+possibilities.filter(r=>!r.risk).length;extraTools.opportunityList(opportunities,possibilities);}else opportunities.remove();
    const tasks=strategicTasks(rows,id).filter(task=>!task.done).slice(0,3);
    const next=viewTemplates.clone('six-overview-next'),list=viewTemplates.hook(next,'tasks');
    if(tasks.length){
      viewTemplates.hook(next,'empty').remove();
      for(const task of tasks){
        const item=viewTemplates.clone('six-overview-task');
        const open=button(task.name,async()=>{
          await choose('tareas');
          const row=current.root.querySelector('[data-sort-id="'+CSS.escape(task.id)+'"]');
          row?.scrollIntoView({block:'center'});
          row?.querySelector('.cut-task-name')?.focus({preventScroll:true});
        });
        open.dataset.strategicTarget=task.id;viewTemplates.hook(item,'open').replaceWith(open);
        const rewards=document.createDocumentFragment();for(const rule of task.rewards)cutUI.reward(rewards,rule,true);viewTemplates.hook(item,'rewards').replaceWith(rewards);list.append(item);
      }
    }else list.remove();
    const gold=viewTemplates.clone('six-overview-gold'),mostRecent=extraTools.goldHistory(rows,id,history)[0];
    const wins=developmentData.wins(rows,id).filter(row=>developmentData.winValid(rows,row));
    viewTemplates.hook(gold,'totals').textContent=model.totals.gold+' doradas · '+wins.length+' Wins · '+model.conquered.length+' evoluciones';
    const recent=viewTemplates.hook(gold,'recent');recent.classList.toggle('six-muted',!mostRecent);recent.textContent=mostRecent?mostRecent.day+' · '+mostRecent.description:'Sin gemas doradas.';
    const evolution=viewTemplates.clone('six-overview-section'),tree=viewTemplates.clone('six-overview-section');
    developmentUI.evolution(evolution,id,model,refresh,{showEditor:false});
    if(id==='01')sleepScreen.health(daily,rows);
    developmentUI.treeMap(tree,rows,id,{compact:true,select:()=>developmentUI.treeManager(id)});
    developmentUI.overview(panel,{direction,evolution,daily,strategic:next,tree,legacy:gold},refresh,{
      direction:{label:'Ver ficha',glyph:'BookOpen',action:()=>choose('ficha')},
      evolution:{label:'Editar evolución',glyph:'Settings',action:()=>developmentUI.evolutionEditor(id,refresh)},
      strategic:{label:'Abrir To-Do',glyph:'ListChecks',action:()=>choose('tareas')},
      tree:{label:'Abrir árbol',glyph:'GitFork',action:()=>developmentUI.treeManager(id)},
      legacy:{label:'Abrir Progress',glyph:'TrendingUp',action:()=>choose('progreso')}
    });
  }
  async function actions(current,panel){
    const snapshot=await current.read(),rows=scoreHistory.forDay(snapshot.rows,current.selectedDay),id=current.category.id;
    if(!panel.isConnected)return;
    const rules=scoreEngine.activeRules(rows,current.selectedDay),from=encodeURIComponent(location.hash.split('?')[0].replace(/^#/,'')+'?day='+current.selectedDay+'&tab=acciones');
    const includes=(row,type)=>row.categoryId===id||rules.some(r=>r.sourceType===type&&r.sourceId===row.id&&r.categoryId===id);
    const actions=rows.filter(r=>r.kind==='cutAction'&&includes(r,'action'));
    const trackers=rows.filter(r=>r.kind==='cutTracker'&&includes(r,'tracker')&&!actions.some(a=>a.trackerId===r.id));
    heading(panel,'Acciones · '+current.selectedDay);
    if(!actions.length&&!trackers.length){panel.append(viewTemplates.clone('six-actions-empty'));return;}
    for(const entry of [...actions,...trackers]){
      const isAction=entry.kind==='cutAction',block=isAction&&find(rows,'cutBlock',entry.blockId),tracker=isAction&&entry.trackerId&&find(rows,'cutTracker',entry.trackerId);
      const value=isAction?scoreEngine.occurrence(rows,entry,current.selectedDay).value:cutData.values(rows,entry,current.selectedDay).value;
      const section=viewTemplates.clone('six-action'),h=name=>viewTemplates.hook(section,name);
      const hint=tracker?.mode==='time'&&current.selectedDay>=today();
      const status=value===undefined?(hint?'Por verificar':'Sin registro'):typeof value==='boolean'?(value?'Sí':'No'):typeof value==='number'?value+(entry.unit?' '+entry.unit:''):value;
      h('title').textContent=entry.name;h('source').textContent=block?.name||'Tracker';
      const state=h('state');state.textContent=status;state.dataset.recorded=String(value!==undefined);h('chevron').replaceWith(icon('ChevronDown'));
      const content=h('content'),description=h('description');if(entry.description)description.textContent=entry.description;else description.remove();
      if(block)link(content,block.name,cutForge.href('blocks',block.id)+'?action='+encodeURIComponent(entry.id)+'&from='+from);
      const source=tracker||(!isAction?entry:null);
      if(source)link(content,tracker?'Registro compartido · '+source.name:'Configurar tracker',cutForge.href('trackers',source.id)+'?from='+from);
      for(const rule of rules.filter(r=>r.sourceId===entry.id&&r.sourceType===(isAction?'action':'tracker')||tracker&&r.sourceType==='tracker'&&r.sourceId===tracker.id)){
        const when={next:'Día siguiente',close:'Al cierre',manual:'Apply / Deny',immediate:'Inmediata'}[rule.timing];
        const award=line(content,rule.criterion||rule.label,when);
        cutUI.reward(award,rule,true);
      }
      panel.append(section);
    }
  }
  async function todo(current,panel,refresh){
    const {rows}=await current.read(),day=current.selectedDay,id=current.category.id;
    if(!panel.isConnected)return;
    const tasks=strategicTasks(rows,id);
    heading(panel,'To-Do estratégico',button('Nueva tarea',()=>cutHome.editTask(day,{scope:'strategic',categoryId:id},refresh),'Plus'));
    const pending=viewTemplates.clone('six-tasks'),completed=viewTemplates.clone('six-tasks-completed'),completedRows=viewTemplates.hook(completed,'rows');
    for(const task of tasks){
      const row=viewTemplates.clone('ui-task-row'),h=name=>viewTemplates.hook(row,name);row.classList.add('strategic-task');row.dataset.sortId=task.id;row.dataset.done=String(task.done);
      const toggle=components.completionButton(task.done?'Volver a pendiente':'Completar',task.done?'done':'pending',run(panel,()=>taskRecords.toggle(task.id,day,!task.done).then(refresh)));
      const edit=button([task.name,task.description].filter(Boolean).join('\n'),()=>cutHome.editTask(day,task,refresh));
      edit.className='lists-entry-text cut-task-name';
      const currentDay=today(),attached=task.days?.includes(currentDay)&&!task.reserve;
      const attach=button(attached?'Ya aparece en Today':'Add to Today',()=>cutHome.editTask(currentDay,task,refresh,true),attached?'CalendarCheck':'CalendarPlus');
      attach.disabled=Boolean(attached);
      const rewards=h('rewards');
      for(const rule of task.done&&task.completionRewards||task.rewards)cutUI.reward(rewards,rule,true);
      h('toggle').replaceWith(toggle);h('name').replaceWith(edit);h('restore').remove();
      if(!task.done)h('options').replaceWith(attach);else h('options').remove();
      h('delete').replaceWith(button('Eliminar',()=>confirm('Eliminar tarea',task.name,()=>taskRecords.retire(task.id,day).then(refresh)),'Trash2'));
      if(!task.done){sortableRows.attach(row,{id:task.id,group:'strategic',label:task.name,move:(target,after)=>taskRecords.reorder(tasks.filter(r=>!r.done).map(r=>r.id),task.id,target,after).then(refresh),onError:error=>cutUI.showError(panel,error)});pending.append(row);}
      else completedRows.before(row);
    }
    completedRows.remove();
    if(!tasks.some(task=>!task.done))pending.append(viewTemplates.clone('six-tasks-empty'));
    panel.append(pending);if(tasks.some(task=>task.done))panel.append(completed);
    window.campaignScreen?.revealStrategic(panel);
  }
  async function evolution(current,panel,refresh){
    const {rows,history,model}=await current.read(),id=current.category.id;
    if(!panel.isConnected)return;
    const section=viewTemplates.clone('six-section');
    heading(section,'Character Evolution');
    developmentUI.evolution(section,id,model,refresh);
    developmentUI.history(section,model);
    panel.append(section);
    extraTools.goldenLegacy(panel,rows,id,current.selectedDay,refresh,history);
    developmentUI.wins(panel,id,rows,refresh,true);
  }
  return {overview,actions,todo,evolution};
})();
