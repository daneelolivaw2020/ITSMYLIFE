'use strict';
// Canonical campaign document. The existing evaluator/editor uses a transient indexed view.
window.campaignModel=(()=>{
 const schema='itsmylife.campaign.v2';
 const kinds={manual:'MANUAL_CONFIRM',checklist:'CHECKLIST',distinctDays:'COUNT_DISTINCT_DAY',trackerValue:'TRACKER_VALUE',trackerRecord:'TRACKER_RECORD',eventCount:'COUNT_DISTINCT_EVENT',streak:'STREAK',composite:'COMPOSITE',maintenance:'MAINTENANCE'};
 const reverse=Object.fromEntries(Object.entries(kinds).map(([k,v])=>[v,k]));reverse.MILESTONE='checklist';reverse.EVENT_COUNT='eventCount';
 const fields=['steps','bindings','levels','rewards','cards','layout','rules'];
 const clean=x=>Object.fromEntries(Object.entries(x).filter(([k,v])=>v!==undefined&&v!==null&&v!==''&&(!Array.isArray(v)||v.length)&&!(k==='designStatus'&&v==='Borrador')));
 const omit=(o,...keys)=>Object.fromEntries(Object.entries(o).filter(([k])=>!keys.includes(k)));
 const cats=v=>Array.isArray(v)?v:String(v||'').split(',').map(s=>s.trim()).filter(Boolean);
 const require=(v,m)=>{if(!v)throw Error(m);};
 const array=(v,label)=>{require(v===undefined||Array.isArray(v),'Lista inválida: '+label);return v||[];};
 const obj=(v,label)=>{require(v&&typeof v==='object'&&!Array.isArray(v),'Objeto inválido: '+label);return v;};
 const milestone=n=>['milestone','hito'].includes(String(n.type).toLowerCase())||n.engine==='MILESTONE';
 function packRule(r){const kind=reverse[r.engine];require(kind,'Evaluador desconocido: '+r.engine);return clean({kind,...omit(r,'nodeId','engine')});}
 function unpackRule(rule,nodeId){obj(rule,'completion');require(kinds[rule.kind],'Regla desconocida: '+rule.kind);const {kind,source,...rest}=rule;let expression=rest.expression??'';
  if(source!==undefined){require(source&&typeof source==='object'&&typeof source.type==='string'&&typeof source.id==='string','Fuente inválida');require(!expression,'No dupliques fuente y expresión');expression=source.type+':'+source.id;}
  const extra=omit(rest,'nodeId','engine');if(kind==='distinctDays'&&Object.hasOwn(extra,'value')){extra.sourceOperator=extra.operator||'=';extra.sourceValue=extra.value;delete extra.operator;delete extra.value;}return {nodeId,engine:kinds[kind],...extra,expression};}
 const levelRuleFields=['engine','source','condition','target','unit','operator','windowDays','sourceDay','sourceOperator','sourceValue','expression'];
 function packLevel(l){const rule=Object.fromEntries(levelRuleFields.filter(k=>Object.hasOwn(l,k)).map(k=>[k,l[k]]));rule.expression=rule.expression??(String(rule.source||'')+(rule.condition?'; '+rule.condition:''));delete rule.source;delete rule.condition;return clean({...omit(l,...levelRuleFields),completion:packRule(rule)});}
 function unpackLevel(l,nodeId,i){const r=unpackRule(l.completion,nodeId),match=String(r.expression||'').match(/^(.*?)(?:\s*;\s*(true|explicit=0))?$/);return {...omit(l,'completion'),...omit(r,'expression','nodeId'),nodeId,order:l.order??i+1,source:match[1].trim(),condition:match[2]||''};}
 function pack(d){
  const m=d.metadata;
  return clean({schema,id:m.id,name:m.name,period:{start:m.start,end:m.end},primaryCategory:m.principal,
   paths:d.paths.map(p=>clean({...p,categories:cats(p.categories)})),
   nodes:d.nodes.map((n,index)=>{
    const rule=d.rules.find(r=>r.nodeId===n.id)||{engine:n.engine,expression:'',target:n.target,unit:n.unit};
    const pos=d.layout.find(l=>l.nodeId===n.id);
    const sub=k=>d[k].filter(x=>x.nodeId===n.id).map((x,i)=>{const row=omit(x,'nodeId');if(k==='steps'){if(row.required===true)delete row.required;if(row.evidenceType==='Manual')delete row.evidenceType;if(row.order===i+1)delete row.order;}return clean(row);});
    return clean({...omit(n,'pathId','categoryId','categories','engine','target','unit','type','order'),order:n.order===index+1?undefined:n.order,path:n.pathId,type:milestone(n)?'milestone':n.type||'action',categories:[...new Set([n.categoryId,...cats(n.categories)].filter(Boolean))],
     completion:packRule(rule),checklist:sub('steps'),bindings:sub('bindings'),levels:sub('levels').map(packLevel),rewards:sub('rewards').map(r=>{const {categoryId,type,amount,...rest}=r;return clean(['points','gold','normal'].includes(type)?{...rest,category:categoryId,[type]:amount}:{...rest,category:categoryId,type,amount});}),cards:sub('cards'),position:pos?clean(omit(pos,'nodeId','pathId')):undefined});
   }),connections:d.edges.map(e=>clean(e)),standards:d.standards,planning:m.planning});
 }
 function unpack(doc){
  obj(doc,'campaña');require(doc.schema===schema,'Se requiere '+schema);obj(doc.period,'period');
  require(Object.keys(doc).every(k=>['schema','id','name','period','primaryCategory','paths','nodes','connections','standards','planning'].includes(k)),'Campos de campaña desconocidos');
  const d={schema,metadata:{id:doc.id,name:doc.name,start:doc.period.start,end:doc.period.end,timezone:'America/Mexico_City',principal:doc.primaryCategory,milestones:[],categories:[],planning:doc.planning},paths:[],nodes:[],edges:array(doc.connections,'connections').map(x=>({...x})),standards:array(doc.standards,'standards')};
  for(const k of fields)d[k]=[];
  d.paths=array(doc.paths,'paths').map(p=>{obj(p,'camino');return {...p,categories:cats(p.categories).join(',')};});
  const participants=[doc.primaryCategory,...d.paths.flatMap(p=>cats(p.categories))];
  for(const [i,n] of array(doc.nodes,'nodes').entries()){
   obj(n,'nodo');require(!['engine','target','unit','pathId','categoryId','nodeId'].some(k=>Object.hasOwn(n,k)),'Propiedad duplicada en nodo '+n.id);
   const categories=cats(n.categories);require(categories.every(c=>typeof c==='string'&&cutData.validCategory(c)),'Categoría de nodo inválida: '+n.id);participants.push(...categories);
   const rule=unpackRule(n.completion||{kind:array(n.checklist,'checklist').length?'checklist':'manual'},n.id);
   const isMilestone=milestone(n);if(isMilestone)d.metadata.milestones.push(n.id);
   // Hito with checklist keeps the editor's familiar evaluator label.
   if(isMilestone&&rule.engine==='CHECKLIST')rule.engine='MILESTONE';
   const node={...omit(n,'path','categories','completion','checklist','bindings','levels','rewards','cards','position'),pathId:n.path,type:isMilestone?'Hito':n.type||'action',categoryId:categories[0]||'',categories:categories.join(','),engine:rule.engine,target:rule.target??'',unit:rule.unit??'',order:n.order??i+1};
   d.nodes.push(node);d.rules.push(rule);
   for(const [a,b] of [['checklist','steps'],['bindings','bindings'],['levels','levels'],['cards','cards']]){
    for(const [j,x] of array(n[a],a).entries()){obj(x,a);require(!Object.hasOwn(x,'nodeId'),'No dupliques el nodo propietario');const row=b==='levels'&&x.completion?unpackLevel(x,n.id,j):{...x,nodeId:n.id};if(b==='steps'){row.order??=j+1;row.required??=true;row.evidenceType??='Manual';}if(b==='levels')row.order??=j+1;d[b].push(row);}
   }
   for(const r of array(n.rewards,'rewards')){obj(r,'reward');require(r.id&&r.category,'Reward requiere id y category');const compact=['points','gold','normal'].filter(k=>Object.hasOwn(r,k));require(compact.length===0||compact.length===1&&!r.type&&!Object.hasOwn(r,'amount'),'Un premio por ID; separa puntos y gemas');const type=compact[0]||r.type,amount=compact.length?r[type]:r.amount;d.rewards.push({...omit(r,'category','points','gold','normal'),nodeId:n.id,categoryId:r.category,type,amount});participants.push(r.category);}
   if(n.position){obj(n.position,'position');d.layout.push({...n.position,nodeId:n.id,pathId:n.path});}
  }
  d.metadata.categories=[...new Set(participants.filter(Boolean))];return d;
 }
 return {schema,pack,unpack};
})();
