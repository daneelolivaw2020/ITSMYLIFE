'use strict';
window.healthMigration=(()=>{
 const trackers=new Set(['sleep','steps']),linked='o-01-02';
 const {require,today}=cutData;
 const tracked=row=>trackers.has(row.trackerId);
 const retired=row=>row.kind==='cutTracker'&&trackers.has(row.id)||
  row.kind==='cutAction'&&row.id===linked&&tracked(row)||
  row.kind==='cutRule'&&(row.sourceType==='tracker'&&trackers.has(row.sourceId)||row.sourceType==='action'&&row.sourceId===linked)||
  row.kind==='cutTrackerDay'&&trackers.has(row.id)||row.kind==='cutEvent'&&tracked(row);
 const removedOrigin=r=>r.sourceKind==='tracker'&&trackers.has(r.sourceId)||r.sourceKind==='action'&&r.sourceId===linked;
 function transform(rows){
  const meta=rows.find(row=>row.key==='cutMeta:catalog');
  if(!meta||meta.health017===1)return rows;
  const policies=rows.filter(r=>r.kind==='cutPolicy');
  const definitions=[...rows,...policies.flatMap(p=>p.rows)].filter(r=>r.kind==='cutAction');
  require(!definitions.some(r=>tracked(r)&&r.id!==linked)&&
    !definitions.some(r=>r.id===linked&&!tracked(r))&&
    !rows.some(r=>r.kind==='cutActionDay'&&r.id===linked),'Hay una acción compartida con un tracker retirado. Se requiere separar sus hechos antes de continuar.');
  const now=today(),previous=rows.find(r=>r.kind==='cutTrackerDay'&&r.id==='steps'&&r.day===now),put=[];
  if(Number.isSafeInteger(previous?.value)&&previous.value>=0&&!rows.some(r=>r.key==='huaweiSteps:'+now)){
   const measurement={key:'huaweiSteps:'+now,kind:'huaweiSteps',day:now,values:{value:previous.value}};
   put.push(measurement);
  }
  const removedAwards=new Set(rows.filter(r=>r.kind==='cutClosedDay').flatMap(r=>r.result.rewards).filter(removedOrigin).map(r=>r.id));
  const cleaned=rows.filter(r=>!retired(r)&&!(r.kind==='cutGoldTime'&&(removedAwards.has(r.id)||
   trackers.has(r.id.split(':')[2])||r.id.split(':')[2]===linked))).map(r=>{
    if(r===meta)return {...r,health017:1};
    if(r.kind==='cutPolicy'&&r.rows.some(retired))return {...r,rows:r.rows.filter(row=>!retired(row))};
    return r;
  });
  const policiesByKey=new Map(cleaned.filter(r=>r.kind==='cutPolicy').map(r=>[r.key,r.rows]));
  return [...cleaned.map(r=>r.kind==='cutClosedDay'&&r.result.rewards.some(removedOrigin)?
    {...r,result:scoreEngine.withoutSources(r.result,policiesByKey.get(r.policyKey),removedOrigin)}:r),...put];
 }
 function ensure(){
  return cutData.store.change(rows=>{
   const next=transform(rows);if(next===rows)return {};
   const previous=new Map(rows.map(r=>[r.key,r])),keys=new Set(next.map(r=>r.key));
   return {remove:rows.filter(r=>!keys.has(r.key)).map(r=>r.key),put:next.filter(r=>previous.get(r.key)!==r),
     reconciledDates:next.filter(r=>r.kind==='cutClosedDay'&&!r.needsResult).map(r=>r.day)};
  });
 }
 return {transform,ensure};
})();
