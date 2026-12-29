import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const web=path.join(here,'web'), destination=path.join(here,'build','cut03-assets');
fs.mkdirSync(destination,{recursive:true});
const expected=path.join(fs.realpathSync(here),'build','cut03-assets');
if(fs.realpathSync(destination)!==expected)throw Error('Unexpected staging path');
for(const folder of ['scripts','styles','views','core','components','modules','design-system','laboratory']){
 const target=path.join(destination,folder);
 if(fs.existsSync(target)){if(fs.realpathSync(target)!==target)throw Error('Unexpected staging path');fs.rmSync(target,{recursive:true,force:true});}
}
fs.cpSync(web,destination,{recursive:true,filter:src=>path.relative(web,src).split(path.sep)[0]!=='laboratory'});
console.log('Public resources staged');