import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {beds, mk, pcs, compatible, harmonic} from '../dist/music.js';

const root=new URL('../',import.meta.url);
const read=name=>readFileSync(new URL(name,root),'utf8');
const app=read('dist/app.js'),page=read('dist/index.html');
const {name,version}=JSON.parse(read('package.json'));
assert.equal(name,'scalework');
assert.match(version,/^\d+\.\d+\.\d+$/);
const brand='Scalework v'+version;
assert(page.includes('<title>'+brand));
assert(page.replaceAll(/<\/?span>/g,'').includes('Scalework<small>v'+version));
assert(app.includes("document.title='"+brand));
assert(app.includes("popup('"+brand));
assert(app.includes('download="Scalework.png"'));
assert(!app.includes('ScaleLab')&&!page.includes('ScaleLab'));
assert(read('CHANGELOG.md').includes('## v'+version));
for(const path of ['index.html','app.js','backing.js','music.js','sound.js','scale.css','players.wav']){
 const url=new URL('dist/'+path,root);
 assert(existsSync(url),path);
 if(path.endsWith('.js')){
  const check=spawnSync(process.execPath,['--check',fileURLToPath(url)],{encoding:'utf8'});
  assert.equal(check.status,0,check.stderr);
 }
}
const a=mk(9,'Dorian'),b=mk(9,'Aeolian (Natural Minor)'),am7=mk(9,'m7');
const pair=[a,b];
assert.deepEqual(pcs(a).filter(pc=>!pcs(b).includes(pc)),[6]);
assert.deepEqual(pcs(b).filter(pc=>!pcs(a).includes(pc)),[5]);
assert.deepEqual(beds({mode:'ss',pair,back:'auto',style:'pad'}),[am7,am7]);
assert(compatible(am7).some(s=>s.k===a.k));
assert(harmonic(a).some(c=>c.r===am7.r&&c.k===am7.k));
console.log(brand,'release files, syntax, branding and A Dorian vs A Aeolian example passed');
