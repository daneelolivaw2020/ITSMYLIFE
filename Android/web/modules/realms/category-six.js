'use strict';
window.categorySix=(()=>{
  const {n,icon,button,confirm,heading,run}=cutUI;
  const {today,find}=cutData;
  const strategicTasks=(rows,id)=>cutData.list(rows,'cutTask').filter(task=>task.scope==='strategic'&&task.categoryId===id&&!task.deleted);
  function line(host,label,value){
    const row=viewTemplates.node("category-six-line-row");viewTemplates.place(row, "category-six-line-row-append", "append", viewTemplates.node("category-six-line-span", { text: label }),viewTemplates.node("category-six-line-strong", { text: String(value) }));viewTemplates.place(host, "category-six-line-content-append", "append", row);return row;
  }
  function link(host,label,href){
    const a=viewTemplates.node("category-six-link-a", { text: label });a.href=href;viewTemplates.place(host, "category-six-link-content-append", "append", a);
  }
  function labeledButton(label,glyph,action){
    const control=button(label,action,glyph);if(glyph==='Plus')return control;control.classList.add('cut-labeled');viewTemplates.place(control, "category-six-labeled-button-content-append", "append", viewTemplates.node("category-six-labeled-button-span", { text: label }));return control;
  }
  function metric(host,label,value){
    const item=viewTemplates.node("category-six-metric-item");viewTemplates.place(item, "category-six-metric-item-append", "append", viewTemplates.node("category-six-metric-dt", { text: label }),viewTemplates.node("category-six-metric-dd", { text: String(value) }));viewTemplates.place(host, "category-six-metric-content-append", "append", item);
  }
  async function overview(current,panel,choose,refresh){
    const {rows,history,model}=await current.read(),id=current.category.id,day=current.selectedDay;
    if(!panel.isConnected)return;
    const intro=(rows.find(r=>r.kind==='section'&&r.id==='introduction'&&r.categoryId===id)?.text??current.document.intro).replace(/^# .*(\r?\n|$)/,'').trim();
    const result=history.result(day),policy=find(scoreHistory.forDay(rows,day),'cutCategory',id);
    const status=extraTools.normalStatus(id,result,policy?.threshold??5),own=status.balance;
    const first=intro.split(/\r?\n\r?\n/).find(p=>p.trim()&&!p.startsWith('#'));
    const direction=viewTemplates.node("category-six-overview-direction");
    if(first)viewTemplates.place(direction, "category-six-overview-direction-append", "append", current.markdownFragment(first));
    else viewTemplates.place(direction, "category-six-overview-direction-append-2", "append", viewTemplates.node("category-six-overview-six-muted"));
    const daily=viewTemplates.node("category-six-overview-daily"),balance=viewTemplates.node("category-six-overview-balance");
    viewTemplates.place(daily, "category-six-overview-daily-append", "append", viewTemplates.node("category-six-overview-cut-context", { text: day }));
    metric(balance,'Momentum',own.momentum);metric(balance,'Resistance',own.resistance);
    metric(balance,'Neto',scoreUI.formatBalance(own.net));metric(balance,'Umbral',status.threshold);
    viewTemplates.place(daily, "category-six-overview-daily-append-2", "append", balance,viewTemplates.node("category-six-overview-cut-context-2", { text: status.label }),button('Explicar resultados',()=>scoreInsights.show(day,id)));
    if(day===today()){
      const possibilities=extraTools.opportunities(rows,day,id,result);
      const opportunities=viewTemplates.node("category-six-overview-opportunities");
      viewTemplates.place(opportunities, "category-six-overview-opportunities-append", "append", viewTemplates.node("category-six-overview-summary", { text: 'Oportunidades · '+possibilities.filter(r=>!r.risk).length }));
      extraTools.opportunityList(opportunities,possibilities);viewTemplates.place(daily, "category-six-overview-daily-append-3", "append", opportunities);
    }
    const tasks=strategicTasks(rows,id).filter(task=>!task.done).slice(0,3);
    const next=viewTemplates.node("category-six-overview-next");
    if(tasks.length){
      const list=viewTemplates.node("category-six-overview-list");
      for(const task of tasks){
        const item=viewTemplates.node("category-six-overview-item");
        const open=button(task.name,async()=>{
          await choose('tareas');
          const row=current.root.querySelector('[data-sort-id="'+CSS.escape(task.id)+'"]');
          row?.scrollIntoView({block:'center'});
          row?.querySelector('.cut-task-name')?.focus({preventScroll:true});
        });
        open.dataset.strategicTarget=task.id;viewTemplates.place(item, "category-six-overview-item-append", "append", open);
        for(const rule of task.rewards)cutUI.reward(item,rule,true);
        viewTemplates.place(list, "category-six-overview-list-append", "append", item);
      }
      viewTemplates.place(next, "category-six-overview-next-append", "append", list);
    }else viewTemplates.place(next, "category-six-overview-next-append-2", "append", viewTemplates.node("category-six-overview-six-muted-2"));
    const gold=viewTemplates.node("category-six-overview-gold"),mostRecent=extraTools.goldHistory(rows,id,history)[0];
    const wins=developmentData.wins(rows,id).filter(row=>developmentData.winValid(rows,row));
    viewTemplates.place(gold, "category-six-overview-gold-append", "append", viewTemplates.node("category-six-overview-p", { text: model.totals.gold+' doradas · '+wins.length+' Wins · '+model.conquered.length+' evoluciones' }),
      viewTemplates.node("category-six-overview-p-2", { className: mostRecent?'':'six-muted', text: mostRecent?mostRecent.day+' · '+mostRecent.description:'Sin gemas doradas.' }));
    const evolution=viewTemplates.node("category-six-overview-evolution"),tree=viewTemplates.node("category-six-overview-tree");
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
    if(!actions.length&&!trackers.length){viewTemplates.place(panel, "category-six-actions-content-append", "append", viewTemplates.node("category-six-actions-six-muted"));return;}
    for(const entry of [...actions,...trackers]){
      const isAction=entry.kind==='cutAction',block=isAction&&find(rows,'cutBlock',entry.blockId),tracker=isAction&&entry.trackerId&&find(rows,'cutTracker',entry.trackerId);
      const value=isAction?scoreEngine.occurrence(rows,entry,current.selectedDay).value:cutData.values(rows,entry,current.selectedDay).value;
      const section=viewTemplates.node("category-six-actions-section"),summary=viewTemplates.node("category-six-actions-summary");
      const hint=tracker?.mode==='time'&&current.selectedDay>=today();
      const status=value===undefined?(hint?'Por verificar':'Sin registro'):typeof value==='boolean'?(value?'Sí':'No'):typeof value==='number'?value+(entry.unit?' '+entry.unit:''):value;
      const label=viewTemplates.node("category-six-actions-label");
      viewTemplates.place(label, "category-six-actions-label-append", "append", viewTemplates.node("category-six-actions-strong", { text: entry.name }),viewTemplates.node("category-six-actions-small", { text: block?.name||'Tracker' }));
      const state=viewTemplates.node("category-six-actions-state", { text: status });state.dataset.recorded=String(value!==undefined);
      viewTemplates.place(summary, "category-six-actions-summary-append", "append", label,state,icon('ChevronDown'));viewTemplates.place(section, "category-six-actions-section-append", "append", summary);
      const content=viewTemplates.node("category-six-actions-content");
      if(entry.description)viewTemplates.place(content, "category-six-actions-content-append-2", "append", viewTemplates.node("category-six-actions-p", { text: entry.description }));
      if(block)link(content,block.name,cutForge.href('blocks',block.id)+'?action='+encodeURIComponent(entry.id)+'&from='+from);
      const source=tracker||(!isAction?entry:null);
      if(source)link(content,tracker?'Registro compartido · '+source.name:'Configurar tracker',cutForge.href('trackers',source.id)+'?from='+from);
      for(const rule of rules.filter(r=>r.sourceId===entry.id&&r.sourceType===(isAction?'action':'tracker')||tracker&&r.sourceType==='tracker'&&r.sourceId===tracker.id)){
        const when={next:'Día siguiente',close:'Al cierre',manual:'Apply / Deny',immediate:'Inmediata'}[rule.timing];
        const award=line(content,rule.criterion||rule.label,when);
        cutUI.reward(award,rule,true);
      }
      viewTemplates.place(section, "category-six-actions-section-append-2", "append", content);viewTemplates.place(panel, "category-six-actions-content-append-3", "append", section);
    }
  }
  async function todo(current,panel,refresh){
    const {rows}=await current.read(),day=current.selectedDay,id=current.category.id;
    if(!panel.isConnected)return;
    const tasks=strategicTasks(rows,id);
    heading(panel,'To-Do estratégico',labeledButton('Nueva tarea','Plus',()=>cutHome.editTask(day,{scope:'strategic',categoryId:id},refresh)));
    const pending=viewTemplates.node("category-six-todo-pending"),completed=viewTemplates.node("category-six-todo-completed");viewTemplates.place(completed, "category-six-todo-completed-append", "append", viewTemplates.node("category-six-todo-summary"));
    for(const task of tasks){
      const row=viewTemplates.node("category-six-todo-row");row.dataset.sortId=task.id;row.dataset.done=String(task.done);
      const toggle=button(task.done?'Volver a pendiente':'Completar',run(panel,()=>taskRecords.toggle(task.id,day,!task.done).then(refresh)),task.done?'CircleCheck':'Circle');
      toggle.className='lists-check';toggle.setAttribute('aria-pressed',String(task.done));
      const edit=button([task.name,task.description].filter(Boolean).join('\n'),()=>cutHome.editTask(day,task,refresh));
      edit.className='lists-entry-text cut-task-name';
      const currentDay=today(),attached=task.days?.includes(currentDay)&&!task.reserve;
      const attach=button(attached?'Ya aparece en Today':'Add to Today',()=>cutHome.editTask(currentDay,task,refresh,true),attached?'CalendarCheck':'CalendarPlus');
      attach.disabled=Boolean(attached);
      const rewards=viewTemplates.node("category-six-todo-rewards");
      for(const rule of task.done&&task.completionRewards||task.rewards)cutUI.reward(rewards,rule,true);
      viewTemplates.place(row, "category-six-todo-row-append", "append", toggle,edit,rewards);
      if(!task.done)viewTemplates.place(row, "category-six-todo-row-append-2", "append", attach);
      viewTemplates.place(row, "category-six-todo-row-append-3", "append", button('Eliminar',()=>confirm('Eliminar tarea',task.name,()=>taskRecords.retire(task.id,day).then(refresh)),'Trash2'));
      if(!task.done){viewTemplates.place(row, "category-six-todo-row-append-4", "append", sortableRows.attach(row,{id:task.id,group:'strategic',label:task.name,move:(target,after)=>taskRecords.reorder(tasks.filter(r=>!r.done).map(r=>r.id),task.id,target,after).then(refresh),onError:error=>cutUI.showError(panel,error)}));viewTemplates.place(pending, "category-six-todo-pending-append", "append", row);}
      else viewTemplates.place(completed, "category-six-todo-completed-append-2", "append", row);
    }
    if(!tasks.some(task=>!task.done))viewTemplates.place(pending, "category-six-todo-pending-append-2", "append", viewTemplates.node("category-six-todo-six-muted"));
    viewTemplates.place(panel, "category-six-todo-content-append", "append", pending);
    if(tasks.some(task=>task.done))viewTemplates.place(panel, "category-six-todo-content-append-2", "append", completed);
    window.campaignScreen?.revealStrategic(panel);
  }
  async function evolution(current,panel,refresh){
    const {rows,history,model}=await current.read(),id=current.category.id;
    if(!panel.isConnected)return;
    const section=viewTemplates.node("category-six-evolution-section");
    heading(section,'Character Evolution');
    developmentUI.evolution(section,id,model,refresh);
    developmentUI.history(section,model);
    viewTemplates.place(panel, "category-six-evolution-content-append", "append", section);
    extraTools.goldenLegacy(panel,rows,id,current.selectedDay,refresh,history);
    developmentUI.wins(panel,id,rows,refresh,true);
  }
  return {overview,actions,todo,evolution};
})();
