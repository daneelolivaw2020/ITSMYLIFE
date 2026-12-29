'use strict';
window.gemUI={
  icon(type){return lucide.createElement(lucide.Gem,{'class':'six-gem-'+type,'aria-hidden':'true',focusable:'false'});},
  lanes(cell={normal:[],gold:[]},future=false){
    const group=viewTemplates.clone('ui-gem-lanes');group.dataset.future=String(future);
    for(const type of ['normal','gold']){
      const lane=viewTemplates.clone('ui-gem-lane'),count=type==='normal'?Number(Boolean(cell.normal.length)):cell.gold.length;lane.dataset.gemType=type;lane.dataset.count=count;
      if(count){lane.append(this.icon(type));if(count>1)lane.append(String(count));}
      else if(!future)lane.append(lucide.createElement(lucide.Diamond,{'class':'six-gem-empty','aria-hidden':'true'}));
      else lane.textContent='·';
      group.append(lane);
    }
    return group;
  },
  describe(cell,future){return future?'Día futuro':Number(Boolean(cell.normal.length))+' normales, '+cell.gold.length+' doradas';}
};
