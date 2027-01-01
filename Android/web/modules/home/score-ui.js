'use strict';
window.scoreUI=(()=>{
 let refreshToken=0;
 const numberFormat=new Intl.NumberFormat('en-US',{maximumFractionDigits:20});
 function formatAmount(value){return value==null?'—':numberFormat.format(value);}
 function formatBalance(value){return value==null?'—':(value>=0?'+':'')+formatAmount(value);}

 function paintBar(bar,balance={momentum:0,pending:0,resistance:0,dailyScore:0}){const values=['momentum','pending','resistance'].map(key=>Number.isFinite(balance[key])?Math.abs(balance[key]):0),total=values.reduce((sum,value)=>sum+value,0);bar.replaceChildren();bar.dataset.zero=String(total===0);bar.setAttribute('aria-label','Consultar scores del día: Momentum '+values[0]+', Pending '+values[1]+', Resistance '+values[2]);bar.title='Momentum '+values[0]+' · Pending '+values[1]+' · Resistance '+values[2];['momentum','pending','resistance'].forEach((key,i)=>{const part=viewTemplates.clone('score-bar-segment'),ratio=total?values[i]/total:0;viewTemplates.hook(part,'value').textContent=formatAmount(values[i]);part.dataset.scoreType=key;part.style.width=(ratio*100)+'%';bar.append(part);});bar.onclick=()=>scoreInsights.show(balance.day||cutData.today());}
 function paintProjection(output,value){
  const label='Score proyectado al cierre con los registros actuales';
  output.hidden=!Number.isFinite(value);output.title=label;
  output.textContent=output.hidden?'':formatBalance(value);
  output.setAttribute('aria-label',label+(output.hidden?'':': '+output.textContent));
 }
 function renderStrip(host,balance){host.querySelector('.score-strip')?.remove();const bar=host.querySelector('.hud-score-bar');if(bar)paintBar(bar,balance);}
 async function refreshHome(){const root=document.querySelector('.home-rows');if(!root?.isConnected||document.body.dataset.today!==cutData.today())return;const token=++refreshToken;try{const model=await scoreEngine.homeModel(new Date(root.dataset.day+'T00:00:00Z'),scoreEngine.catalog());if(token!==refreshToken||!root.isConnected)return;root.querySelector('.hud-total-value').textContent=formatAmount(model.totalScore);root.querySelector('.hud-day-score').textContent=formatBalance(model.dailyScore);paintProjection(root.querySelector('.hud-projected'),model.projected);const categories=new Map(scoreEngine.catalog().categories.map(c=>[c.id,c]));for(const point of root.querySelectorAll('[data-today-slot]'))paintHomeGemPoint(point,categories.get(point.dataset.todaySlot),model);renderStrip(root.parentElement,model.balance);}catch{}}
 async function categoryPanel(host,categoryId,start,end){
  const data=await scoreEngine.categoryHistory(categoryId,start,end);if(!host.isConnected)return;
  const section=viewTemplates.clone('category-score-panel'),body=viewTemplates.hook(section,'rows'),entries=viewTemplates.hook(section,'entries');
  for(const r of data.rows){
   const row=viewTemplates.clone('category-score-row');
   const values={date:r.day,status:r.status==='before-activation'?'Sin vigencia':r.status==='closed'?'Cerrado':'Abierto',momentum:r.momentum,resistance:r.resistance,net:r.net,normal:r.normalGems,gold:r.goldenGems,wins:r.wins.length};
   for(const [key,value] of Object.entries(values))viewTemplates.hook(row,key).textContent=String(value);
   body.append(row);
  }
  const evidence=text=>{const line=viewTemplates.clone('category-score-evidence');line.textContent=text;entries.before(line);};
  for(const row of data.rows){
   for(const origin of row.origins)evidence(row.day+' · '+(origin.description||origin.criterionDescription||origin.sourceId||origin.id)+' · '+(origin.score??origin.type??origin.gem??'')+' · '+(origin.ruleVersion||'Fuente categorizada'));
   for(const win of row.wins)evidence(row.day+' · Win: '+win.text);
  }
  entries.remove();host.append(section);
 }
 return {paintProjection,formatAmount,formatBalance,paintBar,renderStrip,refreshHome,categoryPanel};
})();
