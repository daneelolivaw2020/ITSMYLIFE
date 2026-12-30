'use strict';

// Navigation/presentation descriptors only. No Forge records or second repository.
window.forgeRegistry=[
  ['blocks','Blocks','PanelsTopLeft','Rutinas, casillas, acciones y recompensas.'],
  ['objectives','Objectives','Target','Recompensas iniciales de los seis espacios diarios.'],
  ['campaigns','Campaigns','Map','Diseño y administración de campañas.'],
  ['challenges','Challenges','Flag','Modalidades, instrucciones, premios y sugerencias Donna.'],
  ['trackers','Trackers','Activity','Tipos, categorías, incrementos y reglas de registro.'],
  ['evolution','Character Evolution Manager','TrendingUp','Siguiente evolución por categoría.'],
  ['template','Universal Evolution Template','Layers','Requisitos base compartidos.'],
  ['tree','Development Tree Manager','GitFork','Ramas, nodos y conexiones.'],
  ['wins','Wins Manager','Trophy','Conquistas y evidencias.'],
  ['celebrations','Celebrations','PartyPopper','Presentación de la siguiente evolución.'],
  ['gems','Gems','Gem','Umbrales de gema normal por categoría.']
 ].map(([id,label,icon,description])=>({id,label,icon,description,href:id==='challenges'?'#/challenges/forge':'#/forge/'+id}));
window.forgeScreen=(()=>{
 let origin=null,pendingReturn=false;
 const isRoute=()=>location.hash.replace(/\/$/,'')==='#/forge';
 function open(){
   if(isRoute())return;
   origin={hash:location.hash,scrollY:window.scrollY};pendingReturn=false;location.hash='/forge';
 }
 function back(){if(!isRoute())return false;pendingReturn=true;location.hash=origin?.hash??'/';return true;}
 function restoreOrigin(){
   if(!pendingReturn||isRoute()||location.hash!==(origin?.hash??'#/'))return;
   const y=origin?.scrollY||0;pendingReturn=false;
   requestAnimationFrame(()=>{window.scrollTo(0,y);document.querySelector('[data-tools-trigger]')?.focus({preventScroll:true});});
 }
 function mount(host){
   const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
   const glyph=name=>lucide.createElement(lucide[name],{'aria-hidden':'true',focusable:'false'});
   const root=viewTemplates.node("forge-screen-mount-root"),header=viewTemplates.node("forge-screen-mount-header"),backButton=viewTemplates.node("forge-screen-mount-back-button");viewTemplates.place(backButton, "forge-screen-mount-back-button-append", "append", glyph('ArrowLeft'));backButton.onclick=()=>appBack();
   viewTemplates.place(header, "forge-screen-mount-header-append", "append", backButton,glyph(Array.isArray(lucide.Anvil)?'Anvil':'Hammer'),viewTemplates.node("forge-screen-mount-h1"));viewTemplates.place(header, "forge-screen-mount-header-append-2", "append", cutUI.button('Ayuda de The Forge',()=>helpCenter.contextual('forge'),'CircleHelp'),cutUI.button('Menú',e=>toolsDrawer.open(e.currentTarget),'Menu'));viewTemplates.place(root, "forge-screen-mount-root-append", "append", header);
   const list=viewTemplates.node("forge-screen-mount-list");
   for(const section of forgeRegistry){
     const row=viewTemplates.node("forge-screen-mount-row"),content=viewTemplates.node("forge-screen-mount-content");row.dataset.forgeSection=section.id;
     content.href=section.href;content.setAttribute('aria-label','Administrar '+section.label);
     if(section.id==='campaigns')content.onclick=e=>{e.preventDefault();campaignScreen.open('',true);};
     if(section.id==='challenges')content.onclick=e=>{e.preventDefault();challengeScreen.open('forge');};
     const text=viewTemplates.node("forge-screen-mount-text");viewTemplates.place(text, "forge-screen-mount-text-append", "append", viewTemplates.node("forge-screen-mount-h2", { text: section.label }),viewTemplates.node("forge-screen-mount-p", { text: section.description }));
     viewTemplates.place(content, "forge-screen-mount-content-append", "append", glyph(section.icon),text,glyph('ChevronRight'));viewTemplates.place(row, "forge-screen-mount-row-append", "append", content);viewTemplates.place(list, "forge-screen-mount-list-append", "append", row);
   }viewTemplates.place(root, "forge-screen-mount-root-append-2", "append", list);viewTemplates.place(host, "forge-screen-mount-content-replace-children", "replaceChildren", root);backButton.focus({preventScroll:true});
 }
 return {open,back,restoreOrigin,isRoute,mount};
})();
