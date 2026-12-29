'use strict';
window.challengeExchange=(()=>{
 const {store,today,validId,validDay,require}=cutData;
 const {requestsOf,rowsOf,change,requestKey,challengeKey,config,validate,validContent,texts}=challengeData;
 const instant=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
 const dayOf=x=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(x));
 const eligible=r=>['pending','sent','waiting','error'].includes(r.state);
 function learning(rows){
  const buckets=new Map();
  for(const row of rowsOf(rows)){
   const resolved=challengeData.state(row,rows)==='completed'||Boolean(row.completedAt);
   if(row.family==='ignition'?!row.outcome:!resolved)continue;
   const target=row.destination?.type==='objective'?dailyPlan.recordFor(rows,row.destination.role,row.destination.day):
    row.destination?.type==='task'?rows.find(r=>r.key==='cutTask:'+row.destination.id):null;
   const at=row.observedAt||row.completedAt||target?.completedAt||row.acceptedAt;
   if(!at||Date.now()-Date.parse(at)>30*86400000)continue;
   for(const categoryId of row.categories.length?row.categories:[null]){
    const key=[row.family,row.modeId,categoryId].join(':');
    const b=buckets.get(key)||{family:row.family,modeId:row.modeId,categoryId,observations:0,started:0,finished:0,minutes:null,ratings:{}};
    b.observations++;
    if(row.family==='discovery')b.finished++;
    if(row.outcome){
     if(row.outcome!=='none')b.started++;
     if(row.outcome==='finished')b.finished++;
     if(row.startedAt&&row.observedAt){
      const time=Math.round((Date.parse(row.observedAt)-Date.parse(row.startedAt))/60000);
      if(time>=0){
       const duration=b.minutes||{n:0,total:0};duration.n++;duration.total+=time;b.minutes=duration;
      }
     }
    }
    for(const k of ['interest','enjoyment','utility']){
     if(row.feedback?.[k]==null)continue;
     const values=b.ratings[k]||{n:0,total:0};values.n++;values.total+=row.feedback[k];b.ratings[k]=values;
    }
    buckets.set(key,b);
   }
  }
  const result=[...buckets.values()].sort((a,b)=>b.observations-a.observations||String(a.categoryId).localeCompare(String(b.categoryId)));
  return result.slice(0,36).map(b=>({...b,minutes:b.minutes&&{n:b.minutes.n,mean:Math.round(b.minutes.total/b.minutes.n)},
   ratings:Object.fromEntries(Object.entries(b.ratings).map(([k,v])=>[k,{n:v.n,mean:Math.round(v.total/v.n*10)/10}]))}));
 }
 function previous(row){
  if(!row)return null;
  const {family,modeId,categories,minutes,steps}=row;
  return {id:row.id,family,modeId,categories,minutes,steps,...Object.fromEntries(Object.keys(texts).map(k=>[k,row[k]]))};
 }
 function prepare(rows,projection){
  const settings=config(rows);
  const requests=requestsOf(rows).filter(eligible).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  const emitted=requests.map(r=>{
   const mode=settings.modes[r.family].find(m=>m.id===r.modeId);
   const linked=r.link?.day===projection.today?projection.days.find(day=>day.day===projection.today)?.objectives?.find(o=>o.role===r.link.role):null;
   return {id:r.id,type:r.type,family:r.family,day:r.day,createdAt:r.createdAt,expectedProposals:3,modeId:r.modeId||null,
    instructions:mode?.instructions||null,categories:r.categories,minutes:r.minutes,link:r.link,
    previous:previous(rows.find(p=>p.key===challengeKey(r.previous))),purpose:r.purpose,restrictions:r.restrictions,
    blocker:r.blocker,context:r.context,change:r.change,
    ...(linked?{linkedGoal:{role:r.link.role,text:linked.text??null,nextStep:linked.nextStep??null}}:{})};
  });
  const relevant=learning(rows);
  const handled=requestsOf(rows).filter(r=>['received','cancelled'].includes(r.state)).map(r=>r.id);
  const modalities=Object.fromEntries(Object.entries(settings.modes).map(([family,items])=>[family,
   items.map(({id,name,description,instructions})=>({id,name,description,instructions}))]));
  projection.challengeExchange={version:1,proactivePerDay:settings.proactive,modalities,requests:emitted,learning:relevant,receivedRequestIds:handled,
   proactiveProposalIds:rowsOf(rows).filter(r=>r.proactive&&Date.now()-Date.parse(r.createdAt)<7*86400000).map(r=>r.id)};
  return requests;
 }
 function finishWrite(requests,at,error){
  const pending=new Set(requests.filter(r=>r.state==='pending'||r.state==='error').map(r=>r.id));
  if(!pending.size)return Promise.resolve();
  return change(rows=>({put:requestsOf(rows).filter(r=>pending.has(r.id)&&(r.state==='pending'||r.state==='error')).map(r=>({
   ...r,state:error?'error':'sent',...(error?{transportError:error}:{publishedAt:at,transportError:null})
  }))}));
 }
 function decode(raw){
  const envelope=typeof raw==='string'?JSON.parse(raw):raw;
  const ext=envelope.challengeExchange;
  if(!ext)return [];
  require(ext.version===1&&Array.isArray(ext.responses)&&ext.responses.length<=100,'Protocolo Challenges incompatible');
  return ext.responses;
 }
 function parse(reply,proposal,family,request){
  const row={key:challengeKey(proposal?.id),kind:'challenge',id:proposal?.id,family,state:'proposed',day:null,
   createdAt:reply.createdAt,dataAt:reply.sourcePublishedAt,requestId:request?.id||null,
   proactive:!request,modeId:proposal?.modeId,categories:proposal?.categories,minutes:proposal?.minutes??null,
   steps:proposal?.steps??[],suggestions:(proposal?.suggestions??[]).map(r=>({categoryId:r?.categoryId,points:r?.points})),
   ...Object.fromEntries(Object.keys(texts).map(k=>[k,proposal?.[k]??''])),revealed:0,rewards:[]};
  require(validId(row.id)&&validContent(row),'Propuesta Donna incompleta');validate(row);return row;
 }
 async function ingest(raw){
  const incoming=decode(raw);
  const snapshot=await store.readAll();
  if(!incoming.length&&!requestsOf(snapshot).some(r=>r.state==='sent'))return new Set(rowsOf(snapshot).map(r=>r.id));
  const result=await store.change(rows=>{
   const known=new Map(rowsOf(rows).map(r=>[r.id,r]));
   const requestMap=new Map(requestsOf(rows).map(r=>[r.id,r]));
   const updates=new Map(),staged=[];
   const caps=new Map();
   for(const row of known.values())if(row.proactive)caps.set(dayOf(row.createdAt),(caps.get(dayOf(row.createdAt))||0)+1);
   for(const reply of incoming){
    if(!reply||!validId(reply.id)||!instant(reply.createdAt)||!instant(reply.sourcePublishedAt)||
       Date.parse(reply.sourcePublishedAt)>Date.parse(reply.createdAt)||Date.parse(reply.createdAt)>Date.now()+300000||
       !Array.isArray(reply.proposals)||!reply.proposals.length||reply.proposals.length>8)continue;
    const proactive=reply.type==='discovery.proactive'&&reply.requestId===null;
    const request=requestMap.get(reply.requestId);
    if(!proactive&&(!request||request.type!==reply.type||updates.has(request.id)||!eligible(request)&&request.state!=='error'||
     Date.parse(reply.sourcePublishedAt)<Date.parse(request.publishedAt||request.createdAt)))continue;
    const family=proactive?'discovery':request.family;
    if(reply.family!==family)continue;
    let proposals;
    try{proposals=reply.proposals.map(p=>parse(reply,p,family,request));}catch{continue;}
    const modes=config(rows).modes[family];
    if(proposals.some(p=>!modes.some(m=>m.id===p.modeId)))continue;
    const day=dayOf(reply.createdAt);
    let inserted=0;
    for(const proposal of proposals){
     if(known.has(proposal.id))continue;
     if(proactive&&(caps.get(day)||0)>=config(rows).proactive)continue;
     if(proactive)caps.set(day,(caps.get(day)||0)+1);
     staged.push(proposal);known.set(proposal.id,proposal);inserted++;
    }
    if(request&&inserted)updates.set(request.id,{...request,state:'received',replyId:reply.id,responseAt:reply.createdAt});
   }
   for(const request of requestMap.values())if(request.state==='sent'&&!updates.has(request.id))updates.set(request.id,{...request,state:'waiting'});
   return {put:[...staged,...updates.values()],result:{known:new Set(known.keys()),changed:staged.length+updates.size>0}};
  });
  if(result.changed){
   await challengeData.cleanDiscarded();
   window.dispatchEvent(new Event('gamify-challenges-changed'));
  }
  return result.known;
 }
 return {prepare,finishWrite,ingest,learning};
})();
