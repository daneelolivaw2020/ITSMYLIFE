'use strict';
// Device-local presentation only; no domain records or messages are copied.
window.displayPreferences=(()=>{
 const key='itsmylife:display:v2',defaults={realms:true,messages:true};
 function read(){try{const v=JSON.parse(localStorage.getItem(key)||'null');return {realms:typeof v?.realms==='boolean'?v.realms:defaults.realms,messages:typeof v?.messages==='boolean'?v.messages:defaults.messages};}catch{return {...defaults};}}
 function set(name,value){if(!Object.hasOwn(defaults,name)||typeof value!=='boolean')throw new Error('Preferencia inválida');const next={...read(),[name]:value};localStorage.setItem(key,JSON.stringify(next));return next;}
 const blockKey='itsmylife:hidden-home-sections';
 function hidden(){try{return new Set(JSON.parse(localStorage.getItem(blockKey)||'[]'));}catch{return new Set();}}
 function visible(id){return !hidden().has(id);}
 function setVisible(id,show){const ids=hidden();if(show)ids.delete(id);else ids.add(id);localStorage.setItem(blockKey,JSON.stringify([...ids]));}
 const orderKey='itsmylife:home-order';
 function entries(blocks){
  const list=[['objectives','Objectives','Target'],['trackers','Allies & Enemies','Activity']];let todo=false;
  for(const row of blocks){if(!todo&&row.order>=5){list.push(['todo',"Today's To-Do",'ListChecks']);todo=true;}list.push(['block-'+row.id,row.name,row.icon]);}
  if(!todo)list.push(['todo',"Today's To-Do",'ListChecks']);
  return [...list,['challenges','Challenges','Flag'],['campaigns','Campaigns','Map'],['due-tasks','Due Tasks','Clock'],['future-tasks','Future Tasks','CalendarPlus']];
 }
 function order(ids){let saved=[];try{const v=JSON.parse(localStorage.getItem(orderKey)||'[]');if(Array.isArray(v))saved=v.filter(id=>typeof id==='string');}catch{}return [...new Set([...saved.filter(id=>ids.includes(id)),...ids])];}
 function setOrder(ids){localStorage.setItem(orderKey,JSON.stringify([...new Set(ids)]));}
 return {read,set,visible,setVisible,entries,order,setOrder};
})();
window.displayScreen=(()=>{
 let origin={hash:'#/',scroll:0},returnPending=false;
 const isRoute=()=>location.hash==='#/display';
 function open(){origin={hash:location.hash||'#/',scroll:scrollY};returnPending=false;location.hash='/display';}
 function back(){if(!isRoute())return false;returnPending=true;location.hash=origin.hash;return true;}
 function restoreOrigin(){if(!returnPending||isRoute())return;returnPending=false;requestAnimationFrame(()=>{scrollTo(0,origin.scroll);document.querySelector('[data-tools-trigger],main [aria-label=Menú]')?.focus({preventScroll:true});});}
 async function mount(host){
  const {clone,hook}=viewTemplates;
  const root=clone('display-page'),status=hook(root,'status'),group=hook(root,'modules');
  const header=components.pageHeader('DISPLAY','Eye',()=>appBack());header.classList.add('display-header');header.querySelector('button').setAttribute('aria-label','Volver a Inicio');hook(root,'header').replaceWith(header);
  const values=displayPreferences.read(),preferences=[];
  for(const [name,label]of [['realms','Reinos'],['messages','Mensajes']]){
    const row=clone('display-preference'),input=hook(row,'input');hook(row,'label').textContent=label;input.setAttribute('aria-label',label);input.checked=values[name];input.setAttribute('aria-checked',String(input.checked));input.onchange=()=>{try{displayPreferences.set(name,input.checked);values[name]=input.checked;input.setAttribute('aria-checked',String(input.checked));status.textContent='';}catch{input.checked=values[name];input.setAttribute('aria-checked',String(input.checked));status.textContent='No se pudo guardar la preferencia local.';}};preferences.push(row);
  }
  hook(root,'preferences').replaceWith(...preferences);host.replaceChildren(root);
  const blocks=cutData.list(await cutData.store.readAll(),'cutBlock');
  if(!root.isConnected)return;
  const headingHost=document.createDocumentFragment();hook(root,'heading').replaceWith(cutUI.heading(headingHost,'Secciones de Inicio'));
  const options=displayPreferences.entries(blocks);
  const ordered=displayPreferences.order(options.map(x=>x[0]));
  for(const id of ordered){const [,label,glyph]=options.find(x=>x[0]===id);
    const row=clone('display-module'),input=hook(row,'input');
    input.setAttribute('aria-label',label);
    input.checked=displayPreferences.visible(id);
    input.onchange=()=>{try{displayPreferences.setVisible(id,input.checked);status.textContent='';}catch(error){
      input.checked=displayPreferences.visible(id);status.textContent='No se pudo guardar la preferencia local.';
    }};
    hook(row,'icon').replaceWith(cutUI.icon(glyph));hook(row,'label').textContent=label;group.append(row);
    sortableRows.attach(row,{id,group:'display',label,className:'lists-grip ui-sort-handle',move:async(target,after,element)=>{
     const current=[...group.children].map(el=>({id:el.dataset.sortId}));
     displayPreferences.setOrder(sortableRows.relative(current,id,target,after).map(r=>r.id));sortableRows.moveElement(row,element,after);status.textContent='';
    },onError:()=>{status.textContent='No se pudo guardar el orden.';}});
  }
 }
 return {isRoute,open,back,restoreOrigin,mount};
})();
