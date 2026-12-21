'use strict';

window.backupScreen=(()=>{
 let origin=null,pendingReturn=false;
 const isRoute=()=>location.hash==='#/backup';
 const recordGroups=[
   ['Configuración',['cutMeta','cutBlock','cutAction','cutTracker','cutRule','cutCategory','cutEvolution']],
   ['Jornadas e histórico',['dayRecord','cutActionDay','cutBlockDay','cutTrackerDay','cutEvent','cutTaskDay','cutManualGold','cutGoldTime','cutPolicy','cutClosedDay','cutReview']],
   ['Evolución',['cutLevel','cutEvolutionCheck','cutEvolutionTemplate','developmentBranch','developmentNode']],
   ['Tareas, notas y fichas',['cutTask','note','section','cutNote','categoryWin','cutBacklog','localMessage','donnaInbox','donnaFeedback']],
   ['Huawei',['sleepNight','sleepMeta','huaweiStress','huaweiSteps','huaweiHeart','huaweiGoal']],
   ['Listas',['list','listEntry','listMeta','listTombstone']],
   ['Challenges',['challenge','challengeConfig','donnaRequest']],['Campañas',['campaignDesign','campaignState','campaignAward']]
 ];
 const open=()=>{origin={hash:location.hash,scroll:scrollY};location.hash='/backup';};
 const back=()=>{if(!isRoute())return false;pendingReturn=true;location.hash=origin?.hash??'/';return true;};
 function restoreOrigin(){if(!pendingReturn||isRoute()||location.hash!==(origin?.hash??'#/'))return;pendingReturn=false;requestAnimationFrame(()=>{scrollTo(0,origin?.scroll||0);document.querySelector('[data-tools-trigger]')?.focus({preventScroll:true});});}
 function mount(host,catalog){
   const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
   const root=node('section',undefined,'backup-screen'),header=node('div',undefined,'backup-header'),goBack=node('button');goBack.type='button';goBack.setAttribute('aria-label','Volver a la vista de origen');goBack.append(lucide.createElement(lucide.ArrowLeft,{'aria-hidden':'true'}));goBack.onclick=()=>appBack();header.append(goBack,node('h1','Respaldo local'));header.firstChild.after(cutUI.icon('HardDriveDownload'));header.append(cutUI.button('Ayuda de respaldo',()=>helpCenter.contextual('respaldo'),'CircleHelp'),cutUI.button('Menú',e=>toolsDrawer.open(e.currentTarget),'Menu'));root.append(header);
   root.append(node('p','Guarda y recupera tus datos locales: configuraciones, valores diarios, notas, tareas y ediciones de fichas. Los originales incluidos en la app permanecen intactos.'),node('p','El archivo contiene tus datos personales, sin cifrar. Elige dónde guardarlo; esta función no envía archivos a ningún servicio.','backup-muted'));
   const status=node('p','','backup-status');status.setAttribute('role','status');let busy=false,plan=null;
   const save=node('button','Crear y guardar respaldo');save.type='button';save.onclick=async()=>{if(busy)return;busy=true;save.disabled=true;status.textContent='Preparando respaldo…';try{const backup=await localBackup.create(catalog.version);const result=await localBackupFiles.save(backup.text);status.textContent=(result||'Archivo guardado')+' · '+backup.records+' registros · SHA-256 verificado al crear.';}catch(e){status.textContent=e.message;}finally{busy=false;save.disabled=false;}};root.append(save,status);
   const title=node('h2','Recuperar un respaldo');title.prepend(cutUI.icon('ArchiveRestore'));root.append(title,node('p','Primero selecciona el archivo y revisa su integridad. Elegirlo no modifica los datos actuales.','backup-muted'));
   const input=node('input');input.type='file';input.accept='.json,application/json';input.hidden=true;input.setAttribute('aria-label','Archivo de respaldo');root.append(input);
   const pick=node('button','Seleccionar respaldo');pick.type='button';const preview=node('div',undefined,'backup-preview'),ackLabel=node('label',undefined,'backup-ack'),ack=node('input');ack.type='checkbox';ackLabel.append(ack,document.createTextNode('Entiendo que restaurar reemplaza los datos locales actuales.'));
   const restore=node('button','Restaurar y reemplazar datos locales');restore.type='button';restore.disabled=true;ack.onchange=()=>{restore.disabled=!ack.checked||!plan||busy;};ackLabel.hidden=true;restore.hidden=true;
   pick.onclick=async()=>{
     if(busy)return;
     busy=true;pick.disabled=true;plan=null;ack.checked=false;ackLabel.hidden=true;restore.hidden=true;restore.disabled=true;preview.replaceChildren();
     status.textContent='Selecciona el archivo…';
     try{
       plan=await localBackup.preview(await localBackupFiles.pick(input),catalog.version);
       preview.append(node('p',plan.recordCount+' registros · Integridad SHA-256 comprobada'));
       const list=node('ul');
       for(const [label,kinds] of recordGroups){
         const count=kinds.reduce((sum,kind)=>sum+(plan.counts[kind]||0),0);
         if(count)list.append(node('li',label+' · '+count));
       }
       preview.append(list);ackLabel.hidden=false;restore.hidden=false;status.textContent='Vista previa lista. Todavía no se reemplazó ningún dato.';
     }catch(e){status.textContent=e.message;}
     finally{busy=false;pick.disabled=false;}
   };
   restore.onclick=async()=>{if(busy||!plan||!ack.checked)return;busy=true;restore.disabled=true;pick.disabled=true;save.disabled=true;try{const result=await localBackup.restore(plan);plan=null;ackLabel.hidden=true;restore.hidden=true;preview.replaceChildren(node('p','Restauración completada: '+result.restored+' registros.'));status.textContent='Datos locales recuperados. Vuelve a Inicio para consultarlos.';}catch(e){plan=null;ackLabel.hidden=true;restore.hidden=true;status.textContent=e.message;}finally{busy=false;pick.disabled=false;save.disabled=false;}};
   root.append(pick,preview,ackLabel,restore,node('p',localBackup.compatibility,'backup-muted'));host.replaceChildren(root);goBack.focus({preventScroll:true});
 }
 return {open,back,restoreOrigin,isRoute,mount};
})();
