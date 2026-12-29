'use strict';
window.homeMessages=(()=>{
 const store=categoryRepository.daily;let host=null,currentId=null,revision=0,flush=async()=>{},queue=Promise.resolve();
 const n=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;},icon=name=>lucide.createElement(lucide[name],{'aria-hidden':'true'}),button=(label,glyph,action)=>{const b=viewTemplates.node("home-messages-button-b");b.setAttribute('aria-label',label);viewTemplates.place(b, "home-messages-button-b-append", "append", glyph?icon(glyph):document.createTextNode(label));b.onclick=action;return b;};
 function validateRecord(r){if(!r||r.kind!=='localMessage'||typeof r.id!=='string'||!/^[a-zA-Z0-9_-]{1,200}$/.test(r.id)||r.key!=='local-message:'+r.id||Object.keys(r).some(k=>!['key','kind','id','text','order','createdAt','updatedAt'].includes(k))||typeof r.text!=='string'||!r.text.trim()||!Number.isFinite(r.order)||![r.createdAt,r.updatedAt].every(t=>typeof t==='string'&&Number.isFinite(Date.parse(t))))throw Error('Mensaje local inválido');}
 async function read(){return (await store.readAll()).filter(r=>r.kind==='localMessage').sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));}
 async function save(data){const result=await store.change(all=>{const old=data.id?all.find(r=>r.key==='local-message:'+data.id):null;if(data.id&&!old)throw Error('Mensaje no disponible');const id=old?.id||crypto.randomUUID(),now=new Date().toISOString(),row={key:'local-message:'+id,kind:'localMessage',id,text:String(data.text||''),order:old?.order??Math.max(-1,...all.filter(r=>r.kind==='localMessage').map(r=>r.order))+1,createdAt:old?.createdAt||now,updatedAt:now};validateRecord(row);return {put:[row],result:row};});return result;}
 async function remove(id){await store.change(all=>{if(!all.some(r=>r.key==='local-message:'+id))throw Error('Mensaje no disponible');return {remove:['local-message:'+id]};});await refresh();}
 function confirmRemove(message){cutUI.confirm('Eliminar mensaje local','Se eliminará únicamente este mensaje local.',()=>remove(message.id));}
 async function refresh(indexWanted=null,focusDraft=false){
  const root=host,token=++revision;
  if(!root?.isConnected)return;
  const rows=await read();
  if(token!==revision||!root.isConnected)return;
  const found=rows.findIndex(row=>row.id===currentId);
  const index=indexWanted===null?Math.max(0,found):Math.max(0,Math.min(indexWanted,rows.length));
  const message=rows[index];
  currentId=message?.id||null;
  const editor=viewTemplates.node("home-messages-refresh-editor");
  
  editor.enterKeyHint='done';
  editor.setAttribute('aria-label',message?'Editar mensaje actual':'Nuevo mensaje');
  editor.value=message?.text||'';
  const status=viewTemplates.node("home-messages-refresh-status");
  
  let saved=message,original=editor.value;
  const commit=()=>{
   const value=editor.value;
   queue=queue.catch(()=>{}).then(async()=>{
    if(value===original)return;
    if(!value.trim()){editor.value=original;return;}
    saved=await save({id:saved?.id,text:value});
    original=value;
    if(host===root&&token===revision){
     currentId=saved.id;
     if(!message){
      const latest=await read(),at=latest.findIndex(row=>row.id===saved.id);
      editor.setAttribute('aria-label','Editar mensaje actual');
      erase.disabled=false;next.disabled=false;previous.disabled=at===0;
      count.textContent=(at+1)+'/'+latest.length;
      count.setAttribute('aria-label','Cantidad de mensajes locales: '+latest.length);
     }
    }
   }).catch(error=>{status.textContent=error.message;});
   return queue;
  };
  flush=commit;
  editor.addEventListener('blur',commit);
  editor.addEventListener('keydown',event=>{
   if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();editor.blur();}
  });
  const move=async offset=>{
   await commit();
   const latest=await read(),from=saved?latest.findIndex(row=>row.id===saved.id):latest.length;
   const target=Math.max(0,Math.min(latest.length,from+offset));
   await refresh(target,target===latest.length&&target!==from);
  };
  const previous=button('Mensaje anterior','ChevronLeft',()=>move(-1));
  previous.disabled=index===0;
  const next=button('Mensaje siguiente','ChevronRight',()=>move(1));
  next.disabled=index>=rows.length;
  const add=button('Agregar mensaje','Plus',async()=>{await commit();await refresh((await read()).length,true);});
  const erase=button('Eliminar mensaje actual','X',async()=>{await commit();if(saved)confirmRemove(saved);});
  erase.disabled=!message;
  const count=viewTemplates.node("home-messages-refresh-count", { text: message?(index+1)+'/'+rows.length:rows.length?rows.length+' +':'0' });
  count.setAttribute('aria-label','Cantidad de mensajes locales: '+rows.length);
  let gesture=null,suppressClick=false;
  root.onpointerdown=event=>{
   if(event.button!==0||event.target.closest('button')||editor.matches(':focus'))return;
   gesture={id:event.pointerId,x:event.clientX,y:event.clientY};
  };
  root.onpointercancel=()=>{gesture=null;};
  root.onpointerup=event=>{
   if(!gesture||gesture.id!==event.pointerId)return;
   const x=event.clientX-gesture.x,y=event.clientY-gesture.y;gesture=null;
   if(Math.abs(x)<35||Math.abs(x)<=Math.abs(y)*1.5)return;
   suppressClick=true;setTimeout(()=>suppressClick=false,0);
   move(x<0?1:-1).catch(error=>{status.textContent=error.message;});
  };
  root.onclick=event=>{if(suppressClick){event.preventDefault();event.stopPropagation();editor.blur();}};
  viewTemplates.place(root, "home-messages-refresh-content-replace-children", "replaceChildren", previous,editor,add,erase,next,count,status);
  if(focusDraft)editor.focus();
 }
 function mount(root){
  const prior=flush;
  host=root;
  prior().then(()=>refresh()).catch(()=>{if(root.isConnected)root.textContent='No se pudieron leer los mensajes locales.';});
 }
 window.addEventListener('hashchange',()=>{flush();});
 return {validateRecord,read,save,remove,mount};
})();
