import {names,deg,sol,scaleKeys,chordNames,tuning,range,mod,mk,ints,pcs,same,chord,degree,note,harmonic,compatible,own,beds,position} from './music.js';
import {AudioEngine} from './sound.js';

const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)];
const storage='scalework.settings.v1';
const defaults=()=>({
 mode:'ss',pair:[mk(9,'Dorian'),mk(9,'Aeolian (Natural Minor)')],view:'both',lang:'zh',light:false,
 open:true,tune:'Standard E',tuning:[...tuning['Standard E']],left:false,acc:0,labels:'name',
 lo:0,hi:12,pos:0,zoom:100,overlay:'auto',
 show:{root:true,shared:true,a:true,b:true,ghost:false,outline:false,only:false},diff:false,
 bpm:90,div:2,metro:false,sound:'guitar',pattern:'updown',count:0,gap:0,loop:false,
 mel:78,pad:55,clickVol:58,style:'pad',back:'auto',manual:mk(9,'m7')
});
let cfg=defaults(),saved=true;
try{
 // Preserve existing settings when upgrading at the same origin.
 const data=JSON.parse(localStorage.getItem(storage)??localStorage.getItem('scalelab.settings.v04')??localStorage.getItem('scalelab.settings.v03'));
 if(data&&data.pair?.length===2&&data.pair.every(s=>[...scaleKeys,...chordNames,'單音'].includes(s.k)&&names[s.r]))Object.assign(cfg,data)
 if(cfg.back==='off'){cfg.style='off';cfg.back='auto'}
}catch{saved=false}
const t=(zh,en)=>cfg.lang==='zh'?zh:en;
let advanced=false,pin=null,extra=false,focus=false,choices=[],highlight=null,currentSide=null,toastTimer,previewTimer,previous='a';
const engine=new AudioEngine(cfg,notify);
const isSolo=()=>cfg.mode==='solo',linked=()=>['sc','cs'].includes(cfg.mode);
const visible=()=>isSolo()?[0]:cfg.view==='a'?[0]:cfg.view==='b'?[1]:[0,1];
const scaleIndex=()=>visible().length===1?visible()[0]:cfg.mode==='cs'?1:0;
const actualTune=()=>cfg.tune==='自訂調弦'?cfg.tuning:tuning[cfg.tune];
const customName=k=>k==='自訂音階'?t(k,'Custom scale'):k==='自訂調弦'?t(k,'Custom tuning'):k==='單音'?t(k,'Drone'):k;
const spelling=(p,i)=>note(p,cfg.pair[cfg.mode==='sc'&&i===1?0:i],cfg.acc);
const chordText=s=>s?note(s.r,cfg.mode==='sc'&&s===cfg.pair[1]?cfg.pair[0]:s,cfg.acc)+customName(s.k):'';
const titleName=i=>{
 const s=cfg.pair[i];
 return spelling(s.r,i)+(chord(s)?'':' ')+customName(s.k)
};
function save(){
 try{localStorage.setItem(storage,JSON.stringify(cfg))}catch{saved=false}
}
function toast(text){
 $('toast').textContent=text;$('toast').hidden=false;
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2500)
}
const icons={wheel:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 2v5m0 10v5M2 12h5m10 0h5M5 5l4 4m6 6 4 4M5 19l4-4m6-6 4-4',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3Q12 12 12 14m0 3v.1',swap:'M3 8h17l-4-4M21 16H4l4 4',save:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',setting:'M3 6h4m4 0h10M3 18h10m4 0h4M7 4v4h4V4zM13 16v4h4v-4z',loop:'M4 12V9q0-4 4-4h12l-3-3m3 10v3q0 4-4 4H4l3 3',play:'M6 4v16l13-8z',stop:'M5 5h14v14H5z'};
function icon(k){return '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="'+(['play','stop'].includes(k)?'currentColor':'none')+'"><path d="'+icons[k]+'"/></svg>'}
Object.assign(icons,{
 sun:'M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 moon:'M20 15A9 9 0 0 1 9 3a9.3 9.3 0 1 0 11 12Z',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',exit:'M9 3v6H3m12-6v6h6m0 6h-6v6m-6 0v-6H3',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
 tune:'M3 7h18M3 17h18M7 4v6m10 4v6',close:'M5 5l14 14M5 19 19 5',
 met:'M4 21 9 3h6l5 18H4zm8-5 8-11M9 16h6',sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
 reset:'M4 10a8.5 8.5 0 1 1 2 8M4 4v6h6',clock:'M4 18V6m5 9V9m6 9V6m5 9V9'
});
const ib=(id,k,label,on=false)=>'<button id="'+id+'" class="icon '+(on?'on':'')+'" title="'+label+'" aria-label="'+label+'">'+icon(k)+'</button>';
const button=(id,label,cls='',sym='')=>'<button id="'+id+'" class="'+cls+'">'+(sym?icon(sym):'')+label+'</button>';
const select=(id,label,items,value,cls='')=>'<select id="'+id+'" class="'+cls+'" title="'+label+'" aria-label="'+label+'">'+items.map(x=>{
 const [v,l,disabled]=Array.isArray(x)?x:[x,customName(x)];
 return '<option value="'+v+'"'+(v===value?' selected':'')+(disabled?' disabled':'')+'>'+l+'</option>'
}).join('')+'</select>';
const fields=(v,items)=>items.map((x,i)=>[i,x]);
const roots=names.map((x,i)=>[i,x]);
const check=(id,label,on)=>'<label><input type="checkbox" id="'+id+'"'+(on?' checked':'')+'>'+label+'</label>';
const seg=(id,items,val)=>'<div class="seg" id="'+id+'">'+items.map(([v,l])=>'<button data-v="'+v+'" class="'+(val===v?'on':'')+'" aria-pressed="'+(val===v)+'">'+l+'</button>').join('')+'</div>';
const slider=(id,label,val,min=0,max=100,step=1)=>'<input aria-label="'+label+'" id="'+id+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'">';
const row=html=>'<div class="row wrap">'+html+'</div>';
const bind=(id,fn)=>{if($(id))$(id).onclick=fn};
const change=(id,fn)=>{if($(id))$(id).onchange=e=>fn(e.target.type==='checkbox'?e.target.checked:e.target.value)};
const onSeg=(id,fn)=>bind(id,e=>{const v=e.target.closest('button')?.dataset.v;if(v)fn(v)});
function sync(reset=false){
 if(!linked())return;
 choices=cfg.mode==='sc'?harmonic(cfg.pair[0]):compatible(cfg.pair[0]);
 cfg.pair[1]=(!reset&&choices.find(c=>same(c,cfg.pair[1])))||choices[0]
}
function switchMode(mode){
 let [a,b]=cfg.pair;
 const s=cfg.mode==='cs'||(cfg.mode==='ss'&&cfg.view==='b'&&mode==='solo')?b:a;
 let c=linked()?(cfg.mode==='cs'?a:b):own(s);
 if(c.k==='單音')c=mk(s.r,'m7');
 cfg.pair=mode==='sc'?[s,c]:mode==='cs'?[c,s]:[s,!chord(b)&&s!==b?b:mk(s.r,s.k==='Dorian'?scaleKeys[5]:'Dorian')];
 Object.assign(cfg,{mode,view:'both',diff:false,overlay:'auto',back:cfg.back==='custom'?'custom':'auto',pos:0,show:{...defaults().show,outline:mode==='sc'||mode==='cs'}});
 if(isSolo()&&cfg.pattern==='diff')cfg.pattern='updown';
 previous='a';refresh()
}
function globalBar(){
 document.documentElement.classList.toggle('light',cfg.light);
 document.documentElement.lang=t('zh-Hant','en');
 document.title='Scalework v1.0.0 · '+t('吉他音階練習','Guitar scale practice');
 $('global').innerHTML='<label class="desktop"><span class="wide">'+t('調弦','Tuning')+'</span>'+select('tune',t('調弦','Tuning'),Object.keys(tuning),cfg.tune)+'</label>'+
 ib('wheel','wheel',t('五度圈','Circle of fifths'))+
 button('lang',t('EN','中文'))+ib('theme',cfg.light?'moon':'sun',t('切換深淺色','Toggle theme'))+
 ib('prefs','tune',t('偏好與重設','Preferences and reset'))+ib('help','help',t('使用說明','Help'));
 change('tune',tuneChanged);
 bind('lang',()=>{cfg.lang=t('en','zh');render()});
 bind('theme',()=>{cfg.light=!cfg.light;render()});
 bind('prefs',preferences);bind('help',help);bind('wheel',wheel)
}
function selectors(){
 const a=pcs(cfg.pair[0]),b=pcs(cfg.pair[1]),n=a.filter(p=>b.includes(p)).length;
 const summary=isSolo()?a.length+t(' 個音',' notes'):t('共同音 ','Shared ')+n+'  ·  '+t('差異音 ','Unique ')+(a.length+b.length-2*n);
 const modes=[['solo',t('單一音階','Single scale')],['ss',t('音階比較','Scale vs scale')],['sc',t('音階 → 和弦','Scale → Chord')],['cs',t('和弦 → 音階','Chord → Scale')]];
 $('top').innerHTML='<h1>'+ (isSolo()?t('音階練習','Scale practice'):t('音階與和弦比較','Scales & chords'))+'</h1><span class="meta">'+summary+'</span><label class="push"><span class="wide">'+t('模式','Mode')+'</span>'+select('mode',t('比較模式','Mode'),modes,cfg.mode)+'</label>';
 change('mode',switchMode);
 $('pair').classList.toggle('solo',isSolo());
 $('pair').innerHTML=cfg.pair.slice(0,isSolo()?1:2).map((s,i)=>{
  const ab='AB'[i],locked=i===1&&linked(),isChord=chord(s);
  const root=locked?'<span class="locked" title="'+t('根音隨選項連動','Root follows selection')+'">'+icon('lock')+spelling(s.r,i)+'</span>':select('r'+i,isSolo()?t('根音','Root'):ab+t(' 根音',' root'),roots,s.r,'root');
  const types=locked?choices.map((x,j)=>[j,(x.roman?x.roman+' · ':'')+spelling(x.r,i)+(chord(x)?'':' ')+customName(x.k)]):isChord?chordNames:scaleKeys;
  const type=select('k'+i,isSolo()?t('音階','Scale'):ab+(isChord?t(' 和弦',' chord'):t(' 音階',' scale')),types,locked?choices.indexOf(s):s.k,'type');
  const custom=s.k==='自訂音階'&&!locked?'<div class="custom row wrap">'+deg.map((d,j)=>'<button data-d="'+j+'" class="'+(s.custom.includes(j)?'on':'')+'" '+(!j?'disabled':'')+'>'+d+'</button>').join('')+'</div>':'';
  return '<div class="pick" data-i="'+i+'"><div class="row">'+(isSolo()?'':'<b class="tag">'+ab+'</b>')+root+type+(isSolo()?'<span class="meta wide push">'+t('主和弦 ','Tonic chord ')+chordText(own(s))+'</span>':'')+'</div>'+custom+'</div>'
 }).join('')+(isSolo()?'':ib('swap','swap',t('交換 A 與 B','Swap A and B')));
 cfg.pair.forEach((s,i)=>{
  change('r'+i,v=>{s.r=+v;refresh(true)});
  change('k'+i,v=>{if(i===1&&linked())cfg.pair[1]=choices[+v];else s.k=v;refresh(i===0&&cfg.mode==='sc')})
 });
 all('[data-d]').forEach(btn=>btn.onclick=()=>{
  const s=cfg.pair[+btn.closest('.pick').dataset.i],d=+btn.dataset.d;
  s.custom=s.custom.includes(d)?s.custom.filter(v=>v!==d):[...s.custom,d].sort((a,b)=>a-b);refresh()
 });
 bind('swap',()=>{if(cfg.mode==='sc'&&cfg.pair[1].k==='單音')return;cfg.pair.reverse();if(linked())cfg.mode=cfg.mode==='sc'?'cs':'sc';refresh()})
}
function group(p,idxs){
 if(idxs.some(i=>cfg.pair[i].r===p))return 'root';
 if(idxs.length===2&&idxs.every(i=>pcs(cfg.pair[i]).includes(p)))return 'shared';
 return idxs.includes(0)&&pcs(cfg.pair[0]).includes(p)?'a':'b'
}
const toneVar=g=>g==='root'?'gold':g;
function matrix(){
 const idxs=isSolo()?[0]:[0,1],r=cfg.pair[0].r,ps=range(12).map(d=>mod(r+d));
 $('caption').innerHTML=t('音級對照','Scale degrees')+'<small>'+t('以 '+spelling(r,0)+' 為 1',spelling(r,0)+' = 1')+'</small>';
 $('compare').open=cfg.open;
 $('compare').ontoggle=()=>{cfg.open=$('compare').open;save()};
 $('table').innerHTML='<table><thead><tr><th>'+t('音級','Degree')+'</th>'+ps.map((p,j)=>{
 const used=idxs.some(i=>pcs(cfg.pair[i]).includes(p));
 return '<td><button data-pin="'+p+'" '+(used?'':'disabled')+'>'+(j===6?(idxs.some(i=>cfg.pair[i].k==='Lydian')?'♯4':'♭5'):deg[j])+'</button></td>'
 }).join('')+'</tr></thead><tbody>'+idxs.map(i=>{
  const s=cfg.pair[i];
  return '<tr><th>'+(isSolo()?'':'<b style="--tint:var(--'+'ab'[i]+')">'+'AB'[i]+'</b>')+titleName(i)+'</th>'+ps.map(p=>'<td>'+(pcs(s).includes(p)?'<button data-pin="'+p+'" data-side="'+i+'" style="--tone:var(--'+toneVar(group(p,idxs))+')">'+spelling(p,i)+'</button>':'')+'</td>').join('')+'</tr>'
 }).join('')+'</tbody></table>';
 all('[data-pin]').forEach(btn=>btn.onclick=()=>{
  let p=+btn.dataset.pin;
  pin=pin===p?null:p;
  if(pin!==null)engine.preview(48+r+mod(p-r));
  mark()
 })
}
function mark(){
 all('[data-pin],.finger').forEach(el=>{
  const p=+(el.dataset.pin??el.dataset.pc);
  el.classList.toggle('marked',p===pin);
  if(el.dataset.pin!==undefined)el.setAttribute('aria-pressed',String(p===pin))
 });
 if(pin!==null&&!document.querySelector('.finger.marked'))toast(t('目前範圍或篩選未顯示此音','Note outside the visible range or filters'))
}
function boardTools(){
 const views=[['both',t('疊加','Overlay')],['split',t('雙指板','Split')],['a','A'],['b','B']];
 const labels=[['name',t('音名','Notes')],['degree',t('音程','Degrees')],['both',t('兩者','Both')],['sol',t('唱名','Solfège')]];
 const pos=fields(0,[t('全指板','All positions'),...'CAGED'.split('').map(x=>'CAGED · '+x),...range(7).map(i=>'3NPS · '+(i+1))]);
 const frets=[12,15,17,19,21,22,24].map(n=>[n,n+t(' 格',' frets')]);
 frets.push([-1,cfg.lo||!frets.some(x=>x[0]===cfg.hi)?cfg.lo+'–'+cfg.hi:t('自訂範圍','Custom range')]);
 $('tools').innerHTML='<h2>'+(focus?visible().map(titleName).join(' / '):t('吉他指板','Fretboard'))+'</h2>'+
 (isSolo()?'':seg('view',views,cfg.view))+seg('labels',labels,cfg.labels)+
 select('pos',t('把位','Position'),pos,cfg.pos,'push')+
 select('frets',t('格數','Frets'),frets,!cfg.lo&&frets.some(x=>x[0]===cfg.hi)?cfg.hi:-1)+
 ib('settings','setting',t('範圍、縮放與和弦','Range, zoom and chords'),extra)+ib('png','save',t('匯出指板 PNG','Export PNG'))+
 ib('focus',focus?'exit':'full',focus?t('離開全螢幕','Exit fullscreen'):t('全螢幕練習','Fullscreen practice'));
 onSeg('view',v=>{cfg.view=v;pin=null;board()});onSeg('labels',v=>{cfg.labels=v;board()});
 change('pos',v=>{
  cfg.pos=+v;
  let w=position(cfg.pair[scaleIndex()],actualTune(),cfg.pos);
  if(w){cfg.lo=0;cfg.hi=Math.max(cfg.hi,...w.map(a=>a[1]))}
  board()
 });
 change('frets',v=>{
  if(+v===-1){extra=true;board();$('lo').focus();return}
  cfg.lo=0;cfg.hi=+v;board()
 });
 bind('settings',()=>{extra=!extra;boardTools()});bind('png',exportPNG);bind('focus',toggleFocus);
 $('extra').hidden=!extra;
 $('extra').innerHTML='<label>'+t('起格','From')+select('lo',t('起格','First fret'),range(25),cfg.lo)+'</label><label>'+t('末格','To')+select('hi',t('末格','Last fret'),range(25),cfg.hi)+'</label>'+
 '<label>'+t('縮放','Zoom')+slider('zoom',t('縮放','Zoom'),cfg.zoom,80,170,5)+'<output id="percent">'+cfg.zoom+'%</output></label>'+
 '<label>'+t('和弦外框','Chord tones')+select('overlay',t('和弦外框','Chord tones'),[['auto',t('自動','Auto')],...chordNames.map(k=>[k,spelling(cfg.pair[scaleIndex()].r,scaleIndex())+k])],cfg.overlay)+'</label>'+
 select('acc',t('升降記號','Accidentals'),fields(0,[t('自動記譜','Auto spelling'),'♯','♭']),cfg.acc)+check('left',t('左手','Left-handed'),cfg.left);
 change('lo',v=>{cfg.lo=+v;cfg.hi=Math.max(cfg.hi,cfg.lo);board()});
 change('hi',v=>{cfg.hi=+v;cfg.lo=Math.min(cfg.lo,cfg.hi);board()});
 $('zoom').oninput=e=>{cfg.zoom=+e.target.value;$('percent').textContent=cfg.zoom+'%';draw();save()};
 change('overlay',v=>{cfg.overlay=v;cfg.show.outline=true;board()});
 change('acc',v=>{cfg.acc=+v;render()});change('left',v=>{cfg.left=v;board()})
}
function filters(){
 const ids=visible(),both=ids.length===2;
 const info={root:t('根音','Root'),shared:t('共同音','Shared'),a:both?t('A 獨有','A only'):t('音階音','Notes'),b:both?t('B 獨有','B only'):t('音階音','Notes')};
 const groups=both?['root','shared','a','b']:['root','ab'[ids[0]]];
 $('filters').innerHTML=groups.map(g=>'<button data-group="'+g+'" class="filter" aria-pressed="'+cfg.show[g]+'" style="--tone:var(--'+toneVar(g)+')"><i></i>'+info[g]+'</button>').join('')+
 '<span class="push"></span>'+(both?check('diff',t('只看差異','Differences'),cfg.diff):'')+
 check('outline',t('和弦外框','Chord rings'),cfg.show.outline)+check('only',t('只看和弦音','Chord tones only'),cfg.show.only)+check('ghost',t('音階外音','Outside notes'),cfg.show.ghost);
 all('[data-group]').forEach(b=>b.onclick=()=>{let g=b.dataset.group;cfg.show[g]=!cfg.show[g];filters();draw();save()});
 for(let k of ['outline','only','ghost','diff'])change(k,v=>{if(k==='diff')cfg.diff=v;else cfg.show[k]=v;draw();save()})
}
let diagrams=[];
function board(){

 if(cfg.pos>5&&!position(cfg.pair[scaleIndex()],actualTune(),cfg.pos)){
  cfg.pos=0;toast(t('3NPS 需七聲音階與標準弦間音程','3NPS requires seven notes and standard string intervals'))
 }
 boardTools();filters();draw();save()
}
function draw(){
 const ids=visible(),solo=ids.length===1,ref=scaleIndex(),tu=actualTune();
 const boards=solo?ids:cfg.view==='split'?[0,1]:[-1];
 const windows=position(cfg.pair[ref],tu,cfg.pos);
 const source=cfg.overlay!=='auto'?mk(cfg.pair[ref].r,cfg.overlay):linked()&&!solo?cfg.pair[cfg.mode==='sc'?1:0]:own(cfg.pair[ref]);
 const ring=pcs(source),sets=cfg.pair.map(pcs);
 const n=cfg.hi-cfg.lo+1,dual=cfg.labels==='both',z=cfg.zoom/100;
 const min=(dual?59:47)*n*z+38;
 const W=Math.max(min-38,$('neck').clientWidth-(innerWidth<=690?28:38));
 const compact=innerWidth>=900&&innerHeight<=835&&!focus;
 const height=Math.round((dual?276:compact?207:226)*z);
 const H=dual?276:compact?207:226,step=dual?42:compact?31:34,r=dual?19:compact?14:15;
 const maxX=W/z,cell=maxX/n;
 const font='system-ui, sans-serif';
 const ink=cfg.light?'#45566b':'#aabbd1',bg=cfg.light?'#e0e7ef':'#202b3b';
 const frets=cfg.light?'#98a9bf':'#53647c',string=cfg.light?'#8191a5':'#8292a7';
 const colors={root:'#ffcf77',shared:'#a2b5cc',a:'#62e4c4',b:'#c2a1ff'};
 const text=(x,y,str,c=ink,size=14)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-family="'+font+'" font-weight="650" fill="'+c+'" text-anchor="middle" dominant-baseline="central">'+str+'</text>';
 const ypos=j=>step*(j+.5)+2,mid=f=>(cfg.left?cfg.hi-f:f-cfg.lo)*cell+cell/2;
 const svg=(width,content)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+H+'" preserveAspectRatio="none">'+content+'</svg>';
 let count=0;
 diagrams=boards.map(k=>{
  let sc='',map='<rect x="0" y="2" width="'+maxX+'" height="'+(6*step)+'" rx="6" fill="'+bg+'"/>';
  if(!cfg.lo)map+='<rect x="'+(mid(0)-cell/2)+'" y="2" width="'+cell+'" height="'+6*step+'" fill="'+(cfg.light?'#eef2f6':'#16202f')+'"/>';
  for(let f=cfg.lo;f<=cfg.hi;f++){
   const x=mid(f),marker=[0,3,5,7,9].includes(f%12)&&f!==0;
   if(f!==cfg.hi){
    let xx=x+(cfg.left?-1:1)*cell/2;
    map+='<path d="M'+xx+' 2v'+6*step+'" stroke="'+(f?frets:'#bdc9d9')+'" stroke-width="'+(f?1.5:5)+'"/>';
   }
   if(marker)for(let spot of (f%12?[3]:[2,4]))map+='<circle cx="'+x+'" cy="'+(2+spot*step)+'" r="5.5" fill="'+frets+'"/>';
   map+=text(x,H-9,f,marker?(cfg.light?'#122d4d':'#f3f6ff'):ink,marker?14:13)
  }
  for(let j=0;j<6;j++){
   const y=ypos(j),s=5-j;
   sc+=text(18,y,note(tu[s],null,cfg.acc),ink,14);
   map+='<path d="M0 '+y+'H'+maxX+'" stroke="'+string+'" stroke-width="'+(1+j*.38)+'"/>';
   for(let f=cfg.lo;f<=cfg.hi;f++){
    if(windows&&(f<windows[s][0]||f>windows[s][1]))continue;
    const midi=tu[s]+f,p=mod(midi),x=mid(f),common=sets.every(a=>a.includes(p));
    let i=k!==-1?k:sets[0].includes(p)?0:1;
    const outside=!(k===-1?sets.some(a=>a.includes(p)):sets[i].includes(p));
    if(!solo&&cfg.diff&&common)continue;
    if(outside&&(!cfg.show.ghost||cfg.show.only||(!solo&&cfg.diff)))continue;
    if(outside&&k===-1)i=0;
    const g=group(p,k===-1?ids:[i]),category=!solo&&k!==-1&&g!=='root'&&common?'shared':g;
    if(!outside&&(!cfg.show[category]||(cfg.show.only&&!ring.includes(p))))continue;
    if(!outside)count++;
    const outline=!outside&&cfg.show.outline&&ring.includes(p);
    const name=spelling(p,i),d=degree(p,cfg.pair[i]);
    const label=cfg.labels==='degree'?d:cfg.labels==='sol'?sol[p]:name;
    const c=outside?ink:'#101927';
    map+='<g tabindex="0" role="button" class="finger" data-midi="'+midi+'" data-side="'+i+'" data-pc="'+p+'" data-fret="'+f+'" aria-label="'+t((s+1)+' 弦 '+f+' 格 ','String '+(s+1)+' fret '+f+' ')+name+'" opacity="'+(outside?.55:1)+'"><circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+(outside?bg:colors[category])+'" stroke="'+(outline?(cfg.light?'#152640':'#fff'):'none')+'" stroke-width="2.2"/>';
    map+=dual?text(x,y-7,name,c,13)+text(x,y+7,d,c,12):text(x,y,label,c,label.length>2?11:14);
    map+='</g>'
   }
  }
  if(boards.length>1)sc+=text(18,H-9,'AB'[k],ink);
  return {sc,map}
 });
 $('neck').innerHTML=diagrams.map(o=>'<div class="neckline '+(cfg.left?'flipped':'')+'" style="--min:'+min+'px;--neckheight:'+height+'px"><div class="stringcol">'+svg(36,o.sc)+'</div>'+svg(maxX,o.map)+'</div>').join('');
 const msg=[];
 if(!count)msg.push(t('此範圍或篩選條件下沒有音符','No notes match this range or filter'));
 if(!solo&&cfg.pair[0].r!==cfg.pair[1].r&&['both','degree'].includes(cfg.labels)&&cfg.view==='both')msg.push(t('共同音的音程依 A 計算','Shared degrees use A’s root'));
 if(cfg.pos)msg.push((cfg.pos>5?'3NPS':'CAGED')+' · '+titleName(ref));
 if(cfg.show.outline||cfg.show.only)msg.push(t('和弦音 ','Chord tones ')+chordText(source));
 $('notice').textContent=msg.join('   ·   ');
 mark();light(highlight);
 $('neck').dataset.export=JSON.stringify([maxX,H])
}
function exportPNG(){
 const [w,h]=JSON.parse($('neck').dataset.export);
 const width=w+42,total=h*diagrams.length+60;
 const content=diagrams.map(({sc,map},i)=>'<g transform="translate(0 '+(50+h*i)+')"><g transform="translate('+(cfg.left?w:0)+' 0)">'+sc+'</g><g transform="translate('+(cfg.left?0:40)+' 0)">'+map+'</g></g>').join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+total+'">'+content+'</svg>';
 const img=new Image();
 img.onload=()=>{
  const c=document.createElement('canvas');c.width=width*2;c.height=total*2;
  const g=c.getContext('2d');g.scale(2,2);g.fillStyle=cfg.light?'#fff':'#151d29';g.fillRect(0,0,width,total);
  g.fillStyle=cfg.light?'#101720':'#fff';g.font='bold 18px sans-serif';
  g.fillText('Scalework   ·   '+visible().map(titleName).join(' / ')+'   ·   '+customName(cfg.tune),16,29,width-32);
  g.drawImage(img,0,0);
  const url=c.toDataURL('image/png');
  popup(t('指板圖片','Fretboard image'),'<img id="exported" alt="Scalework PNG"><p>'+t('點下載，或長按圖片儲存。','Download or press and hold the image to save.')+'</p><a id="getPNG" download="Scalework.png">'+icon('save')+t('下載 PNG','Download PNG')+'</a>');
  $('exported').src=url;$('getPNG').href=url
 };
 img.onerror=()=>toast(t('無法匯出圖片','Image export failed'));
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
}
async function toggleFocus(){
 focus=!focus;document.body.classList.toggle('focus',focus);
 if(focus){window.scrollTo(0,0);try{await document.documentElement.requestFullscreen?.()}catch{}}
 else if(document.fullscreenElement)await document.exitFullscreen();
 board()
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&focus){focus=false;document.body.classList.remove('focus');board()}});
function light(m){
 highlight=m;
 const fingers=all('.finger');
 const matches=fingers.filter(b=>m!=null&&+b.dataset.pc===mod(m)&&(cfg.view!=='split'||currentSide==null||+b.dataset.side===currentSide));
 const exact=matches.filter(b=>+b.dataset.midi===m);
 const on=exact.length?exact:matches;
 fingers.forEach(b=>b.classList.toggle('playing',on.includes(b)))
}
function activity(){
 const kind=engine.kind;
 for(let [id,v] of [['pa','a'],['pb','b'],['alt','both'],['jam','jam'],['clickSolo','click']]){
  const el=$(id);if(!el)continue;
  const active=kind===v||(kind==='both'&&currentSide!==null&&v==='ab'[currentSide]);
  el.classList.toggle('live',active);el.setAttribute('aria-pressed',String(!!active))
 }
 all('.pick').forEach(el=>el.classList.toggle('litSide',currentSide===+el.dataset.i))
}
function notify(e){
 if(e.type==='loading'){$('now').textContent=t('載入音色…','Loading…');return}
 if(e.type==='failed'){clearPlayer();toast(t('無法載入伴奏，請重新整理','Audio unavailable. Please reload.'));return}
 if(e.type==='end'){clearPlayer();return}
 if(e.type==='beat'){
  all('#pulse i').forEach((el,i)=>el.classList.toggle('on',e.beat===i));
  if(e.pre)$('now').textContent=t('預備 ','Count ')+e.remaining;
  if(engine.kind==='click')$('now').textContent=(e.beat+1)+' / 4'
 }
 if(e.type==='note'){
  currentSide=e.side;light(e.m);activity();
  $('now').textContent=(isSolo()?'':'AB'[e.side]+' · ')+spelling(e.m,e.side)+(Math.floor(e.m/12)-1)
 }
 if(e.type==='chord'&&engine.kind==='jam'){$('now').textContent='';$('bedName').textContent=chordText(e.chord)}
}
function clearPlayer(){
 currentSide=null;light(null);activity();$('now').textContent='';updateCaption();
 all('#pulse i').forEach(el=>el.classList.remove('on'))
}
function stop(){engine.stop();clearPlayer()}
function start(kind){
 if(engine.kind===kind){stop();return}
 clearTimeout(previewTimer);clearPlayer();
 if(kind==='jam'&&!beds(cfg)[0]){toast(t('請先選擇伴奏','Select a backing chord'));return}
 if(isSolo()&&['both','b'].includes(kind))kind='a';
 previous=kind;
 if(!engine.start(kind)){toast(t('沒有獨有音','No unique notes'));return}
 activity()
}
function setTempo(v){
 cfg.bpm=Math.min(240,Math.max(40,Math.round(+v||90)));
 engine.speed();$('tempo').value=$('speed').value=cfg.bpm;save()
}
function updateCaption(){
 const [a,b]=beds(cfg);
 $('bedName').textContent=cfg.style==='off'?'':!a?t('無共同和弦','No shared chord'):cfg.back==='each'?chordText(a)+' / '+chordText(b):chordText(a)
}
function backing(){
 const [a,b]=beds(cfg);
 $('jam').disabled=!a&&engine.kind!=='jam';
 updateCaption();
 $('manual').hidden=cfg.back!=='custom';
 if(engine.kind==='jam'&&cfg.style==='off'){stop();$('jam').disabled=true}
 if(engine.kind==='jam'&&!a)$('now').textContent=t('等待和弦','Waiting for chord');
}
function player(){
 const playA=button('pa',isSolo()?t('播放','Play'):t('播放 A','Play A'),'primary','play');
 const playB=isSolo()?'':button('pb',t('播放 B','Play B'),'primary','play')+button('alt',t('交替播放','Alternate'));
 const patterns=[['updown',t('上行＋下行','Up & down')],['up',t('上行','Ascending')],['down',t('下行','Descending')],['thirds',t('三度音程','Thirds')],['group3',t('三音一組','Groups of 3')],['group4',t('四音一組','Groups of 4')],['random',t('隨機音符','Random')],['arp',t('和弦分解','Arpeggio')],['lick',t('對照樂句','Scale phrase')]];
 if(!isSolo())patterns.push(['diff',t('差異音','Unique notes')]);
 const rhythm=[[1,t('四分音符','Quarter')],[2,t('八分音符','Eighth')],[3,t('三連音','Triplets')],[4,t('十六分音符','Sixteenth')]];
 const voices=[['guitar',t('吉他','Guitar')],['piano',t('鋼琴','Piano')],['synth',t('合成音','Synth')]];
 const auto=isSolo()?t('自動主和弦','Tonic chord'):linked()?t('自動連動','Linked chord'):t('自動共同伴奏','Shared chord');
 const backs=[['auto',auto],...isSolo()?[]:[['each',t('各自伴奏','Individual')]],['custom',t('自訂伴奏','Custom')]];
 const tempo='<div class="unit"><span class="meta">BPM</span><div class="steps">'+button('minus','−')+'<input id="tempo" type="number" min="40" max="240" value="'+cfg.bpm+'" aria-label="BPM" inputmode="numeric">'+button('plus','+')+'</div>'+slider('speed',t('速度','Tempo'),cfg.bpm,40,240)+'</div>';
 const volume=(id,label)=>'<label>'+label+slider(id,label,cfg[id])+'</label>';
 const styles=[['pad','Ambient Pad'],['groove','Full Groove'],['off',t('關閉','Off')]];
 const disclosure='<button id="moreAudio" aria-controls="audioOptions" aria-expanded="'+advanced+'">'+icon('setting')+t('進階設定','Advanced')+'<svg viewBox="0 0 16 16" class="chev"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button>';
 const count=select('count',t('預備拍','Count-in'),fields(0,[t('關閉','Off'),t('1 小節','1 bar'),t('2 小節','2 bars')]),cfg.count);
 const gap=select('gap',t('循環間隔','Loop gap'),[[0,t('連續','None')],[1,t('1 拍','1 beat')],[2,t('2 拍','2 beats')],[4,t('1 小節','1 bar')]],cfg.gap);
 $('player').innerHTML='<div class="row wrap transport"><h2>'+t('試聽','Listen')+'</h2>'+playA+playB+
 button('jam',t('只播放伴奏','Backing only'))+button('halt',t('停止','Stop'),'','stop')+
 ib('loop','loop',t('循環','Loop'),cfg.loop)+'<span id="now"></span><div class="unit push"><div id="pulse" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'+check('metro',t('節拍器','Click'),cfg.metro)+'</div>'+disclosure+'</div>'+
 '<div class="row wrap primaryAudio"><div class="unit rhythm">'+tempo+select('div',t('音符時值','Note value'),rhythm,cfg.div)+select('pattern',t('播放方式','Pattern'),patterns,cfg.pattern)+'</div>'+
 '<div class="unit styleChoice"><label>'+t('伴奏','Backing')+select('style',t('伴奏風格','Backing style'),styles,cfg.style)+'</label><span id="bedName"></span></div>'+
 '<div class="unit mixLevels push">'+volume('mel',t('旋律','Melody'))+volume('pad',t('伴奏','Backing'))+volume('clickVol',t('節拍','Click'))+'</div></div>'+
 '<div id="audioOptions" '+(advanced?'':'hidden')+'>'+
 '<div class="optGroup"><strong>'+t('伴奏和弦','Backing chords')+'</strong><div class="row wrap">'+select('back',t('伴奏模式','Backing mode'),backs,cfg.back)+'<span id="manual">'+select('br',t('伴奏根音','Backing root'),roots,cfg.manual.r)+select('bk',t('伴奏和弦','Backing chord'),chordNames,cfg.manual.k)+'</span></div></div>'+
 '<div class="optGroup"><strong>'+t('旋律音色','Melody tone')+'</strong>'+select('sound',t('音色','Tone'),voices,cfg.sound)+'</div>'+
 '<div class="optGroup"><strong>'+t('節拍與循環','Timing')+'</strong><div class="row wrap"><label>'+t('預備','Count-in')+count+'</label><label>'+t('間隔','Gap')+gap+'</label>'+button('clickSolo',t('只播節拍器','Click only'),'','met')+'</div></div></div>';
 bind('moreAudio',()=>{
  advanced=!advanced;
  $('audioOptions').hidden=!advanced;
  $('moreAudio').setAttribute('aria-expanded',String(advanced));
  if(advanced)$('audioOptions').scrollIntoView({block:'nearest',behavior:'smooth'})
 });
 for(let [id,k] of [['pa','a'],['pb','b'],['alt','both'],['jam','jam'],['clickSolo','click']])bind(id,()=>start(k));
 bind('halt',stop);
 bind('loop',()=>{cfg.loop=!cfg.loop;$('loop').classList.toggle('on',cfg.loop);$('loop').setAttribute('aria-pressed',String(cfg.loop));save()});
 change('metro',v=>{cfg.metro=v;save()});
 bind('minus',()=>setTempo(cfg.bpm-1));bind('plus',()=>setTempo(cfg.bpm+1));
 $('minus').ariaLabel=t('減少 1 BPM','Decrease BPM');$('plus').ariaLabel=t('增加 1 BPM','Increase BPM');
 change('tempo',v=>setTempo(v||cfg.bpm));
 $('tempo').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
 $('tempo').oninput=e=>{let n=+e.target.value;if(n>=40&&n<=240){cfg.bpm=Math.round(n);engine.speed();$('speed').value=cfg.bpm;save()}};
 $('speed').oninput=e=>setTempo(e.target.value);
 for(let id of ['mel','pad','clickVol'])$(id).oninput=e=>{cfg[id]=+e.target.value;engine.volume();save()};
 for(let id of ['div','count','gap','pattern','sound','style','back','br','bk'])change(id,v=>{
  if(id==='br')cfg.manual.r=+v;
  else if(id==='bk')cfg.manual.k=v;
  else cfg[id]=['count','div','gap'].includes(id)?+v:v;
  if(id==='pattern'&&['a','b','both'].includes(engine.kind))stop();
  backing();save()
 });
 backing();activity()
}
function render(){
 globalBar();selectors();matrix();board();player();save()
}
function refresh(reset=false){
 clearTimeout(previewTimer);

 pin=null;highlight=currentSide=null;
 sync(reset);
 if(!engine.update())toast(t('沒有獨有音','No unique notes'));
 const lines=position(cfg.pair[scaleIndex()],actualTune(),cfg.pos);
 if(lines&&cfg.lo===0)cfg.hi=Math.max(cfg.hi,...lines.map(x=>x[1]));
 render()
}
function popup(title,content){
 const d=$('dialog');
 d.innerHTML='<div class="row"><h2>'+title+'</h2>'+ib('close','close',t('完成','Done'))+'</div>'+content;
 bind('close',()=>d.close());if(!d.open)d.showModal()
}
function tuneChanged(v){
 cfg.tune=v;board();globalBar();if(v==='自訂調弦')customTune()
}
function customTune(){
 const notes=range(49).map(j=>[24+j,names[j%12]+(Math.floor(j/12)+1)]);
 popup(t('自訂調弦','Custom tuning'),cfg.tuning.map((m,i)=>'<label>'+t('第 '+(6-i)+' 弦','String '+(6-i))+select('tu'+i,t('弦','String ')+(6-i),notes,m)+'</label>').join(''));
 cfg.tuning.forEach((m,i)=>change('tu'+i,v=>{cfg.tuning[i]=+v;board()}))
}
function preferences(){
 popup(t('偏好設定','Preferences'),
 '<label>'+t('調弦','Tuning')+select('tuning',t('調弦選單','Choose tuning'),Object.keys(tuning),cfg.tune)+'</label>'+
 (cfg.tune==='自訂調弦'?button('editT',t('編輯調弦','Edit tuning')):'')+
 '<label>'+t('語言','Language')+select('language','Language',[['zh','繁體中文'],['en','English']],cfg.lang)+'</label>'+
 check('day',t('淺色主題','Light theme'),cfg.light)+check('hand',t('左手指板','Left-handed'),cfg.left)+
 '<hr><p>'+ (saved?t('設定會自動保存在這個瀏覽器。','Settings are saved in this browser.'):t('此瀏覽器無法儲存偏好。','Storage unavailable.'))+'</p>'+
 button('reset',t('恢復預設值','Reset defaults'),'','reset'));
 change('tuning',v=>{tuneChanged(v);if(v!=='自訂調弦')preferences()});bind('editT',customTune);
 change('language',v=>{cfg.lang=v;render();preferences()});
 change('day',v=>{cfg.light=v;render()});change('hand',v=>{cfg.left=v;board()});
 bind('reset',()=>{$('dialog').close();stop();cfg=defaults();engine.cfg=cfg;engine.volume();extra=false;advanced=false;previous='a';refresh();toast(t('已恢復預設值','Defaults restored'))})
}
function wheel(){
 popup(t('五度圈','Circle of fifths'),(cfg.mode==='ss'?select('target',t('轉調對象','Transpose'),[['both',t('兩組同根音','Set both roots')],['a','A'],['b','B']],'both'):'')+
 '<div class="wheel">'+range(12).map(j=>'<button data-root="'+j*7%12+'" style="left:'+(50+41*Math.sin(j*Math.PI/6))+'%;top:'+(50-41*Math.cos(j*Math.PI/6))+'%" class="'+(cfg.pair[0].r===j*7%12?'on':'')+'">'+names[j*7%12]+'</button>').join('')+'</div>');
 all('[data-root]').forEach(el=>el.onclick=()=>{
  const target=$('target')?.value||'a';cfg.pair.forEach((s,i)=>{if(target==='both'||target==='ab'[i])s.r=+el.dataset.root});
  $('dialog').close();refresh(true)
 })
}
function help(){
 popup('Scalework v1.0.0',t(
 '<p>右上角切換模式。音階選和弦時會按級數列出七和弦和三和弦。和弦選音階時只列出包含全部和弦音的同根音階。</p><p>點音級表標出所有同音位置，再點一次取消。金色是根音，白框是和弦音。點圖例可個別隱藏，滑桿圖示可調整範圍、和弦及縮放。</p><p>最上方是第 1 弦，弦名旁的 0 表示空弦。CAGED 是和弦形狀附近的把位範圍。3NPS 需七聲音階與標準弦間音程。雙指板依各自根音標音程，疊加時共同音依 A 計算。</p><p>Ambient Pad 持續鋪和弦。Full Groove 加入貝斯與鼓。切換音階、伴奏或速度時會延續拍點。進階設定可調整和弦來源、旋律音色、預備拍與循環間隔。只播放伴奏時不會加入示範旋律。</p><p>BPM 以四分音符為一拍。每拍可播 1、2、3 或 4 音。節拍器每四拍重音一次。預備拍只在開始時播放。只播放伴奏時會持續循環，各自伴奏每四拍切換一次。</p><p>空白鍵播放或停止。Esc 停止或退出全螢幕。點偏好設定還原預設值。</p>',
 '<p>Choose a mode at top right. Scale to chord lists diatonic sevenths and triads. Chord to scale finds parallel scales containing every chord tone.</p><p>Tap a degree or note in the table to highlight every matching fret. Tap again to clear. Gold marks roots, rings mark chord tones. Toggle legend items or use sliders for range, zoom and chords.</p><p>The first string is at the top. Fret 0 means open. CAGED shows approximate chord windows. 3NPS needs seven notes and standard string intervals. Split boards use individual roots. Overlay uses A for shared degrees.</p><p>Ambient Pad sustains the chord. Full Groove adds bass and drums. Switching scales, styles or tempo keeps the beat. Advanced controls the backing chord, melody tone, count-in and loop gap. Backing only omits the lead.</p><p>BPM counts quarter notes. Choose 1, 2, 3 or 4 notes per beat. The metronome accents every fourth beat starting on beat 1. Count-in plays once. Backing only repeats continuously and alternates individual chords every four beats.</p><p>Space plays or stops. Esc stops or exits fullscreen. Reset from Preferences.</p>'))
}
$('neck').onclick=e=>{
 const el=e.target.closest('.finger');if(!el)return;
 if(['a','b','both'].includes(engine.kind))stop();
 const m=+el.dataset.midi;engine.preview(m);currentSide=+el.dataset.side;light(m);
 $('now').textContent=spelling(m,currentSide)+(Math.floor(m/12)-1);
 clearTimeout(previewTimer);previewTimer=setTimeout(()=>{currentSide=null;light(null);if(!engine.kind)$('now').textContent=''},900)
};
document.addEventListener('keydown',e=>{
 if($('dialog').open)return;
 if(e.key==='Escape'){if(focus){if(!document.fullscreenElement)toggleFocus()}else{stop();pin=null;mark()}return}
 if((e.key==='Enter'||e.code==='Space')&&e.target.matches('.finger')){
  e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));return
 }
 if(e.code==='Space'&&!e.repeat&&!e.target.matches('select,input,textarea,[contenteditable]')){
  e.preventDefault();if(engine.kind)stop();else start(previous==='jam'&&!beds(cfg)[0]?'a':previous)
 }
});
let resizeTimer;
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(draw,90)});
window.addEventListener('pagehide',()=>engine.stop());
sync();render()
