'use strict';
window.donnaPartitions=(()=>{
 const chunkSize=40000;
 async function digest(text){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),v=>v.toString(16).padStart(2,'0')).join('');
 }
 function sections(data){
  const {categories,configuration,days,due,future,receivedMessageIds,challengeExchange,donnaFeedback,campaignData,...head}=data;
  const {modalities,...exchange}=challengeExchange||{};
  const parts={configuration:{...configuration,modalities},control:{due,future,receivedMessageIds,challengeExchange:exchange,...(donnaFeedback?{donnaFeedback}:{})}};
  if(campaignData)parts.campaignData=campaignData;
  for(const c of categories)(parts['strategic-'+c.realm]??=[]).push({categoryId:c.id,tasks:c.strategicTasks});
  for(const day of days){
   const slot=(Date.parse(day.day)/86400000%14+14)%14;
   parts['day-'+String(slot).padStart(2,'0')]=day;
  }
  return {head:{...head,partitionVersion:2,categories:categories.map(({strategicTasks,...c})=>c),
   days:days.map(({day,status,recorded,global,normalGems,goldenGems})=>({day,status,recorded,global,normalGems,goldenGems}))},parts};
 }
 async function prepare(data){
  const {head,parts}=sections(data),payload={};
  for(const [key,value] of Object.entries(parts)){
   const raw=JSON.stringify(value),fragments=[];
   for(let start=0;start<raw.length;){
    let end=Math.min(start+chunkSize,raw.length);
    if(end<raw.length&&/[\uD800-\uDBFF]/.test(raw[end-1]))end--;
    const json=raw.slice(start,end);
    fragments.push({key:key+'-'+fragments.length,digest:await digest(json),json});start=end;
   }
   payload[key]=fragments;
  }
  return {...head,partPayloads:payload};
 }
 return {prepare,digest};
})();
