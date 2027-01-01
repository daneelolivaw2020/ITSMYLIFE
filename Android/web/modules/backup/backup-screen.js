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
   const {clone,fragment,hook:find}=viewTemplates,root=clone('backup-page'),field=name=>find(root,name);
   const header=components.pageHeader('Respaldo local','HardDriveDownload',()=>appBack(),[cutUI.button('Ayuda de respaldo',()=>helpCenter.contextual('respaldo'),'CircleHelp')]);header.classList.add('backup-header');
   const goBack=header.querySelector('button');goBack.setAttribute('aria-label','Volver a la vista de origen');field('header').replaceWith(header);
   field('restore-icon').replaceWith(cutUI.icon('ArchiveRestore'));field('compatibility').textContent=localBackup.compatibility;
   const status=field('status'),save=field('save'),input=field('input'),pick=field('pick'),preview=field('preview'),ackLabel=field('ack-label'),ack=field('ack'),restore=field('restore');let busy=false,plan=null;
   save.onclick=async()=>{if(busy)return;busy=true;save.disabled=true;status.textContent='Preparando respaldo…';try{const backup=await localBackup.create(catalog.version);const result=await localBackupFiles.save(backup.text);status.textContent=(result||'Archivo guardado')+' · '+backup.records+' registros · SHA-256 verificado al crear.';}catch(e){status.textContent=e.message;}finally{busy=false;save.disabled=false;}};
   ack.onchange=()=>{restore.disabled=!ack.checked||!plan||busy;};
   pick.onclick=async()=>{
     if(busy)return;
     busy=true;pick.disabled=true;plan=null;ack.checked=false;ackLabel.hidden=true;restore.hidden=true;restore.disabled=true;preview.replaceChildren();
     status.textContent='Selecciona el archivo…';
     try{
       plan=await localBackup.preview(await localBackupFiles.pick(input),catalog.version);
       const report=fragment('backup-preview'),list=find(report,'list');find(report,'summary').textContent=plan.recordCount+' registros · Integridad SHA-256 comprobada';
       for(const [label,kinds] of recordGroups){
         const count=kinds.reduce((sum,kind)=>sum+(plan.counts[kind]||0),0);
         if(count){const row=clone('backup-preview-row');row.textContent=label+' · '+count;list.append(row);}
       }
       preview.append(report);ackLabel.hidden=false;restore.hidden=false;status.textContent='Vista previa lista. Todavía no se reemplazó ningún dato.';
     }catch(e){status.textContent=e.message;}
     finally{busy=false;pick.disabled=false;}
   };
   restore.onclick=async()=>{if(busy||!plan||!ack.checked)return;busy=true;restore.disabled=true;pick.disabled=true;save.disabled=true;try{const result=await localBackup.restore(plan);plan=null;ackLabel.hidden=true;restore.hidden=true;const resultNote=clone('backup-result');resultNote.textContent='Restauración completada: '+result.restored+' registros.';preview.replaceChildren(resultNote);status.textContent='Datos locales recuperados. Vuelve a Inicio para consultarlos.';}catch(e){plan=null;ackLabel.hidden=true;restore.hidden=true;status.textContent=e.message;}finally{busy=false;pick.disabled=false;save.disabled=false;}};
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
   field('reset').replaceWith(resetPanel);
   host.replaceChildren(root);goBack.focus({preventScroll:true});
 }
 return {open,back,restoreOrigin,isRoute,mount};
})();
