'use strict';
window.developmentUI=(()=>{
  const {n,button,icon,dialog,field,group,submit,heading,confirm,run,close}=cutUI;
  const {store,today,list}=cutData;
  const engine=characterEvolution,data=developmentData;
  const scopeChoices=[['new','Desde la última evolución'],['all','Histórico']];
  const cat=id=>scoreEngine.catalog().categories.find(c=>c.id===id);
  const label=(text,glyph,action)=>cutUI.labeledButton(text,action,glyph);
  const redraw=()=>dailyEngine.notifyChanged('changed',{kind:'development'});
  const empty=(host,text)=>{const note=viewTemplates.clone('dev-context');note.textContent=text;host.append(note);return note;};
  function fieldsForRequirements(host,config,rows,categoryId){
    const measures=group(host,'Requisitos', {columns:2}),values={};
    for(const [key,title] of Object.entries(engine.units)){
      const ratio=config.counts[key];
      const enabled=field(measures,title,'checkbox',Boolean(ratio));
      const row=group(measures,null,{columns:2});
      const value=field(row,'Cantidad','number',ratio?.value??1);
      value.min='1';value.step=ratio?.value%1?'any':'1';
      const scope=field(row,'Alcance','select',ratio?.scope||'new',scopeChoices);
      const sync=()=>{row.hidden=!enabled.checked;value.disabled=scope.disabled=!enabled.checked;};enabled.onchange=sync;sync();
      values[key]={enabled,value,scope};
    }
    const checks=group(host,'Condiciones manuales'),items=[];
    const add=(item={})=>{
      const line=viewTemplates.clone('dev-condition'),input=field(line,'Condición','textarea',item.label);input.required=true;
      const row={input,id:item.id||crypto.randomUUID()};
      items.push(row);viewTemplates.hook(line,'field').replaceWith(input.closest('.cut-field'));viewTemplates.hook(line,'remove').replaceWith(button('Quitar condición',()=>{items.splice(items.indexOf(row),1);line.remove();},'X'));
      checks.append(line);if(!item.id)input.focus();
    };
    config.special.forEach(add);checks.append(label('Añadir condición','Plus',()=>add()));
    let specific=()=>({specific:[],specificScope:'new'});
    if(categoryId){
      const section=group(host,'Tareas específicas');
      const scope=field(section,'Alcance de las tareas específicas','select',config.specificScope,scopeChoices);
      const tasks=list(rows,'cutTask').filter(t=>t.categoryId===categoryId&&t.scope==='strategic'&&(!t.deleted||config.specific.includes(t.id)));
      const selectors=tasks.map(task=>[task.id,field(section,task.name,'checkbox',config.specific.includes(task.id))]);
      specific=()=>({specific:selectors.filter(([,el])=>el.checked).map(([id])=>id),specificScope:scope.value});
    }
    return ()=>({counts:Object.fromEntries(Object.entries(values).filter(([,r])=>r.enabled.checked).map(([key,r])=>[key,{value:r.value.valueAsNumber,scope:r.scope.value}])),
      special:items.map(r=>({id:r.id,label:r.input.value.trim()})),...specific()});
  }
  async function templateEditor(refresh=redraw,nested=false){
    const rows=await store.readAll(),form=dialog('Universal Evolution Template',{glyph:'TrendingUp',nested});
    empty(form,'La plantilla se aplica al crear una evolución nueva o al restablecerla.');
    const read=fieldsForRequirements(form,engine.template(rows),rows,null);
    submit(form,'Guardar plantilla',async()=>{await engine.saveTemplate(read());await refresh();});
  }
  function celebrationFields(host,celebration={}){
    const panel=group(host,'Celebración');
    const message=field(panel,'Mensaje','textarea',celebration.message);
    const image=field(panel,'Imagen local','select',celebration.imageId||'',[['','Avatar actual'],...cutUI.categories()]);
    const animation=field(panel,'Animación','checkbox',celebration.animation);
    const sound=field(panel,'Sonido','checkbox',celebration.sound);
    return ()=>({message:message.value.trim(),imageId:image.value||null,animation:animation.checked,sound:sound.checked});
  }
  async function evolutionEditor(id,refresh=redraw,{nested=false,celebrationOnly=false}={}){
    const rows=await store.readAll(),model=engine.progress(rows,id),next=model.next;
    const form=dialog(celebrationOnly?'Celebrations · '+cat(id).name:'Evolución · '+cat(id).name,{glyph:'TrendingUp',nested});
    const name=celebrationOnly?null:field(form,'Nombre de la etapa','text',next.name);
    const description=celebrationOnly?null:field(form,'Descripción','textarea',next.description);
    const avatar=celebrationOnly?null:field(form,'Avatar local','select',next.avatarId||'',[['','Conservar avatar'],...cutUI.categories()]);
    if(name)name.required=true;
    const read=celebrationOnly?()=>next.requirements:fieldsForRequirements(form,next.requirements,rows,id);
    const celebration=celebrationFields(form,next.celebration);
    if(!celebrationOnly){
      form.append(label('Restablecer a plantilla','RotateCcw',()=>confirm('Restablecer a plantilla','Reemplaza los requisitos de esta evolución.',async()=>{
        await engine.save({...next,requirements:structuredClone(engine.template(await store.readAll()))});
        close();close();await refresh();return false;
      },'Restablecer')));
    }
    submit(form,'Guardar',async()=>{
      await engine.save({...next,name:name?.value.trim()??next.name,description:description?.value.trim()??next.description,
        avatarId:avatar?avatar.value||null:next.avatarId,requirements:read(),celebration:celebration()});
      await refresh();
    });
  }
  function history(host,model){
    const details=viewTemplates.clone('dev-history'),items=viewTemplates.hook(details,'items');viewTemplates.hook(details,'title').textContent='Evoluciones · '+model.conquered.length;
    for(const row of [...model.conquered].reverse()){
      const item=viewTemplates.clone('dev-record'),h=name=>viewTemplates.hook(item,name);h('title').textContent=row.day+' · '+(row.name||'Nivel '+row.level);
      if(row.description)h('description').textContent=row.description;else h('description').remove();
      const results=document.createDocumentFragment();for(const r of row.results||[])empty(results,r.label||engine.units[r.kind]+' '+r.current+'/'+r.value);h('details').replaceWith(results);h('edit').remove();h('remove').remove();items.before(item);
    }
    items.remove();host.append(details);
  }
  function evolution(host,id,model,refresh,{showEditor=true}={}){
    const next=model.next,layout=viewTemplates.fragment('dev-evolution'),h=name=>viewTemplates.hook(layout,name),controls=h('controls');
    h('title').textContent='Nivel '+next.level+' · '+next.name;
    if(next.description)h('description').textContent=next.description;else h('description').remove();
    const marker='development-ready:'+id+':'+next.level;
    if(model.eligible&&!localStorage.getItem(marker))localStorage.setItem(marker,'1');else h('status').remove();
    const requirements=document.createDocumentFragment();
    for(const r of model.requirements){
      if(r.kind==='special'){const check=field(requirements,r.label,'checkbox',r.done);check.onchange=run(host,async()=>{await engine.check(id,r.id,check.checked,next.level);await refresh();});continue;}
      const result=r.label||(engine.units[r.kind]+' · '+r.current+'/'+r.value),line=viewTemplates.clone('dev-requirement');line.textContent=(r.done?'✓ ':'○ ')+result+' · '+(r.scope==='all'?'Histórico':'Desde la última evolución');requirements.append(line);
    }
    if(!model.requirements.length)empty(requirements,'Activa al menos un requisito.');
    h('requirements').replaceWith(requirements);
    if(showEditor)h('edit').replaceWith(label('Editar evolución','Settings',()=>evolutionEditor(id,refresh)));else h('edit').remove();
    if(model.eligible)h('evolve').replaceWith(label('Evolve','TrendingUp',()=>confirm('Evolve',next.name+' · Nivel '+next.level,async()=>{await engine.levelUp(id,next.level);await refresh();},'Confirmar evolución')));else h('evolve').remove();
    if(!controls.childElementCount)controls.remove();host.append(layout);
  }

  function branchEditor(id,branch={},refresh=redraw,nested=true){
    const form=dialog(branch.id?'Editar rama':'Añadir rama',{glyph:'GitBranch',nested});
    const name=field(form,'Nombre','text',branch.name);name.required=true;
    const description=field(form,'Descripción','textarea',branch.description);
    submit(form,'Guardar rama',async()=>{
      const row=await data.saveBranch({...branch,categoryId:id,name:name.value.trim(),description:description.value.trim()});
      await refresh(row);
    });
  }
  const branchOptions=(rows,id)=>[['','Sin rama'],...data.branches(rows,id).map(r=>[r.id,r.name])];
  function branchFields(form,rows,id,value){
    const box=group(form,'Development Tree');
    const branch=field(box,'Development Branch','select',value||'',branchOptions(rows,id));
    box.append(label('Añadir rama','GitBranch',row=>branchEditor(id,{},saved=>{
      const option=viewTemplates.clone('dev-option');option.textContent=saved.name;option.value=saved.id;branch.append(option);
      branch.value=saved.id;branch.dispatchEvent(new Event('change'));
    })));
    return {box,branch};
  }
  function taskFields(form,rows,task){
    const node=data.refNode(rows,task.categoryId,'task',task.id);
    const {box,branch}=branchFields(form,rows,task.categoryId,node?.branchId??task.branchId);
    const visible=field(box,'Mostrar en árbol','checkbox',Boolean(node));
    const win=field(box,'Registrar como Win al completar','checkbox',task.winOnComplete);
    return ()=>({branchId:branch.value||null,treeVisible:visible.checked,winOnComplete:win.checked});
  }
  function attachment(input){
    const file=input.files[0];
    if(!file)return Promise.resolve(null);
    if(file.size>2000000||!['image/jpeg','image/png','image/webp','image/gif','application/pdf'].includes(file.type))throw Error('Elige imagen o PDF de hasta 2 MB');
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();reader.onerror=()=>reject(Error('No se pudo leer el adjunto'));
      reader.onload=()=>resolve({name:file.name,data:reader.result});reader.readAsDataURL(file);
    });
  }
  function showEvidence(host,win,errorHost=host){
    const item=win.evidence;if(!item)return;
    const layout=viewTemplates.fragment('dev-evidence'),h=name=>viewTemplates.hook(layout,name);
    if(item.note)h('note').textContent=item.note;else h('note').remove();
    if(item.link)h('link').href=noteLinks.href(item.link);else h('link').remove();
    if(item.file){
      if(item.file.data.startsWith('data:image/')){const img=h('image');img.src=item.file.data;img.alt=item.file.name;}else h('image').remove();
      h('download').replaceWith(button('Guardar adjunto '+item.file.name,run(errorHost,async()=>{await localBackupFiles.saveEvidence(item.file); }),'Download'));h('filename').textContent=item.file.name;
    }else for(const name of ['image','download','filename'])h(name).remove();
    host.append(layout);
  }
  async function winEditor(id,original={},refresh=redraw,nested=false){
    const rows=await store.readAll(),form=dialog(original.id||original.key?'Editar Win':'Nuevo Win',{glyph:'Trophy',nested});
    const title=field(form,'Título','text',original.title||original.text);title.required=true;
    const description=field(form,'Descripción','textarea',original.description);
    const day=field(form,'Fecha de conquista','date',original.day||today());day.max=today();day.required=true;
    const time=field(form,'Hora de conquista','time',original.time);
    const node=data.refNode(rows,id,'win',original.id||original.key);
    const {box,branch}=branchFields(form,rows,id,node?.branchId??original.branchId);
    const visible=field(box,'Mostrar en árbol','checkbox',Boolean(node));
    const references=group(form,'Tareas relacionadas');
    const taskControls=list(rows,'cutTask').filter(t=>t.categoryId===id&&t.scope==='strategic'&&(!t.deleted||original.taskIds?.includes(t.id)))
      .map(task=>[task.id,field(references,task.name,'checkbox',Boolean(original.taskIds?.includes(task.id)))]);
    const evidence=group(form,'Evidencia local');
    const note=field(evidence,'Reflexión','textarea',original.evidence?.note);
    const link=field(evidence,'Enlace','url',original.evidence?.link);
    let selected=null;
    const file=localBackupFiles.isNative()?null:field(evidence,'Adjuntar imagen o PDF','file');
    if(file)file.accept='image/jpeg,image/png,image/webp,image/gif,application/pdf';
    else{
      const layout=viewTemplates.fragment('dev-attachment'),selectedName=viewTemplates.hook(layout,'name');
      viewTemplates.hook(layout,'pick').replaceWith(label('Adjuntar imagen o PDF','Paperclip',run(evidence,async()=>{selected=await localBackupFiles.pickEvidence();selectedName.textContent=selected.name;})));evidence.append(layout);
    }
    const remove=original.evidence?.file?field(evidence,'Retirar adjunto','checkbox',false):null;
    if(original.evidence?.file)showEvidence(evidence,{evidence:{file:original.evidence.file}});
    const enable=field(form,'Premio adicional de este Win','checkbox',Boolean(original.rewards?.length));
    const rewardPanel=group(form,'Premio independiente de las tareas');
    const reason=field(rewardPanel,'Motivo del premio','textarea',original.rewardReason);
    const read=components.collection(rewardPanel,original.rewards||[]);
    const sync=()=>{rewardPanel.hidden=rewardPanel.disabled=!enable.checked;};enable.onchange=sync;sync();
    submit(form,'Guardar Win',async()=>{
      const uploaded=file?await attachment(file):selected;
      await data.saveWin({...original,categoryId:id,title:title.value.trim(),description:description.value.trim(),day:day.value,time:time.value||null,
        origin:original.origin||'manual',branchId:branch.value||null,treeVisible:visible.checked,
        taskIds:taskControls.filter(([,control])=>control.checked).map(([taskId])=>taskId),
        evidence:{note:note.value.trim(),link:link.value.trim(),file:uploaded||(remove?.checked?null:original.evidence?.file)||null},
        rewards:enable.checked?read():[],rewardReason:enable.checked?reason.value.trim():''});
      await refresh();
    });
  }
  async function offerWin(task){
    const rows=await store.readAll();
    if(data.automaticFor(rows,task.id)||data.wins(rows,task.categoryId).some(r=>data.winValid(rows,r)&&r.taskIds?.includes(task.id)))return;
    const form=dialog('Registrar como Win',{glyph:'Trophy'});
    empty(form,'La tarea ya está completada. Puedes crear una conquista o vincular la tarea a una existente.');
    form.append(label('Nuevo Win','Plus',()=>winEditor(task.categoryId,{title:task.name,description:task.description,day:task.completedDay,
      branchId:task.branchId,origin:'task',sourceTask:task.id,taskIds:[task.id]},()=>{close();close();redraw();},true)));
    const possible=data.wins(rows,task.categoryId).filter(r=>data.winValid(rows,r));
    if(possible.length){
      const pick=field(form,'Vincular a Win','select',possible[0].id||possible[0].key,possible.map(r=>[r.id||r.key,r.title||r.text]));
      submit(form,'Vincular tarea',async()=>{
        const selected=data.win(rows,pick.value);
        const node=data.refNode(rows,task.categoryId,'win',pick.value);
        await data.saveWin({...selected,title:selected.title||selected.text,categoryId:task.categoryId,origin:selected.origin||'manual',
          time:selected.time||null,rewards:selected.rewards||[],treeVisible:Boolean(node),taskIds:[...new Set([...(selected.taskIds||[]),task.id])]});
      });
    }
  }
  function confirmTaskUndo(proceed){
    confirm('Deshacer tarea y revertir Win','El Win asociado tiene edición o evidencia. Su registro se conservará como revertido.',proceed,'Deshacer');
  }
  function wins(host,id,rows,refresh=redraw,includeRetired=false,nested=false){
    heading(host,'Wins & Conquests',button('Nuevo Win',()=>winEditor(id,{},refresh,nested),'Plus'));
    const items=data.wins(rows,id).filter(r=>includeRetired||data.winValid(rows,r));
    if(!items.length)empty(host,'Todavía no hay conquistas registradas.');
    for(const win of items){
      const entry=viewTemplates.clone('dev-record'),h=name=>viewTemplates.hook(entry,name);h('title').textContent=win.day+' · '+(win.title||win.text)+(data.winValid(rows,win)?'':' · '+(win.state==='reversed'?'Revertido':'Retirado'));
      if(win.description)h('description').textContent=win.description;else h('description').remove();
      const details=document.createDocumentFragment();for(const taskId of win.taskIds||[]){const task=data.task(rows,taskId);empty(details,(task?.name||'Tarea retirada')+' · '+(task?.done?'Completada':'Sin completar'));}
      showEvidence(details,win,entry);if(win.rewards?.length)empty(details,'Premio adicional · '+win.rewardReason);
      for(const reward of win.rewards||[])cutUI.reward(details,reward);h('details').replaceWith(details);
      if(data.winValid(rows,win)){h('edit').replaceWith(label('Editar Win','Pencil',()=>winEditor(id,win,refresh,nested)));h('remove').replaceWith(button('Retirar Win',()=>confirm('Retirar Win',win.title||win.text,async()=>{await data.withdrawWin(win.id||win.key);await refresh();},'Retirar'),'Trash2'));}
      else {h('edit').remove();h('remove').remove();}
      host.append(entry);
    }
  }
  async function winsManager(id){
    const form=dialog('Wins · '+cat(id).name,{glyph:'Trophy'}),body=viewTemplates.clone('dev-manager-content');form.append(body);
    const refresh=async()=>{const rows=await store.readAll();if(!body.isConnected)return;body.replaceChildren();wins(body,id,rows,refresh,true,true);};
    await refresh();
  }

  async function nodeEditor(id,original={},refresh=redraw){
    const rows=await store.readAll(),form=dialog(original.id?'Editar nodo':'Añadir nodo',{glyph:'GitFork',nested:true});
    const type=field(form,'Tipo','select',original.type||'future',[['future','Dirección futura'],['task','Tarea estratégica'],['win','Win']]);
    const taskOptions=list(rows,'cutTask').filter(r=>r.scope==='strategic'&&r.categoryId===id&&(!r.deleted||r.id===original.ref));
    const wins=data.wins(rows,id).filter(r=>data.winValid(rows,r)||(r.id||r.key)===original.ref);
    const task=field(form,'Tarea','select',original.ref||'',[['','Seleccionar'],...taskOptions.map(r=>[r.id,r.name])]);
    const win=field(form,'Win','select',original.ref||'',[['','Seleccionar'],...wins.map(r=>[r.id||r.key,r.title||r.text])]);
    const branch=field(form,'Rama','select',original.branchId||'',branchOptions(rows,id));
    const title=field(form,'Título opcional','text',original.title);
    const note=field(form,'Nota','textarea',original.note);
    const links=group(form,'Conexiones visuales');
    const connected=data.nodes(rows,id).filter(r=>r.id!==original.id).map(r=>[r.id,field(links,nodeName(rows,r),'checkbox',original.links?.includes(r.id))]);
    const sync=()=>{
      task.parentElement.hidden=task.disabled=type.value!=='task';
      win.parentElement.hidden=win.disabled=type.value!=='win';
      title.required=type.value==='future';
    };type.onchange=sync;sync();
    submit(form,'Guardar nodo',async()=>{
      await data.saveNode({...original,categoryId:id,type:type.value,ref:type.value==='task'?task.value:type.value==='win'?win.value:null,
        branchId:branch.value||null,title:title.value.trim(),note:note.value.trim(),
        links:connected.filter(([,input])=>input.checked).map(([target])=>target)});
      await refresh();
    });
  }
  const nodeName=(rows,node)=>{const origin=data.refOrigin(rows,node);return node.title||origin?.name||origin?.title||origin?.text||'Referencia retirada';};
  function nodeState(rows,node){
    if(node.type==='future')return 'future';
    const origin=data.refOrigin(rows,node);
    if(!origin||origin.deleted||node.type==='win'&&!data.winValid(rows,origin))return 'retired';
    return node.type==='win'?'win':origin.done?'done':'pending';
  }
  function treeMap(host,rows,id,{compact=false,select=()=>{}}={}){
    const category=cat(id),realm=scoreEngine.catalog().realms.find(r=>r.id===category.realm);
    const stage=viewTemplates.clone('dev-tree'),h=name=>viewTemplates.hook(stage,name),graph=h('graph'),root=h('root'),columns=h('columns'),svg=h('lines');
    h('avatar').replaceWith(components.avatar(id));h('character').textContent=category.character;
    const all=data.nodes(rows,id),branches=data.branches(rows,id);
    const groups=[...branches.map(r=>[r.id,r.name]),...(all.some(r=>!r.branchId)?[[null,'Sin rama']]:[])];
    const elements=new Map(),joins=[];
    for(const [branchId,name] of groups){
      const column=viewTemplates.clone('dev-tree-branch'),title=viewTemplates.hook(column,'title'),nodes=viewTemplates.hook(column,'nodes');title.textContent=name;joins.push([root,title]);
      for(const item of all.filter(node=>node.branchId===branchId)){
        const state=nodeState(rows,item),tile=viewTemplates.clone('dev-tree-node'),name=nodeName(rows,item);tile.setAttribute('aria-label',name);tile.onclick=()=>select(item);viewTemplates.hook(tile,'name').replaceWith(document.createTextNode(name));
        tile.dataset.state=state;
        const badges={pending:'Pendiente',done:'Tarea completada',win:'Win',future:'Dirección futura',retired:'Retirado'};
        viewTemplates.hook(tile,'state').textContent=badges[state];
        nodes.before(tile);elements.set(item.id,tile);joins.push([title,tile]);
      }
      nodes.remove();columns.append(column);
    }
    for(const item of all)for(const to of item.links)if(elements.has(to))joins.push([elements.get(item.id),elements.get(to)]);
    host.append(stage);
    stage.style.setProperty('--dev-realm',realm.color);
    let scale=1;
    const lines=()=>{
      if(!graph.isConnected)return;
      svg.replaceChildren();
      const origin=graph.getBoundingClientRect();
      svg.setAttribute('viewBox','0 0 '+graph.offsetWidth+' '+graph.offsetHeight);
      for(const [from,to] of joins){
        const a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),point=(box,y)=>[(box.x+box.width/2-origin.x)/scale,(y-origin.y)/scale];
        const [x1,y1]=point(a,a.bottom),[x2,y2]=point(b,b.top);
        const path=document.createElementNS(svg.namespaceURI,'path');
        path.setAttribute('d','M '+x1+' '+y1+' L '+x2+' '+y2);
        svg.append(path);
      }
    };
    const zoom=amount=>{scale=Math.min(1.75,Math.max(.35,amount));graph.style.zoom=String(scale);requestAnimationFrame(lines);};
    const fit=()=>zoom(Math.min(1,stage.clientWidth/Math.max(1,graph.offsetWidth)));
    requestAnimationFrame(compact?fit:lines);
    return {fit,increase:()=>zoom(scale+.15),decrease:()=>zoom(scale-.15)};
  }
  async function treeManager(id,manage=false){
    const form=dialog('Development Tree · '+cat(id).name,{glyph:'GitFork'}),body=viewTemplates.clone('dev-tree-manager');form.append(body);
    let manager=manage;
    const refresh=async()=>{
      const rows=await store.readAll();if(!body.isConnected)return;
      body.replaceChildren();
      const layout=viewTemplates.fragment(manager?'dev-tree-admin':'dev-tree-view'),h=name=>viewTemplates.hook(layout,name);
      h('mode').replaceWith(label(manager?'Ver árbol':'Administrar árbol',manager?'GitFork':'Settings',()=>{manager=!manager;refresh();}));
      if(manager){
        const branches=data.branches(rows,id),nodes=data.nodes(rows,id),branchList=h('branches'),nodeList=h('nodes');
        const headings=document.createDocumentFragment();
        heading(headings,'Ramas',button('Añadir rama',()=>branchEditor(id,{},refresh),'Plus'));h('branches-heading').replaceWith(headings);
        heading(headings,'Nodos',button('Añadir nodo',()=>nodeEditor(id,{},refresh),'Plus'));h('nodes-heading').replaceWith(headings);
        const removeBranch=branch=>{
          const panel=dialog('Quitar rama',{nested:true,glyph:'Trash2'});
          empty(panel,branch.name+' · Los nodos se pueden mover o dejar sin rama.');
          const destination=field(panel,'Mover nodos a','select','',branchOptions(rows,id).filter(([key])=>key!==branch.id));
          submit(panel,'Quitar rama',async()=>{await data.removeGraph('developmentBranch',branch.id,destination.value||null);await refresh();});
        };
        const adds=(host,kind,items,getName,edit,remove)=>{
          for(const row of items){
            const title=getName(row),line=viewTemplates.clone('ui-manager-row');line.append(button(title,edit(row)),button('Quitar '+title,remove(row),'Trash2'));
            sortableRows.attach(line,{id:row.id,group:kind,label:title,move:async(target,after)=>{await data.move(kind,row.id,target,after);await refresh();},onError:error=>cutUI.showError(host,error)});
            host.append(line);
          }
        };
        adds(branchList,'developmentBranch',branches,r=>r.name,r=>()=>branchEditor(id,r,refresh),r=>()=>removeBranch(r));
        adds(nodeList,'developmentNode',nodes,r=>nodeName(rows,r),r=>()=>nodeEditor(id,r,refresh),r=>()=>confirm('Quitar nodo',nodeName(rows,r),
          async()=>{await data.removeGraph('developmentNode',r.id);await refresh();},'Quitar'));
        body.append(layout);return;
      }
      const selection=h('selection'),mapHost=document.createDocumentFragment(),map=treeMap(mapHost,rows,id,{select:item=>{
        const detail=viewTemplates.fragment('dev-tree-detail'),h=name=>viewTemplates.hook(detail,name);h('title').textContent=nodeName(rows,item);
        if(item.note)h('note').textContent=item.note;else h('note').remove();
        const origin=data.refOrigin(rows,item),items=document.createDocumentFragment();
        if(origin&&nodeState(rows,item)!=='retired'){
          const view=item.type==='task'?()=>cutHome.editTask(today(),origin,refresh,false,true):()=>winEditor(id,origin,refresh,true);
          h('open').replaceWith(label('Abrir '+(item.type==='task'?'tarea':'Win'),'ArrowRight',view));
          if(item.type==='win')for(const id of origin.taskIds||[]){const related=data.task(rows,id);empty(items,(related?.name||'Tarea retirada')+' · '+(related?.done?'Completada':'Sin completar'));}
        }else h('open').remove();
        for(const link of data.nodes(rows,id).filter(node=>item.links.includes(node.id)))empty(items,'Conexión · '+nodeName(rows,link));h('items').replaceWith(items);selection.replaceChildren(detail);
      }});
      h('map').replaceWith(mapHost);h('zoom-out').replaceWith(button('Alejar',map.decrease,'ZoomOut'));h('zoom-in').replaceWith(button('Acercar',map.increase,'ZoomIn'));h('fit').replaceWith(label('Ajustar','Maximize',map.fit));h('add').replaceWith(label('Añadir rama','GitBranch',()=>branchEditor(id,{},refresh)));
      const legend=viewTemplates.clone('dev-context');legend.textContent='Pendiente · Tarea completada · Win · Dirección futura. El color del nodo no concede premios.';h('legend').replaceWith(legend);body.append(layout);
    };
    await refresh();
  }
  const overviewSections=['direction','evolution','daily','strategic','tree','legacy'];
  function overviewPrefs(){
    try{
      const saved=JSON.parse(localStorage.getItem('development-overview')||'{}');
      const order=[...new Set([...(saved.order||[]).filter(id=>overviewSections.includes(id)),...overviewSections])];
      return {order,hidden:(saved.hidden||[]).filter(id=>overviewSections.includes(id)),closed:(saved.closed||[]).filter(id=>overviewSections.includes(id))};
    }catch{return {order:overviewSections,hidden:[],closed:[]};}
  }
  const storeOverview=value=>localStorage.setItem('development-overview',JSON.stringify(value));
  const overviewLabels={direction:'My Direction',evolution:'Next Evolution',daily:'Daily Conquest',strategic:'Strategic Development',tree:'Development Tree',legacy:'Golden Legacy'};
  function overview(host,sections,refresh,actions){
    const prefs=overviewPrefs();
    const bar=viewTemplates.clone('dev-overview-tools');viewTemplates.hook(bar,'configure').replaceWith(button('Configurar bloques',()=>overviewEditor(refresh),'SlidersHorizontal'));host.append(bar);
    const glyphs={direction:'Compass',evolution:'TrendingUp',daily:'Target',strategic:'ListChecks',tree:'GitFork',legacy:'Gem'};
    for(const id of prefs.order){
      if(prefs.hidden.includes(id))continue;
      const details=viewTemplates.clone('dev-overview-section');details.dataset.overviewBlock=id;details.open=!prefs.closed.includes(id);
      components.disclosure(details,{title:overviewLabels[id],glyph:glyphs[id],color:'var(--realm-current)',shortcut:actions[id]});
      viewTemplates.hook(details,'content').replaceWith(sections[id]);host.append(details);
      details.ontoggle=()=>{
        if(!details.isConnected)return;
        const live=overviewPrefs(),closed=new Set(live.closed);
        if(details.open)closed.delete(id);else closed.add(id);
        storeOverview({...live,closed:[...closed]});
      };
    }
  }
  function overviewEditor(refresh){
    const form=dialog('Character Development · Display',{glyph:'SlidersHorizontal'}),prefs=overviewPrefs(),body=viewTemplates.clone('dev-manager-content'),controls=new Map();
    form.append(body);
    const redraw=()=>{
      body.replaceChildren();
      for(const id of prefs.order){
        const row=viewTemplates.clone('ui-manager-row');row.append(controls.get(id).parentElement);
        sortableRows.attach(row,{id,group:'dev-overview',label:overviewLabels[id],
          move:(target,after)=>{prefs.order=sortableRows.relative(prefs.order.map(id=>({id})),id,target,after).map(row=>row.id);redraw();},
          onError:error=>cutUI.showError(body,error)});
        body.append(row);
      }
    };
    for(const id of prefs.order)controls.set(id,field(body,overviewLabels[id],'checkbox',!prefs.hidden.includes(id)));
    redraw();
    submit(form,'Guardar vista',async()=>{storeOverview({...prefs,hidden:prefs.order.filter(id=>!controls.get(id).checked)});await refresh();});
  }
  return {templateEditor,evolutionEditor,evolution,history,taskFields,offerWin,confirmTaskUndo,winEditor,wins,winsManager,treeMap,treeManager,overview};
})();
