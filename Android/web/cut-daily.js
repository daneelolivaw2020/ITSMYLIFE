'use strict';
window.dailyEngine=(()=>{
  function decimal(n){
    if(!Number.isFinite(n))throw Error('Número inválido');
    const [mantissa,exp='0']=String(n).split('e');
    return [BigInt(mantissa.replace('.','')),Number(exp)-(mantissa.split('.')[1]?.length??0)];
  }
  function add(a,b){const [x,e]=decimal(a),[y,f]=decimal(b),n=Math.min(e,f);return Number((x*10n**BigInt(e-n)+y*10n**BigInt(f-n))+'e'+n);}
  function multiply(a,b){const [x,e]=decimal(a),[y,f]=decimal(b);return Number((x*y)+'e'+(e+f));}
  function notifyChanged(type='changed',detail){window.dispatchEvent(new CustomEvent('gamify-daily-changed',{detail}));if(type==='restored')window.dispatchEvent(new Event('gamify-data-restored'));}
  function projectHistory(rows,id,start,end){
    const tracker=context=>cutData.find(context,'cutTracker',id);
    const ruleFor=context=>context.find(r=>r.kind==='cutRule'&&r.active&&r.sourceType==='tracker'&&r.sourceId===id&&r.condition==='threshold');
    const unitFor=def=>def?.mode==='expense'?'MXN':def?.unit||'';
    const def=tracker(rows)||rows.filter(r=>r.kind==='cutClosedDay').reverse().map(r=>tracker(scoreHistory.forDay(rows,r.day))).find(Boolean);
    if(!def)throw Error('Tracker no encontrado');
    const currentRule=ruleFor(rows),unit=unitFor(def);
    const type=['boolean','time','description','food'].includes(def.mode)?def.mode:'number';
    const definition={...def,type,unit,goal:currentRule?.target??null,operator:currentRule?.operator};
    const result=[];
    for(let day=start;day<=end;day=cutData.shift(day,1)){
      const context=scoreHistory.forDay(rows,day),local=tracker(context),rule=ruleFor(context);
      const {record,value,recorded,events,legacyValue}=cutData.values(context,local,day);
      const goalReached=recorded&&rule&&typeof value==='number'?({'<':value<rule.target,'<=':value<=rule.target,'=':value===rule.target,'>=':value>=rule.target,'>':value>rule.target})[rule.operator]:null;
      const food=local?.mode==='food'?events.map(r=>r.description):[];
      result.push({day,recorded:recorded&&(value!==undefined||legacyValue!==undefined)||food.length>0,value:value??legacyValue,events:food,note:record?.note||'',goalReached,
        unit:unitFor(local),goal:rule?.target??null,operator:rule?.operator});
    }
    const seen=result.filter(r=>r.recorded),numeric=seen.filter(r=>typeof r.value==='number');
    const evaluated=seen.filter(r=>r.goalReached!==null),met=evaluated.filter(r=>r.goalReached).length;
    definition.mixedUnits=new Set(numeric.map(r=>r.unit)).size>1;
    definition.historicalGoal=seen.some(r=>r.goal!==definition.goal||r.operator!==definition.operator||r.unit!==unit);
    const total=numeric.length&&!definition.mixedUnits?numeric.reduce((sum,r)=>add(sum,r.value),0):null;
    return {definition,rows:result,stats:{periodDays:result.length,recordedDays:seen.length,missingDays:result.length-seen.length,total,average:total===null?null:total/numeric.length,goalDays:evaluated.length?met:null,goalPercent:evaluated.length?met/evaluated.length*100:null,yesPercent:seen.length?seen.filter(r=>r.value===true).length/seen.length*100:null}};
  }
  return {add,multiply,notifyChanged,projectHistory,history:async(id,start,end)=>projectHistory(await cutData.store.readAll(),id,start,end),today:cutData.today};
})();
