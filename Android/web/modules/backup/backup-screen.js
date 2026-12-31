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
   const root=viewTemplates.node("backup-screen-mount-root"),header=viewTemplates.node("backup-screen-mount-header"),goBack=viewTemplates.node("backup-screen-mount-go-back");viewTemplates.place(goBack, "backup-screen-mount-go-back-append", "append", lucide.createElement(lucide.ArrowLeft,{'aria-hidden':'true'}));goBack.onclick=()=>appBack();viewTemplates.place(header, "backup-screen-mount-header-append", "append", goBack,viewTemplates.node("backup-screen-mount-h1"));header.firstChild.after(cutUI.icon('HardDriveDownload'));viewTemplates.place(header, "backup-screen-mount-header-append-2", "append", cutUI.button('Ayuda de respaldo',()=>helpCenter.contextual('respaldo'),'CircleHelp'),cutUI.button('Menú',e=>toolsDrawer.open(e.currentTarget),'Menu'));viewTemplates.place(root, "backup-screen-mount-root-append", "append", header);
   viewTemplates.place(root, "backup-screen-mount-root-append-2", "append", viewTemplates.node("backup-screen-mount-p"),viewTemplates.node("backup-screen-mount-backup-muted"));
   const status=viewTemplates.node("backup-screen-mount-status");let busy=false,plan=null;
   const save=viewTemplates.node("backup-screen-mount-save");save.onclick=async()=>{if(busy)return;busy=true;save.disabled=true;status.textContent='Preparando respaldo…';try{const backup=await localBackup.create(catalog.version);const result=await localBackupFiles.save(backup.text);status.textContent=(result||'Archivo guardado')+' · '+backup.records+' registros · SHA-256 verificado al crear.';}catch(e){status.textContent=e.message;}finally{busy=false;save.disabled=false;}};viewTemplates.place(root, "backup-screen-mount-root-append-3", "append", save,status);
   const title=viewTemplates.node("backup-screen-mount-title");viewTemplates.place(title, "backup-screen-mount-title-prepend", "prepend", cutUI.icon('ArchiveRestore'));viewTemplates.place(root, "backup-screen-mount-root-append-4", "append", title,viewTemplates.node("backup-screen-mount-backup-muted-2"));
   const input=viewTemplates.node("backup-screen-mount-input");input.hidden=true;viewTemplates.place(root, "backup-screen-mount-root-append-5", "append", input);
   const pick=viewTemplates.node("backup-screen-mount-pick");const preview=viewTemplates.node("backup-screen-mount-preview"),ackLabel=viewTemplates.node("backup-screen-mount-ack-label"),ack=viewTemplates.node("backup-screen-mount-ack");viewTemplates.place(ackLabel, "backup-screen-mount-ack-label-append", "append", ack,document.createTextNode('Entiendo que restaurar reemplaza los datos locales actuales.'));
   const restore=viewTemplates.node("backup-screen-mount-restore");restore.disabled=true;ack.onchange=()=>{restore.disabled=!ack.checked||!plan||busy;};ackLabel.hidden=true;restore.hidden=true;
   pick.onclick=async()=>{
     if(busy)return;
     busy=true;pick.disabled=true;plan=null;ack.checked=false;ackLabel.hidden=true;restore.hidden=true;restore.disabled=true;preview.replaceChildren();
     status.textContent='Selecciona el archivo…';
     try{
       plan=await localBackup.preview(await localBackupFiles.pick(input),catalog.version);
       viewTemplates.place(preview, "backup-screen-mount-preview-append", "append", viewTemplates.node("backup-screen-mount-callback-p", { text: plan.recordCount+' registros · Integridad SHA-256 comprobada' }));
       const list=viewTemplates.node("backup-screen-mount-callback-list");
       for(const [label,kinds] of recordGroups){
         const count=kinds.reduce((sum,kind)=>sum+(plan.counts[kind]||0),0);
         if(count)viewTemplates.place(list, "backup-screen-mount-callback-list-append", "append", viewTemplates.node("backup-screen-mount-callback-li", { text: label+' · '+count }));
       }
       viewTemplates.place(preview, "backup-screen-mount-preview-append-2", "append", list);ackLabel.hidden=false;restore.hidden=false;status.textContent='Vista previa lista. Todavía no se reemplazó ningún dato.';
     }catch(e){status.textContent=e.message;}
     finally{busy=false;pick.disabled=false;}
   };
   restore.onclick=async()=>{if(busy||!plan||!ack.checked)return;busy=true;restore.disabled=true;pick.disabled=true;save.disabled=true;try{const result=await localBackup.restore(plan);plan=null;ackLabel.hidden=true;restore.hidden=true;viewTemplates.place(preview, "backup-screen-mount-preview-replace-children", "replaceChildren", viewTemplates.node("backup-screen-mount-callback-p-2", { text: 'Restauración completada: '+result.restored+' registros.' }));status.textContent='Datos locales recuperados. Vuelve a Inicio para consultarlos.';}catch(e){plan=null;ackLabel.hidden=true;restore.hidden=true;status.textContent=e.message;}finally{busy=false;pick.disabled=false;save.disabled=false;}};
   viewTemplates.place(root, "backup-screen-mount-root-append-6", "append", pick,preview,ackLabel,restore,viewTemplates.node("backup-screen-mount-backup-muted-3", { text: localBackup.compatibility }));
   const resetPanel=viewTemplates.clone('backup-reset-panel'),hook=name=>viewTemplates.hook(resetPanel,name);
   const prepare=hook('prepare'),confirmation=hook('confirmation'),summary=hook('summary'),word=hook('word'),execute=hook('execute'),cancel=hook('cancel'),resetStatus=hook('status');
   let resetPlan=null;
   const clearReset=()=>{resetPlan=null;word.value='';confirmation.hidden=true;execute.disabled=true;};
   cancel.onclick=()=>{clearReset();resetStatus.textContent='Reinicio cancelado.';};
   word.oninput=()=>{execute.disabled=busy||!resetPlan||word.value.trim()!=='REINICIAR';};
   prepare.onclick=async()=>{
     if(busy)return;
     busy=true;prepare.disabled=true;clearReset();resetStatus.textContent='Preparando vista previa.';
     try{
       resetPlan=await localBackup.previewReset();
       summary.textContent=resetPlan.removed+' registros se eliminarán, '+resetPlan.changed+' se reiniciarán y '+resetPlan.retained+' registros de estructura se conservarán.';
       confirmation.hidden=false;resetStatus.textContent='Todavía no se ha eliminado nada.';
     }catch(error){resetStatus.textContent=error.message;}
     finally{busy=false;prepare.disabled=false;}
   };
   execute.onclick=async()=>{
     if(busy||!resetPlan||word.value.trim()!=='REINICIAR')return;
     busy=true;prepare.disabled=execute.disabled=cancel.disabled=word.disabled=save.disabled=pick.disabled=true;
     try{
       await localBackup.reset(resetPlan);clearReset();plan=null;ack.checked=false;ackLabel.hidden=true;restore.hidden=true;restore.disabled=true;preview.replaceChildren();
       resetStatus.textContent='Datos reiniciados. Vuelve a Inicio y activa las campañas que quieras comenzar.';
     }catch(error){clearReset();resetStatus.textContent=error.message;}
     finally{busy=false;prepare.disabled=cancel.disabled=word.disabled=save.disabled=pick.disabled=false;}
   };
   root.append(resetPanel);
   viewTemplates.place(host, "backup-screen-mount-content-replace-children", "replaceChildren", root);goBack.focus({preventScroll:true});
 }
 return {open,back,restoreOrigin,isRoute,mount};
})();
