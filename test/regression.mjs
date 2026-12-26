import assert from 'node:assert/strict';
import {Transport,Clock,AudioEngine} from '../dist/sound.js';
import {names,range,mk,pcs,compatible,harmonic,scaleKeys,chordNames,phrase,position,tuning,common,mod,ints,beds} from '../dist/music.js';
const cfg={pair:[mk(9,'Dorian'),mk(9,'Aeolian (Natural Minor)')],mode:'ss',pattern:'up',count:0,div:1,bpm:60,metro:true,loop:false,gap:1,back:'auto',sound:'guitar'};
const near=(a,b)=>assert(Math.abs(a-b)<1e-7, a+' vs '+b);
function simulate(kind,n=2000){
 const tr=new Transport(cfg,kind),clock=new Clock(0,cfg.bpm),ev=[];
 for(let j=0;j<n;j++){
  for(const e of tr.step()){
   ev.push({...e,t:clock.next});if(e.type==='end')return ev
  }
  clock.advance()
 }
 return ev
}
let total=0;
for(const bpm of [40,60,90,120,173,240]){
 for(const div of [1,2,3,4]){
  Object.assign(cfg,{bpm,div});
  const ev=simulate('both'),notes=ev.filter(e=>e.type==='note'),beats=ev.filter(e=>e.type==='beat'),sec=60/bpm;
  assert.equal(notes.length,16);
  notes.forEach((e,i)=>{near(e.t,sec*(i/div+(i>=8?1:0)));assert.equal(e.side,i>=8?1:0)});
  beats.forEach((e,i)=>{near(e.t,i*sec);assert.equal(e.beat,i%4);assert(e.click)});
  const engine=new AudioEngine(cfg,()=>{});let struck=[];
  engine.tone=(m,t,d,v,b)=>{if(b===0)struck.push(t)};
  for(let e of ev)engine.schedule(e,e.t);
  assert.equal(struck.length,16);near(struck[1]-struck[0],sec/div);
  if([60,120].includes(bpm))console.log(bpm,div,'note interval',Math.round(1000*(struck[1]-struck[0])),'ms');
  total++
 }
}
const c=new Clock(0,60);
for(let j=0;j<12;j++)c.advance();near(c.next,1);c.change(1,120);
for(let j=0;j<12;j++)c.advance();near(c.next,1.5);
for(let gap of [0,1,2,4])for(let count of [0,1,2]){
 Object.assign(cfg,{bpm:60,div:2,count,loop:true,gap,metro:false});
 const ev=simulate('a',380),notes=ev.filter(e=>e.type==='note');
 assert.equal(ev.filter(e=>e.type==='beat'&&e.click).length,count*4);near(notes[0].t,count*4);near(notes[8].t,count*4+4+gap);
}
Object.assign(cfg,{count:0,loop:false,pattern:'thirds'});
assert.deepEqual(phrase(cfg,0).slice(0,6),[57,60,59,62,60,64]);
cfg.pattern='diff';assert.deepEqual(phrase(cfg,0),[66]);assert.deepEqual(phrase(cfg,1),[65]);
const jam=new Transport(cfg,'jam');assert.equal(jam.step().find(e=>e.type==='chord').chord.k,'m7');
cfg.mode='sc';cfg.pair[1]=mk(2,'7');
let next;for(let i=0;i<24;i++)next=jam.step();
assert.equal(next.find(e=>e.type==='chord').chord.r,2);
assert.deepEqual(harmonic(cfg.pair[0]).slice(0,7).map(x=>names[x.r]+x.k),['Am7','Bm7','Cmaj7','D7','Em7','F♯m7b5','Gmaj7']);
assert.equal(compatible(mk(2,'m7')).length,5);
const tu=tuning['Standard E'];
let cases=0;
for(let r=0;r<12;r++){
 for(let k of scaleKeys){
  const s=mk(r,k),a=pcs(s);
  for(let h of harmonic(s)){assert(pcs(h).every(p=>a.includes(p)));cases++}
  if(a.length===7)for(let i=6;i<=12;i++){
   const w=position(s,tu,i);
   w.forEach(([lo,hi],j)=>{assert(lo>=0&&hi<=24);assert.equal(range(hi-lo+1).filter(d=>a.includes(mod(tu[j]+lo+d))).length,3)})
  }
  for(let p of ['up','down','updown','group3','group4','thirds','random','lick','arp']){
   assert(phrase({...cfg,mode:'solo',pair:[s],pattern:p},0).every(n=>a.includes(mod(n))))
  }
  for(let k2 of scaleKeys){
   const b=mk(mod(r+2),k2),shared=common(s,b);
   if(shared){assert(pcs(shared).every(p=>a.includes(p)&&pcs(b).includes(p)));cases++}
  }
 }
 for(let k of chordNames){
  const c=mk(r,k);
  for(let s of compatible(c)){assert(pcs(c).every(p=>pcs(s).includes(p)));cases++}
 }
}
console.log(total,'tempo cases,',cases,'harmony checks; pass')
