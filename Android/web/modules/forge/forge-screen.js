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
   const root=viewTemplates.clone('forge-page'),sections=viewTemplates.hook(root,'sections');
   const header=components.pageHeader('The Forge',Array.isArray(lucide.Anvil)?'Anvil':'Hammer',()=>appBack(),[
     cutUI.button('Ayuda de The Forge',()=>helpCenter.contextual('forge'),'CircleHelp')
   ]);
   const backButton=header.querySelector('button');backButton.setAttribute('aria-label','Volver a la vista de origen');
   viewTemplates.hook(root,'header').replaceWith(header);
   for(const section of forgeRegistry){
     const row=viewTemplates.clone('forge-navigation-item'),hook=name=>viewTemplates.hook(row,name);
     row.dataset.forgeSection=section.id;
     const content=hook('link');content.href=section.href;content.setAttribute('aria-label','Administrar '+section.label);
     if(section.id==='campaigns')content.onclick=e=>{e.preventDefault();campaignScreen.open('',true);};
     if(section.id==='challenges')content.onclick=e=>{e.preventDefault();challengeScreen.open('forge');};
     hook('icon').replaceWith(cutUI.icon(section.icon));
     hook('title').textContent=section.label;hook('description').textContent=section.description;
     hook('chevron').replaceWith(cutUI.icon('ChevronRight'));sections.append(row);
   }
   host.replaceChildren(root);backButton.focus({preventScroll:true});
 }
 return {open,back,restoreOrigin,isRoute,mount};
})();
