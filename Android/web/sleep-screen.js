'use strict';
window.sleepScreen=(()=>{
  const {n,button,icon,dialog,field,submit,heading,run}=cutUI;
  const {store,today}=cutData,data=sleepData;
  const ranges=[7,14,30,90];
  const format=new Intl.NumberFormat('es-MX',{maximumFractionDigits:1});
  const shortDay=day=>day.slice(8)+'/'+day.slice(5,7);
  let origin=null,range=14,pending=null,anchor=null,initialView='summary';
  const isRoute=()=>location.hash==='#/sleep-log';
  function open(day,view='summary'){if(isRoute())return;origin=location.hash||'#/';anchor=cutData.validDay(day)?day:null;initialView=view;location.hash='/sleep-log';}
  function back(){if(!isRoute())return false;location.hash=origin||'/';return true;}
  const unit=(value,suffix='')=>Number.isFinite(value)?format.format(value)+suffix:'Sin registro';
  const byKey=key=>data.fields.find(r=>r[0]===key)?.[1].replace(' (porcentaje)','')||({steps:'Pasos',stress:'Estrés'}[key]??key);
  const display=(key,value)=>key==='minutes'?data.duration(value):['bed','wake'].includes(key)?value??'Sin registro':
    unit(value,['deep','light','rem'].includes(key)?'%':'');
  function detail(row){
    const panel=dialog('Sueño · '+row.day,{glyph:'Moon'});
    const list=n('dl','sleep-detail');
    for(const [key,label] of data.fields)list.append(n('dt','',label),n('dd','',key==='day'?row.day:display(key,row[key])));
    panel.append(list);
  }
  function read(){
    if(!window.SleepSheet?.read)throw Error('Sincronización disponible en Android.');
    if(pending)throw Error('Ya se está sincronizando.');
    return new Promise((resolve,reject)=>{
      const ticket=crypto.randomUUID();
      const timer=setTimeout(()=>{
        if(pending?.ticket===ticket)pending=null;
        reject(Error('La hoja tardó en responder. Se conservó el registro local.'));
      },40000);
      pending={ticket,resolve,reject,timer};
      try{SleepSheet.read(ticket);}
      catch(error){clearTimeout(timer);pending=null;reject(error);}
    });
  }
  async function syncData(){return data.apply(await read());}
  function complete(ticket,csv,error){
    if(pending?.ticket!==ticket)return;
    const {resolve,reject,timer}=pending;pending=null;clearTimeout(timer);
    if(error)reject(Error(error));else resolve(csv);
  }
  function chart(host,rows,keys,title,{max=0,goal=null,formatGoal=data.duration,show=detail,labels={},mode='bars'}={}){
    const section=n('section','sleep-chart');
    section.append(n('h3','',title));
    const scroll=n('div','sleep-chart-scroll'),grid=n('div','sleep-chart-grid');
    grid.style.setProperty('--days',rows.length);
    const top=Math.max(1,max,goal||0,...rows.map(row=>mode==='range'?Math.max(0,...keys.map(key=>row[key]??0)):keys.reduce((sum,key)=>sum+(row[key]??0),0)));
    if(max)section.append(n('small','sleep-chart-scale','Escala · 0–'+unit(top)));
    if(goal!==null){
      const goalLine=n('span','sleep-goal-line');
      goalLine.style.bottom=100*goal/top+'%';goalLine.title='Meta · '+formatGoal(goal);
      const plot=n('div','sleep-plot');
      plot.append(goalLine);grid.append(plot);
      section.append(n('small','','Meta · '+formatGoal(goal)));
    }
    rows.forEach((row,index)=>{
      const values=keys.filter(key=>Number.isFinite(row[key]));
      const label=row.day+' · '+keys.map(key=>(labels[key]||byKey(key))+': '+display(key,row[key])).join(' · ');
      const day=button(label,()=>show(row));
      day.className='sleep-chart-day';day.title=label;
      day.replaceChildren();
      const bar=n('span','sleep-chart-bar');
      if(!values.length)bar.classList.add('sleep-chart-missing');
      if(mode==='range'){
        bar.classList.add('sleep-range');
        if(Number.isFinite(row.min)&&Number.isFinite(row.max)){
          const band=n('span','sleep-range-band');band.style.bottom=100*row.min/top+'%';band.style.height=100*(row.max-row.min)/top+'%';bar.append(band);
        }
        for(const key of values){const dot=n('span','sleep-range-dot');dot.style.bottom=100*row[key]/top+'%';bar.append(dot);}
      }else for(const key of values){
        const piece=n('span','sleep-chart-piece');piece.dataset.metric=key;
        piece.style.height=100*row[key]/top+'%';bar.append(piece);
      }
      const tick=n('span','sleep-chart-date',rows.length<=7||index===0||index%7===0&&index<rows.length-2||index===rows.length-1?shortDay(row.day):'');
      day.append(bar,tick);grid.append(day);
    });
    scroll.append(grid);section.append(scroll);
    if(keys.length>1)section.append(n('p','sleep-legend',mode==='range'?'Mínimo, máximo y valor principal cuando están registrados.':keys.map(key=>labels[key]||byKey(key)).join(' · ')+'. Los valores ausentes dejan huecos.'));
    host.append(section);
  }
  function comparisons(host,rows,day){
    const recent=data.days(rows,7,day),previous=data.days(rows,7,cutData.shift(day,-7));
    const values=['minutes','score','awakenings'].map(key=>[byKey(key),...[recent,previous].map(span=>{
      const metric=data.mean(span,key),cell=n('span','sleep-table-value',display(key,metric.value));
      cell.append(n('small','',metric.count+' noches'));return cell;
    })]);
    host.append(components.dataTable('Comparación de sueño',['Métrica','Últimos 7 días','7 días previos'],values));
  }
  function health(host,rows){
    const latest=data.nights(rows)[0],avg=data.mean(data.days(rows,7),'minutes');
    const section=n('section','sleep-health');
    heading(section,'Sueño',button('Abrir Sleep Log',open,'Moon'));
    section.append(n('p','',latest?'Última noche · '+latest.day+' · '+data.duration(latest.minutes):'Última noche · Sin registro'),
      n('p','','Promedio de 7 días · '+data.duration(avg.value)+(avg.count?' · '+avg.count+' noches':'')));
    host.append(section);
  }
  async function mount(host){
    const {pageHeader,action,segments,dateNavigator,sectionTitle,dataTable}=components;
    const root=n('section','ui-page'),body=n('div','ui-page-body health-content');
    const bar=pageHeader('Sleep Log','Moon',back,[button('Ayuda de Sleep Log',()=>helpCenter.contextual('salud'),'CircleHelp')]);
    const sync=action('Sincronizar sueño',null,'RefreshCw','primary'),status=n('p','ui-muted-text');
    status.setAttribute('role','status');
    const tabs=n('div'),dateHost=n('div');
    let view=initialView,selected=anchor||today(),request=0;
    const toolbar=n('div','ui-toolbar health-filters'),selector=field(toolbar,'Periodo','select',range,ranges.map(days=>[days,days+' días']));
    const goal=action('Meta',async()=>{
      const current=data.meta(await store.readAll()),form=dialog('Meta de sueño',{glyph:'Target'});
      const input=field(form,'Minutos de sueño efectivo','number',current.goal);input.min=1;input.max=1440;input.step=1;
      submit(form,'Guardar',async()=>{await data.setGoal(input.valueAsNumber);await draw();});
    },'Target');
    toolbar.append(sync,goal);root.append(bar,body);
    const results=n('div','sleep-results');body.append(dateHost,toolbar,status,tabs,results);host.replaceChildren(root);
    function setDate(day){selected=day;draw();}
    async function draw(){
      const ticket=++request,rows=await store.readAll();if(!root.isConnected||ticket!==request)return;
      const latest=data.nights(rows).find(row=>row.day<=selected),meta=data.meta(rows),span=data.days(rows,range,selected);
      status.textContent=meta.syncedAt?'Última sincronización · '+new Intl.DateTimeFormat('es-MX',{
        dateStyle:'short',timeStyle:'short',timeZone:'America/Mexico_City'
      }).format(new Date(meta.syncedAt))+' · '+meta.summary.added+' nuevas · '+meta.summary.updated+' actualizadas'+
         (meta.summary.skipped||meta.summary.duplicates?' · '+meta.summary.skipped+' inválidas · '+meta.summary.duplicates+' duplicadas ('+meta.summary.conflicts+' fechas en conflicto)':''):
        'Aún no se ha sincronizado.';
      dateHost.replaceChildren(dateNavigator('Fecha final',selected,today(),setDate));
      tabs.replaceChildren(segments('Vistas de sueño',[['summary','Resumen'],['records','Tabla'],['stats','Estadísticas']],view,id=>{
        if(view!==id){view=id;draw();}
      }));
      results.replaceChildren();
      if(view==='summary'){
      results.append(sectionTitle('Última noche','Moon'));
      if(latest)results.append(components.navRow(data.duration(latest.minutes),'Moon',()=>detail(latest),latest.day+' · Puntuación '+unit(latest.score)));
      else results.append(n('p','ui-reading-copy','Sin registro.'));
      results.append(sectionTitle('Comparación de 7 días','ChartLine'));comparisons(results,rows,selected);
      results.append(sectionTitle('Promedios del periodo','CalendarDays'));
      const average=n('div','ui-reading-copy');
      for(const key of ['minutes','score','awakenings']){
        const metric=data.mean(span,key);
        average.append(n('p','',byKey(key)+' · '+display(key,metric.value)+' · '+metric.count+' noches'));
      }
      results.append(average);return;
      }
      if(view==='stats'){
      results.append(sectionTitle('Tendencias','ChartLine'));
      if(!data.nights(rows).some(row=>row.day>=span[0].day&&row.day<=span.at(-1).day)){
        results.append(n('p','ui-reading-copy','Sin registros en este periodo.'));return;
      }
      chart(results,span,['minutes'],'Sueño efectivo',{goal:meta.goal});
      chart(results,span,['score'],'Puntuación',{max:100});
      chart(results,span,['awakenings'],'Despertares');
      chart(results,span,['continuity'],'Continuidad del sueño profundo');
      chart(results,span,['breathing'],'Calidad de la respiración');
      results.append(sectionTitle('Fases del sueño','Moon'));chart(results,span,['deep','light','rem'],'Fases registradas',{max:100});
      return;
      }
      results.append(sectionTitle('Histórico','CalendarDays'));
      const entries=data.nights(rows).filter(row=>row.day>=span[0].day&&row.day<=span.at(-1).day)
        .map(row=>[action(shortDay(row.day),()=>detail(row),null,'quiet'),data.duration(row.minutes),unit(row.score),unit(row.awakenings)]);
      if(entries.length)results.append(dataTable('Histórico de sueño',['Fecha','Sueño efectivo','Puntuación','Despertares'],entries));
      else results.append(n('p','ui-reading-copy','Sin registro en este periodo.'));
    }
    selector.onchange=()=>{range=Number(selector.value);draw();};
    sync.onclick=run(root,async()=>{
      status.textContent='Leyendo hoja…';
      try{await syncData();await draw();}
      catch(error){await draw();if(root.isConnected)status.textContent+=' · '+error.message;}
    });
    await draw();
  }
  return {isRoute,open,back,mount,health,complete,syncData,chart};
})();
