'use strict';
window.sortableRows=(()=>{
 let cancel=null;
 function attach(row,{id,group,label,move,onError,className='ui-sort-handle'}){
  const handle=viewTemplates.clone('ui-sort-handle');
  handle.classList.add(...className.split(/\s+/).filter(Boolean));
  handle.setAttribute('aria-label','Arrastrar '+label+' para ordenar');
  viewTemplates.hook(handle,'icon').replaceWith(lucide.createElement(lucide.GripVertical,{'aria-hidden':'true'}));
  row.dataset.sortRow=group;row.dataset.sortId=id;
  const siblings=()=>[...row.parentElement.children].filter(el=>el.dataset.sortRow===group);
  const drop=async(target,after)=>{
   try{await move(target.dataset.sortId,after,target);}
   catch(error){onError(error);}
  };
  let drag=null;
  function clear(){
   if(!drag)return;
   const {items,pointer}=drag;drag=null;
   for(const {el}of items){el.style.removeProperty('transform');el.style.removeProperty('transition');}
   delete row.dataset.dragging;
   if(cancel===clear)cancel=null;
   if(handle.hasPointerCapture(pointer))handle.releasePointerCapture(pointer);
  }
  handle.onkeydown=event=>{
   if(event.key==='Escape'){clear();return;}
   if(!['ArrowUp','ArrowDown'].includes(event.key))return;
   event.preventDefault();
   const after=event.key==='ArrowDown',items=siblings(),target=items[items.indexOf(row)+(after?1:-1)];
   if(target)drop(target,after);
  };
  handle.onpointerdown=event=>{
   if(event.button!==0||!event.isPrimary)return;
   event.preventDefault();event.stopPropagation();cancel?.();
   const items=siblings().map(el=>({el,rect:el.getBoundingClientRect()}));
   const index=items.findIndex(item=>item.el===row);
   drag={items,index,destination:index,y:event.clientY,scroll:scrollY,pointer:event.pointerId,moved:false};
   cancel=clear;handle.setPointerCapture(event.pointerId);
  };
  handle.onpointermove=event=>{
   if(!drag||event.pointerId!==drag.pointer)return;
   const d=drag;
   if(!d.moved&&Math.abs(event.clientY-d.y)<5)return;
   event.preventDefault();d.moved=true;row.dataset.dragging='true';
   if(event.clientY>innerHeight-35)scrollBy(0,20);
   else if(event.clientY<70)scrollBy(0,-20);
   const delta=event.clientY-d.y+scrollY-d.scroll,own=d.items[d.index].rect;
   const center=own.y+own.height/2+delta;
   d.destination=d.items.filter((item,index)=>index!==d.index&&item.rect.y+item.rect.height/2<center).length;
   d.items.forEach(({el},index)=>{
    if(index===d.index){el.style.transform='translateY('+delta+'px)';return;}
    const shift=d.destination>d.index&&index>d.index&&index<=d.destination?-own.height:d.destination<d.index&&index>=d.destination&&index<d.index?own.height:0;
    el.style.transition='transform 120ms ease-out';el.style.transform='translateY('+shift+'px)';
   });
  };
  handle.onpointerup=event=>{
   if(!drag||event.pointerId!==drag.pointer)return;
   const {items,index,destination,moved}=drag;
   clear();
   if(moved&&index!==destination)drop(items[destination].el,destination>index);
  };
  handle.onpointercancel=clear;handle.onlostpointercapture=clear;
  handle.onclick=event=>event.stopPropagation();
  row.append(handle);
  return handle;
 }
 function relative(rows,identity,target,after){
  if(identity===target)return rows;
  const item=rows.find(row=>row.id===identity);
  const next=rows.filter(row=>row.id!==identity),index=next.findIndex(row=>row.id===target);
  if(!item||index<0)throw Error('El destino no pertenece a este grupo');
  next.splice(index+(after?1:0),0,item);
  return next;
 }
 function moveElement(row,target,after){
  if(row.parentElement&&row.parentElement===target.parentElement){
   const focus=row.contains(document.activeElement)?document.activeElement:null;
   const y=scrollY;
   if(after)target.after(row);else target.before(row);
   window.scrollTo(0,y);
   focus?.focus({preventScroll:true});
  }
 }
 function editable(row,edit){
  row.classList.add('ui-editable-row');
  row.addEventListener('click',event=>{
   if(!event.target.closest('button,a,input,textarea,select,label,[contenteditable]'))edit();
  });
 }
 window.addEventListener('hashchange',()=>cancel?.());
 return {attach,relative,moveElement,editable,cancel:()=>cancel?.()};
})();
