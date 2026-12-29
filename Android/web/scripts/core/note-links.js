'use strict';

window.noteLinks=(()=>{
 function validate(value){
   if(typeof value!=='string')throw new Error('Escribe una URL absoluta http o https con host válido');
   const text=value.trim();
   if(!/^https?:\/\//i.test(text)||/[\s\\\u0000-\u001f\u007f]/.test(text))throw new Error('URL inválida: usa http o https y un host válido');
   let url;try{url=new URL(text);}catch{throw new Error('URL inválida');}
   const host=url.hostname;
   if(!['http:','https:'].includes(url.protocol)||!host||host.length>253||url.username||url.password||(!host.startsWith('[')&&!host.replace(/\.$/,'').split('.').every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))))throw new Error('URL inválida: usa http o https y un host válido, sin credenciales');
   return url.href;
 }
 function read(record){try{return validate(Object.hasOwn(record,'url')?record.url:record.body);}catch{return null;}}
 function href(url){const valid=validate(url);return location.origin==='https://gamify.invalid'?'https://gamify.invalid/open-external?url='+encodeURIComponent(valid):valid;}
 return {validate,read,href};
})();
