import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {AudioEngine,Transport,Clock} from '../dist/sound.js'
import {mk,chordNames,pcs,mod,beds} from '../dist/music.js'
import {groove,voicing,unpack} from '../dist/backing.js'
const kit=unpack({createBuffer:(_,n)=>{const channel=new Float32Array(n);return {getChannelData:()=>channel}}},readFileSync(new URL('../dist/players.wav',import.meta.url)).buffer);
const pad=kit.pad.getChannelData(0);
const seam=pad[0]-pad.at(-1);
assert(Math.abs(seam-(pad[1]-pad[0]))<.01,'non-periodic seam');
assert(Math.abs(seam-(pad.at(-1)-pad.at(-2)))<.01,'non-periodic seam');
let harmonies=0;
for(const type of [...chordNames,'單音'])for(let r=0;r<12;r++){
 const chord=mk(r,type),notes=pcs(chord);
 const sound=[...voicing(chord).keys()].map(mod);
 assert.deepEqual(new Set(notes),new Set(sound));
 for(let tick=0;tick<96;tick++){
  const events=groove(tick,chord);
  assert.deepEqual(events,groove(tick+96,chord));
  for(let h of events){
   assert(Object.hasOwn(kit,h.name));
   if(h.name==='bass')assert(notes.includes(mod(h.m)))
  }
 }
 harmonies++
}
const cfg={pair:[mk(9,'Dorian'),mk(9,'m7')],style:'groove',mode:'sc',back:'auto',div:3,pattern:'updown',count:0,gap:0,loop:true,bpm:80};
for(const kind of ['jam','both','a','b']){
 const tr=new Transport(cfg,kind),clock=new Clock(.05,80);
 let notes=0,kicks=[],clicks=[],times=[],hits=[];
 for(let j=0;j<4800;j++){
  if(j===67){cfg.pair[0]=mk(9,'Phrygian');assert(tr.update())}
  if(j===149){cfg.pair[1]=mk(2,'7');assert(tr.update())}
  if(j%48===0)clock.change(clock.next,[40,90,144,240,80][(j/48)%5]);
  for(let e of tr.step()){
   if(e.type==='beat'){times.push(clock.next);clicks.push(e.beat)}
   if(e.type==='bed')for(let h of groove(e.tick,e.chord)){hits.push([e.tick,h.name]);if(h.name==='kick')kicks.push(e.tick)}
   if(e.type==='note')notes++
  }
  clock.advance()
 }
 const expected=Array.from({length:4800},(_,tick)=>groove(tick,cfg.pair[1]).map(h=>[tick,h.name])).flat();
 assert.deepEqual(hits,expected);
 assert.equal(clicks.length,400);assert.equal(kicks.length,100);assert.equal(notes,kind==='jam'?0:1200);
 kicks.forEach((v,i)=>assert.equal(v,i*48));
 clicks.forEach((v,i)=>{assert.equal(v,i%4);if(i)assert(times[i]>times[i-1])});
 console.log(kind,': 100 bars including live tempo/chord changes passed')
}
// Rapidly switch sources midway through a count-in, notes and bars.
for(const div of [1,2,3,4]){
 const config={...cfg,count:1,div},e=new AudioEngine(config,()=>{});
 const clock=e.clock=new Clock(.05,80);
 e.kind='jam';e.transport=new Transport(config,'jam');
 let beats=[],rhythm=[],pre=0;
 for(let tick=-48;tick<480;tick++){
  if(tick%17===0){
   assert(e.start(['a','b','both','jam'][((tick/17)%4+4)%4]));
   assert.equal(e.clock,clock);assert.equal(e.transport.tick,tick);
  }
  for(const ev of e.transport.step()){
   if(ev.type==='beat'){if(ev.pre)pre++;else beats.push(tick)}
   if(ev.type==='note')assert.equal(tick%(12/div),0);
   if(ev.type==='bed')for(const h of groove(tick,ev.chord))if(h.name==='kick')rhythm.push(tick)
  }
  clock.advance()
 }
 assert.equal(pre,4);assert.deepEqual(beats,Array.from({length:40},(_,i)=>i*12));
 assert.deepEqual(rhythm,Array.from({length:10},(_,i)=>i*48))
}
console.log('live A/B/backing switches preserve count-in, beat and rhythm at all four divisions');
cfg.style='off';assert.deepEqual(beds(cfg),[null,null]);
console.log(harmonies,'voicing and bass checks; no non-chord pitches; loop seam ok')
