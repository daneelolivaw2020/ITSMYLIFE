import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const destination=path.join(here,'build/cut03-assets');
fs.mkdirSync(destination,{recursive:true});
const web=path.join(here,'web');
const expected=path.join(fs.realpathSync(here),'build','cut03-assets');
if(fs.realpathSync(destination)!==expected)throw Error('Unexpected staging path');
for(const entry of fs.readdirSync(destination,{withFileTypes:true})){
 if(entry.isFile()&&(/\.(?:js|css|html|ttf|txt)$/.test(entry.name)||['cut03-catalog.json','strategic-013.json','marked-LICENSE.md'].includes(entry.name))&&!fs.existsSync(path.join(web,entry.name)))fs.unlinkSync(path.join(destination,entry.name));
}
fs.cpSync(web,destination,{recursive:true});
console.log('Public resources staged');
