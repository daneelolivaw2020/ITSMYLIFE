import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const web=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../web');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const relative=file=>path.relative(web,file).split(path.sep).join('/');
const sourceFiles=walk(web).filter(file=>file.endsWith('.css'));
const htmlFiles=walk(web).filter(file=>file.endsWith('.html')&&!relative(file).startsWith('laboratory/'));
const clean=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').trim();

// Scan only delimiters outside strings, comments, escaped characters and functions.
function delimiters(source,start,end,targets){
  const out=[];let quote='',paren=0,bracket=0,brace=0;
  for(let i=start;i<end;i++){
    const c=source[i],next=source[i+1];
    if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}
    if(c==='/'&&next==='*'){const close=source.indexOf('*/',i+2);if(close<0)throw Error('Comentario CSS incompleto');i=close+1;continue;}
    if(c==='\\'){i++;continue;}
    if(c==='"'||c==="'"){quote=c;continue;}
    if(c==='('){paren++;continue;}if(c===')'){paren--;continue;}
    if(c==='['){bracket++;continue;}if(c===']'){bracket--;continue;}
    if(paren||bracket)continue;
    if(c==='{'){if(!brace&&targets.includes(c))out.push(i);brace++;continue;}
    if(c==='}'){brace--;if(!brace&&targets.includes(c))out.push(i);continue;}
    if(!brace&&targets.includes(c))out.push(i);
  }
  return out;
}

// Conditional blocks, keyframes, @layers and nested rules are not edited automatically.
function ruleBlocks(source){
  const boundaries=delimiters(source,0,source.length,'{};');
  const rules=[];let start=0,open=null;
  for(const i of boundaries){
    if(source[i]==='{'&&open===null){open=i;continue;}
    if(source[i]==='}'&&open!==null){
      const raw=source.slice(start,open),selector=clean(raw);
      if(selector&&!selector.startsWith('@')){
        const first=raw.lastIndexOf(selector);
        if(first>=0&&delimiters(source,open+1,i,'{}').length===0)rules.push({selector,start:start+first,open,close:i});
      }
      open=null;start=i+1;
    }else if(source[i]===';'&&open===null)start=i+1;
  }
  return rules;
}
function declarations(source,rule){
  const result=[];let start=rule.open+1;
  for(const i of [...delimiters(source,start,rule.close,';'),rule.close]){
    const raw=source.slice(start,i),end=i===rule.close?i:i+1;
    const match=raw.match(/^\s*([\w-]+)\s*:\s*([\s\S]+?)\s*$/);
    if(match&&!raw.includes('/*')){
      const name=match[1],important=/!important\s*$/i.test(match[2]);
      const value=match[2].replace(/\s*!important\s*$/i,'').trim();
      if(value)result.push({name,value,important,start,end,rule});
    }
    start=end;
  }
  return result;
}
export function inspectCSS(source){
  const rules=ruleBlocks(source),groups=new Map(),duplicates=[],overrides=[];
  for(const rule of rules){
    rule.declarations=declarations(source,rule);
    for(const decl of rule.declarations){
      // Keep custom properties and possible vendor-specific/fallback declarations untouched.
      if(decl.name.startsWith('-'))continue;
      const key=JSON.stringify([rule.selector,decl.name,decl.important]);
      const prior=groups.get(key);
      if(prior){
        const item={earlier:prior,later:decl};
        (prior.value===decl.value?duplicates:overrides).push(item);
      }
      groups.set(key,decl);
    }
  }
  return {rules,duplicates,overrides};
}
// A declaration of a selector list is redundant only when every individual
// selector has a later declaration of the same property and importance.
// This is a diagnostic: check fallbacks and target WebView before editing.
function coveredSelectors(source,analysis){
  const seen=new Map(),covered=[];
  const selectors=selector=>{
    let start=0;const parts=[];
    for(const i of [...delimiters(selector,0,selector.length,','),selector.length]){
      parts.push(selector.slice(start,i).trim());start=i+1;
    }
    return parts;
  };
  for(const rule of [...analysis.rules].reverse()){
    const members=selectors(rule.selector);
    for(const earlier of [...rule.declarations].reverse()){
      if(earlier.name.startsWith('-'))continue;
      const keys=members.map(member=>JSON.stringify([member,earlier.name,earlier.important]));
      const matches=keys.map(key=>seen.get(key));
      if(matches.every(Boolean)&&matches.some(later=>later.rule.selector!==rule.selector)){
        covered.push({earlier,later:matches,identical:matches.every(later=>later.value===earlier.value)});
      }
      keys.forEach(key=>seen.set(key,earlier));
    }
  }
  return covered;
}
function remove(source,analysis,selected){
  const removals=new Set(selected.map(x=>x.earlier));
  const edits=[];
  for(const rule of analysis.rules){
    const removed=rule.declarations.filter(d=>removals.has(d));
    if(!removed.length)continue;
    // An empty rule can be removed too, but leave preceding explanatory comments intact.
    const remaining=rule.declarations.filter(d=>!removals.has(d));
    const body=source.slice(rule.open+1,rule.close);
    let rest=body;
    for(const d of [...removed].sort((a,b)=>b.start-a.start))rest=rest.slice(0,d.start-rule.open-1)+rest.slice(d.end-rule.open-1);
    if(!remaining.length&&!rest.trim())edits.push({start:rule.start,end:rule.close+1});
    else edits.push(...removed.map(d=>({start:d.start,end:d.end})));
  }
  for(const e of edits.sort((a,b)=>b.start-a.start))source=source.slice(0,e.start)+source.slice(e.end);
  return source;
}

