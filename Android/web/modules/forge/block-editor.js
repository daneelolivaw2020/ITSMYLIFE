'use strict';
window.blockEditor=(()=>{
  const {n,icon,button,field,dialog,submit,close,confirm,showError}=cutUI;
  const {store,list,key,find,require}=cutData;
  const textNode=(id,text)=>{const el=viewTemplates.clone(id);el.textContent=text;return el;};
  let active;
  function leave(){if(!active?.page.isConnected)return false;active.exit();return true;}
  const owned=(rows,id)=>{
    const ids=new Set(rows.filter(r=>r.kind==='cutAction'&&r.blockId===id).map(r=>r.id));
    return rows.filter(r=>r.kind==='cutBlock'&&r.id===id||r.kind==='cutAction'&&ids.has(r.id)||
      r.kind==='cutRule'&&(r.sourceType==='block'&&r.sourceId===id||r.sourceType==='action'&&ids.has(r.sourceId)));
  };
  async function commit(id,before,after){
    await scoreEngine.changeConfiguration(rows=>{
      const existing=owned(rows,id);
      require(JSON.stringify(existing)===JSON.stringify(before),'La configuración cambió. Abre de nuevo el bloque.');
      const previous=new Map(existing.map(r=>[r.key,JSON.stringify(r)])),keep=new Set(after.map(r=>r.key));
      const rest=rows.filter(r=>!previous.has(r.key));
      require(keep.size===after.length&&!rest.some(r=>keep.has(r.key)),'Identidad de bloque repetida');
      cutData.validateRecords([...rest.filter(r=>['cutTracker','cutAction','cutRule','cutBlock'].includes(r.kind)),...after]);
      return {put:after.filter(r=>previous.get(r.key)!==JSON.stringify(r)),remove:[...previous.keys()].filter(k=>!keep.has(k))};
    });
  }
  function undo(root,label,restore){
    const toast=viewTemplates.clone("ui-undo-message");viewTemplates.hook(toast,"message").textContent=label;viewTemplates.hook(toast,"actions").replaceWith(button('Deshacer',cutUI.run(toast,async()=>{await restore();toast.remove();})),button('Cerrar',()=>toast.remove(),'X'));
    root.append(toast);setTimeout(()=>toast.remove(),6500);
  }
  async function erase(panel,row,rows,refresh){
    try{
      const before=owned(rows,row.id);
      await commit(row.id,before,[]);await refresh();
      undo(panel.parentElement,'Bloque eliminado',async()=>{await commit(row.id,[],before);await refresh();});
    }catch(e){showError(panel,e);}
  }
  function ruleList(host,source,original,action=false){
    const group=viewTemplates.clone("ui-awards"),entries=[];
    host.append(group);
    function add(rule={},base=false){
      const section=components.award(group,base?'Base':action?'Adicional':'Recompensa',
        {...rule,categoryId:base?source.categoryId:rule.categoryId},{classification:base,optional:!action});
      const item={rule,section,base};entries.push(item);
      if(!base)section.head.append(button('Quitar recompensa',()=>{entries.splice(entries.indexOf(item),1);section.box.remove();},'X'));
      if(!action)return;
      const advanced=viewTemplates.clone("ui-advanced-details");viewTemplates.hook(advanced,"title").textContent=rule.condition==='bedtime'?'Evaluación · sueño':!rule.id||rule.active?'Evaluación':'Evaluación · inactiva';
      const timing=field(advanced,'Momento','select',rule.timing||'immediate',[['immediate','Inmediato'],['close','Cierre'],['next','Día siguiente']]);
      if(rule.condition==='bedtime'){
        timing.disabled=true;
        item.time=field(advanced,'Límite local de sueño','time',String(Math.floor(rule.target/60)).padStart(2,'0')+':'+String(rule.target%60).padStart(2,'0'));
        item.time.required=true;
      }
      item.timing=timing;item.active=field(advanced,'Activa','checkbox',rule.active??true);
      if(rule.id&&rule.cap!==rule.points)item.cap=field(advanced,'Tope de Momentum','number',rule.cap);
      item.criterion=field(advanced,'Motivo (opcional)','textarea',rule.criterion);
      section.box.append(advanced);
    }
    const primary=action&&original.find(r=>r.categoryId===source.categoryId);
    if(action)add(primary||{},true);
    for(const rule of original)if(rule!==primary)add(rule);
    const more=button(action?'Añadir adicional':'Añadir recompensa',()=>add());more.className='ui-more';more.prepend(icon('Plus'));host.append(more);
    return ()=>{
      let categoryId;
      const rules=entries.flatMap(({rule,section,base,active,cap,timing,time,criterion})=>{
        const a=section.read();if(!a)return [];
        if(base)categoryId=a.categoryId;
        if(!rule.id&&!a.points&&!a.penalty&&!a.normal&&!a.gold)return [];
        const id=rule.id||crypto.randomUUID(),r={condition:'checked',operator:'=',target:0,criterion:'',active:true,
          sourceType:action?'action':'block',sourceId:source.id,timing:action?'immediate':'manual',label:source.name,...rule,...a,
          kind:'cutRule',id,key:key('cutRule',id),cap:cap?cap.valueAsNumber:rule.id&&rule.points!==rule.cap?rule.cap:a.points};
        if(action){
          r.timing=timing.value;r.active=active.checked;r.criterion=criterion.value;
          if(time){const [h,m]=time.value.split(':').map(Number);r.target=h*60+m;}
        }
        return [r];
      });
      return {categoryId,rules};
    };
  }
  function actionModal(block,draft,rows,save){
    const row=draft?.data||{id:crypto.randomUUID(),blockId:block.id};
    const form=dialog(draft?'Editar acción':'Nueva acción',{glyph:'SquareCheck'});
    const name=field(form,'Nombre','textarea',row.name);name.required=true;
    const enabled=field(form,'Acción activa','checkbox',row.enabled!==false);
    const description=field(form,'Descripción','textarea',row.description);
    const read=ruleList(form,row,draft?.rules||[],true);
    const links=viewTemplates.clone("ui-advanced-details");viewTemplates.hook(links,"title").textContent=row.trackerId?'Tracker vinculado y cierre':'Registro y cierre';
    const tracker=field(links,'Tracker vinculado','select',row.trackerId||'',[['','Registro propio'],...list(rows,'cutTracker').filter(t=>['boolean','time'].includes(t.mode)).map(t=>[t.id,t.name])]);
    const required=field(links,'Compromiso al cierre','checkbox',row.required??true);
    form.append(links);
    submit(form,'Aceptar',()=>{
      require(name.value.trim(),'Indica el nombre.');
      const {categoryId,rules}=read();
      const data={...row,key:key('cutAction',row.id),kind:'cutAction',name:name.value.trim(),description:description.value,categoryId,trackerId:tracker.value||null,required:required.checked,enabled:enabled.checked};
      const context=[block,data,...list(rows,'cutTracker')];
      for(const rule of rules){if(!rule.label||rule.label===row.name)rule.label=data.name;cutData.validateRecord(rule,context);}
      save({id:data.id,data,rules});
    });
  }
  function open(root,row,rows,refresh,selectedAction=null,returnTo=null){
    const block=row.id?row:{id:crypto.randomUUID(),icon:'PanelsTopLeft',color:'#49C9B5',order:Math.max(0,...list(rows,'cutBlock').map(r=>r.order))+1};
    const original=owned(rows,block.id),daily=block.id==='DA',y=scrollY;
    let dirty=false,glyph=block.icon;
    const page=viewTemplates.clone("block-editor-page"),form=viewTemplates.hook(page,"form");
    const finish=async()=>{
      active=null;page.remove();[...root.children].forEach(el=>el.hidden=false);
      if(returnTo)returnTo();else {await refresh();scrollTo(0,y);}
    };
    function exit(next=finish){
      if(!dirty){next();return;}
      confirm('¿Descartar cambios?','Los cambios del bloque aún no se han guardado.',async()=>{close();await next();return false;},'Descartar');
    }
    active={page,exit};[...root.children].forEach(el=>el.hidden=true);
    const title=row.id?'Editar '+row.name:'Nuevo bloque';
    const header=components.pageHeader(title,"PanelsTopLeft",()=>exit(),[],e=>{const b=e.currentTarget;exit(async()=>{if(dirty){await finish();toolsDrawer.open(document.querySelector('[aria-label=Menú]')||b);}else toolsDrawer.open(b);});});viewTemplates.hook(page,"header").replaceWith(header);root.append(page);scrollTo(0,0);
    const section=(label,symbol,add)=>{
      cutUI.heading(form,label,add,symbol);
    };
    section('Bloque','PanelsTopLeft');
    const name=field(form,'Nombre','textarea',row.name);name.required=true;
    const enabled=field(form,'Bloque activo','checkbox',block.enabled!==false);
    const visual=viewTemplates.clone("block-editor-visual"),iconField=viewTemplates.hook(visual,"icon"),swatches=viewTemplates.hook(visual,"swatches");
    const choose=button('Elegir icono',()=>{
      const modal=dialog('Icono',{glyph:'Shapes'}),pick=cutUI.iconPicker(modal,glyph,{browse:true});
      submit(modal,'Aceptar',()=>{glyph=pick();changed();});modal.querySelector('input').focus();
    });choose.className='ui-picker';iconField.append(choose);
    const color=field(swatches,'Color','color',block.color),hex=field(swatches,'Hexadecimal','text',block.color);
    hex.pattern='#[a-fA-F0-9]{6}';hex.required=true;
    form.append(visual);
    const previewLayout=viewTemplates.fragment("block-editor-preview"),preview=viewTemplates.hook(previewLayout,"preview");preview.inert=true;form.append(previewLayout);
    const purpose=daily?null:field(form,'Propósito','textarea',row.purpose),help=field(form,'Ayuda','textarea',row.help);
    const rulesFor=(type,id)=>list(original,'cutRule').filter(r=>r.sourceType===type&&r.sourceId===id);
    const conditions=(row.conditions||[]).map(x=>({...x}));
    const actions=list(original,'cutAction').map(data=>({id:data.id,data:structuredClone(data),rules:structuredClone(rulesFor('action',data.id))}));
    function paint(){
      const layout=viewTemplates.fragment("block-editor-icon-label");viewTemplates.hook(layout,"icon").replaceWith(icon(glyph));viewTemplates.hook(layout,"label").textContent=glyph;viewTemplates.hook(layout,"chevron").replaceWith(icon("ChevronDown"));choose.replaceChildren(layout);
      preview.replaceChildren();
      components.disclosure(preview,{title:name.value||'Bloque',glyph,color:color.value,done:0,total:actions.filter(a=>a.data.enabled!==false).length,settings:()=>{},help:()=>{}});
    }
    function changed(){dirty=true;paint();}
    color.oninput=()=>hex.value=color.value.toUpperCase();hex.oninput=()=>{if(hex.validity.valid)color.value=hex.value;};form.oninput=changed;
    function collection(items,isAction){
      const box=viewTemplates.clone("block-editor-collection"),kind=isAction?'acción':'condición';
      function edit(item){
        if(isAction)actionModal(block,item,rows,updated=>{
          if(item)items[items.indexOf(item)]=updated;else items.push(updated);
          draw();changed();
        });
        else{items.push({id:crypto.randomUUID(),label:''});draw();changed();box.lastChild.querySelector('textarea').focus();}
      }
      section(isAction?'Acciones':'Condiciones',isAction?'List':'SquareCheck',button('Añadir '+kind,()=>edit(),'Plus'));
      form.append(box);
      function draw(){
        box.replaceChildren();
        for(const item of items){
          const line=viewTemplates.clone("ui-manager-row"),label=isAction?item.data.name:item.label;
          if(isAction){
            const b=button(label,()=>edit(item));b.className='cut-manager-title';line.dataset.enabled=String(item.data.enabled!==false);
            b.replaceChildren(textNode("block-editor-action-name", label));
            for(const r of item.rules.filter(r=>r.active))cutUI.reward(b,r,true);
            line.append(b);const toggle=button((item.data.enabled===false?'Activar ':'Desactivar ')+label,()=>{item.data={...item.data,enabled:item.data.enabled===false};draw();changed();},item.data.enabled===false?'Circle':'CheckCircle');toggle.classList.add('ui-enable-toggle');toggle.setAttribute('aria-pressed',String(item.data.enabled!==false));line.append(toggle);
          }else{
            const input=field(line,'Condición','textarea',item.label);input.required=true;input.parentElement.firstChild.remove();input.oninput=()=>item.label=input.value;
          }
          line.append(button('Quitar '+kind,()=>{
            const pos=items.indexOf(item);items.splice(pos,1);draw();changed();
            undo(page,'Se quitó una '+kind,()=>{items.splice(pos,0,item);draw();changed();});
          },'X'));
          sortableRows.attach(line,{id:item.id,group:isAction?'actions':'conditions',label:label||kind,move:(id,after,target)=>{
            items.splice(0,items.length,...sortableRows.relative(items,item.id,id,after));sortableRows.moveElement(line,target,after);changed();
          },onError:e=>showError(form,e)});box.append(line);
        }
      }
      draw();return edit;
    }
    collection(conditions,false);if(!daily)form.append(viewTemplates.clone("block-editor-apply-note"));
    const edit=collection(actions,true);
    if(!daily)section('Block Reward','Gift');
    const read=daily?null:ruleList(form,block,rulesFor('block',block.id));
    const footer=submit(form,'Guardar bloque',async()=>{
      const data={...block,kind:'cutBlock',key:key('cutBlock',block.id),name:name.value.trim(),icon:glyph,color:color.value,help:help.value,conditions,enabled:enabled.checked};
      if(purpose)data.purpose=purpose.value;
      const after=[data,...actions.flatMap(({data,rules},order)=>[{...data,order},...rules])];
      if(read)for(const rule of read().rules)after.push({...rule,label:!rule.label||rule.label===row.name?data.name:rule.label});
      await commit(block.id,original,after);await finish();return false;
    });
    footer.firstChild.onclick=()=>exit();
    form.addEventListener('click',e=>{if(e.target.closest('.ui-more,.ui-award-head .cut-icon'))dirty=true;});
    paint();
    const selected=actions.find(a=>a.id===selectedAction);if(selected)edit(selected);
  }
  return {open,leave,erase};
})();
