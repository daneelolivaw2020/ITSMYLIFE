'use strict';

window.listScreen=(()=>{
 let origin=null,returnPending=false,host=null,renderId=0,managerReturn=null,detailReturn=null,selectedId=null,undo=null,undoTimer=null,undoToast=null,undoDeadline=0,undoRequest=0;
 const n=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 const glyph=name=>lucide.createElement(lucide[name],{'aria-hidden':'true',focusable:'false'});
 const button=(label,icon,action)=>{const control=cutUI.button(label,action,icon);control.className='';return control;};
 const isRoute=()=>/^#\/lists(?:\/|$)/.test(location.hash);
 function dismissUndo(){++undoRequest;clearTimeout(undoTimer);undoTimer=null;undo=null;undoDeadline=0;undoToast?.replaceChildren();undoToast=null;}
 function offerUndo(snapshot,toast){dismissUndo();undo=snapshot;undoToast=toast;undoDeadline=performance.now()+5000;undoTimer=setTimeout(dismissUndo,5000);}
 function open(manager=false){const target=manager?'#/lists/manage':'#/lists';if(location.hash===target)return;if(!isRoute()){origin={hash:location.hash,scroll:scrollY,trigger:manager||!document.querySelector('[data-lists-trigger]')?'[data-tools-trigger]':'[data-lists-trigger]'};managerReturn=null;detailReturn=null;}else if(manager)managerReturn=location.hash;returnPending=false;location.hash=target;}
 function back(){if(!isRoute())return false;if(document.querySelector('.lists-form')){document.querySelector('.lists-form').remove();return true;}if(location.hash!=='#/lists/manage'&&detailReturn){location.hash=detailReturn;detailReturn=null;return true;}if(location.hash==='#/lists/manage'&&managerReturn){location.hash=managerReturn;managerReturn=null;return true;}returnPending=true;location.hash=origin?.hash||'/';return true;}
 function restoreOrigin(){if(!returnPending||isRoute())return;returnPending=false;requestAnimationFrame(()=>{scrollTo(0,origin?.scroll||0);document.querySelector(origin?.trigger||'[data-lists-trigger]')?.focus({preventScroll:true});});}
 function error(root,e){let p=root.querySelector('.lists-error');if(!p){p=viewTemplates.clone('lists-error');root.append(p);}p.textContent=e.message;}
 const run=(root,work)=>async()=>{try{await work();}catch(e){error(root,e);}};
 function field(form,label,type,value){const wrap=viewTemplates.clone('lists-editor-field'),input=n(type==='textarea'?'textarea':type==='select'?'select':'input','');if(!['textarea','select'].includes(type))input.type=type;input.setAttribute('aria-label',label);input.value=value??'';viewTemplates.hook(wrap,'title').replaceWith(document.createTextNode(label));viewTemplates.hook(wrap,'control').replaceWith(input);form.append(wrap);return input;}
 function form(root,title,save){root.querySelector('form.lists-form')?.remove();const f=viewTemplates.clone('lists-editor');f.setAttribute('aria-label',title);viewTemplates.hook(f,'icon').replaceWith(glyph('ListChecks'));viewTemplates.hook(f,'title').replaceWith(document.createTextNode(title));const actions=viewTemplates.clone('lists-editor-actions'),submit=button('Guardar',null,null);submit.type='submit';viewTemplates.hook(actions,'submit').replaceWith(submit);viewTemplates.hook(actions,'cancel').replaceWith(button('Cancelar',null,()=>f.remove()));f.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await save();}catch(problem){error(f,problem);submit.disabled=false;}};root.append(f);return {f,actions};}
 function configure(root,data={}){
   let name,description,icon,showDate;const {f,actions}=form(root,data.id?'Configurar lista':'Nueva lista',async()=>{await listEngine.saveList({...data,name:name.value,description:description.value,icon:icon(),mode:data.mode||'record',showDate:showDate.checked});await mount(host);});
   name=field(f,'Nombre','textarea',data.name);name.required=true;name.maxLength=500;description=field(f,'Descripción','textarea',data.description);icon=cutUI.iconPicker(f,data.icon||'ListChecks');showDate=field(f,'Mostrar fecha de captura','checkbox','');showDate.checked=Boolean(data.showDate);f.append(actions);if(data.id&&!data.active)f.append(button('Consultar entradas conservadas',null,()=>{detailReturn='/lists/manage';location.hash='/lists/'+data.id;}));name.focus();f.scrollIntoView({block:'nearest'});
 }
 function editEntry(root,list,data={},anchor=null){
   let title,body;const {f,actions}=form(root,data.id?'Editar entrada':'Agregar entrada',async()=>{await listEngine.saveEntry(list.id,{...data,title:title.value,body:body.value});await mount(host);});title=field(f,'Título','textarea',data.title);title.required=true;title.maxLength=500;body=field(f,'Contenido (opcional)','textarea',data.body);f.append(actions);if(anchor){anchor.after(f);f.classList.add('lists-inline-editor');f.onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();f.remove();anchor.querySelector('.lists-entry-text')?.focus();}};}title.focus();f.scrollIntoView({block:'nearest'});
 }

 window.addEventListener('hashchange',()=>{sortableRows.cancel();dismissUndo();});
 window.addEventListener('pagehide',dismissUndo);
 async function confirmDelete(root,list){
   const plan=await listEngine.previewDelete(list.id);if(!root.isConnected)return;
   cutUI.confirm('Eliminar '+plan.name,'Se eliminará esta lista y sus '+plan.count+' entradas, incluidas las archivadas. La eliminación es permanente.',async()=>{
     await listEngine.deleteList(plan);if(undo?.listId===list.id)dismissUndo();
     if(selectedId===list.id)selectedId=null;if(managerReturn?.endsWith('/'+list.id))managerReturn='/lists';
     await mount(host);
   });
 }
 function grip(row,kind,record,refresh){
  sortableRows.attach(row,{id:record.id,group:kind,label:record.name||record.title,className:'lists-grip',
   move:async(target,after)=>{await listEngine.reorder(kind,record.id,target,after);await refresh();},
   onError:problem=>error(row.closest('.lists-screen')||row,problem)});
 }
 async function mount(target){
   sortableRows.cancel();dismissUndo();host=target;const token=++renderId;await listEngine.initialize();const lists=await listEngine.lists();if(token!==renderId||!isRoute())return;
   const path=location.hash.replace(/^#\/lists\/?/,'').split('/'),manager=path[0]==='manage',routeId=path[0]&&!manager?path[0]:null;
   if(routeId)selectedId=routeId;let current=lists.find(r=>r.id===selectedId);if(!current&&!routeId)current=lists.find(r=>r.active);if(current)selectedId=current.id;
   const root=viewTemplates.clone('lists-page'),hook=name=>viewTemplates.hook(root,name);
   const purge=completed=>run(root,async()=>{
     const plan=await listEngine.previewClear(current.id,completed);
     if(!plan.keys.length)return;
     cutUI.confirm(completed?'Eliminar completados':'Vaciar lista',plan.name+' · '+plan.keys.length+' '+(plan.keys.length===1?'entrada':'entradas')+'.',
       async()=>{await listEngine.clearEntries(plan);dismissUndo();await repaint();});
   })();
   const completed=button('Eliminar completados','ListX',()=>purge(true)),clear=button('Vaciar lista','Trash2',()=>purge(false));
   const extras=manager?[button('Nueva lista','Plus',()=>configure(root))]:[completed,clear,button('Configuración','Settings',()=>open(true))];
   const header=components.pageHeader(manager?'ADMINISTRAR LISTAS':'LISTS','ListChecks',()=>appBack(),extras);header.className='lists-header';
   const menu=header.lastElementChild;menu.dataset.toolsTrigger='';menu.setAttribute('aria-haspopup','dialog');menu.setAttribute('aria-controls','tools-drawer');menu.setAttribute('aria-expanded','false');
   hook('header').replaceWith(header);root.dataset.mode=manager?'manager':'use';target.replaceChildren(root);
   if(manager){
     const container=hook('manager');for(const name of ['selector','missing','description','archived','entries','toast','composer'])hook(name).remove();if(!lists.length)container.append(viewTemplates.clone('lists-manager-empty'));
     for(const list of lists){const row=viewTemplates.clone('lists-manager-row'),rowHook=name=>viewTemplates.hook(row,name);row.dataset.listId=list.id;const edit=button('Configurar '+list.name,null,()=>configure(root,list));edit.className='lists-manager-edit';const label=viewTemplates.fragment('lists-manager-label');viewTemplates.hook(label,'icon').replaceWith(glyph(list.icon));viewTemplates.hook(label,'title').textContent=list.name;if(list.active)viewTemplates.hook(label,'archived').remove();edit.replaceChildren(label);rowHook('edit').replaceWith(edit);rowHook('delete').replaceWith(button('Eliminar lista '+list.name,'Trash2',()=>confirmDelete(root,list).catch(e=>error(root,e))));grip(row,'list',list,()=>mount(host));container.append(row);}
     return;
   }
   hook('manager').remove();const selector=hook('selector'),tabs=hook('tabs');
   for(const list of lists.filter(r=>r.active||r.id===current?.id)){const select=button(list.name,null,()=>{selectedId=list.id;detailReturn=null;location.hash='/lists/'+list.id;});select.title=list.name;const label=viewTemplates.fragment('lists-selector-label');viewTemplates.hook(label,'title').textContent=list.name;viewTemplates.hook(label,'icon').replaceWith(glyph(list.icon));select.replaceChildren(label);select.dataset.selectorList=list.id;select.setAttribute('aria-pressed',String(list.id===current?.id));select.style.setProperty('--list-color',list.color);tabs.before(select);}tabs.remove();
   if(!current){for(const name of ['description','archived','entries','toast','composer'])hook(name).remove();return;}hook('missing').remove();
   if(current.description.trim())hook('description-text').textContent=current.description;else hook('description').remove();if(current.active)hook('archived').remove();
   const container=hook('entries'),toast=hook('toast');
   let displayed=[];
   const repaint=async()=>{
     const entries=await listEngine.entries(current.id);if(!root.isConnected)return;displayed=entries;container.replaceChildren();
     completed.disabled=!current.active||!entries.some(row=>row.done===true);
     clear.disabled=!current.active||!entries.length;
     const paint=(parent,entry)=>{const row=viewTemplates.clone('lists-entry'),rowHook=name=>viewTemplates.hook(row,name);row.dataset.entryId=entry.id;row.dataset.done=String(Boolean(entry.done));
       const toggle=components.completionButton((entry.done?'Desmarcar ':'Marcar ')+entry.title,entry.done?'done':'pending',run(root,async()=>{await listEngine.toggle(entry.id);await repaint();}),{disabled:!current.active||!entry.active});
       const text=button('Editar entrada: '+entry.title,null,()=>editEntry(root,current,entry,row));text.textContent=entry.title+(entry.body?' · '+entry.body:'');text.title=text.textContent;text.className='lists-entry-text';text.disabled=!current.active;
       rowHook('toggle').replaceWith(toggle);rowHook('text').replaceWith(text);const date=rowHook('date');if(current.showDate){date.textContent=new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',day:'2-digit',month:'2-digit',year:'2-digit'}).format(new Date(entry.createdAt));date.dateTime=entry.createdAt;}else date.remove();
       const remove=button('Eliminar entrada '+entry.title,'X',run(root,async()=>{dismissUndo();const request=undoRequest,snapshot=await listEngine.removeEntry(current.id,entry.id);if(request!==undoRequest||!root.isConnected)return;offerUndo(snapshot,toast);await repaint();}));remove.disabled=!current.active;rowHook('delete').replaceWith(remove);if(current.active&&entry.active)grip(row,'listEntry',entry,repaint);parent.append(row);
     };
     const active=entries.filter(r=>r.active);if(!active.length)container.append(viewTemplates.clone('lists-empty'));for(const entry of active)paint(container,entry);
     const archived=entries.filter(r=>!r.active);if(archived.length){const old=viewTemplates.clone('lists-archived-entries');viewTemplates.hook(old,'title').textContent='Entradas archivadas ('+archived.length+')';for(const entry of archived)paint(old,entry);container.append(old);}
     if(undo&&performance.now()>=undoDeadline)dismissUndo();toast.replaceChildren();if(undo&&undoToast===toast){const message=viewTemplates.fragment('lists-undo-content');viewTemplates.hook(message,'title').textContent='Entrada eliminada: '+undo.title;viewTemplates.hook(message,'undo').replaceWith(button('Deshacer',null,run(root,async()=>{if(!undo||undoToast!==toast)return;if(performance.now()>=undoDeadline){dismissUndo();return;}const snapshot=undo;dismissUndo();await listEngine.undoEntry(snapshot);await repaint();})));viewTemplates.hook(message,'dismiss').replaceWith(button('Cerrar aviso de entrada eliminada','X',dismissUndo));toast.append(message);}
   };
   const composer=hook('composer');const input=hook('input');input.required=true;const add=button('Agregar','ArrowUp',null);add.type='submit';input.disabled=add.disabled=!current.active;const copy=button('Copiar lista','Copy',run(root,async()=>{
    const lines=[...container.querySelectorAll('[data-entry-id]')].filter(node=>node.getClientRects().length).map(node=>{
      const entry=displayed.find(row=>row.id===node.dataset.entryId);
      return (entry.title+(entry.body?' · '+entry.body:'')).replace(/[\r\n]+/g,' ');
    });
    if(!lines.length)return;
    const text=lines.join('\n');
    await cutUI.copyText(text);
    copyStatus.textContent='Lista copiada';
   }));
   copy.classList.add('lists-copy');
   const copyStatus=hook('copy-status');
   hook('copy').replaceWith(copy);hook('add').replaceWith(add);composer.onsubmit=async event=>{event.preventDefault();add.disabled=true;try{await listEngine.saveEntry(current.id,{title:input.value,body:''});input.value='';await repaint();input.focus();}catch(e){error(root,e);}finally{add.disabled=!current.active;}};await repaint();
 }
 return {open,back,restoreOrigin,isRoute,mount};
})();

