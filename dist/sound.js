import {beds,phrase} from './music.js';
import {Ensemble,unpack,loadSamples} from './backing.js';

// All parts share one quarter-note clock. Twelve ticks cover 1, 2, 3 and 4 subdivisions.
const PPQ=12;
export class Transport {
 constructor(cfg,kind){
  this.cfg=cfg;this.kind=kind;
  this.count=kind==='click'?0:cfg.count*4;
  this.tick=this.count?-this.count*PPQ:0;
  this.nextNote=0;this.noteNo=0;this.section=0;this.finish=null;
  this.ids=kind==='both'?[0,1]:[+(kind==='b')];
  this.melodic=!['jam','click'].includes(kind);
  if(this.melodic){
   this.ids=this.ids.filter(i=>phrase(cfg,i).length);
   if(this.ids.length)this.line=phrase(cfg,this.ids[0])
  }
  this.backSide=this.ids[0]??0;
 }
 update(){
  if(!this.melodic)return true;
  const id=this.ids[this.section];
  const ids=this.cfg.mode==='solo'?[0]:this.kind==='both'?[0,1]:[+(this.kind==='b')];
  this.ids=ids.filter(i=>phrase(this.cfg,i).length);
  if(!this.ids.length)return false;
  this.section=Math.max(0,this.ids.indexOf(id));
  this.line=phrase(this.cfg,this.ids[this.section]);
  this.noteNo%=this.line.length;
  this.backSide=this.ids[this.section];
  return true
 }
 step(){
  const {cfg,kind,tick}=this;
  const events=[];
  if(this.finish!==null&&tick>=this.finish)return [{type:'end'}];
  const pre=tick<0;
  if(tick%PPQ===0){
   const beat=((tick/PPQ)%4+4)%4;
   events.push({type:'beat',beat,pre,remaining:pre?-tick/PPQ:0,click:pre||kind==='click'||cfg.metro})
  }
  if(!pre&&kind!=='click'){
   const change=this.melodic&&tick===this.nextNote&&this.noteNo===0;
   if(change)this.backSide=this.ids[this.section];
   if(tick%3===0||change){
    const side=this.melodic?this.backSide:Math.floor(tick/(4*PPQ))%2;
    const chord=beds(cfg)[side];
    // A phrase can begin between grid points (triplets). Do not restart
    // bass or drums when the melody restarts.
    events.push({type:'bed',tick,side,chord,style:cfg.style||'pad'});
    const id=chord?chord.r+':'+chord.k:'';
    if(chord&&(change||tick%(PPQ*2)===0||this.lastChord!==id))events.push({type:'chord',chord,side});
    this.lastChord=id
   }
   if(this.melodic&&tick===this.nextNote){
    const div=cfg.div;
    events.push({type:'note',m:this.line[this.noteNo++],side:this.backSide,div});
    this.nextNote+=PPQ/div;
    if(this.noteNo===this.line.length){
     if(this.section===this.ids.length-1&&!cfg.loop){
      this.finish=this.nextNote;
     }else{
      this.noteNo=0;this.section=(this.section+1)%this.ids.length;
      this.line=phrase(cfg,this.ids[this.section]);
      this.nextNote+=cfg.gap*PPQ;
     }
    }
   }
  }
  this.tick++;
  return events;
 }
}
export class Clock {
 constructor(time,bpm){this.next=time;this.bpm=bpm}
 change(time,bpm){
  // Preserve the elapsed fraction of the current grid cell, including
  // when the following note has already reached the audio thread.
  if(this.next>time&&Number.isFinite(this.next)){
   const cell=60/(PPQ*this.bpm),remaining=Math.min(cell,this.next-time);
   this.next+=remaining*(this.bpm/bpm-1)
  }
  this.bpm=bpm
 }
 advance(){this.next+=60/(this.bpm*PPQ)}
}
const waves={
 guitar:[[1,1],[2,.48],[3,.22],[4,.07],[5,.11],[7,.052],[9,.023]],
 piano:[[1,1],[2.002,.39],[3.005,.28],[4.009,.17],[5.018,.064],[6.03,.042]],
 synth:[[1,1],[3,.18],[5,.08],[7,.04]],
 click:[[1,1]]
};
export class AudioEngine {
 constructor(cfg,notify){
  this.cfg=cfg;this.notify=notify;this.voices=new Map();this.queue=[];
  this.ticket=0;
  if(typeof window!=='undefined')this.preload()
 }
 preload(){
  this.loading=loadSamples().then(bytes=>{this.samples=bytes;return true},()=>false)
 }
 installSamples(){
  if(!this.ensemble&&this.samples){
   this.ensemble=new Ensemble(this.ctx,this.buses[1],unpack(this.ctx,this.samples))
  }
 }
 init(){
  if(!this.ctx){
   this.ctx=new (window.AudioContext||window.webkitAudioContext)();
   const master=this.ctx.createDynamicsCompressor();master.threshold.value=-11;
   master.ratio.value=4;master.connect(this.ctx.destination);
   this.buses=[0,1,2].map(()=>{let g=this.ctx.createGain();g.connect(master);return g});
   this.volume()
  }
  if(this.ctx.state!=='running')this.ctx.resume()
 }
 volume(){
  if(this.ctx)[this.cfg.mel,this.cfg.pad,this.cfg.clickVol].forEach((v,i)=>this.buses[i].gain.setTargetAtTime(v/85,this.ctx.currentTime,.012))
 }
 tone(m,t,d,level,bus,sound){
  const ctx=this.ctx,f=440*2**((m-69)/12);
  for(const [h,v] of waves[sound]){
   if(h*f>ctx.sampleRate*.46)continue;
   const o=ctx.createOscillator(),g=ctx.createGain();
   o.frequency.value=f*h;
   const att=sound==='click'?.001:sound==='piano'?.004:.007;
   const decay=sound==='synth'?d:d/(1+(h-1)*(sound==='guitar'?.3:.14));
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*level,t+att);
   if(sound==='synth')g.gain.setValueAtTime(v*level*.82,t+decay*.60);
   else if(sound!=='click')g.gain.exponentialRampToValueAtTime(v*level*.48,t+decay*.18);
   g.gain.exponentialRampToValueAtTime(.00005,t+decay);
   o.connect(g);g.connect(this.buses[bus]);o.start(t);o.stop(t+decay+.006);
   this.voices.set(o,g);o.onended=()=>{this.voices.delete(o);o.disconnect();g.disconnect()}
  }
 }
 preview(m){this.init();this.tone(m,this.ctx.currentTime+.005,1,.16,0,this.cfg.sound)}
 schedule(e,t){
  const sec=60/this.cfg.bpm;
  if(e.type==='beat'&&e.click)this.tone(e.beat===0?88:81,t,.075,e.beat===0?.21:.13,2,'click');
  if(e.type==='note')this.tone(e.m,t,Math.max(.09,Math.min(sec/e.div*(this.cfg.sound==='synth'?.94:1.38),1.5)),.17,0,this.cfg.sound);
  if(e.type==='bed'){this.ensemble?.play(e,t,sec);return}
  if(e.type==='end')this.ensemble?.stop(t,.32);
  this.queue.push({...e,t});
 }
 speed(){if(this.clock)this.clock.change(this.ctx.currentTime,this.cfg.bpm)}
 update(){
  if(this.transport&&this.kind&&!this.transport.update()){this.stop();return false}
  if(this.kind&&this.transport?.melodic&&this.cfg.mode==='solo'){
   this.kind=this.transport.kind='a'
  }
  return true
 }
 start(kind){
  const transport=new Transport(this.cfg,kind);
  if(transport.melodic&&!transport.ids.length)return false;
  // Switching A, B, alternate and backing only keeps the current bar,
  // the sounding chord and any count-in already under way.
  if(kind!=='click'&&this.kind&&this.kind!=='click'&&Number.isFinite(this.clock?.next)){
   transport.tick=this.transport.tick;
   const stride=PPQ/this.cfg.div;
   transport.nextNote=Math.max(0,Math.ceil(transport.tick/stride)*stride);
   this.kind=kind;this.transport=transport;
   return true
  }
  this.stop();this.init();
  this.kind=kind;this.transport=transport;
  const run=()=>{
   this.clock=new Clock(this.ctx.currentTime+.054,this.cfg.bpm);
   this.timer=setInterval(()=>this.pump(),14);this.pump()
  };
  if(kind==='click'||this.ensemble){run();return true}
  if(this.samples){this.installSamples();run();return true}
  const ticket=this.ticket;
  this.notify({type:'loading'});
  this.loading.then(async ok=>{
   if(ticket!==this.ticket)return;
   if(!ok){this.preload();ok=await this.loading}
   if(ticket!==this.ticket)return;
   if(ok){this.installSamples();run()}
   else{this.stop();this.notify({type:'failed'})}
  }).catch(()=>{if(ticket===this.ticket){this.stop();this.notify({type:'failed'})}});
  return true
 }
 pump(){
  const now=this.ctx.currentTime,clock=this.clock;
  if(clock.next<now-.15)clock.next=now+.02;
  while(clock.next<now+.05){
   const events=this.transport.step();
   for(const e of events)this.schedule(e,clock.next);
   if(events.some(e=>e.type==='end')){clock.next=Infinity;break}
   clock.advance()
  }
  while(this.queue.length&&this.queue[0].t<=now+.006){
   const e=this.queue.shift();
   if(e.type==='end'){
    clearInterval(this.timer);this.kind=null;this.clock=null;
   }
   this.notify(e)
  }
 }
 stop(){
  this.ticket++;clearInterval(this.timer);this.queue.length=0;this.kind=null;this.clock=null;
  const now=this.ctx?.currentTime??0;
  this.ensemble?.stop(now,.116);
  for(const [o,g] of this.voices){
   try{
    const level=g.gain.value;
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(level,now);
    g.gain.linearRampToValueAtTime(0,now+.016);o.stop(now+.018)
   }catch{}
  }
  this.voices.clear()
 }
}
