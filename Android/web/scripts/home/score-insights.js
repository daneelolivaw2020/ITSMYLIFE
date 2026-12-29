'use strict';
// Only the canonical evaluator computes points, penalties, caps and gems.
// Hypotheses below replace facts in an ephemeral array, never in the repository.
window.scoreInsights=(()=>{
  const {n,dialog}=cutUI,{find,fact,key,shift,today,values,list}=cutData;
  const {add}=dailyEngine,signed=scoreUI.formatBalance;
  const name=id=>scoreEngine.catalog().categories.find(c=>c.id===id)?.name||id;
  const when=r=>({close:'Al cierre',next:'Día siguiente',manual:'Apply / Deny',immediate:'Inmediato'})[r?.timing];
  const describe=r=>!r?'':r.condition==='threshold'?r.operator+' '+r.target:r.condition==='bedtime'?'Antes de '+String(Math.floor(r.target/60)).padStart(2,'0')+':'+String(r.target%60).padStart(2,'0'):r.condition==='units'?r.points+' por unidad · tope '+r.cap:r.condition==='confirmed'?'Confirmar gastos':r.sourceType==='block'?'Resolución manual':'Cumplimiento';
  const recent=new Map();
  function remember(before,after){
    const changes=[];
    for(const [id,c] of Object.entries(after.categories)){
      const old=before.categories[id];
      if(old.net===c.net&&old.gold===c.gold&&old.normal===c.normal&&old.momentum===c.momentum)continue;
      const changed=(a,b)=>a.origins.filter(o=>!b.origins.some(x=>x.id===o.id&&x.score===o.score&&x.gem===o.gem)&&o.sourceKind!=='category');
      const explain=(a,b,word)=>changed(a,b).map(o=>word+' '+o.sourceName+' '+(o.score?signed(o.score):o.gem==='gold'?'dorada':'normal'));
      const lines=[...explain(old,c,'Se retiró'),...explain(c,old,'Se aplicó')];
      const reason=[...new Set(lines)].map(s=>s+(lines.filter(l=>l===s).length>1?' ×'+lines.filter(l=>l===s).length:''));
      changes.push({id,text:[name(id)+' · '+signed(old.net)+' → '+signed(c.net),old.normal!==c.normal?(c.normal?'Normal obtenida':'Normal perdida'):'',...reason].filter(Boolean).join(' · ')});
    }
    if(changes.length){recent.clear();recent.set(after.day,changes);}
  }
  window.addEventListener('gamify-data-restored',()=>recent.clear());
  function evidence(o,rows,day){
    const rule=find(rows,'cutRule',o.ruleId);
    let reason=o.criterion||'',actual='';
    if(o.sourceKind==='category')return o.description;
    if(o.sourceKind==='manual')return o.description;
    if(o.sourceKind==='tracker'){
      const t=find(rows,'cutTracker',o.sourceId),v=values(rows,t,day);
      actual=t?.mode==='expense'?(v.record?.confirmed?'Confirmado':'Sin confirmar'):v.value===undefined?'Sin registro':String(v.value)+' '+(t?.unit||'');
    }else if(o.sourceKind==='block')actual=o.score<0?'Deny':'Apply';
    else if(o.sourceKind==='action'){
      const a=find(rows,'cutAction',o.sourceId);
      const value=a?.trackerId?fact(rows,'cutTrackerDay',a.trackerId,day)?.value:fact(rows,'cutActionDay',o.sourceId,day)?.value;
      actual=value===undefined?'Sin registro':typeof value==='boolean'?value?'Sí':'No':value;
    }else if(o.sourceKind==='objective')actual=dailyPlan.recordFor(rows,o.sourceId,day)?.completed?'Completado':'Pendiente al cierre';
    else if(o.sourceKind==='task')actual=o.score<0?'Pendiente al cierre':'Completada';
    const split=rule?.timing==='split'?cutData.splitSide(find(rows,'cutTracker',o.sourceId),rule.operator):null;
    const evaluated=split?(o.score<0?split==='maximum':split==='minimum')?'Inmediato':'Al cierre':
      o.score<0&&o.sourceKind!=='block'?'Al cierre':when(rule);
    return [actual,reason,describe(rule),evaluated,o.ruleId?'Regla '+o.ruleId:''].filter(Boolean).join(' · ');
  }
  async function show(day,categoryId){
    const form=dialog('Resultados · '+day,{glyph:'ChartNoAxesCombined',nested:true});
    const rows=await cutData.store.readAll(),context=scoreHistory.forDay(rows,day),result=scoreEngine.resultFor(rows,day);
    if(!form.isConnected)return;
    if(!categoryId){
      const total=scoreEngine.timeline(rows);
      const allTime=total.days.reduce((sum,date)=>add(sum,total.result(date).momentum),0);
      viewTemplates.place(form, "score-insights-show-content-append", "append", viewTemplates.node("score-insights-show-strong", { text: (result.status==='closed'?'Jornada cerrada':'Jornada en curso')+' · '+day+' (CDMX)' }));
      const values=viewTemplates.node("score-insights-show-values");
      for(const [label,value] of [['Momentum',result.momentum],['Resistance',result.resistance],['Balance diario',signed(result.dailyScore)],['Pending',result.pending],['Score acumulado',allTime]]){
        const slot=viewTemplates.node("score-insights-show-slot");viewTemplates.place(slot, "score-insights-show-slot-append", "append", viewTemplates.node("score-insights-show-dt", { text: label }),viewTemplates.node("score-insights-show-dd", { text: value }));viewTemplates.place(values, "score-insights-show-values-append", "append", slot);
      }
      viewTemplates.place(form, "score-insights-show-content-append-2", "append", values);
    }
    for(const change of recent.get(day)||[])if(!categoryId||change.id===categoryId)viewTemplates.place(form, "score-insights-show-content-append-3", "append", viewTemplates.node("score-insights-show-cut-context", { text: 'Último cambio en esta sesión · '+change.text }));
    const priorities=new Set((recent.get(day)||[]).map(change=>change.id));
    const categories=scoreEngine.catalog().categories.map(({id})=>id);
    if(!categoryId){
      const rank=id=>priorities.has(id)?0:result.categories[id].momentum||result.categories[id].gold||result.categories[id].normal?1:2;
      categories.sort((a,b)=>rank(a)-rank(b));
    }
    for(const id of categories){
      const c=result.categories[id];
      if(categoryId?categoryId!==id:!c.origins.length)continue;
      const section=viewTemplates.node("score-insights-show-section"),limit=find(context,'cutCategory',id)?.threshold??5;
      section.open=Boolean(categoryId);
      viewTemplates.place(section, "score-insights-show-section-append", "append", viewTemplates.node("score-insights-show-summary", { text: name(id)+' · '+c.momentum+' − '+c.resistance+' = '+signed(c.net) }));
      const direct=c.origins.some(o=>o.gem==='normal'&&o.sourceKind!=='category');
      viewTemplates.place(section, "score-insights-show-section-append-2", "append", viewTemplates.node("score-insights-show-p", { text: c.normal?'Normal · '+[direct?'regla directa':'',c.net>=limit?'umbral '+limit:''].filter(Boolean).join(' y '):'Sin normal · faltan '+add(limit,-c.net)+' netos' }));
      for(const o of c.origins){
        if(o.sourceKind==='category')continue;
        const row=viewTemplates.node("score-insights-show-row");
        viewTemplates.place(row, "score-insights-show-row-append", "append", viewTemplates.node("score-insights-show-strong-2", { text: [o.sourceName||o.description,o.score?signed(o.score):'',o.gem==='gold'?'Dorada':o.gem==='normal'?'Normal':''].filter(Boolean).join(' · ') }),viewTemplates.node("score-insights-show-small", { text: evidence(o,context,day) }));viewTemplates.place(section, "score-insights-show-section-append-3", "append", row);
      }
      viewTemplates.place(form, "score-insights-show-content-append-4", "append", section);
    }
    if(!categoryId&&!result.rewards.length)viewTemplates.place(form, "score-insights-show-content-append-5", "append", viewTemplates.node("score-insights-show-p-2"));
    viewTemplates.place(form, "score-insights-show-content-append-6", "append", viewTemplates.node("score-insights-show-cut-context-2"));
  }
  function proposals(rows,day){
    const steps=new Map(),rules=scoreEngine.activeRules(rows,day);
    const update=(kind,id,patch)=>arr=>{
      const k=key(kind,id,day),old=arr.find(x=>x.key===k);
      return [...arr.filter(x=>x.key!==k),{...old,kind,id,key:k,day,...patch}];
    };
    const propose=(token,label,apply,condition='')=>{if(!steps.has(token))steps.set(token,{token,label,apply,condition});};
    for(const [role,label] of dailyPlan.slots){
      if(dailyPlan.recordFor(rows,role,day)?.completed)continue;
      propose('objective:'+role,label,arr=>{
        const record=arr.find(x=>x.key===dailyPlan.dayKey(day))||dailyPlan.newDay(day);
        return [...arr.filter(x=>x.key!==record.key),{...record,objectives:{...record.objectives,[role]:{...record.objectives[role],completed:true}}}];
      });
    }
    for(const task of scoreEngine.taskRows(rows,day))if(!task.done&&task.rewards.length){
      propose('task:'+task.id,task.name,task.scope==='permanent'?update('cutTaskDay',task.id,{done:true}):arr=>arr.map(x=>x.key===task.key?{...x,done:true,completedDay:day}:x));
    }
    for(const r of rules){
      if(!r.points&&!r.gold&&!r.normal)continue;
      if(r.sourceType==='block'){
        const block=find(rows,'cutBlock',r.sourceId);
        if(block&&block.id!=='DA'&&(fact(rows,'cutBlockDay',block.id,day)?.state??'pending')==='pending')
          propose('block:'+block.id,block.name+' · Apply',update('cutBlockDay',block.id,{state:'applied'}));
      }
      const action=r.sourceType==='action'&&find(rows,'cutAction',r.sourceId);
      if(action&&!action.trackerId&&!fact(rows,'cutActionDay',action.id,day)?.value)
        propose('action:'+action.id,action.name,update('cutActionDay',action.id,{value:true}));
      const t=find(rows,'cutTracker',action?.trackerId||(r.sourceType==='tracker'?r.sourceId:null));
      if(!t)continue;
      const {record,value}=values(rows,t,day),token='tracker:'+t.id;
      if(t.mode==='boolean'&&value!==true)propose(token,t.name,update('cutTrackerDay',t.id,{value:true}),'Marcar Sí');
      if(t.mode==='expense'&&record?.confirmed!==true)propose(token,t.name,update('cutTrackerDay',t.id,{confirmed:true}),'Confirmar gastos reales');
      if(!['number','event'].includes(t.mode)||!['units','threshold'].includes(r.condition))continue;
      const current=value??0;
      let target=add(current,t.step);
      if(r.condition==='threshold'){
        if(['<=','<'].includes(r.operator))target=current;
        else if(r.operator==='>')target=add(r.target,t.step);
        else target=r.target;
        if(target<current||target===value||t.mode==='event'&&target===current&&value!==undefined)continue;
      }
      if(!Number.isFinite(target))continue;
      const apply=t.mode==='event'&&target===current?update('cutTrackerDay',t.id,{eventAdjustment:0}):t.mode==='number'?update('cutTrackerDay',t.id,{value:target}):arr=>[...arr,{id:'projection:'+t.id,kind:'cutEvent',trackerId:t.id,day,amount:add(target,-current),time:'23:59',description:t.name}];
      propose(token+'@'+target,t.name,apply,'Si registras '+target+' '+(t.unit||'')+' · '+describe(r));
    }
    return [...steps.values()];
  }
  function forecast(all,day,categoryId,result){
    if(day!==today())return [];
    const rows=all.filter(r=>r.kind==='cutMeta'||!r.day||r.day===day).filter(r=>!['cutPolicy','cutClosedDay'].includes(r.kind));
    const now=result||scoreEngine.calculate(rows,day),end=shift(day,1),closed=scoreEngine.calculate(rows,day,end);
    const out=[],byCategory=new Map(),rules=new Map(scoreEngine.activeRules(rows,day).map(r=>[r.id,r]));
    const diff=(a,b)=>add(a,-b);
    function compare(step,before,after,deferred){
      const grouped=new Map();
      for(const o of after.rewards){
        if(o.sourceKind==='category'||o.score<0)continue;
        const old=before.rewards.find(v=>v.id===o.id);
        if(old&&o.score===old.score&&o.gem===old.gem)continue;
        const r=rules.get(o.ruleId);
        if(deferred&&!['close','next','split'].includes(r?.timing))continue;
        const timing=deferred?r?.timing==='split'?'Al cierre':when(r):'Inmediato',key=o.categoryId+':'+timing+(step?'':':'+o.sourceKind+':'+o.sourceId);
        if(!grouped.has(key))grouped.set(key,{categoryId:o.categoryId,label:step?.label||o.sourceName,deferred,points:0,gold:0,normal:false,timing,conditions:new Set()});
        const g=grouped.get(key);
        g.points=add(g.points,diff(o.score,old?.score||0));g.gold+=Number(o.gem==='gold'&&!old);g.normal||=o.gem==='normal'&&!old&&!before.categories[o.categoryId].normal;
        if(r)g.conditions.add(describe(r));
      }
      const effects=Object.keys(after.categories).filter(id=>{
        const a=after.categories[id],b=before.categories[id];return a.net!==b.net||a.gold!==b.gold||a.normal!==b.normal;
      }).map(id=>{const c=after.categories[id];return name(id)+' '+signed(c.net)+(c.normal?' ◆':'')+(c.gold?' · '+c.gold+' dor.':'');});
      for(const item of grouped.values()){
        if(categoryId&&item.categoryId!==categoryId||item.points<=0&&!item.gold&&!item.normal)continue;
        const id=item.categoryId,c=after.categories[id];
        const action=step?.condition||[...item.conditions].join(', ');
        item.availability=[item.timing,!step?'Cumple ahora · '+action+' · por confirmar':action,
          step?'Proyección '+effects.join(' / '):'Proyección '+signed(c.net)+(c.normal?' ◆':'')].filter(Boolean).join(' · ');
        out.push(item);
        if(!deferred&&step){
          if(!byCategory.has(id))byCategory.set(id,[]);
          byCategory.get(id).push({step,item});
        }
      }
    }
    compare(null,now,closed,true);
    const deferred=new Set();
    for(const r of rules.values())if(['close','next','split'].includes(r.timing)){
      const trackerId=r.sourceType==='action'&&find(rows,'cutAction',r.sourceId)?.trackerId;
      deferred.add(trackerId?'tracker:'+trackerId:r.sourceType+':'+r.sourceId);
    }
    for(const step of proposals(rows,day)){
      const simulated=step.apply(rows);
      compare(step,now,scoreEngine.calculate(simulated,day),false);
      if(deferred.has(step.token.split('@')[0]))compare(step,closed,scoreEngine.calculate(simulated,day,end),true);
    }
    for(const [id,items] of byCategory){
      if(now.categories[id].normal)continue;
      const used=new Set(),labels=[];let context=rows;
      for(const {step} of items.sort((a,b)=>Number(b.item.normal)-Number(a.item.normal)||b.item.points-a.item.points)){
        const token=step.token.split('@')[0];if(used.has(token))continue;
        used.add(token);labels.push(step.label+(step.condition?' ('+step.condition+')':''));
        context=step.apply(context);
        const c=scoreEngine.calculate(context,day).categories[id];
        if(c.normal){items[0].item.path=labels.join(' + ')+' → '+signed(c.net)+' · normal';break;}
      }
    }
    for(const id of Object.keys(closed.categories)){
      if(categoryId&&id!==categoryId)continue;
      const c=closed.categories[id],loss=c.origins.filter(o=>o.score<0&&!now.rewards.some(b=>b.id===o.id));
      if(loss.length)out.push({categoryId:id,label:now.categories[id].normal&&!c.normal?'Normal en riesgo':'Penalizaciones pendientes',deferred:true,risk:true,
        availability:'Al cierre si nada cambia · '+loss.map(o=>o.sourceName+' '+signed(o.score)).join(', ')+' → neto '+signed(c.net)});
    }
    for(const r of [...rules.values()].filter(r=>r.condition==='bedtime'&&(!categoryId||categoryId===r.categoryId))){
      const a=find(rows,'cutAction',r.sourceId);
      if(a?.trackerId&&!fact(rows,'cutTrackerDay',a.trackerId,day)?.value)out.push({...r,label:a.name,deferred:true,availability:'Día siguiente · falta registrar la hora · '+describe(r)+' · por verificar'});
    }
    return out;
  }
  return {forecast,show,remember};
})();
