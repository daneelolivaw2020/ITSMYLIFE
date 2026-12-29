import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
const window={};
vm.runInNewContext(fs.readFileSync(new URL('../web/modules/donna/donna-partitions.js',import.meta.url),'utf8'),{window,crypto:webcrypto,TextEncoder,Date});
const {prepare,digest}=window.donnaPartitions;
const data={schema:'itsmylife.donna.input',mode:'live',enabled:true,today:'2026-12-17',publishedAt:'2026-12-17T12:00:00Z',
 categories:Array.from({length:27},(_,i)=>({id:String(i),realm:String(i%5),strategicTasks:[{id:'task'+i,text:'estratégica'.repeat(360)}]})),
 configuration:{rules:Array.from({length:80},(_,i)=>({id:i,name:'regla'.repeat(100)}))},
 days:Array.from({length:14},(_,i)=>({day:'2026-12-'+String(i+4).padStart(2,'0'),global:{net:i},recorded:true,origins:[{note:'🧭'.repeat(15000)}]})),
 due:[{id:'due'}],future:[{id:'future'}],receivedMessageIds:['a'],challengeExchange:{modalities:{test:['a']},requests:[{id:'pending'}],receivedRequestIds:['b']},donnaFeedback:{version:1,events:Array.from({length:6},(_,i)=>({id:'feedback-'+i,targetBody:'🧭'.repeat(8000),rating:null,comment:'Comentario'})),receivedFeedbackAckIds:['ack']}};
const before=await prepare(data);assert(JSON.stringify(data).length>450000);
const {partPayloads,...head}=before;assert(JSON.stringify(head).length<15000);
const decoded={};for(const [key,parts] of Object.entries(partPayloads)){
 for(const part of parts){assert(part.json.length<=40000);assert.equal(await digest(part.json),part.digest);assert(!/[\uD800-\uDBFF]$/.test(part.json));}
 decoded[key]=JSON.parse(parts.map(p=>p.json).join(''));
}
assert.equal(Object.values(decoded).filter(x=>x.day).length,14);
assert.deepEqual(JSON.parse(JSON.stringify(Object.values(decoded).filter(x=>x.day).sort((a,b)=>a.day.localeCompare(b.day)))),data.days);
assert.deepEqual(decoded.control.receivedMessageIds,data.receivedMessageIds);assert.deepEqual(decoded.control.challengeExchange.requests,data.challengeExchange.requests);
assert.deepEqual(decoded.control.donnaFeedback,data.donnaFeedback);
assert.equal(Object.entries(decoded).filter(([k])=>k.startsWith('strategic-')).flatMap(([,v])=>v).length,27);
assert.deepEqual(decoded.configuration.modalities,data.challengeExchange.modalities);
const reconstructed={...head};delete reconstructed.partitionVersion;
reconstructed.categories=reconstructed.categories.map(c=>({...c,strategicTasks:Object.entries(decoded).filter(([k])=>k.startsWith('strategic-')).flatMap(([,v])=>v).find(x=>x.categoryId===c.id).tasks}));
reconstructed.days=Object.values(decoded).filter(x=>x.day).sort((a,b)=>a.day.localeCompare(b.day));
const {modalities,...configuration}=decoded.configuration;reconstructed.configuration=configuration;
Object.assign(reconstructed,decoded.control);reconstructed.challengeExchange={...reconstructed.challengeExchange,modalities};
assert.deepEqual(JSON.parse(JSON.stringify(reconstructed)),data);
data.days[13].global.net=99;
const after=await prepare(data);
const changed=Object.keys(partPayloads).filter(k=>JSON.stringify(partPayloads[k])!==JSON.stringify(after.partPayloads[k]));assert.equal(changed.length,1);assert(changed[0].startsWith('day-'));
console.log('Donna: 14 días, 27 categorías, Unicode, fragmentación, control y actualización de un solo día correctos.');
