'use strict';

window.listScreen=(()=>{
 let origin=null,returnPending=false,host=null,renderId=0,managerReturn=null,detailReturn=null,selectedId=null,undo=null,undoTimer=null,undoToast=null,undoDeadline=0,undoRequest=0;
 const n=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 const glyph=name=>lucide.createElement(lucide[name],{'aria-hidden':'true',focusable:'false'});
 const button=(label,icon,action)=>{const b=viewTemplates.node("list-screen-button-b", { text: icon?undefined:label });b.setAttribute('aria-label',label);if(icon)viewTemplates.place(b, "list-screen-button-b-append", "append", glyph(icon));b.onclick=action;return b;};
 const isRoute=()=>/^#\/lists(?:\/|$)/.test(location.hash);
 function dismissUndo(){++undoRequest;clearTimeout(undoTimer);undoTimer=null;undo=null;undoDeadline=0;undoToast?.replaceChildren();undoToast=null;}
 function offerUndo(snapshot,toast){dismissUndo();undo=snapshot;undoToast=toast;undoDeadline=performance.now()+5000;undoTimer=setTimeout(dismissUndo,5000);}
 function open(manager=false){const target=manager?'#/lists/manage':'#/lists';if(location.hash===target)return;if(!isRoute()){origin={hash:location.hash,scroll:scrollY,trigger:manager||!document.querySelector('[data-lists-trigger]')?'[data-tools-trigger]':'[data-lists-trigger]'};managerReturn=null;detailReturn=null;}else if(manager)managerReturn=location.hash;returnPending=false;location.hash=target;}
 function back(){if(!isRoute())return false;if(document.querySelector('.lists-form')){document.querySelector('.lists-form').remove();return true;}if(location.hash!=='#/lists/manage'&&detailReturn){location.hash=detailReturn;detailReturn=null;return true;}if(location.hash==='#/lists/manage'&&managerReturn){location.hash=managerReturn;managerReturn=null;return true;}returnPending=true;location.hash=origin?.hash||'/';return true;}
 function restoreOrigin(){if(!returnPending||isRoute())return;returnPending=false;requestAnimationFrame(()=>{scrollTo(0,origin?.scroll||0);document.querySelector(origin?.trigger||'[data-lists-trigger]')?.focus({preventScroll:true});});}
 function error(root,e){let p=root.querySelector('.lists-error');if(!p){p=viewTemplates.node("list-screen-error-p");p.setAttribute('role','alert');root.append(p);}p.textContent=e.message;}
 const run=(root,work)=>async()=>{try{await work();}catch(e){error(root,e);}};
 function field(form,label,type,value){const wrap=viewTemplates.node("list-screen-field-wrap", { text: label }),input=n(type==='textarea'?'textarea':type==='select'?'select':'input','');if(!['textarea','select'].includes(type))input.type=type;input.setAttribute('aria-label',label);input.value=value??'';viewTemplates.place(wrap, "list-screen-field-wrap-append", "append", input);viewTemplates.place(form, "list-screen-field-content-append", "append", wrap);return input;}
 function form(root,title,save){root.querySelector('form.lists-form')?.remove();const f=viewTemplates.node("list-screen-form-f");f.setAttribute('aria-label',title);const h=viewTemplates.node("list-screen-form-h", { text: title });viewTemplates.place(h, "list-screen-form-h-prepend", "prepend", glyph('ListChecks'));viewTemplates.place(f, "list-screen-form-f-append", "append", h);const actions=viewTemplates.node("list-screen-form-actions"),submit=button('Guardar',null,null);submit.type='submit';viewTemplates.place(actions, "list-screen-form-actions-append", "append", submit,button('Cancelar',null,()=>f.remove()));f.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await save();}catch(problem){error(f,problem);submit.disabled=false;}};viewTemplates.place(root, "list-screen-form-content-append", "append", f);return {f,actions};}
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
   const root=viewTemplates.node("list-screen-mount-root"),header=viewTemplates.node("list-screen-mount-header");viewTemplates.place(header, "list-screen-mount-header-append", "append", button('Volver','ArrowLeft',()=>appBack()),glyph('ListChecks'));viewTemplates.place(header, "list-screen-mount-header-append-2", "append", viewTemplates.node("list-screen-mount-h1", { text: manager?'ADMINISTRAR LISTAS':'LISTS' }));
   const purge=completed=>run(root,async()=>{
     const plan=await listEngine.previewClear(current.id,completed);
     if(!plan.keys.length)return;
     cutUI.confirm(completed?'Eliminar completados':'Vaciar lista',plan.name+' · '+plan.keys.length+' '+(plan.keys.length===1?'entrada':'entradas')+'.',
       async()=>{await listEngine.clearEntries(plan);dismissUndo();await repaint();});
   })();
   const completed=button('Eliminar completados','ListX',()=>purge(true)),clear=button('Vaciar lista','Trash2',()=>purge(false));
   if(manager)viewTemplates.place(header, "list-screen-mount-header-append-3", "append", button('Nueva lista','Plus',()=>configure(root)));
   else viewTemplates.place(header, "list-screen-mount-header-append-4", "append", completed,clear,button('Configuración','Settings',()=>open(true)));
   completed.disabled=clear.disabled=true;
   const menu=button('Menú','Menu',()=>toolsDrawer.open(menu));menu.dataset.toolsTrigger='';menu.setAttribute('aria-haspopup','dialog');menu.setAttribute('aria-controls','tools-drawer');menu.setAttribute('aria-expanded','false');viewTemplates.place(header, "list-screen-mount-header-append-5", "append", menu);viewTemplates.place(root, "list-screen-mount-root-append", "append", header);root.dataset.mode=manager?'manager':'use';viewTemplates.place(target, "list-screen-mount-content-replace-children", "replaceChildren", root);
   if(manager){
     const container=viewTemplates.node("list-screen-mount-container");viewTemplates.place(root, "list-screen-mount-root-append-2", "append", container);if(!lists.length)viewTemplates.place(container, "list-screen-mount-container-append", "append", viewTemplates.node("list-screen-mount-lists-muted"));
     for(const list of lists){const row=viewTemplates.node("list-screen-mount-row");row.dataset.listId=list.id;const edit=button('Configurar '+list.name,null,()=>configure(root,list));edit.className='lists-manager-edit';viewTemplates.place(edit, "list-screen-mount-content-append", "append", glyph(list.icon),viewTemplates.node("list-screen-mount-strong", { text: list.name }));edit.firstChild.nodeType===3&&edit.firstChild.remove();if(!list.active)viewTemplates.place(edit, "list-screen-mount-content-append-2", "append", viewTemplates.node("list-screen-mount-small"));viewTemplates.place(row, "list-screen-mount-row-append", "append", edit,button('Eliminar lista '+list.name,'Trash2',()=>confirmDelete(root,list).catch(e=>error(root,e))));grip(row,'list',list,()=>mount(host));viewTemplates.place(container, "list-screen-mount-container-append-2", "append", row);}
     return;
   }
   const selector=viewTemplates.node("list-screen-mount-selector");
   for(const list of lists.filter(r=>r.active||r.id===current?.id)){const select=button(list.name,null,()=>{selectedId=list.id;detailReturn=null;location.hash='/lists/'+list.id;});select.title=list.name;viewTemplates.place(select, "list-screen-mount-content-replace-children-2", "replaceChildren", viewTemplates.node("list-screen-mount-span", { text: list.name }),glyph(list.icon));select.dataset.selectorList=list.id;select.setAttribute('aria-pressed',String(list.id===current?.id));select.style.setProperty('--list-color',list.color);viewTemplates.place(selector, "list-screen-mount-selector-append", "append", select);}const pending=viewTemplates.node("list-screen-mount-pending");viewTemplates.place(selector, "list-screen-mount-selector-append-2", "append", pending);viewTemplates.place(root, "list-screen-mount-root-append-3", "append", selector);
   if(!current){viewTemplates.place(root, "list-screen-mount-root-append-4", "append", viewTemplates.node("list-screen-mount-lists-muted-2"));return;}
   if(current.description.trim()){const description=viewTemplates.node("list-screen-mount-description");viewTemplates.place(description, "list-screen-mount-description-append", "append", viewTemplates.node("list-screen-mount-p", { text: current.description }));viewTemplates.place(root, "list-screen-mount-root-append-5", "append", description);}if(!current.active)viewTemplates.place(root, "list-screen-mount-root-append-6", "append", viewTemplates.node("list-screen-mount-lists-muted-3"));
   const container=viewTemplates.node("list-screen-mount-container-2"),toast=viewTemplates.node("list-screen-mount-toast");viewTemplates.place(root, "list-screen-mount-root-append-7", "append", container,toast);
   let displayed=[];
   const repaint=async()=>{
     const entries=await listEngine.entries(current.id);if(!root.isConnected)return;displayed=entries;container.replaceChildren();
     completed.disabled=!current.active||current.mode!=='checklist'||!entries.some(row=>row.done===true);
     clear.disabled=!current.active||!entries.length;
     const paint=(parent,entry)=>{const row=viewTemplates.node("list-screen-paint-row");row.dataset.entryId=entry.id;row.dataset.done=String(current.mode==='checklist'&&Boolean(entry.done));
       const toggle=button((current.mode==='checklist'?(entry.done?'Desmarcar ':'Marcar '):'Check solo visual de ')+entry.title,current.mode==='checklist'&&entry.done?'Check':'Circle',run(root,async()=>{await listEngine.toggle(entry.id);await repaint();}));toggle.className='lists-check';toggle.disabled=current.mode!=='checklist'||!current.active||!entry.active;if(current.mode==='checklist')toggle.setAttribute('aria-pressed',String(Boolean(entry.done)));else toggle.title='Modo registro: check informativo, sin modificar datos';
       const text=button('Editar entrada: '+entry.title,null,()=>editEntry(root,current,entry,row));text.textContent=entry.title+(entry.body?' · '+entry.body:'');text.title=text.textContent;text.className='lists-entry-text';text.disabled=!current.active;
       viewTemplates.place(row, "list-screen-paint-row-append", "append", toggle,text);if(current.showDate){const date=viewTemplates.node("list-screen-paint-date", { text: new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',day:'2-digit',month:'2-digit',year:'2-digit'}).format(new Date(entry.createdAt)) });date.dateTime=entry.createdAt;viewTemplates.place(row, "list-screen-paint-row-append-2", "append", date);}
       const remove=button('Eliminar entrada '+entry.title,'X',run(root,async()=>{dismissUndo();const request=undoRequest,snapshot=await listEngine.removeEntry(current.id,entry.id);if(request!==undoRequest||!root.isConnected)return;offerUndo(snapshot,toast);await repaint();}));remove.disabled=!current.active;viewTemplates.place(row, "list-screen-paint-row-append-3", "append", remove);if(current.active&&entry.active)grip(row,'listEntry',entry,repaint);viewTemplates.place(parent, "list-screen-paint-content-append", "append", row);
     };
     const active=entries.filter(r=>r.active);if(!active.length)viewTemplates.place(container, "list-screen-mount-container-2-append", "append", viewTemplates.node("list-screen-repaint-lists-muted"));for(const entry of active)paint(container,entry);
     const archived=entries.filter(r=>!r.active);if(archived.length){const old=viewTemplates.node("list-screen-repaint-old");viewTemplates.place(old, "list-screen-repaint-old-append", "append", viewTemplates.node("list-screen-repaint-summary", { text: 'Entradas archivadas ('+archived.length+')' }));for(const entry of archived)paint(old,entry);viewTemplates.place(container, "list-screen-mount-container-2-append-2", "append", old);}
     if(undo&&performance.now()>=undoDeadline)dismissUndo();toast.replaceChildren();if(undo&&undoToast===toast)viewTemplates.place(toast, "list-screen-mount-toast-append", "append", viewTemplates.node("list-screen-repaint-span", { text: 'Entrada eliminada: '+undo.title }),button('Deshacer',null,run(root,async()=>{if(!undo||undoToast!==toast)return;if(performance.now()>=undoDeadline){dismissUndo();return;}const snapshot=undo;dismissUndo();await listEngine.undoEntry(snapshot);await repaint();})),button('Cerrar aviso de entrada eliminada','X',dismissUndo));
   };
   const composer=viewTemplates.node("list-screen-mount-composer");const input=viewTemplates.node("list-screen-mount-input");input.required=true;const add=button('Agregar','ArrowUp',null);add.type='submit';input.disabled=add.disabled=!current.active;const copy=button('Copiar lista','Copy',run(root,async()=>{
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
   const copyStatus=viewTemplates.node("list-screen-mount-copy-status");
   viewTemplates.place(composer, "list-screen-mount-composer-append", "append", copy,input,add,copyStatus);composer.onsubmit=async event=>{event.preventDefault();add.disabled=true;try{await listEngine.saveEntry(current.id,{title:input.value,body:''});input.value='';await repaint();input.focus();}catch(e){error(root,e);}finally{add.disabled=!current.active;}};viewTemplates.place(root, "list-screen-mount-root-append-8", "append", composer);await repaint();
 }
 return {open,back,restoreOrigin,isRoute,mount};
})();

