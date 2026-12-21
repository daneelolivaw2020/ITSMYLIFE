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
  const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;},icon=name=>lucide.createElement(lucide[name],{'aria-hidden':'true'});
  const root=node('section','display-screen'),header=node('div','display-header'),goBack=node('button');goBack.type='button';goBack.setAttribute('aria-label','Volver a Inicio');goBack.append(icon('ArrowLeft'));goBack.onclick=()=>appBack();header.append(goBack,icon('Eye'),node('h1','','DISPLAY'));header.append(cutUI.button('Menú',e=>toolsDrawer.open(e.currentTarget),'Menu'));root.append(header);
  const values=displayPreferences.read(),status=node('p','display-error');status.setAttribute('role','status');
  for(const [name,label]of [['realms','Reinos'],['messages','Mensajes']]){const row=node('label','display-toggle'),input=node('input');input.type='checkbox';input.setAttribute('role','switch');input.setAttribute('aria-label',label);input.checked=values[name];input.setAttribute('aria-checked',String(input.checked));input.onchange=()=>{try{displayPreferences.set(name,input.checked);values[name]=input.checked;input.setAttribute('aria-checked',String(input.checked));status.textContent='';}catch{input.checked=values[name];input.setAttribute('aria-checked',String(input.checked));status.textContent='No se pudo guardar la preferencia local.';}};row.append(node('span','',label),input);root.append(row);}
  root.append(status);host.replaceChildren(root);
  const blocks=cutData.list(await cutData.store.readAll(),'cutBlock');
  if(!root.isConnected)return;
  cutUI.heading(root,'Secciones de Inicio');
  const options=displayPreferences.entries(blocks),group=node('div','display-module-list');root.append(group);
  const ordered=displayPreferences.order(options.map(x=>x[0]));
  for(const id of ordered){const [,label,glyph]=options.find(x=>x[0]===id);
    const row=node('div','display-toggle ui-display-module'),input=node('input');
    input.type='checkbox';input.setAttribute('role','switch');input.setAttribute('aria-label',label);
    input.checked=displayPreferences.visible(id);
    input.onchange=()=>{try{displayPreferences.setVisible(id,input.checked);status.textContent='';}catch(error){
      input.checked=displayPreferences.visible(id);status.textContent='No se pudo guardar la preferencia local.';
    }};
    const control=node('label','display-module-control');control.append(input,cutUI.icon(glyph),node('span','',label));row.append(control);group.append(row);
    sortableRows.attach(row,{id,group:'display',label,className:'lists-grip ui-sort-handle',move:async(target,after,element)=>{
     const current=[...group.children].map(el=>({id:el.dataset.sortId}));
     displayPreferences.setOrder(sortableRows.relative(current,id,target,after).map(r=>r.id));sortableRows.moveElement(row,element,after);status.textContent='';
    },onError:()=>{status.textContent='No se pudo guardar el orden.';}});
  }
 }
 return {isRoute,open,back,restoreOrigin,mount};
})();
