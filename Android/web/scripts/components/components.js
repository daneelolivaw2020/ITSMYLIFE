'use strict';
window.components=(()=>{
  const {n,button,icon,field,dialog,close,categories}=cutUI;
  const category=id=>scoreEngine.catalog()?.categories.find(c=>c.id===id);
  function avatar(id){
    const c=category(id);
    if(!c)return icon('UserRound');
    const img=viewTemplates.node("components-avatar-img");img.src=c.avatar;return img;
  }
  // The form control remains the single source for value, change and disabled state.
  function picker(control,compact=false){
    const label=control.getAttribute('aria-label'),cat=control.options.length>=27&&[...control.options].some(o=>o.value==='27'&&o.text.includes('27'));
    const trigger=button(label,choose);trigger.className='ui-picker'+(compact?' ui-switch-category':'');
    trigger.setAttribute('aria-haspopup','dialog');
    control.hidden=true;control.after(trigger);
    function content(el,opt){
      if(cat&&(!compact||el!==trigger))el.append(avatar(opt.value));
      if(label==='Gema')el.append(!opt.value?icon('Diamond'):gemUI.icon(opt.value==='both'?'gold':opt.value));
      viewTemplates.place(el, "components-content-content-append", "append", viewTemplates.node("components-content-span", { text: opt.text }));
    }
    function sync(){
      trigger.disabled=control.disabled;trigger.replaceChildren();
      const option=control.selectedOptions[0];if(option)content(trigger,option);
      trigger.setAttribute('aria-label',label+' · '+(option?.text||'Seleccionar'));trigger.append(icon('ChevronDown'));
    }
    function choose(){
      const form=dialog(label,{nested:true,glyph:cat?'Users':'ListChecks'});form.classList.add('ui-choices');
      for(const opt of control.options){
        const item=button(opt.text,()=>{
          close();control.value=opt.value;control.dispatchEvent(new Event('input',{bubbles:true}));
          control.dispatchEvent(new Event('change',{bubbles:true}));
        });
        item.replaceChildren();content(item,opt);item.disabled=opt.disabled;item.setAttribute('aria-pressed',String(opt.selected));
        if(opt.selected)item.append(icon('Check'));form.append(item);
      }
      form.querySelector('[aria-pressed=true]')?.focus();
    }
    new MutationObserver(sync).observe(control,{attributes:true,attributeFilter:['disabled'],childList:true});
    control.addEventListener('change',sync);sync();
  }
  function amounts(host,data,{single=false,positiveOnly=false}={}){
    const grid=viewTemplates.node("components-amounts-grid");viewTemplates.place(host, "components-amounts-content-append", "append", grid);
    const points=field(grid,'Momentum','number',data.points??data.score??0),penalty=positiveOnly?null:field(grid,'Resistance','number',data.penalty??0);
    const gems=[['','Ninguna'],['normal','Normal'],['gold','Dorada']];
    if(!single||positiveOnly)gems.push(['both','Ambas']);
    const type=field(grid,'Gema','select',data.gem||(data.gold?data.normal?'both':'gold':data.normal?'normal':''),gems);
    const gold=single?null:field(host,'Gemas doradas','number',data.gold||1);
    if(gold){
      gold.min='1';gold.max='999';gold.step='1';
      const sync=()=>{gold.disabled=gold.parentElement.hidden=!['gold','both'].includes(type.value);};
      type.onchange=sync;sync();
    }
    return {points,read:()=>({points:points.valueAsNumber,penalty:penalty?.valueAsNumber??0,
      normal:['normal','both'].includes(type.value),gold:gold&&!gold.disabled?gold.valueAsNumber:Number(['gold','both'].includes(type.value))})};
  }
  function award(host,title,data={},options={}){
    const box=viewTemplates.node("components-award-box"),head=viewTemplates.node("components-award-head");
    viewTemplates.place(host, "components-award-content-append", "append", box);viewTemplates.place(box, "components-award-box-append", "append", viewTemplates.node("components-award-strong", { text: title }),head);
    const cat=field(head,options.classification?'Categoría de clasificación':'Categoría','select',data.categoryId||'',[['','Seleccionar categoría'],...categories()]);
    cat.parentElement.firstChild.remove();
    const amount=amounts(box,data,options);
    function read(){
      const a=amount.read();
      if(!cat.value){
        if(options.optional&&!a.points&&!a.penalty&&!a.normal&&!a.gold)return null;
        head.querySelector('button').focus();throw Error('Elige categoría en '+title+'.');
      }
      return {categoryId:cat.value,...a};
    }
    return {box,head,cat,read,points:amount.points};
  }
  function collection(host,items,{objectives=false,locked=false,general=false,positiveOnly=false}={}){
    const stack=viewTemplates.node("components-collection-stack"),entries=[];
    function add(data={},base=false){
      const item=award(stack,objectives?(base?'Base':'Adicional'):'Recompensa '+(entries.length+1),data,{single:positiveOnly||objectives&&!general,optional:!objectives,positiveOnly});
      item.id=data.id||crypto.randomUUID();item.box.disabled=locked;entries.push(item);
      if(!base)item.head.append(button('Quitar '+(objectives?'adicional':'recompensa'),()=>{
        entries.splice(entries.indexOf(item),1);item.box.remove();
        if(!objectives)entries.forEach((r,i)=>r.box.firstChild.textContent='Recompensa '+(i+1));
      },'X'));
      return item;
    }
    (items.length?items:[{}]).forEach((x,i)=>add(x,objectives&&!i));
    const plus=button(objectives?'Añadir adicional':'Añadir recompensa',()=>add().head.querySelector('button').focus());
    plus.prepend(icon('Plus'));plus.className='ui-more';plus.disabled=locked;viewTemplates.place(host, "components-collection-content-append", "append", stack,plus);
    return ()=>entries.flatMap(item=>{
      const value=item.read();if(!value)return [];
      if(!objectives||general)return [{id:item.id,...value}];
      const {categoryId,points,penalty,normal,gold}=value;
      return [{...(item===entries[0]?{}:{id:item.id}),categoryId,score:points,penalty,gem:gold?'gold':normal?'normal':null}];
    });
  }
  function resize(el){
    if(!el.clientWidth)return;
    el.rows=1;el.style.height='auto';el.style.height=el.scrollHeight+2+'px';
  }
  const observer=new ResizeObserver(entries=>{for(const {target} of entries)if(target.dataset.fit!==String(target.clientWidth)){target.dataset.fit=target.clientWidth;resize(target);}});
  const watch=(el,add)=>{if(el.nodeType!==1)return;for(const t of el.matches('textarea')?[el]:el.querySelectorAll('textarea'))add?observer.observe(t):observer.unobserve(t);};
  new MutationObserver(changes=>{for(const change of changes){change.removedNodes.forEach(el=>watch(el,false));change.addedNodes.forEach(el=>watch(el,true));}}).observe(document.body,{subtree:true,childList:true});
  document.addEventListener('input',e=>{if(e.target.matches('textarea'))resize(e.target);});
  document.addEventListener('focusin',e=>{
    const el=e.target;
    if(el.matches('input[type=number]')&&el.required&&el.valueAsNumber===0){el.dataset.wasZero='true';el.select();el.addEventListener('pointerup',()=>{if(el.valueAsNumber===0)el.select();},{once:true});}
  });
  document.addEventListener('focusout',e=>{
    const el=e.target;
    if(el.dataset?.wasZero){delete el.dataset.wasZero;if(el.value===''&&!el.validity.badInput)el.value='0';}
  });
  function viewport(){
    const v=window.visualViewport;
    document.documentElement.style.setProperty('--usable-height',(v?.height||innerHeight)+'px');
    if(document.activeElement?.closest('form'))requestAnimationFrame(()=>document.activeElement.scrollIntoView({block:'nearest'}));
  }
  window.visualViewport?.addEventListener('resize',viewport);viewport();
  function disclosure(details,{title,glyph,color,done=0,total=null,countOnly=false,settings,help,shortcut}){
    const summary=viewTemplates.node("components-disclosure-summary");
    details.style.setProperty('--cut-color',color);
    const text=viewTemplates.node("components-disclosure-text", { className: countOnly?'cut-count-title':total===null?'cut-wide-title':'', text: title });
    viewTemplates.place(summary, "components-disclosure-summary-append", "append", icon(glyph),text);
    if(countOnly)viewTemplates.place(summary, "components-disclosure-summary-append-2", "append", viewTemplates.node("components-disclosure-cut-count", { text: String(total??0) }));
    else if(total!==null){
      const progress=viewTemplates.node("components-disclosure-progress");progress.value=done;progress.max=Math.max(1,total);
      progress.setAttribute('aria-label','Progreso de '+title);
      viewTemplates.place(summary, "components-disclosure-summary-append-3", "append", progress,viewTemplates.node("components-disclosure-cut-count-2", { text: done+'/'+total }));
    }
    const control=(label,action,glyph)=>action?button(label,event=>{event.preventDefault();action();},glyph):viewTemplates.node("components-control-span");
    viewTemplates.place(summary, "components-disclosure-summary-append-4", "append", control('Configurar '+title,settings,'Settings'),shortcut?
      control(shortcut.label,shortcut.action,shortcut.glyph):control('Ayuda de '+title,help,'CircleHelp'));
    const chevron=icon('ChevronDown');chevron.classList.add('cut-chevron');viewTemplates.place(summary, "components-disclosure-summary-append-5", "append", chevron);
    viewTemplates.place(details, "components-disclosure-content-prepend", "prepend", summary);
    return summary;
  }
  let openModule='objectives';
  function homeDisclosure(details,id){
    details.dataset.module=id;
    details.hidden=!displayPreferences.visible(id);
    const reveal=()=>{
      openModule=id;
      for(const element of document.querySelectorAll('main details[data-module][open]'))if(element!==details)element.open=false;
    };
    details.open=!details.hidden&&openModule===id;
    details.ontoggle=()=>{
      if(!details.isConnected)return;
      if(details.open&&!details.hidden)reveal();
      else if(openModule===id)openModule=null;
    };
  }
  function action(label,handler,glyph,variant='quiet'){
    const control=button(label,handler,glyph);
    control.classList.add('ui-action','ui-action-'+variant);
    if(glyph)viewTemplates.place(control, "components-action-content-append", "append", viewTemplates.node("components-action-span", { text: label }));
    return control;
  }
  function pageHeader(title,glyph,back,extras=[]){
    const bar=viewTemplates.clone('ui-page-header'),hook=name=>viewTemplates.hook(bar,name);
    hook('back').replaceWith(button('Volver',back,'ArrowLeft'));hook('icon').replaceWith(icon(glyph));hook('title').textContent=title;
    hook('extras').replaceWith(...extras);hook('menu').replaceWith(button('Menú',e=>toolsDrawer.open(e.currentTarget),'Menu'));
    return bar;
  }
  function sectionTitle(title,glyph){
    const head=viewTemplates.node("components-section-title-head");
    viewTemplates.place(head, "components-section-title-head-append", "append", icon(glyph),viewTemplates.node("components-section-title-h2", { text: title }));return head;
  }
  function navRow(label,glyph,handler,description){
    const row=button(label,handler);row.className='ui-nav-row';
    const text=viewTemplates.node("components-nav-row-text");viewTemplates.place(text, "components-nav-row-text-append", "append", viewTemplates.node("components-nav-row-strong", { text: label }));
    if(description)viewTemplates.place(text, "components-nav-row-text-append-2", "append", viewTemplates.node("components-nav-row-small", { text: description }));
    viewTemplates.place(row, "components-nav-row-content-replace-children", "replaceChildren", icon(glyph),text,icon('ChevronRight'));return row;
  }
  function segments(label,options,active,select){
    const nav=viewTemplates.node("components-segments-nav");nav.setAttribute('aria-label',label);
    for(const [id,name] of options){
      const item=button(name,()=>select(id));item.setAttribute('aria-pressed',String(active===id));viewTemplates.place(nav, "components-segments-nav-append", "append", item);
    }
    return nav;
  }
  function search(label,onInput){
    const wrap=viewTemplates.node("components-search-wrap"),input=viewTemplates.node("components-search-input");
    input.placeholder=label;input.setAttribute('aria-label',label);
    input.oninput=()=>onInput(input.value);viewTemplates.place(wrap, "components-search-wrap-append", "append", icon('Search'),input);return {wrap,input};
  }
  function dateButton(label,day,latest,onChange){
    const dayFormat=new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
    const monthFormat=new Intl.DateTimeFormat('es-MX',{month:'long',year:'numeric',timeZone:'UTC'});
    const iso=date=>date.toISOString().slice(0,10);
    const show=value=>dayFormat.format(new Date(value+'T12:00:00Z'));
    const trigger=action(day?show(day):'Elegir fecha',choose,'CalendarDays','field');
    trigger.setAttribute('aria-haspopup','dialog');
    function sync(value){
      trigger.lastElementChild.textContent=show(value);
      trigger.setAttribute('aria-label',label+' · '+show(value));
    }
    if(day)sync(day);
    function choose(){
      const form=dialog(label,{nested:true,glyph:'CalendarDays'});
      const at=new Date((day||latest)+'T12:00:00Z');
      let year=at.getUTCFullYear(),month=at.getUTCMonth();
      const bar=viewTemplates.node("components-choose-bar"),caption=viewTemplates.node("components-choose-caption"),grid=viewTemplates.node("components-choose-grid");
      function change(delta){const next=new Date(Date.UTC(year,month+delta,1));year=next.getUTCFullYear();month=next.getUTCMonth();draw();}
      const earlier=button('Año anterior',()=>change(-12),'ChevronsLeft');
      const previous=button('Mes anterior',()=>change(-1),'ChevronLeft');
      const next=button('Mes siguiente',()=>change(1),'ChevronRight');
      const later=button('Año siguiente',()=>change(12),'ChevronsRight');
      viewTemplates.place(bar, "components-choose-bar-append", "append", earlier,previous,caption,next,later);viewTemplates.place(form, "components-choose-content-append", "append", bar,grid);
      function draw(){
        const first=new Date(Date.UTC(year,month,1)),count=new Date(Date.UTC(year,month+1,0)).getUTCDate();
        caption.textContent=monthFormat.format(first);next.disabled=iso(new Date(Date.UTC(year,month+1,1)))>latest;
        later.disabled=iso(new Date(Date.UTC(year+1,month,1)))>latest;
        grid.replaceChildren();
        for(const title of ['L','M','X','J','V','S','D'])viewTemplates.place(grid, "components-choose-grid-append", "append", viewTemplates.node("components-draw-span", { text: title }));
        for(let i=0;i<(first.getUTCDay()+6)%7;i++)viewTemplates.place(grid, "components-choose-grid-append-2", "append", viewTemplates.node("components-draw-span-2"));
        for(let i=1;i<=count;i++){
          const value=iso(new Date(Date.UTC(year,month,i)));
          const key=button(String(i),()=>{day=value;sync(value);close();onChange(value);});
          key.setAttribute('aria-label',show(value));key.setAttribute('aria-pressed',String(day===value));key.disabled=value>latest;
          viewTemplates.place(grid, "components-choose-grid-append-3", "append", key);
        }
      }
      draw();
    }
    return trigger;
  }
  function dataTable(label,columns,rows){
    const wrap=viewTemplates.node("components-data-table-wrap"),table=viewTemplates.node("components-data-table-table"),head=viewTemplates.node("components-data-table-head"),title=viewTemplates.node("components-data-table-title"),body=viewTemplates.node("components-data-table-body");
    wrap.setAttribute('aria-label',label);
    for(const column of columns){const cell=viewTemplates.node("components-data-table-cell", { text: column });viewTemplates.place(title, "components-data-table-title-append", "append", cell);}
    viewTemplates.place(head, "components-data-table-head-append", "append", title);viewTemplates.place(table, "components-data-table-table-append", "append", head,body);viewTemplates.place(wrap, "components-data-table-wrap-append", "append", table);
    for(const values of rows){
      const row=viewTemplates.node("components-data-table-row");
      values.forEach((value,index)=>{
        const cell=n(index===0?'th':'td');if(index===0)cell.scope='row';
        cell.append(value);viewTemplates.place(row, "components-data-table-row-append", "append", cell);
      });
      viewTemplates.place(body, "components-data-table-body-append", "append", row);
    }
    return wrap;
  }
  function dateNavigator(label,day,latest,select){
    const bar=viewTemplates.node("components-date-navigator-bar");
    const move=delta=>()=>select(cutData.shift(day,delta));
    const next=button('Día siguiente',move(1),'ChevronRight');next.disabled=day>=latest;
    viewTemplates.place(bar, "components-date-navigator-bar-append", "append", button('Día anterior',move(-1),'ChevronLeft'),dateButton(label,day,latest,select),next);
    return bar;
  }
  return {avatar,picker,amounts,award,collection,disclosure,homeDisclosure,
    action,pageHeader,sectionTitle,navRow,segments,search,dateButton,dateNavigator,dataTable};
})();
