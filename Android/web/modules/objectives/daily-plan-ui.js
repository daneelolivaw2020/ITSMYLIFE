'use strict';
window.dailyPlanUI=(()=>{

 const n=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;},icon=name=>lucide.createElement(lucide[name],{'aria-hidden':'true'});
 const button=(label,glyph,action)=>{const control=cutUI.button(label,action,glyph);control.className='';return control;};
 function edit(row,{day,general=false,refresh}={}){
  const form=cutUI.dialog(row.name,{glyph:'Target'});
  form.dataset.objectiveScope=general?'general':'daily';
  let text,next;
  if(general)form.append(viewTemplates.clone('objective-default-hint'));
  else{
   text=cutUI.field(form,'Texto','textarea',row.text);
   next=cutUI.field(form,'Next','textarea',row.nextStep);
  }
  if(row.done)form.append(viewTemplates.clone('objective-done-hint'));
  if(row.challengeId)form.append(viewTemplates.clone('objective-challenge-hint'));
  if(!general&&!row.done){
  const pair=viewTemplates.clone('objective-discovery-actions');
  viewTemplates.hook(pair,'discovery').replaceWith(components.action('Discovery',()=>{
    cutUI.close();challengeScreen.open('discovery',{role:row.role,day},text.value);
  },'Compass','neutral'));
  viewTemplates.hook(pair,'ignition').replaceWith(components.action('Ignition',()=>{
    cutUI.close();challengeScreen.open('ignition',{role:row.role,day},text.value);
  },'Zap','neutral'));
  form.append(pair);
  }
  const read=components.collection(form,[row.reward,...row.additional],{objectives:true,locked:row.done||Boolean(row.challengeId),general});
  cutUI.submit(form,'Aceptar',async()=>{
    if(general){
      await dailyPlan.saveDefaults(row.role,row.rules,read());
      await refresh();
      return;
    }
    const changes={text:text.value,nextStep:next.value};
    if(!row.done&&!row.challengeId){
      const [base,...additional]=read();
      const same=(a,b)=>['categoryId','score','penalty','gem','id'].every(k=>a[k]===b?.[k]);
      if(!same(base,row.reward)||additional.length!==row.additional.length||additional.some((a,i)=>!same(a,row.additional[i])))changes.rewards={base,additional};
    }
    await dailyPlan.write(row.role,day,changes);
  });
  text?.focus();
 }
 function editDefaults(role,rows,refresh){
  const rules=scoreEngine.activeRules(rows,cutData.today(),'objective',role);
  const [reward=scoreEngine.defaultRewards(role,cutData.today(),rows).base,...additional]=rules;
  edit({role,name:dailyPlan.label(role),reward,additional,rules},{general:true,refresh});
 }
 function rewardDisplay(reward){
  const line=viewTemplates.clone('objective-reward'),hook=name=>viewTemplates.hook(line,name);
  hook('positive').textContent=(reward.score>=0?'+':'')+reward.score;
  const negative=hook('negative');if(reward.penalty)negative.textContent='-'+reward.penalty;else negative.remove();
  if(['normal','gold'].includes(reward.gem)){
   const gem=icon('Gem');gem.dataset.rewardGem=reward.gem;gem.setAttribute('aria-label',reward.gem==='gold'?'Gema dorada':'Gema normal');gem.removeAttribute('aria-hidden');hook('gem').replaceWith(gem);
  }else hook('gem').remove();
  return line;
 }
 function help(){helpCenter.contextual('objetivos');}
 function renderRows(host,plan,catalog){
  const list=viewTemplates.clone('objective-list');host.append(list);
  for(const row of plan.rows){
   const li=viewTemplates.clone('objective-row'),hook=name=>viewTemplates.hook(li,name);
   li.dataset.role=row.role;li.dataset.done=String(row.done);li.dataset.state=row.completed===false?'failed':row.done?'done':'pending';
   const cat=catalog.categories.find(c=>c.id===row.categoryId),avatar=hook('avatar');
   if(cat)avatar.src=cat.avatar;else avatar.replaceWith(icon('Target'));
   hook('reward').replaceWith(rewardDisplay(row.reward));
   const editButton=button('Editar plan de '+row.name,null,()=>edit(row,plan));
   editButton.className='plan-edit';editButton.textContent=row.text;editButton.disabled=!row.available;editButton.setAttribute('aria-haspopup','dialog');hook('edit').replaceWith(editButton);
   const next=hook('next');if(row.nextStep)next.textContent=row.nextStep;else next.remove();
   const errors=hook('errors'),extras=hook('extras');
   for(const extra of row.additional||[]){
    const target=catalog.categories.find(c=>c.id===extra.categoryId),item=viewTemplates.clone('objective-extra'),image=viewTemplates.hook(item,'avatar');
    if(target){image.src=target.avatar;image.alt=target.name;}else image.remove();
    viewTemplates.hook(item,'reward').replaceWith(rewardDisplay(extra));extras.append(item);
   }
   const toggle=components.completionButton((row.done?'Marcar fallido ':row.completed===false?'Dejar pendiente ':'Completar ')+row.name,li.dataset.state,async()=>{
    toggle.disabled=true;
    try{await dailyPlan.write(row.role,plan.day,{value:dailyPlan.nextState(row.completed)});}
    catch(e){toggle.disabled=false;const status=viewTemplates.clone('objective-error');status.textContent=e.message;errors.before(status);}
   },{disabled:!row.available});
   hook('toggle').replaceWith(toggle);list.append(li);
  }
 }
 async function editLinked(role,day){
  const plan=await scoreEngine.plan(day),row=plan.rows.find(r=>r.role===role);
  if(row)edit(row,plan);
 }
 return {renderRows,help,editDefaults,editLinked};
})();
