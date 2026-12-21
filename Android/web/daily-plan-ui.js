'use strict';
window.dailyPlanUI=(()=>{

 const n=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;},icon=name=>lucide.createElement(lucide[name],{'aria-hidden':'true'});
 const button=(label,glyph,action)=>{const b=n('button','');b.type='button';b.setAttribute('aria-label',label);b.append(glyph?icon(glyph):document.createTextNode(label));b.onclick=action;return b;};
 function edit(row,{day,general=false,refresh}={}){
  const form=cutUI.dialog(row.name,{glyph:'Target'});
  form.dataset.objectiveScope=general?'general':'daily';
  let text,next;
  if(general)form.append(n('p','plan-config-hint','Recompensas predeterminadas. Las excepciones guardadas por fecha y las jornadas cerradas conservan sus valores.'));
  else{
   text=cutUI.field(form,'Texto','textarea',row.text);
   next=cutUI.field(form,'Next','textarea',row.nextStep);
  }
  if(row.done)form.append(n('p','plan-config-hint','Desmarca para cambiar las recompensas.'));
  if(row.challengeId)form.append(n('p','plan-config-hint','Recompensas del Challenge vinculado.'));
  if(!general&&!row.done)form.append(components.action('Discovery',()=>{
    cutUI.close();challengeScreen.open('discovery',{role:row.role,day},text.value);
  },'Compass'),components.action('Ignition',()=>{
    cutUI.close();challengeScreen.open('ignition',{role:row.role,day},text.value);
  },'Zap'));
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
 function rewardDisplay(parent,reward){const line=n('small','plan-reward');line.append(n('span','plan-positive',(reward.score>=0?'+':'')+reward.score));if(reward.penalty)line.append(n('span','plan-negative','−'+reward.penalty));if(['normal','gold'].includes(reward.gem)){const gem=icon('Gem');gem.dataset.rewardGem=reward.gem;gem.setAttribute('aria-label',reward.gem==='gold'?'Gema dorada':'Gema normal');gem.removeAttribute('aria-hidden');line.append(gem);}parent.append(line);}
 function help(){helpCenter.contextual('objetivos');}
 function renderRows(host,plan,catalog){
  const list=n('ul','daily-plan-rows');host.append(list);for(const row of plan.rows){const li=n('li','daily-plan-row');li.dataset.role=row.role;li.dataset.done=String(row.done);const cat=catalog.categories.find(c=>c.id===row.categoryId),avatar=n('div','plan-avatar');if(cat){const image=n('img','');image.src=cat.avatar;image.alt='';avatar.append(image);}else avatar.append(icon('Target'));const content=n('div','plan-content'),editButton=button('Editar plan de '+row.name,null,()=>edit(row,plan));editButton.className='plan-edit';editButton.textContent=row.text;editButton.disabled=!row.available;content.append(editButton);if(row.nextStep)content.append(n('p','plan-next',row.nextStep));rewardDisplay(avatar,row.reward);const extras=n('span','plan-extras');for(const extra of row.additional||[]){const target=catalog.categories.find(c=>c.id===extra.categoryId);const item=n('span','');if(target){const image=n('img','');image.src=target.avatar;image.alt=target.name;item.append(image);}const image=item.querySelector('img');rewardDisplay(item,extra);if(image)item.append(image);extras.append(item);}const toggle=button((row.done?'Desmarcar ':'Completar ')+row.name,row.done?'CircleCheck':'Circle',async()=>{toggle.disabled=true;try{await dailyPlan.write(row.role,plan.day,{value:!row.done});}catch(e){toggle.disabled=false;content.append(n('p','plan-status',e.message));}});toggle.className='plan-complete';toggle.disabled=!row.available;toggle.setAttribute('aria-pressed',String(row.done));editButton.setAttribute('aria-haspopup','dialog');li.append(avatar,content,extras,toggle);list.append(li);}
 }
 async function editLinked(role,day){
  const plan=await scoreEngine.plan(day),row=plan.rows.find(r=>r.role===role);
  if(row)edit(row,plan);
 }
 return {renderRows,help,editDefaults,editLinked};
})();
