'use strict';
window.cutUI=(()=>{
  const n=(tag,cls='',text)=>{const el=document.createElement(tag);el.className=cls;if(text!==undefined)el.textContent=text;return el;};
  const icon=name=>lucide.createElement(lucide[name]||lucide.Circle,{'aria-hidden':'true'});
  const {clone,hook}=viewTemplates;
  const note=(id,text)=>{const element=clone(id);element.textContent=text;return element;};
  function button(label,action,glyph){
    const b=clone(glyph?'ui-button-icon':'ui-button-text');
    b.setAttribute('aria-label',label);
    if(glyph)hook(b,'icon').replaceWith(icon(glyph));else b.textContent=label;
    if(glyph==='Plus')b.classList.add('ui-plus');b.onclick=action;return b;
  }
  function labeledButton(label,action,glyph){const control=button(label,action,glyph);control.classList.add('cut-labeled');const text=clone('ui-action-label');text.textContent=label;control.append(text);return control;}
  function field(host,label,type,value,choices=[]){
    const variant={checkbox:'check',select:'select',textarea:'textarea'}[type]||'input';
    const wrap=clone('ui-field-'+variant),el=bindField(wrap,label,type,value,choices);
    host.append(wrap);if(type==='select')components.picker(el);return el;
  }
  // Bind a field whose actual structure is declared in a screen's HTML.
  function bindField(wrap,label,type,value,choices=[]){
    const el=hook(wrap,'control');
    const slot=wrap.querySelector('[data-hook="label"]');if(slot)slot.replaceWith(document.createTextNode(label));
    el.setAttribute('aria-label',label);
    if(type==='select')for(const [id,name] of choices){const opt=note('ui-field-option',name);opt.value=id;el.append(opt);}
    else if(type!=='textarea')el.type=type;
    if(type==='checkbox')el.checked=Boolean(value);
    else el.value=value??'';
    if(type==='number'){el.step='any';el.min='0';el.required=true;}
    return el;
  }
  const categories=()=>scoreEngine.catalog().categories.map(c=>[c.id,c.id+' · '+c.name]);
  const dialogs=[];
  let tip=null,tipAnchor=null;
  function close(){
    if(tip){tipAnchor.removeAttribute('aria-describedby');tip.remove();tip=null;tipAnchor=null;return true;}
    const entry=dialogs.pop();
    if(!entry)return false;
    entry.box.close();entry.box.remove();
    const parent=dialogs.at(-1)?.box;
    if(parent){parent.inert=false;parent.removeAttribute('aria-hidden');}
    if(entry.trigger?.isConnected)entry.trigger.focus({preventScroll:true});
    return true;
  }
  function tooltip(anchor,text){
    if(tip)close();
    tipAnchor=anchor;
    tip=note('ui-tooltip',text);
    document.body.append(tip);anchor.setAttribute('aria-describedby',tip.id);
    const rect=anchor.getBoundingClientRect(),size=tip.getBoundingClientRect();
    tip.style.left=Math.max(6,Math.min(innerWidth-size.width-6,rect.left))+'px';
    tip.style.top=Math.max(6,rect.bottom+size.height+8<innerHeight?rect.bottom+4:rect.top-size.height-4)+'px';
  }
  function dialog(title,{nested=false,glyph='SquarePen'}={}){
    if(!nested)while(close()){}
    const trigger=document.activeElement;
    const box=clone('ui-dialog'),form=hook(box,'form');
    hook(box,'title').textContent=title;hook(box,'icon').replaceWith(icon(glyph||'SquarePen'));
    const topic=window.helpCenter?.topic(title,glyph);
    if(topic)hook(box,'help').replaceWith(button('Ayuda · '+title,()=>helpCenter.contextual(topic),'CircleHelp'));else hook(box,'help').remove();
    hook(box,'close').replaceWith(button('Cerrar ventana',close,'X'));
    const parent=dialogs.at(-1)?.box;
    if(parent){parent.inert=true;parent.setAttribute('aria-hidden','true');}
    box.setAttribute('aria-label',title);document.body.append(box);dialogs.push({box,trigger});
    box.addEventListener('cancel',e=>{e.preventDefault();close();});
    box.showModal();return form;
  }
  function submit(form,label,save,finish=close,next=null){
    const footer=clone('ui-submit-footer'),status=clone('ui-submit-status'),accept=button(label);
    accept.type='submit';accept.classList.add('cut-primary');
    const secondary=next?button(next.label):null;
    hook(footer,'cancel').replaceWith(button('Cancelar',close));hook(footer,'accept').replaceWith(accept);
    if(secondary){secondary.type='submit';secondary.classList.add('cut-next');hook(footer,'next').replaceWith(secondary);}else hook(footer,'next').remove();
    form.append(status,footer);
    form.onsubmit=async e=>{
      e.preventDefault();if(accept.disabled)return;
      const keep=secondary&&e.submitter===secondary;
      status.textContent='';accept.disabled=true;if(secondary)secondary.disabled=true;
      try{const proceed=await save(Boolean(keep));if(!keep&&proceed!==false&&form.closest('dialog')===dialogs.at(-1)?.box)finish();}
      catch(error){status.textContent=error.message;status.scrollIntoView({block:'nearest'});}
      finally{accept.disabled=false;if(secondary)secondary.disabled=false;}
    };
    return footer;
  }
  function confirm(title,body,action,accept='Eliminar'){
    const form=dialog(title,{nested:true,glyph:'CircleAlert'});form.append(note('ui-note',body));submit(form,accept,action);
  }
  function group(host,title,{columns=1}={}){
    const box=clone('ui-field-group');box.dataset.columns=columns;
    if(title)hook(box,'title').textContent=title;else hook(box,'title').remove();
    host.append(box);return box;
  }
  let iconNames;
  function iconPicker(host,initial,{browse=false}={}){
    iconNames??=Object.keys(lucide).filter(name=>Array.isArray(lucide[name])&&!name.endsWith('Icon')).sort();
    const box=clone('ui-icon-picker'),row=hook(box,'row'),preview=hook(box,'preview'),grid=hook(box,'grid'),search=field(row,'Buscar icono','search','');
    row.append(preview);host.append(box);
    const normalize=text=>text.toLowerCase().replace(/[^a-z0-9]/g,'');
    let selected=initial;
    function draw(){
      const query=normalize(search.value),matches=query?iconNames.filter(name=>normalize(name).includes(query)):browse?[selected,...iconNames.filter(x=>x!==selected)]:[];
      preview.replaceChildren(icon(selected));grid.replaceChildren();
      grid.hidden=!query&&!browse;
      if(grid.hidden)return;
      for(const name of matches.slice(0,72)){
        const item=button('Elegir '+name,()=>{selected=name;draw();grid.querySelector('[aria-pressed=true]')?.focus();},name);
        item.title=name;item.setAttribute('aria-pressed',String(name===selected));grid.append(item);
      }
      if(!matches.length)grid.append(note('ui-context-note','Sin coincidencias.'));
      else if(matches.length>72)grid.append(note('ui-context-note','Escribe más letras para acotar la búsqueda.'));
    }
    search.oninput=draw;draw();
    return ()=>selected;
  }
  const run=(host,operation)=>async event=>{
    const button=event?.currentTarget;
    if(button?.tagName==='BUTTON')button.disabled=true;
    try{return await operation(event);}
    catch(error){if(host?.isConnected)showError(host,error);}
    finally{if(button?.tagName==='BUTTON'&&button.isConnected)button.disabled=false;}
  };
  function heading(host,title,action,glyph){
    const bar=clone('ui-section-heading');hook(bar,'icon').replaceWith(icon(glyph||({'Notas':'NotebookPen','My Direction':'Compass','Character Evolution':'TrendingUp','Golden Legacy':'Gem','To-Do estratégico':'ListChecks','Requisitos especiales':'ListChecks','Reglas y recompensas':'Gift'}[title])||'List'));hook(bar,'title').textContent=title;
    if(action)hook(bar,'action').replaceWith(action);else hook(bar,'action').remove();
    host.append(bar);return bar;
  }
  function reward(host,rule,negative=false){
    if(!(rule.points||rule.penalty||rule.gold||rule.normal))return;
    const cat=scoreEngine.catalog().categories.find(c=>c.id===rule.categoryId),line=clone('ui-reward');
    const points=hook(line,'points');
    if(rule.points)points.append(n('span','reward-momentum','+'+rule.points));
    if(negative&&rule.penalty){if(rule.points)points.append(' ');points.append(n('span','reward-resistance','-'+rule.penalty));}
    for(const type of [...(rule.normal?['normal']:[]),...(rule.gold?['gold']:[])]){const glyph=gemUI.icon(type);glyph.dataset.gem=type;line.append(glyph);if(type==='gold'&&rule.gold>1)line.append(note('ui-reward-count',String(rule.gold)));}
    if(cat?.avatar){const image=clone('ui-reward-avatar');image.src=cat.avatar;image.alt=cat.name;line.append(image);}
    host.append(line);
  }
  function time(){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Mexico_City',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());return parts.find(p=>p.type==='hour').value+':'+parts.find(p=>p.type==='minute').value;}
  function showError(host,e){let note=host.querySelector('.cut-error');if(!note){note=clone('ui-error');host.append(note);}note.textContent=e.message;}
  window.addEventListener('hashchange',()=>{while(close()){}});
  document.addEventListener('keydown',event=>{if(tip&&event.key==='Escape'){event.preventDefault();close();}});
  document.addEventListener('pointerdown',event=>{if(tip&&!tip.contains(event.target)&&!tipAnchor.contains(event.target))close();});
  window.addEventListener('scroll',()=>{if(tip)close();},{passive:true});
  async function copyText(text){
    if(window.AppClipboard?.copyText){
      if(!AppClipboard.copyText(text))throw Error('No se pudo copiar');
      return;
    }
    if(!navigator.clipboard?.writeText)throw Error('Portapapeles no disponible');
    await navigator.clipboard.writeText(text);
  }
  return {copyText,n,icon,button,labeledButton,field,bindField,categories,close,dialog,submit,confirm,group,iconPicker,run,heading,reward,time,showError,tooltip};
})();
