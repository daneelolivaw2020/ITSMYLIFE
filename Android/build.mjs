import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import './prepare.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const sdk = process.env.ANDROID_SDK_ROOT;
const jbr = process.env.GAMIFY_JAVA_HOME || process.env.JAVA_HOME;
const tools = path.join(sdk, 'build-tools/36.0.0');
// Local read-only input copy avoids a JDK ZIP filesystem realpath failure on the sandboxed SDK.
const androidJar = path.join(here, 'build/android-36.jar');
fs.copyFileSync(path.join(sdk, 'platforms/android-36/android.jar'), androidJar);
const bin = name => path.join(jbr, 'bin', name + '.exe');
function run(exe, args) {
  const result = spawnSync(exe, args, { cwd: here, stdio: 'inherit', windowsHide: true });
  if (result.error || result.status !== 0) throw result.error || new Error(path.basename(exe) + ' terminó con ' + result.status);
}
function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]); }
const key = process.env.GAMIFY_KEYSTORE;
if(!key||!process.env.GAMIFY_KEY_ALIAS||!process.env.GAMIFY_STORE_PASS||!process.env.GAMIFY_KEY_PASS)throw new Error('Provide your own Android signing configuration');
fs.mkdirSync(path.join(here, 'artifacts'), { recursive: true });
if (!fs.existsSync(key)) throw new Error('Falta la clave propia del proyecto; no regenerar ni cambiar la firma instalada.');
function build(name, manifest, sources, assets) {
  const dest = path.join(here, 'build', name); fs.mkdirSync(path.join(dest, 'classes'), { recursive: true }); fs.mkdirSync(path.join(dest, 'dex'), { recursive: true });
  const unsigned = path.join(dest, 'unsigned.apk');
  const pack = ['package','-f','-M',path.join(here, manifest),'-I',androidJar,'-F',unsigned];
  if (assets) pack.push('-A', path.join(here, 'build/cut03-assets'));
  run(path.join(tools,'aapt.exe'),pack);
  run(bin('javac'),['-encoding','UTF-8','--release','17','-classpath',androidJar,'-d',path.join(dest,'classes'),...walk(path.join(here,sources)).filter(f=>f.endsWith('.java'))]);
  run(bin('java'),['-cp',path.join(tools,'lib/d8.jar'),'com.android.tools.r8.D8','--lib',androidJar,'--min-api','28','--output',path.join(dest,'dex'),...walk(path.join(dest,'classes')).filter(f=>f.endsWith('.class'))]);
  run(bin('jar'),['--update','--file',unsigned,'-C',path.join(dest,'dex'),'classes.dex']);
  const aligned = path.join(dest,'aligned.apk'); run(path.join(tools,'zipalign.exe'),['-f','4',unsigned,aligned]);
  const output = path.join(here,'artifacts',name+'.apk');
  if (fs.existsSync(output) && !process.argv.includes('--tests-only')) throw new Error('El APK versionado ya existe. Incrementar versión; no sobrescribir: '+output);
  run(bin('java'),['-jar',path.join(tools,'lib/apksigner.jar'),'sign','--ks',key,'--ks-key-alias',process.env.GAMIFY_KEY_ALIAS,'--ks-pass','env:GAMIFY_STORE_PASS','--key-pass','env:GAMIFY_KEY_PASS','--out',output,aligned]);
  run(bin('java'),['-jar',path.join(tools,'lib/apksigner.jar'),'verify','--verbose','--print-certs',output]);
  run(path.join(tools,'aapt.exe'),['dump','badging',output]);
  return { file: output, sha256: crypto.createHash('sha256').update(fs.readFileSync(output)).digest('hex').toUpperCase() };
}
const manifest = fs.readFileSync(path.join(here, 'AndroidManifest.xml'), 'utf8');
const version = manifest.match(/android:versionName="([\d.]+)"/)[1];
const versionCode = Number(manifest.match(/android:versionCode="(\d+)"/)[1]);
const packageName = manifest.match(/package="([\w.]+)"/)[1];
if (packageName !== 'com.luis.ultimategamify.local') throw new Error('No cambiar identidad de la app privada.');
const resultFile = path.join(here, 'artifacts', 'build-result-' + version + '.json');
const app=build('ITSMYLIFE-'+version+'-public','AndroidManifest.xml','src',true);
fs.writeFileSync(resultFile,JSON.stringify({app,version,versionCode},null,2));
console.log(JSON.stringify(app,null,2));
