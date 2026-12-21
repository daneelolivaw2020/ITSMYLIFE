'use strict';
window.categorySix=(()=>{
  const {n,icon,button,confirm,heading,run}=cutUI;
  const {today,find}=cutData;
  const strategicTasks=(rows,id)=>cutData.list(rows,'cutTask').filter(task=>task.scope==='strategic'&&task.categoryId===id&&!task.deleted);
  function line(host,label,value){
    const row=n('div','six-line');row.append(n('span','',label),n('strong','',String(value)));host.append(row);return row;
  }
  function link(host,label,href){
    const a=n('a','six-link',label);a.href=href;host.append(a);
  }
  function labeledButton(label,glyph,action){
    const control=button(label,action,glyph);if(glyph==='Plus')return control;control.classList.add('cut-labeled');control.append(n('span','',label));return control;
  }
  function metric(host,label,value){
    const item=n('div','cut-metric');item.append(n('dt','',label),n('dd','',String(value)));host.append(item);
  }
  async function overview(current,panel,choose,refresh){
    const {rows,history,model}=await current.read(),id=current.category.id,day=current.selectedDay;
    if(!panel.isConnected)return;
    const intro=(rows.find(r=>r.kind==='section'&&r.id==='introduction'&&r.categoryId===id)?.text??current.document.intro).replace(/^# .*(\r?\n|$)/,'').trim();
    const result=history.result(day),policy=find(scoreHistory.forDay(rows,day),'cutCategory',id);
    const status=extraTools.normalStatus(id,result,policy?.threshold??5),own=status.balance;
    const first=intro.split(/\r?\n\r?\n/).find(p=>p.trim()&&!p.startsWith('#'));
    const direction=n('section','cut-overview-section');
    if(first)direction.append(current.markdownFragment(first));
    else direction.append(n('p','six-muted','Consulta la ficha de esta categoría.'));
    const daily=n('section','cut-overview-section'),balance=n('dl','cut-metrics');
    daily.append(n('p','cut-context',day));
    metric(balance,'Momentum',own.momentum);metric(balance,'Resistance',own.resistance);
    metric(balance,'Neto',scoreUI.formatBalance(own.net));metric(balance,'Umbral',status.threshold);
    daily.append(balance,n('p','cut-context',status.label),button('Explicar resultados',()=>scoreInsights.show(day,id)));
    if(day===today()){
      const possibilities=extraTools.opportunities(rows,day,id,result);
      const opportunities=n('details','cut-overview-hunt');
      opportunities.append(n('summary','','Oportunidades · '+possibilities.filter(r=>!r.risk).length));
      extraTools.opportunityList(opportunities,possibilities);daily.append(opportunities);
    }
    const tasks=strategicTasks(rows,id).filter(task=>!task.done).slice(0,3);
    const next=n('section','cut-overview-section');
    if(tasks.length){
      const list=n('ul','cut-overview-tasks');
      for(const task of tasks){
        const item=n('li');
        const open=button(task.name,async()=>{
          await choose('tareas');
          const row=current.root.querySelector('[data-sort-id="'+CSS.escape(task.id)+'"]');
          row?.scrollIntoView({block:'center'});
          row?.querySelector('.cut-task-name')?.focus({preventScroll:true});
        });
        open.dataset.strategicTarget=task.id;item.append(open);
        for(const rule of task.rewards)cutUI.reward(item,rule,true);
        list.append(item);
      }
      next.append(list);
    }else next.append(n('p','six-muted','Sin tareas estratégicas pendientes.'));
    const gold=n('section','cut-overview-section'),mostRecent=extraTools.goldHistory(rows,id,history)[0];
    const wins=developmentData.wins(rows,id).filter(row=>developmentData.winValid(rows,row));
    gold.append(n('p','',model.totals.gold+' doradas · '+wins.length+' Wins · '+model.conquered.length+' evoluciones'),
      n('p',mostRecent?'':'six-muted',mostRecent?mostRecent.day+' · '+mostRecent.description:'Sin gemas doradas.'));
    const evolution=n('section','cut-overview-section'),tree=n('section','cut-overview-section');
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
    if(!actions.length&&!trackers.length){panel.append(n('p','six-muted','Sin acciones ni trackers en esta categoría.'));return;}
    for(const entry of [...actions,...trackers]){
      const isAction=entry.kind==='cutAction',block=isAction&&find(rows,'cutBlock',entry.blockId),tracker=isAction&&entry.trackerId&&find(rows,'cutTracker',entry.trackerId);
      const value=isAction?scoreEngine.occurrence(rows,entry,current.selectedDay).value:cutData.values(rows,entry,current.selectedDay).value;
      const section=n('details','six-action'),summary=n('summary','six-line');
      const hint=tracker?.mode==='time'&&current.selectedDay>=today();
      const status=value===undefined?(hint?'Por verificar':'Sin registro'):typeof value==='boolean'?(value?'Sí':'No'):typeof value==='number'?value+(entry.unit?' '+entry.unit:''):value;
      const label=n('div','cut-row-copy');
      label.append(n('strong','',entry.name),n('small','',block?.name||'Tracker'));
      const state=n('span','cut-entry-state',status);state.dataset.recorded=String(value!==undefined);
      summary.append(label,state,icon('ChevronDown'));section.append(summary);
      const content=n('div','six-section');
      if(entry.description)content.append(n('p','',entry.description));
      if(block)link(content,block.name,cutForge.href('blocks',block.id)+'?action='+encodeURIComponent(entry.id)+'&from='+from);
      const source=tracker||(!isAction?entry:null);
      if(source)link(content,tracker?'Registro compartido · '+source.name:'Configurar tracker',cutForge.href('trackers',source.id)+'?from='+from);
      for(const rule of rules.filter(r=>r.sourceId===entry.id&&r.sourceType===(isAction?'action':'tracker')||tracker&&r.sourceType==='tracker'&&r.sourceId===tracker.id)){
        const when={next:'Día siguiente',close:'Al cierre',manual:'Apply / Deny',immediate:'Inmediata'}[rule.timing];
        const award=line(content,rule.criterion||rule.label,when);
        cutUI.reward(award,rule,true);
      }
      section.append(content);panel.append(section);
    }
  }
  async function todo(current,panel,refresh){
    const {rows}=await current.read(),day=current.selectedDay,id=current.category.id;
    if(!panel.isConnected)return;
    const tasks=strategicTasks(rows,id);
    heading(panel,'To-Do estratégico',labeledButton('Nueva tarea','Plus',()=>cutHome.editTask(day,{scope:'strategic',categoryId:id},refresh)));
    const pending=n('div','six-tasks'),completed=n('details','six-section');completed.append(n('summary','','Completadas'));
    for(const task of tasks){
      const row=n('div','cut-task lists-entry strategic-task');row.dataset.sortId=task.id;row.dataset.done=String(task.done);
      const toggle=button(task.done?'Volver a pendiente':'Completar',run(panel,()=>taskRecords.toggle(task.id,day,!task.done).then(refresh)),task.done?'CircleCheck':'Circle');
      toggle.className='lists-check';toggle.setAttribute('aria-pressed',String(task.done));
      const edit=button([task.name,task.description].filter(Boolean).join('\n'),()=>cutHome.editTask(day,task,refresh));
      edit.className='lists-entry-text cut-task-name';
      const currentDay=today(),attached=task.days?.includes(currentDay)&&!task.reserve;
      const attach=button(attached?'Ya aparece en Today':'Add to Today',()=>cutHome.editTask(currentDay,task,refresh,true),attached?'CalendarCheck':'CalendarPlus');
      attach.disabled=Boolean(attached);
      const rewards=n('div','cut-task-rewards');
      for(const rule of task.done&&task.completionRewards||task.rewards)cutUI.reward(rewards,rule,true);
      row.append(toggle,edit,rewards);
      if(!task.done)row.append(attach);
      row.append(
        button('Eliminar',()=>confirm('Eliminar tarea',task.name,()=>taskRecords.retire(task.id,day).then(refresh)),'Trash2'));
      if(!task.done){row.append(sortableRows.attach(row,{id:task.id,group:'strategic',label:task.name,move:(target,after)=>taskRecords.reorder(tasks.filter(r=>!r.done).map(r=>r.id),task.id,target,after).then(refresh),onError:error=>cutUI.showError(panel,error)}));pending.append(row);}
      else completed.append(row);
    }
    if(!tasks.some(task=>!task.done))pending.append(n('p','six-muted','Sin tareas pendientes.'));
    panel.append(pending);
    if(tasks.some(task=>task.done))panel.append(completed);
    window.campaignScreen?.revealStrategic(panel);
  }
  async function evolution(current,panel,refresh){
    const {rows,history,model}=await current.read(),id=current.category.id;
    if(!panel.isConnected)return;
    const section=n('section','six-section');
    heading(section,'Character Evolution');
    developmentUI.evolution(section,id,model,refresh);
    developmentUI.history(section,model);
    panel.append(section);
    extraTools.goldenLegacy(panel,rows,id,current.selectedDay,refresh,history);
    developmentUI.wins(panel,id,rows,refresh,true);
  }
  return {overview,actions,todo,evolution};
})();