const rows=[];
let groupedCount=0;
for(const file of sourceFiles){
  const old=fs.readFileSync(file,'utf8'),analysis=inspectCSS(old);
  if(process.argv.includes('--fix-identical')){
    const next=remove(old,analysis,analysis.duplicates);
    if(next!==old)fs.writeFileSync(file,next);
  }
  const covered=coveredSelectors(old,analysis);groupedCount+=covered.length;
  if(process.argv.includes('--grouped'))for(const {earlier,later,identical} of covered)console.log(relative(file)+': '+earlier.rule.selector+' { '+earlier.name+': '+earlier.value+' } -> '+[...new Set(later.map(x=>x.value))].join(' / ')+(identical?' [same]':''));
  rows.push({file:relative(file),rules:analysis.rules.length,identical:analysis.duplicates.length,overrides:analysis.overrides.length});
  if(process.argv.includes('--details')&&analysis.overrides.length){
    for(const {earlier,later} of analysis.overrides)console.log(relative(file)+': '+later.rule.selector+' { '+later.name+': '+earlier.value+' -> '+later.value+' }');
  }
}
const templates=htmlFiles.map(file=>{const s=fs.readFileSync(file,'utf8');return {file:relative(file),legacy:(s.match(/data-view="/g)||[]).length,slots:(s.match(/data-place="/g)||[]).length,layouts:(s.match(/<template\s+id=("[^"]+"|'[^']+')[^>]*>/g)||[]).filter(t=>!t.includes('data-view-template')).length};});
console.table(rows.filter(x=>x.identical||x.overrides).sort((a,b)=>b.overrides-a.overrides));
console.log('CSS: '+sourceFiles.length+' hojas; '+rows.reduce((a,x)=>a+x.rules,0)+' reglas simples; '+rows.reduce((a,x)=>a+x.identical,0)+' declaraciones idénticas; '+rows.reduce((a,x)=>a+x.overrides,0)+' cambios de valor con el mismo selector.');
console.log('CSS: '+groupedCount+' declaraciones cubiertas por listas de selectores posteriores (revisar con --grouped).');
console.log('HTML: '+templates.length+' archivos; '+templates.reduce((a,x)=>a+x.legacy,0)+' data-view; '+templates.reduce((a,x)=>a+x.slots,0)+' data-place; '+templates.reduce((a,x)=>a+x.layouts,0)+' plantillas completas.');
if(process.argv.includes('--details'))console.table(templates.filter(x=>x.legacy).sort((a,b)=>b.legacy-a.legacy));
