import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const destination=path.join(here,'build/cut03-assets');
fs.mkdirSync(destination,{recursive:true});
fs.cpSync(path.join(here,'web'),destination,{recursive:true});
console.log('Public resources staged');
