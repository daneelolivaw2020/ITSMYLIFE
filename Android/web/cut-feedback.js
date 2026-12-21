'use strict';
window.cutFeedback=(()=>{
  const {n,button}=cutUI;
  const audioNames=['positive','negative','undo','normal_gem','gem_lost','gem_recovered','golden_gem','multiple_achievement','character_evolution'];
  const sounds=new Map();
  let context,playing,overlay,timer,restore,loading=false,notice,noticeTimer,settingsOrigin='#/',soundRequest=0;
  const settings=()=>{try{return {...{enabled:true,volume:50},...JSON.parse(localStorage.getItem('cut-sound'))};}catch{return {enabled:true,volume:50};}};
  function unlock(){
    if(!window.AudioContext)return;
    context||=new AudioContext();
    if(settings().enabled&&context.state==='suspended')context.resume().catch(()=>{});
    if(loading)return;
    loading=true;
    for(const name of audioNames)sounds.set(name,fetch('ITSMYLIFE_AETHER_'+name+'.wav').then(r=>{
      if(!r.ok)throw Error();return r.arrayBuffer();
    }).then(bytes=>context.decodeAudioData(bytes)).catch(()=>null));
  }
  async function play(name){
    const request=++soundRequest;
    const sound=await sounds.get(name);
    if(request!==soundRequest)return;
    const {enabled,volume}=settings();
    if(document.hidden||!enabled||!volume||!sound||context?.state!=='running'||window.AppSound?.allowed()===false)return;
    if(playing){try{playing.stop();}catch{}}
    const audio=context.createBufferSource(),level=context.createGain();audio.buffer=sound;level.gain.value=volume/100;
    audio.connect(level).connect(context.destination);audio.start();playing=audio;
    audio.onended=()=>{if(playing===audio)playing=null;};
  }
  function close(){
    if(!overlay)return false;
    clearTimeout(timer);const old=overlay;overlay=null;
    old.close();old.remove();
    if(restore?.isConnected)restore.focus({preventScroll:true});restore=null;
    return true;
  }
  function gemArt(type,lost){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 160 160');svg.setAttribute('aria-hidden','true');svg.dataset.gem=type;
    const add=(tag,attrs)=>{
      const node=document.createElementNS(svg.namespaceURI,tag);
      for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
      svg.append(node);return node;
    };
    for(const r of [65,76])add('circle',{cx:80,cy:80,r,fill:'none',stroke:'currentColor',opacity:'.22'});
    for(let index=0;index<12;index++){
      const angle=index*Math.PI/6,x=Math.cos(angle),y=Math.sin(angle);
      add('line',{x1:80+x*63,y1:80+y*63,x2:80+x*57,y2:80+y*57,stroke:'currentColor',opacity:lost?'.35':'.8'});
    }
    const pieces=lost?['74,29 79,65 68,77 40,74','84,27 120,74 91,78 82,65','41,84 68,86 76,97 72,132','92,87 119,84 85,132 83,97']:
      ['80,28 36,80 80,80','80,28 124,80 80,80','36,80 80,135 80,80','124,80 80,135 80,80','80,57 99,80 80,103 61,80'];
    const tones=lost?[.56,.8,.38,.6]:[.65,.9,.4,.7,.95];
    pieces.forEach((points,i)=>add('polygon',{points,fill:'currentColor','fill-opacity':tones[i],stroke:'currentColor','stroke-width':'.8'}));
    return svg;
  }
  function takeover(items,points=[]){
    close();clearNotice();
    const dialog=n('dialog','cut-takeover'),gold=items.some(i=>i.type==='gold'),lost=items.some(i=>i.type==='lost');
    const level=items.every(i=>i.type==='level');
    dialog.setAttribute('aria-label',level?'Nivel alcanzado':'Cambios de gemas');dialog.dataset.tone=level?'level':gold?'gold':lost?'lost':'win';
    const title=level?'LEVEL UP':items.length>1?'GEM CHANGES':gold?'GOLDEN GEM':lost?'GEM LOST':items.every(i=>i.type==='recovered')?'GEM RECOVERED':'GEM ACQUIRED';
    const header=n('div','cut-feedback-head');header.append(cutUI.icon(level?'TrendingUp':'Gem'),n('h2','',title),button('Cerrar',()=>close(),'X'));dialog.append(header);
    const cards=n('div','cut-gem-cards');
    if(level){
      const stamp=items[0].stamp,cat=scoreEngine.catalog().categories.find(c=>c.id===stamp.categoryId);
      const pick=scoreEngine.catalog().categories.find(c=>c.id===stamp.celebration?.imageId);
      const avatar=n('img','dev-celebration-avatar');avatar.alt='';avatar.src=pick?.originalAvatar||pick?.avatar||cat?.avatar||'';
      if(avatar.src)cards.append(avatar);
      else cards.append(cutUI.icon('TrendingUp'));
      cards.append(n('strong','',cat?.character||stamp.categoryId),n('strong','',stamp.name||'Nivel '+stamp.level),
        n('p','','Nivel '+(stamp.previousLevel??stamp.level-1)+' → '+stamp.level));
      if(stamp.description)cards.append(n('p','',stamp.description));
      if(stamp.celebration?.message)cards.append(n('p','',stamp.celebration.message));
      for(const result of stamp.results||[])cards.append(n('p','',result.label||characterEvolution.units[result.kind]+' '+result.current+'/'+result.value));
      cards.append(button('Continue',()=>close()));
      if(stamp.celebration?.animation)dialog.dataset.animate='true';
    }else if(items.length===1){
      const item=items[0],cat=scoreEngine.catalog().categories.find(category=>category.id===item.categoryId);
      dialog.classList.add('ui-gem-takeover');
      if(cat?.avatar){const avatar=n('img','cut-gem-portrait');avatar.src=cat.avatar;avatar.alt='';cards.append(avatar);}
      cards.append(gemArt(item.gem,item.type==='lost'),n('strong','ui-takeover-category',cat?Number(cat.id)+'. '+cat.name:item.categoryId),
        n('strong','ui-takeover-change',scoreUI.formatBalance(item.count)+' '+(item.count===1||item.count===-1?'GEM':'GEMS')),
        n('span','ui-takeover-balance','Balance · '+scoreUI.formatBalance(item.balance)+(item.delta?' · '+scoreUI.formatBalance(item.delta)+' puntos':'')));
    }else if(items.length>1)dialog.classList.add('ui-gem-group');
    const ordered=[...items.filter(item=>item.count>0),...items.filter(item=>item.count<0)];
    let previous;
    for(const item of items.length===1||level?[]:ordered){
      if(previous!==Math.sign(item.count)){previous=Math.sign(item.count);cards.append(n('h3','cut-gem-group-label',previous>0?'Gemas ganadas':'Gemas perdidas'));}
      const cat=scoreEngine.catalog().categories.find(c=>c.id===item.categoryId);
      const realm=scoreEngine.catalog().realms.find(r=>r.id===cat?.realm);
      const card=n('div','cut-gem-card');card.dataset.type=item.type;card.style.setProperty('--cut-realm',realm?.color||'#1E90FF');
      const art=n('div','cut-gem-art');
      if(cat?.avatar){const image=n('img');image.src=cat.avatar;image.alt='';art.append(image);}
      const marker=n('span','cut-feedback-glyph');marker.append(item.type==='level'?cutUI.icon('TrendingUp'):gemUI.icon(item.gem));
      const detail=n('div','cut-feedback-copy');
      detail.append(n('strong','',cat?.name||item.categoryId),n('small','',cat?.character||''));
      const change=scoreUI.formatBalance(item.count)+' '+(item.gem==='gold'?'dorada':'normal')+(item.type==='recovered'?' · Recuperada':'');
      const outcome=n('div','cut-feedback-outcome');outcome.append(marker,n('strong','',change));
      outcome.append(n('small','','Neto '+scoreUI.formatBalance(item.balance)+(item.delta?' · '+scoreUI.formatBalance(item.delta)+' puntos':'')));
      card.append(art,detail,outcome);
      cards.append(card);
    }
    const shown=new Set(items.map(item=>item.categoryId)),other=points.filter(item=>!shown.has(item.categoryId));
    if(other.length){const movements=n('p','cut-gem-points',other.map(pointLabel).join(' · '));cards.append(movements);}
    dialog.append(cards);
    dialog.onclick=e=>{if(!level||e.target===dialog)close();};
    dialog.oncancel=e=>{e.preventDefault();close();};
    restore=document.activeElement;
    document.body.append(dialog);dialog.showModal();overlay=dialog;
    if(!level)play(gold?'golden_gem':lost?'gem_lost':items.reduce((n,item)=>n+item.count,0)>1?'multiple_achievement':items[0].type==='recovered'?'gem_recovered':'normal_gem');
    if(level){
      if(items[0].stamp.celebration?.sound)play('character_evolution');
    }else timer=setTimeout(close,items.length>1?Math.min(6500,2500+items.length*400):gold?2500:1800);
  }
  const losses=new Set(),conquests=new Set();
  function evolution(stamp){
    if(document.hidden||!stamp||conquests.has(stamp.key))return;
    conquests.add(stamp.key);takeover([{type:'level',categoryId:stamp.categoryId,level:stamp.level,stamp}]);
  }
  function change(before,after,options={}){
    const home=document.querySelector('.home-rows')?.dataset.day===after.day;
    if(document.hidden||(!home&&!document.querySelector('.challenge-detail')&&!(options.categoryFeedback&&document.querySelector('.category-screen'))))return;
    const items=[],points=[];
    for(const [categoryId,newValue] of Object.entries(after.categories)){
      const previous=before.categories[categoryId],key=after.day+':'+categoryId;
      const delta=dailyEngine.add(newValue.net,-previous.net),detail={categoryId,delta,balance:newValue.net};
      if(delta)points.push(detail);
      if(previous.normal&&!newValue.normal){losses.add(key);items.push({...detail,type:'lost',gem:'normal',count:-1});}
      if(!previous.normal&&newValue.normal)items.push({...detail,type:losses.delete(key)?'recovered':'won',gem:'normal',count:1});
      if(newValue.gold>previous.gold)items.push({...detail,type:'gold',gem:'gold',count:newValue.gold-previous.gold});
      if(newValue.gold<previous.gold)items.push({...detail,type:'lost',gem:'gold',count:newValue.gold-previous.gold});
    }
    if(items.length){takeover(items,points);return;}
    if(points.length){
      clearNotice();notice=n('aside','cut-point-feedback');notice.setAttribute('role','status');
      for(const item of points)notice.append(n('span','',pointLabel(item)));
      document.body.append(notice);notice.onclick=clearNotice;noticeTimer=setTimeout(clearNotice,1800);
    }
    if(options.undo)play('undo');
    else if(after.resistance>before.resistance||options.enemy||options.negative)play('negative');
    else if(after.momentum>before.momentum||options.positive)play('positive');
  }
  function pointLabel(item){
    const category=scoreEngine.catalog().categories.find(row=>row.id===item.categoryId);
    return (category?.name||item.categoryId)+' '+scoreUI.formatBalance(item.delta);
  }
  function clearNotice(){clearTimeout(noticeTimer);notice?.remove();notice=null;}
  const isSettings=()=>location.hash==='#/settings';
  function openSettings(){if(!isSettings()){settingsOrigin=location.hash||'#/';location.hash='/settings';}}
  function backSettings(){if(!isSettings())return false;location.hash=settingsOrigin;return true;}
  function mountSettings(host){
    const root=n('section','ui-page'),form=n('form','ui-page-body ui-settings-panel'),prefs=settings();
    root.append(components.pageHeader('Settings','Settings',backSettings),form);host.replaceChildren(root);
    form.append(components.sectionTitle('Sonido','Volume2'));
    const enabled=cutUI.field(form,'Sound Effects','checkbox',prefs.enabled),level=cutUI.field(form,'Volumen','range',prefs.volume);
    enabled.parentElement.classList.add('display-toggle');enabled.setAttribute('role','switch');
    level.parentElement.classList.add('display-toggle','ui-settings-volume');
    const amount=n('output','',prefs.volume+'%');level.parentElement.append(amount);level.min=0;level.max=100;
    level.oninput=()=>{amount.value=level.value+'%';};
    const save=components.action('Guardar',null,'Check','primary');save.type='submit';
    const status=n('p','ui-muted-text');status.setAttribute('role','status');
    const toolbar=n('div','ui-toolbar');toolbar.append(save,status);form.append(toolbar);
    form.onsubmit=event=>{
      event.preventDefault();
      localStorage.setItem('cut-sound',JSON.stringify({enabled:enabled.checked,volume:level.valueAsNumber}));
      if(!enabled.checked||!level.valueAsNumber)stopAudio();
      status.textContent='Preferencias guardadas.';
    };
    form.append(components.navRow('Conexión de Donna','MessageCircle',()=>donna.settings()),
      components.navRow('Respaldo local','HardDriveDownload',()=>backupScreen.open()));
  }
  let closure;
  async function summarizeClosure(){
    const now=cutData.today(),marker='cut-closure-summary',stored=localStorage.getItem(marker);
    const shell=document.querySelector('.home-rows');
    if(!shell||shell.dataset.day!==now)return;
    const day=cutData.shift(now,-1);
    if(stored!==now){
      const rows=await cutData.store.readAll();
      if(!shell.isConnected||shell.dataset.day!==cutData.today())return;
      localStorage.setItem(marker,now);
      closure=null;
      if(stored&&stored<=day&&rows.some(row=>row.day===day&&row.kind!=='cutMeta')){
        const open=scoreEngine.calculate(scoreHistory.forDay(rows,day),day,day);
        const closed=scoreEngine.resultFor(rows,day,now);
        if(['momentum','resistance','normalGems','goldenGems'].some(k=>open[k]!==closed[k]))closure=closed;
      }
    }
    if(!closure||closure.day!==day||shell.nextElementSibling?.classList.contains('cut-closure-note'))return;
    const strip=n('aside','cut-closure-note');strip.setAttribute('role','status');
    strip.append(button('Cierre '+day+' · Momentum '+closure.momentum+' − Resistance '+closure.resistance+' = '+scoreUI.formatBalance(closure.dailyScore),
      ()=>scoreInsights.show(day)),button('Cerrar resumen',()=>{closure=null;strip.remove();},'X'));
    shell.after(strip);
  }
  document.addEventListener('pointerdown',unlock,{passive:true});
  document.addEventListener('keydown',unlock);
  function stopAudio(){++soundRequest;try{playing?.stop();}catch{}}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){close();clearNotice();stopAudio();}});
  window.addEventListener('hashchange',()=>{close();clearNotice();stopAudio();});
  return {change,evolution,openSettings,backSettings,isSettings,mountSettings,close,settings,summarizeClosure};
})();
