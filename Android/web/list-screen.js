'use strict';

window.listScreen=(()=>{
 let origin=null,returnPending=false,host=null,renderId=0,managerReturn=null,detailReturn=null,selectedId=null,undo=null,undoTimer=null,undoToast=null,undoDeadline=0,undoRequest=0;
 const n=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 const glyph=name=>lucide.createElement(lucide[name],{'aria-hidden':'true',focusable:'false'});
 const button=(label,icon,action)=>{const b=n('button','',icon?undefined:label);b.type='button';b.setAttribute('aria-label',label);if(icon)b.append(glyph(icon));b.onclick=action;return b;};
 const isRoute=()=>/^#\/lists(?:\/|$)/.test(location.hash);
 function dismissUndo(){++undoRequest;clearTimeout(undoTimer);undoTimer=null;undo=null;undoDeadline=0;undoToast?.replaceChildren();undoToast=null;}
 function offerUndo(snapshot,toast){dismissUndo();undo=snapshot;undoToast=toast;undoDeadline=performance.now()+5000;undoTimer=setTimeout(dismissUndo,5000);}
 function open(manager=false){const target=manager?'#/lists/manage':'#/lists';if(location.hash===target)return;if(!isRoute()){origin={hash:location.hash,scroll:scrollY,trigger:manager||!document.querySelector('[data-lists-trigger]')?'[data-tools-trigger]':'[data-lists-trigger]'};managerReturn=null;detailReturn=null;}else if(manager)managerReturn=location.hash;returnPending=false;location.hash=target;}
 function back(){if(!isRoute())return false;if(document.querySelector('.lists-form')){document.querySelector('.lists-form').remove();return true;}if(location.hash!=='#/lists/manage'&&detailReturn){location.hash=detailReturn;detailReturn=null;return true;}if(location.hash==='#/lists/manage'&&managerReturn){location.hash=managerReturn;managerReturn=null;return true;}returnPending=true;location.hash=origin?.hash||'/';return true;}
 function restoreOrigin(){if(!returnPending||isRoute())return;returnPending=false;requestAnimationFrame(()=>{scrollTo(0,origin?.scroll||0);document.querySelector(origin?.trigger||'[data-lists-trigger]')?.focus({preventScroll:true});});}
 function error(root,e){let p=root.querySelector('.lists-error');if(!p){p=n('p','lists-error');p.setAttribute('role','alert');root.append(p);}p.textContent=e.message;}
 const run=(root,work)=>async()=>{try{await work();}catch(e){error(root,e);}};
 function field(form,label,type,value){const wrap=n('label','',label),input=n(type==='textarea'?'textarea':type==='select'?'select':'input','');if(!['textarea','select'].includes(type))input.type=type;input.setAttribute('aria-label',label);input.value=value??'';wrap.append(input);form.append(wrap);return input;}
 function form(root,title,save){root.querySelector('form.lists-form')?.remove();const f=n('form','lists-form');f.setAttribute('aria-label',title);const h=n('h2','',title);h.prepend(glyph('ListChecks'));f.append(h);const actions=n('div','lists-actions'),submit=button('Guardar',null,null);submit.type='submit';actions.append(submit,button('Cancelar',null,()=>f.remove()));f.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await save();}catch(problem){error(f,problem);submit.disabled=false;}};root.append(f);return {f,actions};}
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
   const root=n('section','lists-screen'),header=n('div','lists-header');header.append(button('Volver','ArrowLeft',()=>appBack()),glyph('ListChecks'));header.append(n('h1','',manager?'ADMINISTRAR LISTAS':'LISTS'));
   const purge=completed=>run(root,async()=>{
     const plan=await listEngine.previewClear(current.id,completed);
     if(!plan.keys.length)return;
     cutUI.confirm(completed?'Eliminar completados':'Vaciar lista',plan.name+' · '+plan.keys.length+' '+(plan.keys.length===1?'entrada':'entradas')+'.',
       async()=>{await listEngine.clearEntries(plan);dismissUndo();await repaint();});
   })();
   const completed=button('Eliminar completados','ListX',()=>purge(true)),clear=button('Vaciar lista','Trash2',()=>purge(false));
   if(manager)header.append(button('Nueva lista','Plus',()=>configure(root)));
   else header.append(completed,clear,button('Configuración','Settings',()=>open(true)));
   completed.disabled=clear.disabled=true;
   const menu=button('Menú','Menu',()=>toolsDrawer.open(menu));menu.dataset.toolsTrigger='';menu.setAttribute('aria-haspopup','dialog');menu.setAttribute('aria-controls','tools-drawer');menu.setAttribute('aria-expanded','false');header.append(menu);root.append(header);root.dataset.mode=manager?'manager':'use';target.replaceChildren(root);
   if(manager){
     const container=n('div','lists-rows');root.append(container);if(!lists.length)container.append(n('p','lists-muted','Sin listas. Usa + para crear una.'));
     for(const list of lists){const row=n('article','lists-row');row.dataset.listId=list.id;const edit=button('Configurar '+list.name,null,()=>configure(root,list));edit.className='lists-manager-edit';edit.append(glyph(list.icon),n('strong','',list.name));edit.firstChild.nodeType===3&&edit.firstChild.remove();if(!list.active)edit.append(n('small','', 'Archivada'));row.append(edit,button('Eliminar lista '+list.name,'Trash2',()=>confirmDelete(root,list).catch(e=>error(root,e))));grip(row,'list',list,()=>mount(host));container.append(row);}
     return;
   }
   const selector=n('nav','lists-selector');selector.setAttribute('aria-label','Selector de listas');
   for(const list of lists.filter(r=>r.active||r.id===current?.id)){const select=button(list.name,null,()=>{selectedId=list.id;detailReturn=null;location.hash='/lists/'+list.id;});select.title=list.name;select.replaceChildren(n('span','',list.name),glyph(list.icon));select.dataset.selectorList=list.id;select.setAttribute('aria-pressed',String(list.id===current?.id));select.style.setProperty('--list-color',list.color);selector.append(select);}const pending=n('span','lists-pending','To-do · pendiente');pending.title='Consulta de tareas canónicas pendiente; no crea otra lista o almacén';selector.append(pending);root.append(selector);
   if(!current){root.append(n('p','lists-muted','Lista no disponible. Crea o configura una desde el engrane.'));return;}
   if(current.description.trim()){const description=n('div','lists-intro');description.append(n('p','',current.description));root.append(description);}if(!current.active)root.append(n('p','lists-muted','Lista archivada: entradas conservadas.'));
   const container=n('div','lists-entries'),toast=n('div','lists-undo');toast.setAttribute('role','status');root.append(container,toast);
   let displayed=[];
   const repaint=async()=>{
     const entries=await listEngine.entries(current.id);if(!root.isConnected)return;displayed=entries;container.replaceChildren();
     completed.disabled=!current.active||current.mode!=='checklist'||!entries.some(row=>row.done===true);
     clear.disabled=!current.active||!entries.length;
     const paint=(parent,entry)=>{const row=n('article','lists-entry');row.dataset.entryId=entry.id;row.dataset.done=String(current.mode==='checklist'&&Boolean(entry.done));
       const toggle=button((current.mode==='checklist'?(entry.done?'Desmarcar ':'Marcar '):'Check solo visual de ')+entry.title,current.mode==='checklist'&&entry.done?'Check':'Circle',run(root,async()=>{await listEngine.toggle(entry.id);await repaint();}));toggle.className='lists-check';toggle.disabled=current.mode!=='checklist'||!current.active||!entry.active;if(current.mode==='checklist')toggle.setAttribute('aria-pressed',String(Boolean(entry.done)));else toggle.title='Modo registro: check informativo, sin modificar datos';
       const text=button('Editar entrada: '+entry.title,null,()=>editEntry(root,current,entry,row));text.textContent=entry.title+(entry.body?' · '+entry.body:'');text.title=text.textContent;text.className='lists-entry-text';text.disabled=!current.active;
       row.append(toggle,text);if(current.showDate){const date=n('time','lists-entry-date',new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',day:'2-digit',month:'2-digit',year:'2-digit'}).format(new Date(entry.createdAt)));date.dateTime=entry.createdAt;row.append(date);}
       const remove=button('Eliminar entrada '+entry.title,'X',run(root,async()=>{dismissUndo();const request=undoRequest,snapshot=await listEngine.removeEntry(current.id,entry.id);if(request!==undoRequest||!root.isConnected)return;offerUndo(snapshot,toast);await repaint();}));remove.disabled=!current.active;row.append(remove);if(current.active&&entry.active)grip(row,'listEntry',entry,repaint);parent.append(row);
     };
     const active=entries.filter(r=>r.active);if(!active.length)container.append(n('p','lists-muted','Sin entradas.'));for(const entry of active)paint(container,entry);
     const archived=entries.filter(r=>!r.active);if(archived.length){const old=n('details','lists-legacy-entries');old.append(n('summary','','Entradas archivadas ('+archived.length+')'));for(const entry of archived)paint(old,entry);container.append(old);}
     if(undo&&performance.now()>=undoDeadline)dismissUndo();toast.replaceChildren();if(undo&&undoToast===toast)toast.append(n('span','','Entrada eliminada: '+undo.title),button('Deshacer',null,run(root,async()=>{if(!undo||undoToast!==toast)return;if(performance.now()>=undoDeadline){dismissUndo();return;}const snapshot=undo;dismissUndo();await listEngine.undoEntry(snapshot);await repaint();})),button('Cerrar aviso de entrada eliminada','X',dismissUndo));
   };
   const composer=n('form','lists-composer');composer.setAttribute('aria-label','Registro rápido');const input=n('input','');input.type='text';input.required=true;input.maxLength=500;input.placeholder='Registrar…';input.setAttribute('aria-label','Nueva entrada');const add=button('Agregar','ArrowUp',null);add.type='submit';input.disabled=add.disabled=!current.active;const copy=button('Copiar lista','Copy',run(root,async()=>{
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
   const copyStatus=n('span','ui-visually-hidden');copyStatus.setAttribute('role','status');
   composer.append(copy,input,add,copyStatus);composer.onsubmit=async event=>{event.preventDefault();add.disabled=true;try{await listEngine.saveEntry(current.id,{title:input.value,body:''});input.value='';await repaint();input.focus();}catch(e){error(root,e);}finally{add.disabled=!current.active;}};root.append(composer);await repaint();
 }
 return {open,back,restoreOrigin,isRoute,mount};
})();

