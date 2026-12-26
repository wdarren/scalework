const names='C C♯ D E♭ E F F♯ G A♭ A B♭ B'.split(' '),sharp='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' '),flat='C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' '),deg='1 ♭2 2 ♭3 3 4 ♭5 5 ♭6 6 ♭7 7'.split(' '),sol='Do Di Re Me Mi Fa Fi Sol Le La Te Ti'.split(' ');
const scales={'Major (Ionian)':'024579b',Dorian:'023579a',Phrygian:'013578a',Lydian:'024679b',Mixolydian:'024579a','Aeolian (Natural Minor)':'023578a',Locrian:'013568a','Minor Pentatonic':'0357a','Major Pentatonic':'02479','Blues':'03567a','Major Blues':'023479','Harmonic Minor':'023578b','Melodic Minor':'023579b','Phrygian Dominant':'014578a','Whole Tone':'02468a','Diminished (W–H)':'0235689b','自訂音階':''};
const chords={maj:'047',m:'037',maj7:'047b',m7:'037a','7':'047a',sus4:'057',m7b5:'036a',dim7:'0369'};
const tuning={'Standard E':[40,45,50,55,59,64],'Drop D':[38,45,50,55,59,64],'E♭ Standard':[39,44,49,54,58,63],'D Standard':[38,43,48,53,57,62],DADGAD:[38,45,50,55,57,62],'Open G':[38,43,50,55,59,62],'自訂調弦':[40,45,50,55,59,64]};
Object.assign(chords,{dim:'036',aug:'048',mMaj7:'037b','maj7♯5':'048b',sus2:'027','5':'07','單音':'0'});
const chordNames=['maj7','m7','7','m7b5','dim7','mMaj7','maj7♯5','maj','m','dim','aug','sus4','sus2','5'];
const scaleKeys=Object.keys(scales);
const range=n=>Array.from({length:n},(_,i)=>i),mod=x=>((x%12)+12)%12;
const decode=s=>[...s].map(c=>parseInt(c,16)),mk=(r,k)=>({r,k,custom:[0,3,5,7,10]});
const ints=s=>s.k==='自訂音階'?s.custom:decode(scales[s.k]??chords[s.k]);
const pcs=s=>ints(s).map(d=>mod(s.r+d)),within=(s,a)=>pcs(s).every(p=>a.includes(p));
const same=(a,b)=>!!a&&!!b&&a.r===b.r&&a.k===b.k;
const chord=s=>Object.hasOwn(chords,s.k);
function degree(p,s){
 let d=mod(p-s.r);
 if(d===6&&s.k==='Lydian')return '♯4';
 if(d===8&&['aug','maj7♯5','Whole Tone'].includes(s.k))return '♯5';
 if(d===9&&s.k==='dim7')return '♭♭7';
 if(d===6&&s.k==='Whole Tone')return '♯4';
 return deg[d];
}
function note(p,s,acc=0){
 p=mod(p);
 if(acc===1)return sharp[p];if(acc===2)return flat[p];
 if(!s)return names[p];
 const d=mod(p-s.r),intervals=ints(s),j=intervals.indexOf(d),root=names[s.r];
 if(d===0)return root;
 if(j<0)return names[p];
 let number=+degree(p,s).slice(-1);
 if(intervals.length===7&&s.k!=='自訂音階')number=j+1;
 const letters='CDEFGAB',letter=letters[(letters.indexOf(root[0])+number-1)%7],delta=mod(p-names.indexOf(letter));
 if(delta===0||delta===1||delta===11)return letter+(delta===1?'♯':delta?'♭':'');
 return root.includes('♭')?flat[p]:sharp[p];
}
function harmonic(s){
 const a=pcs(s),out=[];
 if(a.length===7){
  for(const size of [4,3])a.forEach((r,j)=>{
   const code=range(size).map(n=>mod(a[(j+2*n)%7]-r).toString(16)).join('');
   const k=chordNames.find(x=>chords[x]===code);
   if(k)out.push({...mk(r,k),roman:['I','II','III','IV','V','VI','VII'][j]});
  });
 }
 if(!out.length)for(const r of a)for(const k of chordNames){let c=mk(r,k);if(within(c,a))out.push(c)}
 return out.length?out:[mk(s.r,'單音')];
}
function compatible(c){
 let a=scaleKeys.slice(0,-1).map(k=>mk(c.r,k)).filter(s=>within(c,pcs(s)));
 if(!a.length)a.push({...mk(c.r,'自訂音階'),custom:ints(c)});
 return a;
}
function own(s){return chord(s)?s:harmonic(s).find(c=>c.r===s.r)||mk(s.r,'單音')}
function common(a,b){
 const notes=pcs(a).filter(p=>pcs(b).includes(p));
 for(const r of new Set([a.r,b.r,...notes])){
  const k=chordNames.find(k=>within(mk(r,k),notes));if(k)return mk(r,k)
 }
 return null
}
function beds(cfg){
 if(cfg.style==='off')return [null,null];
 const {mode,pair:[a,b],back,manual}=cfg;
 if(back==='each'&&mode!=='solo')return [own(a),own(b)];
 let c=null;
 if(back==='custom')c=manual;
 else if(back!=='off')c=mode==='solo'?own(a):mode==='sc'?b:mode==='cs'?a:common(a,b);
 return [c,c]
}
function phrase(cfg,i,random=Math.random){
 const {pair,pattern,mode}=cfg,s=pair[i],a=ints(s),u=[...a,12],down=[...u].reverse();
 let line;
 switch(pattern){
 case 'up':line=u;break;
 case 'down':line=down;break;
 case 'lick':line=[0,2,4,5,6,5,4,2,1,3,5,7,6,4,2,0].map(j=>u[Math.round(j*a.length/7)]);break;
 case 'diff':line=a.filter(d=>!pcs(pair[1-i]).includes(mod(s.r+d)));break;
 case 'thirds':line=a.flatMap((v,j)=>[v,a[(j+2)%a.length]+12*Math.floor((j+2)/a.length)]);break;
 case 'group3':case 'group4':{
  const size=pattern==='group3'?3:4;
  line=u.length<size?u:range(u.length-size+1).flatMap(j=>u.slice(j,j+size));break;
 }
 case 'random':{
  line=[...u];for(let j=line.length-1;j>0;j--){let k=Math.floor(random()*(j+1));[line[j],line[k]]=[line[k],line[j]]}break
 }
 case 'arp':{
  const c=chord(s)?s:(mode==='sc'||mode==='cs')?pair[1-i]:own(s);
  return [...ints(c),12].map(v=>48+c.r+v)
 }
 default:line=u.concat(down.slice(1))
 }
 return line.map(v=>48+s.r+v)
}
// Low-to-high string fret windows. A 3NPS position walks 18 consecutive scale tones.
function position(s,tu,pos){
 if(!pos)return null;
 if(pos<=5){
  let base=mod(s.r-[0,9,7,4,2][pos-1]-tu[0]+40);
  return range(6).map(()=>[Math.max(0,base-1),base+3]);
 }
 const a=ints(s);
 if(a.length!==7||!tu.every((m,i)=>m-tu[0]===tuning['Standard E'][i]-40))return null;
 const base=tu[0]+mod(s.r+a[pos-6]-tu[0])-a[pos-6];
 const pitch=j=>base+a[j%7]+12*Math.floor(j/7);
 const windows=tu.map((m,i)=>[pitch(pos-6+i*3)-m,pitch(pos-4+i*3)-m]);
 return windows.some(([lo])=>lo<0)?windows.map(([lo,hi])=>[lo+12,hi+12]):windows;
}
export {names,deg,sol,scales,scaleKeys,chords,chordNames,tuning,range,mod,mk,ints,pcs,same,chord,degree,note,harmonic,compatible,own,common,beds,phrase,position}
