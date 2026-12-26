import {ints,mod} from './music.js';

// Fixed PCM16 mono zones, in frames at 24 kHz. Copy at the source sample rate
// to preserve the exact pad seam even on devices running a 44.1 kHz context.
const zones={pad:72000,bass:36000,kick:8640,hat:5040,snare:8160,ghost:2880,kick2:8400};
export function unpack(ctx,bytes){
 const data=new DataView(bytes);
 if(bytes.byteLength!==282284||data.getUint32(24,true)!==24000||data.getUint16(34,true)!==16)
  throw Error('Unexpected instrument asset');
 let offset=44;
 const kit={};
 for(const [name,n] of Object.entries(zones)){
  const buffer=ctx.createBuffer(1,n,24000),samples=buffer.getChannelData(0);
  for(let i=0;i<n;i++,offset+=2)samples[i]=data.getInt16(offset,true)/32768;
  kit[name]=buffer
 }
 return kit
}
export async function loadSamples(){
 const response=await fetch(new URL('./players.wav',import.meta.url));
 if(!response.ok)throw Error('Instrument download failed');
 return response.arrayBuffer()
}

// Keep roots low and move close intervals into the middle register.
export function voicing(chord){
 const base=41+mod(chord.r-5),degrees=ints(chord);
 const notes=new Map([[base,.29]]);
 for(const d of degrees.slice(1)){
  const v=base+d+(d<=5?12:0);
  notes.set(v,d===7?.13:.18);
  if(d===7)notes.set(v+12,.066)
 }
 notes.set(base+24,.048);
 return notes
}
const drumGrid=[
 [0,'kick',.59],[6,'hat',.36],[12,'snare',.66],[18,'hat',.31],
 [21,'ghost',.065],[24,'kick2',.52],[30,'hat',.29],[36,'snare',.72],[42,'hat',.33]
];
const bassGrid=[
 [[0,0,1.3,1],[18,2,.33,.75],[24,4,.53,.86],[33,3,.42,.79],[42,2,.34,.68]],
 [[0,0,1.28,.98],[18,1,.39,.79],[24,2,.55,.86],[33,0,1.07,.95]]
];
// A beat has 12 ticks. Every event is tied to the transport, never to an
// independent timer or to the length of a backing recording.
export function groove(tick,chord){
 const bar=Math.floor(tick/48)%2,step=tick%48,events=[];
 for(const [at,name,volume] of drumGrid)if(at===step)
  events.push({name,volume:volume*(bar&&name==='hat'?.9:1)});
 for(const [at,index,length,velocity] of bassGrid[bar])if(at===step){
  const d=ints(chord),root=29+mod(chord.r-5);
  const notes=[0,d[1]??0,d.find(x=>x>=6&&x<=8)??0,d.find(x=>x>=9)??0,12];
  events.push({name:'bass',m:root+notes[index],length,volume:.246*velocity})
 }
 return events
}
function smooth(param,v,when,seconds){
 param.setTargetAtTime(v,when,seconds)
}
export class Ensemble{
 constructor(ctx,out,samples){
  this.ctx=ctx;this.out=out;this.samples=samples;
  this.active=new Map();this.rhythm=new Set();
  this.padOut=ctx.createGain();this.padOut.gain.value=1;this.padOut.connect(out);
  // A short dark room return gives the continuous pad stereo depth.
  const room=ctx.createDelay(.25),damp=ctx.createBiquadFilter(),wet=ctx.createGain();
  room.delayTime.value=.081;damp.frequency.value=1150;wet.gain.value=.13;
  this.padOut.connect(room).connect(damp).connect(wet).connect(out)
 }
 sample(name,output){
  const node=this.ctx.createBufferSource(),gain=this.ctx.createGain();
  node.buffer=this.samples[name];node.connect(gain);gain.connect(output);
  return {node,gain:gain.gain,disconnect(){node.disconnect();gain.disconnect()}}
 }
 padVoice(m,t){
  const voices=[];
  for(const sign of [-1,1]){
   const pan=this.ctx.createStereoPanner();
   pan.pan.value=sign*(m<50?.24:.65);
   pan.connect(this.padOut);
   const v=this.sample('pad',pan);
   v.node.loop=true;
   v.node.playbackRate.value=2**((m-57+sign*.022)/12);
   v.gain.value=0;
   v.node.onended=()=>{v.disconnect();pan.disconnect()};
   v.node.start(t,((m*37+(sign+1)*26)%261)/100);
   voices.push(v)
  }
  return voices
 }
 release(v,t,tail){
  // Target ramps also work while an earlier fade is still in progress.
  smooth(v.gain,0,t,tail/6);v.node.stop(t+tail)
 }
 setChord(chord,style,t,beat){
  const key=chord?chord.r+':'+chord.k+':'+style:'';
  if(key===this.key)return;
  const fresh=!this.key;
  const next=chord?voicing(chord):new Map();
  const cross=Math.min(.4,beat*.73);
  if(this.style==='groove'&&style!=='groove')this.cutRhythm(t);
  if(this.key&&this.root!==chord?.r)this.releaseBass(t);
  for(const [m,voices] of this.active){
   if(!next.has(m)){
    for(const v of voices)this.release(v,t,cross*1.45);
    this.active.delete(m)
   }
  }
  for(const [m,level] of next){
   const voices=this.active.get(m)||this.padVoice(m,t);
   for(const v of voices)smooth(v.gain,level*(style==='groove'?(m<50?.29:.71):1),t,fresh?.123:cross*.30);
   this.active.set(m,voices)
  }
  this.key=key;this.root=chord?.r;this.style=style
 }
 releaseBass(t){
  if(this.bass){this.release(this.bass,t,.045);this.bass=null}
 }
 cutRhythm(t){
  for(const v of this.rhythm)this.release(v,t,.046);
  this.rhythm.clear();this.bass=null
 }
 hit(e,t,beat){
  const isBass=e.name==='bass';
  if(isBass)this.releaseBass(t);
  const v=this.sample(e.name,this.out);
  this.rhythm.add(v);
  v.node.onended=()=>{this.rhythm.delete(v);if(this.bass===v)this.bass=null;v.disconnect()};
  v.gain.value=e.volume;
  if(isBass){
   this.bass=v;
   v.node.playbackRate.value=2**((e.m-57)/12)*220/220.28;
   const length=e.length*beat;
   v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(e.volume,t+.012);
   v.gain.exponentialRampToValueAtTime(.60*e.volume,t+length*.88);
   smooth(v.gain,0,t+length*.88,Math.min(.037,length*.085));
   v.end=t+length+.19
  }
  v.node.start(t);if(v.end)v.node.stop(v.end)
 }
 play(e,time,beat){
  this.setChord(e.chord,e.style,time,beat);
  if(e.style==='groove'&&e.chord)
   for(const h of groove(e.tick,e.chord))this.hit(h,time,beat)
 }
 stop(t,tail=.16){
  for(const voices of this.active.values())for(const v of voices)this.release(v,t,tail);
  this.active.clear();this.cutRhythm(t);this.key='';this.style=null;this.root=null
 }
}
