'use strict';
window.dailyPlanUI=(()=>{

 const n=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;},icon=name=>lucide.createElement(lucide[name],{'aria-hidden':'true'});
 const button=(label,glyph,action)=>{const b=viewTemplates.node("daily-plan-ui-button-b");b.setAttribute('aria-label',label);viewTemplates.place(b, "daily-plan-ui-button-b-append", "append", glyph?icon(glyph):document.createTextNode(label));b.onclick=action;return b;};
 function edit(row,{day,general=false,refresh}={}){
  const form=cutUI.dialog(row.name,{glyph:'Target'});
  form.dataset.objectiveScope=general?'general':'daily';
  let text,next;
  if(general)viewTemplates.place(form, "daily-plan-ui-edit-content-append", "append", viewTemplates.node("daily-plan-ui-edit-plan-config-hint"));
  else{
   text=cutUI.field(form,'Texto','textarea',row.text);
   next=cutUI.field(form,'Next','textarea',row.nextStep);
  }
  if(row.done)viewTemplates.place(form, "daily-plan-ui-edit-content-append-2", "append", viewTemplates.node("daily-plan-ui-edit-plan-config-hint-2"));
  if(row.challengeId)viewTemplates.place(form, "daily-plan-ui-edit-content-append-3", "append", viewTemplates.node("daily-plan-ui-edit-plan-config-hint-3"));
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
 function rewardDisplay(parent,reward){const line=viewTemplates.node("daily-plan-ui-reward-display-line");viewTemplates.place(line, "daily-plan-ui-reward-display-line-append", "append", viewTemplates.node("daily-plan-ui-reward-display-plan-positive", { text: (reward.score>=0?'+':'')+reward.score }));if(reward.penalty)viewTemplates.place(line, "daily-plan-ui-reward-display-line-append-2", "append", viewTemplates.node("daily-plan-ui-reward-display-plan-negative", { text: '−'+reward.penalty }));if(['normal','gold'].includes(reward.gem)){const gem=icon('Gem');gem.dataset.rewardGem=reward.gem;gem.setAttribute('aria-label',reward.gem==='gold'?'Gema dorada':'Gema normal');gem.removeAttribute('aria-hidden');viewTemplates.place(line, "daily-plan-ui-reward-display-line-append-3", "append", gem);}viewTemplates.place(parent, "daily-plan-ui-reward-display-content-append", "append", line);}
 function help(){helpCenter.contextual('objetivos');}
 function renderRows(host,plan,catalog){
  const list=viewTemplates.node("daily-plan-ui-render-rows-list");viewTemplates.place(host, "daily-plan-ui-render-rows-content-append", "append", list);for(const row of plan.rows){const li=viewTemplates.node("daily-plan-ui-render-rows-li");li.dataset.role=row.role;li.dataset.done=String(row.done);const cat=catalog.categories.find(c=>c.id===row.categoryId),avatar=viewTemplates.node("daily-plan-ui-render-rows-avatar");if(cat){const image=viewTemplates.node("daily-plan-ui-render-rows-image");image.src=cat.avatar;viewTemplates.place(avatar, "daily-plan-ui-render-rows-avatar-append", "append", image);}else viewTemplates.place(avatar, "daily-plan-ui-render-rows-avatar-append-2", "append", icon('Target'));const content=viewTemplates.node("daily-plan-ui-render-rows-content"),editButton=button('Editar plan de '+row.name,null,()=>edit(row,plan));editButton.className='plan-edit';editButton.textContent=row.text;editButton.disabled=!row.available;viewTemplates.place(content, "daily-plan-ui-render-rows-content-append-2", "append", editButton);if(row.nextStep)viewTemplates.place(content, "daily-plan-ui-render-rows-content-append-3", "append", viewTemplates.node("daily-plan-ui-render-rows-plan-next", { text: row.nextStep }));rewardDisplay(avatar,row.reward);const extras=viewTemplates.node("daily-plan-ui-render-rows-extras");for(const extra of row.additional||[]){const target=catalog.categories.find(c=>c.id===extra.categoryId);const item=viewTemplates.node("daily-plan-ui-render-rows-item");if(target){const image=viewTemplates.node("daily-plan-ui-render-rows-image-2");image.src=target.avatar;image.alt=target.name;viewTemplates.place(item, "daily-plan-ui-render-rows-item-append", "append", image);}const image=item.querySelector('img');rewardDisplay(item,extra);if(image)viewTemplates.place(item, "daily-plan-ui-render-rows-item-append-2", "append", image);viewTemplates.place(extras, "daily-plan-ui-render-rows-extras-append", "append", item);}const toggle=button((row.done?'Desmarcar ':'Completar ')+row.name,row.done?'CircleCheck':'Circle',async()=>{toggle.disabled=true;try{await dailyPlan.write(row.role,plan.day,{value:!row.done});}catch(e){toggle.disabled=false;viewTemplates.place(content, "daily-plan-ui-render-rows-content-append-4", "append", viewTemplates.node("daily-plan-ui-render-rows-callback-plan-status", { text: e.message }));}});toggle.className='plan-complete';toggle.disabled=!row.available;toggle.setAttribute('aria-pressed',String(row.done));editButton.setAttribute('aria-haspopup','dialog');viewTemplates.place(li, "daily-plan-ui-render-rows-li-append", "append", avatar,content,extras,toggle);viewTemplates.place(list, "daily-plan-ui-render-rows-list-append", "append", li);}
 }
 async function editLinked(role,day){
  const plan=await scoreEngine.plan(day),row=plan.rows.find(r=>r.role===role);
  if(row)edit(row,plan);
 }
 return {renderRows,help,editDefaults,editLinked};
})();
