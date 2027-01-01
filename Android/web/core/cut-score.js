'use strict';

window.scoreEngine = (() => {
  const {store,find,list,fact,today,shift,applies,values}=cutData;
  const add=dailyEngine.add;
  let catalog,initialization,reconciliation,preparedDay,queue=Promise.resolve();
  function activeRules(rows,day,type=null,id=null){
    return list(rows,'cutRule').filter(r=>r.active&&applies(r,day)&&(!type||r.sourceType===type)&&(id===null||r.sourceId===id));
  }
  function defaultRewards(role,day,rows){
    const all=activeRules(rows,day,'objective',role);
    const convert=r=>({categoryId:r.categoryId,score:Math.min(r.points,r.cap),penalty:r.penalty,gem:r.gold?'gold':r.normal?'normal':null});
    const [base,...extra]=all;
    const defaultCategory=rows.find(r=>r.kind==='cutRule'&&r.sourceType==='objective'&&r.sourceId===role)?.categoryId||'08';
    return {base:base?convert(base):{categoryId:defaultCategory,score:0,penalty:0,gem:null},additional:extra.map(r=>({id:r.id,...convert(r)}))};
  }
  function check(operator,a,b){
    switch(operator){
      case '<':return a<b;
      case '<=':return a<=b;
      case '=':return a===b;
      case '>=':return a>=b;
      case '>':return a>b;
      default:return false;
    }
  }
  function closesUnrecorded(rows,day,asOf){
    const meta=rows.find(r=>r.kind==='cutMeta');
    const from=meta?.closureFrom||(meta?.closedThrough?shift(meta.closedThrough,1):meta?.day);
    return Boolean(from&&day>=from&&day>=meta.day&&day<asOf);
  }
  function occurrence(rows,ref,day,asOf=today(),rule=null){
    const parent=find(rows,'cutBlock',ref.blockId);if(!applies(ref,day)||!parent||!applies(parent,day))return {value:undefined,deferred:false};
    const tracker=ref.trackerId&&find(rows,'cutTracker',ref.trackerId);
    if(tracker?.mode==='time'){
      const {value}=values(rows,tracker,day);
      const limit=rule?.condition==='bedtime'?rule.target:activeRules(rows,day,'action',ref.id).find(r=>r.condition==='bedtime')?.target??1410;
      const hh=String(Math.floor(limit/60)).padStart(2,'0'),mm=String(limit%60).padStart(2,'0');
      return {value:asOf>day&&value!==undefined?value<day+'T'+hh+':'+mm:undefined,deferred:true};
    }
    return {value:tracker?values(rows,tracker,day).value:fact(rows,'cutActionDay',ref.id,day)?.value,deferred:false};
  }
  function blockView(rows,block,day,asOf=today(),refs=list(rows,'cutAction')){
    const record=fact(rows,'cutBlockDay',block.id,day);
    const actions=refs.filter(r=>r.blockId===block.id&&applies(r,day)).map(ref=>{
      const result=occurrence(rows,ref,day,asOf);
      return {...ref,name:ref.name,description:ref.description||'',value:result.value,deferred:result.deferred,done:result.value===true,recorded:result.value!==undefined,available:true,sourceType:ref.trackerId?'tracker':'basic'};
    });
    const conditions=block.conditions.map(cond=>({...cond,done:record?.conditions?.[cond.id]===true}));
    let state=record?.state??'pending',automatic=false;
    if(state==='pending'&&block.id!=='DA'&&closesUnrecorded(rows,day,asOf)){state='denied';automatic=true;}
    return {...block,actions,conditions,state,automatic,completed:actions.filter(a=>a.done).length,total:actions.length};
  }
  function taskRows(rows,day){
    const closed=rows.some(r=>r.kind==='cutClosedDay'&&r.day===day);
    return list(rows,'cutTask').flatMap(task=>{
      if(task.scope==='permanent'){
        const record=fact(rows,'cutTaskDay',task.id,day);
        if(record||closed&&(!task.deleted||task.through===day)&&(!task.from||task.from<=day)){
          return [{...task,done:record?.done===true}];
        }
        return [];
      }
      if(task.reserve||task.deleted&&task.through!==day)return [];
      if(task.scope!=='strategic')return task.day===day?[task]:[];
      if(!task.days?.includes(day))return [];
      return [{...task,rewards:task.completedDay===day&&task.completionRewards||task.commitments?.[day]||task.rewards}];
    });
  }
  function calculate(rows,day,asOf=today()){
    const meta=rows.find(r=>r.kind==='cutMeta'),started=meta?.day;
    const oldObjectivePolicy=meta?.taskWorkflowFrom&&day<meta.taskWorkflowFrom;
    const closed=day<asOf,scheduled=Boolean(started&&day>=started&&day<=asOf);
    const incomplete=closesUnrecorded(rows,day,asOf);
    const rewards=[];
    let pending=0;
    const categories=Object.fromEntries(catalog.categories.map(c=>[c.id,{momentum:0,resistance:0,net:0,normal:0,gold:0,origins:[]}]));
    function grant(rule,source,description,points,resistance,normal=false,gold=0,suffix=''){
      const cat=categories[rule.categoryId];
      if(!cat)return;
      function emit(serial,score,gem){
        const kind={action:'cutAction',block:'cutBlock',tracker:'cutTracker',task:'cutTask',win:'categoryWin'}[rule.sourceType];
        const name=kind?find(rows,kind,source)?.name:rule.sourceType==='objective'?dailyPlan.label(source):description;
        const item={id:[day,rule.id,source,suffix,serial].join(':'),day,sourceKind:rule.sourceType,sourceId:source,sourceName:name||description,ruleId:rule.id,criterion:rule.criterion||'',categoryId:rule.categoryId,score,gem,description};
        const at=recordedAt(rule.sourceType,source,suffix);if(at)item.at=at;
        rewards.push(item);cat.origins.push(item);
      }
      if(points||normal||gold)emit('earned',points,normal?'normal':null);
      if(resistance)emit('penalty',-resistance,null);
      for(let i=0;i<gold;i++)emit('gold-'+i,0,'gold');
      cat.momentum=add(cat.momentum,points);cat.resistance=add(cat.resistance,resistance);
    }
    function recordedAt(type,id,eventId){
      if(type==='objective')return dailyPlan.recordFor(rows,id,day)?.completedAt;
      if(type==='challenge')return rows.find(r=>r.key==='challenge:'+id)?.completedAt;
      if(type==='campaign')return rows.find(r=>r.key==='campaignAward:'+id)?.at;
      if(type==='block')return fact(rows,'cutBlockDay',id,day)?.at;
      if(type==='win')return rows.find(r=>r.kind==='categoryWin'&&r.id===id)?.time?day+'T'+rows.find(r=>r.kind==='categoryWin'&&r.id===id).time:undefined;
      if(type==='task')return fact(rows,'cutTaskDay',id,day)?.at||find(rows,'cutTask',id)?.completedAt;
      if(type==='action'){
        const action=find(rows,'cutAction',id);
        return action?.trackerId?fact(rows,'cutTrackerDay',action.trackerId,day)?.at:fact(rows,'cutActionDay',id,day)?.at;
      }
      if(type==='tracker'){
        const event=eventId&&find(rows,'cutEvent',eventId);
        const record=fact(rows,'cutTrackerDay',id,day);
        if(event)return event.time?event.day+'T'+event.time:undefined;
        if(eventId==='adjustment')return record?.adjustedAt;
        return record?.adjustedAt||record?.at;
      }
    }
    const own=(rule,source,pass,fail,{commit=false,count=null,suffix='',description=rule.label}={})=>{
      if(pass){
        const points=Math.min(rule.cap,count===null?rule.points:dailyEngine.multiply(rule.points,count));
        grant(rule,source,description,points,0,rule.normal,rule.gold,suffix);
      }else if(fail&&rule.penalty)grant(rule,source,description,0,rule.penalty,false,0,suffix);
      else if(commit&&!closed)pending=add(pending,Math.min(rule.cap,rule.points));
    };
    if(day<=asOf){
      const rulesBySource=new Map(),actions=list(rows,'cutAction');
      for(const rule of activeRules(rows,day)){
        const source=rule.sourceType+':'+rule.sourceId;
        if(!rulesBySource.has(source))rulesBySource.set(source,[]);
        rulesBySource.get(source).push(rule);
      }
      const rulesFor=(type,source)=>rulesBySource.get(type+':'+source)||[];
      for(const [role] of dailyPlan.slots){
        const entry=dailyPlan.recordFor(rows,role,day);
        const override=dailyPlan.rewardsFor(entry);
        const defined=Boolean(entry?.text.trim());
        if(override){
          for(const reward of [override.base,...override.additional]){
            const id=reward.id||'base';
            own({id:'objective-'+role+'-'+id,sourceType:'objective',categoryId:reward.categoryId,points:reward.score,cap:reward.score,penalty:reward.penalty,normal:reward.gem==='normal',gold:reward.gem==='gold'?1:0,label:dailyPlan.label(role)},role,entry.completed===true,!entry.challengeId&&(entry.completed===false||closed&&(incomplete||oldObjectivePolicy||defined)&&entry.completed!==true),{commit:!entry.challengeId&&scheduled&&defined&&entry.completed===null});
          }
        }else for(const rule of rulesFor('objective',role)){
          const done=entry?.completed===true;
          own(rule,role,done,(entry?.completed===false||closed&&(incomplete||(oldObjectivePolicy?(scheduled||entry?.completed===false):defined)))&&!done,{commit:scheduled&&defined&&entry?.completed!==false});
        }
      }
      const blocks=list(rows,'cutBlock').filter(b=>applies(b,day));
      for(const block of blocks){
        const view=blockView(rows,block,day,asOf,actions);
        for(const rule of rulesFor('block',block.id)){
          own(rule,block.id,view.state==='applied',view.state==='denied',{commit:scheduled&&view.state==='pending'});
        }
        for(const action of view.actions)for(const rule of rulesFor('action',action.id)){
          const outcome=action.deferred?occurrence(rows,action,day,asOf,rule).value:action.value;
          const verified=outcome!==undefined;
          const ready=rule.timing==='immediate'||closed;
          const fail=closed&&(verified?outcome===false:incomplete||scheduled&&action.required&&!action.deferred&&rule.timing!=='next');
          own(rule,action.id,ready&&outcome===true,fail,{commit:scheduled&&action.required&&rule.timing!=='next'});
        }
      }
      for(const tracker of list(rows,'cutTracker')){
        const {record,value,activeEvents:events}=values(rows,tracker,day);
        for(const rule of rulesFor('tracker',tracker.id)){
          if(rule.condition==='none')continue;
          const ready=rule.timing==='immediate'||closed;
          if(rule.condition==='units'&&ready&&value>0){
            if(tracker.mode==='event'){
              let spent=0,remaining=value;
              for(const event of events){
                const amount=Math.min(remaining,cutData.eventAmount(event));
                if(amount<=0)continue;
                const earned=Math.max(0,Math.min(add(rule.cap,-spent),dailyEngine.multiply(rule.points,amount)));
                if(earned>0)grant(rule,tracker.id,event.description,earned,0,rule.normal,rule.gold,event.id);
                spent=add(spent,earned);
                remaining=add(remaining,-amount);
              }
              if(remaining>0){
                const earned=Math.max(0,Math.min(add(rule.cap,-spent),dailyEngine.multiply(rule.points,remaining)));
                if(earned>0)grant(rule,tracker.id,'Corrección del total',earned,0,rule.normal,0,'adjustment');
              }
            }else own(rule,tracker.id,true,false,{count:value});
          }else if(rule.condition==='units'){
            if(incomplete)own(rule,tracker.id,false,true);
          }else if(rule.condition==='threshold'){
            const available=typeof value==='number';
            const pass=available&&check(rule.operator,value,rule.target);
            const reachable=!available||pass||['>','>='].includes(rule.operator);
            const split=rule.timing==='split'?cutData.splitSide(tracker,rule.operator):null;
            const canReward=split?split==='minimum'||closed:ready;
            const canPenalize=closed||split==='maximum';
            own(rule,tracker.id,canReward&&pass,canPenalize&&!pass&&(available||incomplete),{commit:scheduled&&reachable&&rule.timing!=='next'});
          }else if(rule.condition==='confirmed'){
            own(rule,tracker.id,ready&&record?.confirmed===true,closed&&record?.confirmed!==true&&(incomplete||record?.confirmed===false||events.length>0),{commit:scheduled&&rule.timing!=='next'});
          }else if(rule.condition==='checked'){
            own(rule,tracker.id,ready&&value===true,closed&&(value===false||incomplete&&value===undefined),{commit:scheduled&&rule.timing!=='next'});
          }
        }
      }
      const dailyTasks=taskRows(rows,day);
      const included=new Set(dailyTasks.map(task=>task.id));
      const strategic=list(rows,'cutTask').filter(r=>r.scope==='strategic'&&r.completedDay===day&&r.done&&!included.has(r.id))
        .map(task=>({...task,rewards:task.completionRewards||task.rewards}));
      for(const task of [...dailyTasks,...strategic])for(const reward of task.rewards){
        const earns=task.done&&(task.scope!=='strategic'||task.completedDay===day);
        own({...reward,id:'task-'+reward.id,sourceType:'task',cap:reward.points,label:task.name},task.id,earns,!task.optionalChallenge&&closed&&!task.done,{commit:!task.optionalChallenge&&!task.done});
      }
    }
    for(const challenge of rows.filter(r=>r.kind==='challenge'&&r.day===day&&r.completedAt&&r.acceptedAt&&!r.destination)){
      for(const r of challenge.rewards)grant({...r,id:'challenge-'+r.id,sourceType:'challenge'},challenge.id,challenge.title,r.points,0,r.normal,r.gold);
    }
    for(const win of rows.filter(r=>r.kind==='categoryWin'&&r.day===day&&developmentData.winValid(rows,r))){
      for(const reward of win.rewards||[])grant({...reward,id:'win-'+reward.id,sourceType:'win',criterion:win.rewardReason},
        win.id,win.title||win.text,reward.points,0,reward.normal,reward.gold);
    }
    for(const award of rows.filter(r=>r.kind==='campaignAward'&&r.day===day&&!r.withdrawn))grant({id:'campaign-'+award.id,sourceType:'campaign',categoryId:award.categoryId,criterion:award.campaignId+' / '+award.nodeId},award.id,award.name||'Campaign',award.points,0,award.normal===true,award.gold);
    for(const gold of rows.filter(r=>r.kind==='cutManualGold'&&r.day===day&&!r.withdrawn)){
      const item={id:gold.id,day,at:gold.at,sourceKind:'manual',sourceId:gold.id,sourceName:'Concesión manual',ruleId:null,categoryId:gold.categoryId,score:0,gem:'gold',description:gold.reason};
      rewards.push(item);categories[gold.categoryId].origins.push(item);
    }
    for(const [categoryId,cat] of Object.entries(categories)){
      cat.net=add(cat.momentum,-cat.resistance);
      const threshold=find(rows,'cutCategory',categoryId)?.threshold??5;
      if(cat.net>=threshold)grant({id:'normal-threshold',sourceType:'category',categoryId},categoryId,'Neto diario ≥ '+threshold,0,0,true);
      cat.normal=cat.origins.some(e=>e.gem==='normal')?1:0;
      cat.gold=cat.origins.filter(e=>e.gem==='gold').length;
    }
    const sum=name=>Object.values(categories).reduce((total,c)=>add(total,c[name]),0);
    const momentum=sum('momentum'),resistance=sum('resistance');
    return {day,status:closed?'closed':'open',momentum,resistance,pending:closed?0:pending,dailyScore:add(momentum,-resistance),normalGems:sum('normal'),goldenGems:sum('gold'),categories,rewards};
  }
  function withoutSources(result,policy,removeSource){
    const {day}=result,categories={},rewards=[];
    for(const [id,old] of Object.entries(result.categories)){
      if(!old.origins.some(removeSource)){
        categories[id]=old;rewards.push(...old.origins);continue;
      }
      const origins=old.origins.filter(r=>!removeSource(r)&&!(r.sourceKind==='category'&&r.ruleId==='normal-threshold'));
      const momentum=origins.reduce((total,r)=>add(total,Math.max(0,r.score)),0);
      const resistance=origins.reduce((total,r)=>add(total,Math.max(0,-r.score)),0),net=add(momentum,-resistance);
      const threshold=find(policy,'cutCategory',id)?.threshold??5;
      if(net>=threshold)origins.push(old.origins.find(r=>r.sourceKind==='category'&&r.ruleId==='normal-threshold')||{
        id:[day,'normal-threshold',id,'','earned'].join(':'),day,sourceKind:'category',sourceId:id,sourceName:'Neto diario ≥ '+threshold,
        ruleId:'normal-threshold',criterion:'',categoryId:id,score:0,gem:'normal',description:'Neto diario ≥ '+threshold
      });
      const normal=Number(origins.some(r=>r.gem==='normal')),gold=origins.filter(r=>r.gem==='gold').length;
      categories[id]={...old,momentum,resistance,net,normal,gold,origins};rewards.push(...origins);
    }
    const sum=key=>Object.values(categories).reduce((total,row)=>add(total,row[key]),0);
    return {...result,categories,rewards,momentum:sum('momentum'),resistance:sum('resistance'),
      dailyScore:add(sum('momentum'),-sum('resistance')),normalGems:sum('normal'),goldenGems:sum('gold')};
  }
  function activityDays(rows,day=today()){
    return [...new Set([day,...rows.filter(r=>['dayRecord','categoryWin','challenge','campaignAward'].includes(r.kind)||r.kind.startsWith('cut')&&r.kind!=='cutMeta').flatMap(r=>[r.day,r.kind==='cutTask'?r.completedDay:null]).filter(d=>d&&d<=day)])].sort();
  }
  function resultFor(rows,day,now=today()){
    const closed=rows.find(r=>r.key==='closed:'+day);
    if(closed&&!closed.needsResult)return closed.result;
    return calculate(scoreHistory.forDay(rows,day),day,now);
  }
  function timeline(rows,now=today()){
    const closed=new Map(rows.filter(r=>r.kind==='cutClosedDay'&&!r.needsResult).map(r=>[r.day,r.result]));
    const computed=new Map();
    return {
      days:activityDays(rows,now),
      result(day){
        if(closed.has(day))return closed.get(day);
        if(!computed.has(day))computed.set(day,resultFor(rows,day,now));
        return computed.get(day);
      }
    };
  }
  async function daily(day,rows){
    const history=timeline(rows||await store.readAll()),current=history.result(day);
    const totalScore=history.days.reduce((total,date)=>add(total,history.result(date).momentum),0);
    return {...current,totalScore};
  }
  function gemRows(result,categoryId){
    const rewards=categoryId?result.categories[categoryId].origins:result.rewards;
    return rewards.filter(r=>r.gem).map(r=>({id:r.id,day:r.day,type:r.gem,categoryId:r.categoryId,actionDescription:r.sourceKind==='category'?result.categories[r.categoryId].origins.filter(x=>x.score).map(x=>x.sourceName+' '+scoreUI.formatBalance(x.score)).join(' · '):[r.sourceName,r.description!==r.sourceName?r.description:null,r.score?scoreUI.formatBalance(r.score):null].filter(Boolean).join(' · '),criterionDescription:r.sourceKind==='category'?r.description+' · neto '+result.categories[r.categoryId].net:r.criterion||(r.ruleId?'Regla '+r.ruleId:'Concesión manual')}));
  }
  const localClock=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',dateStyle:'short',timeStyle:'medium'});
  function goldTime(rows,award){
    function local(value){
      if(typeof value!=='string')return null;
      const stamp=/(?:Z|[+-]\d\d:\d\d)$/.test(value)&&Number.isFinite(Date.parse(value))?
        localClock.format(new Date(value)).replace(' ','T'):value;
      return /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(stamp)&&
        stamp.slice(0,10)===award.day?{at:value,local:stamp}:null;
    }
    const closed=rows.find(row=>row.key==='closed:'+award.day);
    const config=closed?rows.find(row=>row.key===closed.policyKey)?.rows||[]:rows;
    const rule=find(config,'cutRule',award.ruleId);
    const deferred=rule&&(['close','next'].includes(rule.timing)||
      rule.timing==='split'&&cutData.splitSide(find(config,'cutTracker',rule.sourceId),rule.operator)!=='minimum');
    if(deferred)return null;
    const source=local(award.at);
    if(source)return source;
    // A stamp is recorded only when mutation first observes this award. For a
    // historical correction that timestamp does not establish acquisition time.
    return local(rows.find(row=>row.key==='cutGoldTime:'+award.id)?.at);
  }
  async function gemRecords({start,end}={}){
    const history=timeline(await store.readAll());
    return history.days.filter(day=>(!start||day>=start)&&(!end||day<=end)).flatMap(day=>gemRows(history.result(day)));
  }
  function categoryTotals(rows,categoryId,history=timeline(rows)){
    const totals={score:0,normal:0,gold:0};
    for(const day of history.days){const c=history.result(day).categories[categoryId];totals.score=add(totals.score,c.momentum);totals.normal+=c.normal;totals.gold+=c.gold;}
    return totals;
  }
  async function categoryHistory(categoryId,start,end,rows){
    rows??=await store.readAll();
    const history=timeline(rows),days=[];
    for(let day=start;day<=end;day=shift(day,1)){
      const result=history.result(day),c=result.categories[categoryId];
      days.push({day,status:result.status,momentum:c.momentum,resistance:c.resistance,net:c.net,normalGems:c.normal,goldenGems:c.gold,origins:c.origins,wins:rows.filter(r=>r.kind==='categoryWin'&&r.categoryId===categoryId&&r.day===day&&developmentData.winValid(rows,r))});
    }
    return {schemaVersion:3,categoryId,start,end,rows:days};
  }
  async function plan(day){
    const rows=scoreHistory.forDay(await store.readAll(),day);
    return {day,rows:dailyPlan.slots.map(([role,name,help])=>{
      const record=dailyPlan.recordFor(rows,role,day);
      const {base,additional}=dailyPlan.rewardsFor(record)||defaultRewards(role,day,rows);
      return {role,name,help,available:true,categoryId:base.categoryId,reward:base,additional,text:record?.text||'',nextStep:record?.nextStep||'',done:record?.completed===true,completed:record?.completed??null,challengeId:record?.challengeId};
    })};
  }
  async function homeModel(date,catalog){
    const day=date.toISOString().slice(0,10),rows=await store.readAll(),balance=await daily(day,rows);
    const projected=balance.status==='open'?resultFor(rows,day,shift(day,1)).dailyScore:null;
    const earnedCategoryIds=catalog.categories.filter(c=>balance.categories[c.id].normal).map(c=>c.id);
    return {date,balance,projected,totalScore:balance.totalScore,dailyScore:balance.dailyScore,normal:balance.normalGems,gold:balance.goldenGems,earnedCategoryIds,realmEarned:catalog.realms.map(r=>catalog.categories.filter(c=>c.realm===r.id&&balance.categories[c.id].normal).length),notifications:null};
  }
  async function reconcileDays(){
    const day=today(),rows=await store.readAll(),meta=rows.find(r=>r.kind==='cutMeta');
    const canClose=meta&&meta.day<day&&meta.closedThrough!==shift(day,-1);
    const refresh=r=>r.kind==='cutClosedDay'&&r.needsResult;
    if(!canClose&&meta?.closureFrom&&!rows.some(refresh))return;
    await store.change(all=>{
      const current=all.find(r=>r.kind==='cutMeta');
      const policy=current&&!current.closureFrom?{...current,closureFrom:current.closedThrough?shift(current.closedThrough,1):current.day}:null;
      if(policy)all=all.map(r=>r.key===policy.key?policy:r);
      const closed=scoreHistory.closeChange(all,day);
      const refreshed=all.filter(refresh).map(r=>({...r,needsResult:false,result:resultFor(all,r.day,day)}));
      return {put:[...(policy&&!closed.put?.some(r=>r.key===policy.key)?[policy]:[]),...(closed.put||[]),...refreshed]};
    });
  }
  function reconcile(){
    reconciliation??=reconcileDays().finally(()=>{reconciliation=null;});
    return reconciliation;
  }
  function schedule(work){
    const next=queue.then(work);
    queue=next.catch(()=>{});
    return next;
  }
  function changeConfiguration(operation,options){
    return schedule(async()=>{
      await reconcile();
      const result=await store.change(rows=>{
        const closed=scoreHistory.closeChange(rows,today());
        const previous=new Map(rows.map(row=>[row.key,row]));
        for(const row of closed.put||[])previous.set(row.key,row);
        const changed=operation([...previous.values()]);
        return {...changed,put:[...(closed.put||[]),...(changed.put||[])]};
      },options);
      dailyEngine.notifyChanged('changed',{kind:'configuration'});
      return result;
    });
  }
  function mutate(day,operation,options={}){
    return schedule(async()=>{
      await reconcile();
      if(day<today()&&!await store.get('closed:'+day))await store.change(rows=>scoreHistory.closeChange(rows,today(),{include:day}));
      const before=resultFor(await store.readAll(),day);
      const result=await operation();
      const rows=await store.readAll();
      const after=resultFor(rows,day);
      const prior=new Set(before.rewards.filter(r=>r.gem==='gold').map(r=>r.id));
      const newGold=after.rewards.filter(r=>r.gem==='gold'&&!r.at&&!prior.has(r.id));
      if(newGold.length||rows.some(r=>r.kind==='cutClosedDay'&&r.needsResult)){
        const at=new Date().toISOString();
        await store.change(current=>({put:[
          ...current.filter(r=>r.kind==='cutClosedDay'&&r.needsResult).map(r=>({...r,needsResult:false,result:resultFor(current,r.day)})),
          ...newGold.filter(r=>!current.some(row=>row.key==='cutGoldTime:'+r.id)).map(r=>({key:'cutGoldTime:'+r.id,kind:'cutGoldTime',id:r.id,day,at}))
        ]}));
      }
      if(!options.silent)scoreInsights.remember(before,after);
      if(!options.silent)window.cutFeedback?.change(before,after,options);
      dailyEngine.notifyChanged('changed',{kind:'cut-day',day});
      return result;
    });
  }
  async function ensure(c){
    catalog=c;
    initialization??=(async()=>{
      await cutData.ensure();await healthMigration.ensure();await taskRecords.seed();await characterEvolution.ensure(c);await reconcile();
      characterEvolution.applyAvatars(c,await store.readAll());preparedDay=today();
    })().catch(error=>{initialization=null;throw error;});
    await initialization;
    if(preparedDay!==today()){await reconcile();preparedDay=today();}
  }
  async function donna({categoryId,start,end}){
    cutData.require(cutData.validCategory(categoryId)&&cutData.validDay(start)&&cutData.validDay(end)&&start<=end,'Consulta Donna inválida');
    const category=catalog.categories.find(r=>r.id===categoryId),rows=await store.readAll();
    const inRange=r=>r.day>=start&&r.day<=end, belongs=r=>r.categoryId===categoryId;
    function configurationFor(context){
      const inputs=context.filter(r=>r.kind==='cutRule'&&belongs(r));
      const matches=(r,type)=>belongs(r)||inputs.some(rule=>rule.sourceId===r.id&&rule.sourceType===type);
      const actions=context.filter(r=>r.kind==='cutAction'&&matches(r,'action'));
      const trackers=context.filter(r=>r.kind==='cutTracker'&&(matches(r,'tracker')||actions.some(a=>a.trackerId===r.id)));
      const blocks=context.filter(r=>r.kind==='cutBlock'&&(matches(r,'block')||actions.some(a=>a.blockId===r.id)));
      return [...inputs,...actions,...trackers,...blocks,...context.filter(r=>r.kind==='cutCategory'&&r.id===categoryId)];
    }
    const configuration=configurationFor(rows);
    const history=await categoryHistory(categoryId,start,end,rows);
    const days=history.rows.map(entry=>{
      const context=scoreHistory.forDay(rows,entry.day),config=configurationFor(context),ids=new Set(config.map(r=>r.id));
      const facts=context.filter(r=>r.day===entry.day&&(belongs(r)||ids.has(r.id)||ids.has(r.trackerId)));
      const objectives=dailyPlan.slots.flatMap(([role])=>{
        const current=dailyPlan.recordFor(context,role,entry.day),rewards=dailyPlan.rewardsFor(current);
        const related=rewards?[rewards.base,...rewards.additional].some(belongs):config.some(r=>r.sourceType==='objective'&&r.sourceId===role);
        return current&&related?[{role,...current}]:[];
      });
      return {...entry,configuration:config,facts,objectives,tasks:taskRows(context,entry.day).filter(r=>belongs(r)||r.rewards.some(belongs))};
    });
    const [original,extra]=await Promise.all([category.file,category.documentation].map(file=>file?fetch('fichas/'+encodeURIComponent(file)):null));
    return {schema:'itsmylife.local.read.v4',readOnly:true,category,range:{start,end},configuration,days,
      tasks:rows.filter(r=>r.kind==='cutTask'&&(belongs(r)||r.rewards.some(belongs))&&(!r.day||inRange(r))),notes:rows.filter(r=>r.kind==='note'&&belongs(r)),
      journal:rows.filter(r=>['cutNote','cutReview'].includes(r.kind)&&inRange(r)),
      evolution:characterEvolution.progress(rows,categoryId),
      ficha:{original:original?.ok?await original.text():null,documents:extra?.ok?await extra.json():null,
        edits:await categoryRepository.list('section',categoryId)}};
  }
  function validateRecord(row,rows){developmentData.validateWin(row,rows);}
  return {ensure,withoutSources,check,defaultRewards,activeRules,occurrence,blockView,taskRows,calculate,resultFor,timeline,gemRows,goldTime,daily,gemRecords,categoryHistory,categoryTotals,activityDays,plan,homeModel,mutate,catalog:()=>catalog,validateRecord,
    reconcile,donna,changeConfiguration};
})();
