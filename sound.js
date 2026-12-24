'use strict';
// Everything you hear. River, wind, rain, rod, reel and the menu tune are made here from scratch; birds and animals are recordings.
// Browsers stay silent until the first click or key, so nothing is built before that.

const SOUNDS={water:['River and weather',.3],birds:['Birds and animals',.7],gear:['Rod, reel and fish',.8],music:['Menu music',.45],voice:['Guide voice',.8]};
const vol=Object.fromEntries(Object.entries(SOUNDS).map(([k,v])=>[k,v[1]])); let muted=false, voiceName='', voiceOn=false;      // the guide only speaks when it is turned on in the menu
try{ const s=JSON.parse(localStorage.getItem('fly.sound')||'{}'); for(const k in vol) if(Number.isFinite(s[k])) vol[k]=clamp01(s[k]); muted=!!s.muted; voiceName=s.voiceName||''; voiceOn=s.voiceOn===true; }catch{}
function clamp01(x){ return Math.min(1,Math.max(0,x)); }
const saveSound=()=>{ try{ localStorage.setItem('fly.sound',JSON.stringify({...vol,muted,voiceName,voiceOn})); }catch{} };

// strength by month; when: dawn, morning, midday, afternoon, dusk. low: cut rumble below this. gap: seconds between calls. (months from general field knowledge of the area, tuned)
const WILD={
  dipper:   {name:'American dipper',      m:[.5,.6,.9,1,.8,.6,.4,.3,.4,.5,.5,.5],  when:[1,1,.8,.8,.7], low:900, far:.6},
  robin:    {name:'American robin',       m:[0,0,.3,.9,1,1,.8,.3,.2,.1,0,0],       when:[1.5,.8,.3,.4,1.3], low:900, far:.7},
  goose:    {name:'Canada goose',         m:[.3,.3,.8,1,.7,.5,.4,.4,.7,.8,.5,.3],  when:[1,.8,.5,.6,1], low:200, far:.5},
  raven:    {name:'Common raven',         m:[.8,.8,.8,.6,.4,.4,.4,.4,.5,.6,.8,.8], when:[.7,1,1,1,.5], low:300, far:.5},
  killdeer: {name:'Killdeer',             m:[0,0,.2,.8,.9,.8,.6,.3,.1,0,0,0],      when:[1,1,.7,.7,1], low:900, far:.5},
  throat:   {name:'Common yellowthroat',  m:[0,0,0,0,.5,1,.8,.2,0,0,0,0],          when:[1.4,1.2,.5,.5,.6], low:1200, far:.7},
  redwing:  {name:'Red-winged blackbird', m:[0,0,.2,1,1,.9,.5,.1,0,0,0,0],         when:[1.3,1.2,.7,.8,1], low:900, far:.7},
  crane:    {name:'Sandhill crane',       m:[0,0,.2,.8,.9,.7,.5,.5,.6,.1,0,0],     when:[1.3,.7,.3,.4,1], low:250, far:.4},
  savannah: {name:'Savannah sparrow',     m:[0,0,0,.1,.8,1,.7,.1,0,0,0,0],         when:[1.2,1.2,.7,.7,.7], low:2000, far:.6},
  vireo:    {name:'Warbling vireo',       m:[0,0,0,0,.4,1,.8,.2,0,0,0,0],          when:[1.2,1.2,.9,.7,.4], low:1100, far:.6},
  meadowlark:{name:'Western meadowlark',  m:[0,0,.2,.8,.9,.8,.4,.1,0,0,0,0],       when:[1.3,1.2,.5,.5,.8], low:900, far:.5},
  snipe:    {name:"Wilson's snipe",       m:[0,0,0,.6,1,.9,.3,0,0,0,0,0],          when:[1.3,.3,0,0,1.5], low:200, far:.5},
  frogs:    {name:'Boreal chorus frogs',  m:[0,0,0,.7,1,.6,0,0,0,0,0,0],           when:[.6,0,0,0,1.5], low:700, far:.35, long:true},
  chorus:   {name:'Dawn chorus',          m:[0,0,0,.4,1,1,.6,0,0,0,0,0],           when:[1.8,0,0,0,0], low:900, far:.5, long:true},
  coyote:   {name:'Coyotes',              m:[.4,.5,.4,.3,.2,.2,.2,.3,.4,.4,.4,.4], when:[.7,0,0,0,1], low:450, high:2600, far:.25, long:true},
  elk:      {name:'Bull elk',             m:[0,0,0,0,0,0,0,.1,1,.7,0,0],           when:[1.4,.4,0,.2,1.5], low:250, far:.3, long:true},
};
let AC=null, bus={}, amb=null, wild={}, cues={}, tune=null, nextWild=4, nextThunder=20, loopAt=-1e9, reelPhase=0, heard=[];
const isLive=()=>performance.now()-loopAt<250;                   // false while tests run the game faster than real time
const R01=()=>Math.random();

// ---- making the raw sounds ----
function buffer(sec,ch,fill){ const b=AC.createBuffer(ch,Math.round(sec*AC.sampleRate),AC.sampleRate); for(let c=0;c<ch;c++) fill(b.getChannelData(c),AC.sampleRate,c); return b; }
// one air bubble: a sine that rises a little and dies away. This is most of what running water is made of.
function bubble(d,sr,at,f,amp,rise,wrap){ const n=Math.min(Math.round(sr*22/f),sr*.12|0), a=Math.round(at*sr); let ph=0; for(let i=0;i<n;i++){ const t=i/n; ph+=2*Math.PI*f*(1+rise*t)/sr; const j=a+i, k=wrap?j%d.length:j; if(k<d.length) d[k]+=Math.sin(ph)*amp*Math.exp(-5.2*t)*Math.min(1,i/(sr*.0012)); } }
function noiseLoop(sec,color){ return buffer(sec,2,(d,sr)=>{ const x=Math.round(sr*.5), n=d.length, e=new Float32Array(x); let a=0,b=0,c=0; const s=()=>{ const w=R01()*2-1; if(color==='white') return w*.5; a=.99765*a+w*.0990460; b=.963*b+w*.2965164; c=.57*c+w*1.0526913; return color==='pink'?(a+b+c+w*.1848)*.11:a*.35; };
  for(let i=0;i<4000;i++) s(); for(let i=0;i<n;i++) d[i]=s(); for(let i=0;i<x;i++) e[i]=s(); for(let i=0;i<x;i++){ const k=i/x; d[i]=d[i]*Math.sqrt(k)+e[i]*Math.sqrt(1-k); } }); }
function bubbleLoop(sec,rate,lo,hi,amp){ return buffer(sec,2,(d,sr)=>{ // bubbles come in gurgles, not evenly
  let pace=1; for(let t=0;t<sec;t+=-Math.log(1-R01())/(rate*pace)){ if(R01()<.03) pace=.35+R01()*1.9; const f=lo*Math.pow(hi/lo,Math.pow(R01(),1.4)); bubble(d,sr,t,f,amp*Math.pow(R01(),2.2)*Math.sqrt(lo*2/f),.04+R01()*.25,true); } }); }
function splashBuf(k){ return buffer(.35+k*.8,2,(d,sr)=>{ let lp=0,hp=0; const T=.05+k*.16; for(let i=0;i<d.length;i++){ const t=i/sr, w=R01()*2-1; lp+=(w-lp)*(.55-.35*Math.min(1,t/T/2)); hp+=(lp-hp)*.03; d[i]=(lp-hp)*Math.min(1,t/.004)*Math.exp(-t/T)*.5*(.4+k); } const n=10+k*95|0; for(let i=0;i<n;i++) bubble(d,sr,.012+Math.pow(R01(),1.6)*(.12+k*.6),350*Math.pow(6,R01())/(1+k*.35),.09+.10*R01(),.1+R01()*.5,false); }); }
function plopBuf(){ return buffer(.16,1,(d,sr)=>{ bubble(d,sr,.004,650+R01()*700,.5,.5+R01()*.6); bubble(d,sr,.03+R01()*.02,1200+R01()*900,.18,.5); for(let i=0;i<sr*.012;i++) d[i]+=(R01()*2-1)*.10*(1-i/(sr*.012)); }); }
function clickBuf(f){ return buffer(.030,1,(d,sr)=>{ for(let i=0;i<d.length;i++){ const t=i/sr; d[i]=(Math.sin(6.283*f*t)*.5+Math.sin(6.283*f*1.73*t)*.35+Math.sin(6.283*f*2.61*t)*.2)*Math.exp(-t*260)+(R01()*2-1)*.5*Math.exp(-t*1500); } }); }

// ---- the menu tune: a slow fingerpicked guitar, written for this game and played by a plucked-string model ----
const CHORDS=[['G2','D3','G3','B3','D4'],['D2','A2','F#3','A3','D4'],['E2','B2','G3','B3','E4'],['C3','G3','C4','E4','G4'],['G2','D3','G3','B3','D4'],['C3','G3','C4','E4','G4'],['A2','E3','A3','C4','E4'],['D2','A2','D3','A3','D4']];
const PICK=[0,2,1,3,0,2,4,3], SONG=[[0,'B4'],[3,'A4'],[4,'G4'],[8,'A4'],[11,'F#4'],[14,'D4'],[16,'G4'],[20,'B4'],[22,'D5'],[24,'E5'],[27,'D5'],[29,'B4'],[32,'D5'],[35,'B4'],[36,'G4'],[40,'E4'],[43,'G4'],[45,'A4'],[48,'C5'],[51,'B4'],[53,'A4'],[56,'A4'],[60,'F#4']];
const noteHz=n=>{ const m=n.match(/([A-G]#?)(\d)/); return 440*Math.pow(2,(['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'].indexOf(m[1])-9)/12+(+m[2]-4)); };
async function makeTune(){
  const eighth=.36, bars=8, rounds=2, len=bars*8*eighth*rounds, sr=AC.sampleRate, n=Math.round(len*sr), L=new Float32Array(n), R=new Float32Array(n), jobs=[];
  for(let r=0;r<rounds;r++) for(let b=0;b<bars;b++){ for(let i=0;i<8;i++){ if(R01()<.06&&i%4) continue; const c=CHORDS[b], t=(r*bars*8+b*8+i)*eighth+(i?R01()*.014:0); jobs.push([t,noteHz(c[PICK[i]]),(i===0?.60:i===4?.46:.30)*(.88+R01()*.24),3.0,-.18+.10*PICK[i]]); } }
  for(const [i,k] of SONG) jobs.push([(bars*8+i)*eighth+.004+R01()*.012,noteHz(k),.50*(.9+R01()*.2),3.2,.22]);
  let done=performance.now(); for(const [t,f,v,dur,pan] of jobs){                                     // Karplus-Strong string with a soft fingertip pluck
    const P=sr/f+.5, p=P|0, fr=P-p, s=new Float32Array(p+2); let lp=0; const soft=.16+.22*v; for(let i=0;i<p+2;i++){ lp+=((R01()*2-1)-lp)*soft; s[i]=lp; } let mean=0; for(const x of s) mean+=x/s.length; const pluck=Math.round(p*.18); const q=Float32Array.from(s,(x,i)=>(x-mean)-(s[(i+p-pluck)%p]-mean)*.6);
    const a=Math.round(t*sr), m=dur*sr|0, damp=Math.pow(.001,1/(f*dur*.92)), g=v*1.5/Math.sqrt(soft), gl=g*Math.cos((pan+1)*Math.PI/4), gr=g*Math.sin((pan+1)*Math.PI/4); let j=0, ap=0, last=0, b1=0; for(let i=0;i<m;i++){ const x=q[j], k=j+1>=p?0:j+1, y=(x*(.5+.5*0)+q[k]*.5)*damp; const o=y*(1-fr)+last*fr; last=y; q[j]=o; j=k; b1+=(x-b1)*.35; const w=b1*Math.min(1,(m-i)/(sr*.3)), z=(a+i)%n; L[z]+=w*gl; R[z]+=w*gr; }
    if(performance.now()-done>10){ await new Promise(r=>setTimeout(r)); done=performance.now(); } }
  let peak=.01; for(let i=0;i<n;i++) peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i])); const b=AC.createBuffer(2,n,sr); for(const [c,d] of [[0,L],[1,R]]) b.copyToChannel(d.map(x=>x/peak*.8),c); return b;
}
function roomBuf(sec,bright){ return buffer(sec,2,(d,sr)=>{ let lp=0; for(let i=0;i<d.length;i++){ const t=i/d.length; lp+=((R01()*2-1)-lp)*(bright*(1-t*.8)); d[i]=lp*Math.pow(1-t,3); } }); }

// ---- wiring ----
const loop=(b,to,type,f,q=.7)=>{ const s=AC.createBufferSource(); s.buffer=b; s.loop=true; const g=AC.createGain(); g.gain.value=0; let n=s; if(type){ const k=AC.createBiquadFilter(); k.type=type; k.frequency.value=f; k.Q.value=q; s.connect(k); n=k; g.filter=k; } n.connect(g); g.connect(to); s.start(0,R01()*b.duration); g.src=s; return g; };
function startSound(){
  if(AC){ if(AC.state!=='running'&&AC.state!=='closed'&&!document.hidden) AC.resume().catch(()=>{}); return; }
  try{ AC=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'}); }catch{ return; }
  const out=AC.createDynamicsCompressor(); out.threshold.value=-12; out.ratio.value=3.5; out.knee.value=14; out.attack.value=.004; bus.all=AC.createGain(); bus.all.gain.value=muted?0:1; bus.all.connect(out); out.connect(AC.destination);
  bus.duck=AC.createGain(); bus.duck.connect(bus.all); for(const k of ['water','birds','gear','music','voice']){ bus[k]=AC.createGain(); bus[k].gain.value=vol[k]; bus[k].connect(k==='music'||k==='voice'?bus.all:bus.duck); }
  const air=AC.createConvolver(); air.buffer=roomBuf(1.7,.35); const ag=AC.createGain(); ag.gain.value=.5; air.connect(ag); ag.connect(bus.birds); bus.air=air;       // sound carried across the valley
  const room=AC.createConvolver(); room.buffer=roomBuf(1.6,.5); const rg=AC.createGain(); rg.gain.value=.35; room.connect(rg); rg.connect(bus.music); bus.room=room;
  const pink=noiseLoop(9,'pink'), brown=noiseLoop(11,'brown'), white=noiseLoop(7,'white'), W=bus.water;
  amb={ deep:loop(brown,W,'lowpass',240), wash:loop(pink,W,'bandpass',620,.45), lap:loop(bubbleLoop(13,150,320,1500,.20),W,'lowpass',2600), trickle:loop(bubbleLoop(10,95,900,3600,.13),W),
    windLow:loop(pink,W,'bandpass',260,.8), pines:loop(white,W,'bandpass',2100,.6), grass:loop(white,W,'highpass',4200), rain:loop(white,W,'bandpass',5200,.35), drops:loop(bubbleLoop(8,420,1500,6500,.16),W), rod:loop(white,bus.gear,'bandpass',500,1.3), line:loop(white,bus.gear,'bandpass',2600,.9) };
  amb.one={ splash:[.12,.3,.6,1].map(splashBuf), plop:[0,1,2,3].map(plopBuf), snap:clickBuf(900) };
  loadWild(); if(voiceOn) loadVoice(); loadReel();
}
function play(b,{to=bus.gear,gain=1,rate=1,pan=0,at=0,low=0,high=0,from=0,dur,fade=0,wet}={}){ if(!AC||!b) return null;
  const s=AC.createBufferSource(), g=AC.createGain(), p=AC.createStereoPanner(), t=AC.currentTime+at; s.buffer=b; s.playbackRate.value=rate; p.pan.value=Math.max(-1,Math.min(1,pan)); let n=s;
  for(const [type,f] of [['highpass',low],['lowpass',high]]) if(f){ const k=AC.createBiquadFilter(); k.type=type; k.frequency.value=f; n.connect(k); n=k; }
  const T=dur??b.duration/rate; if(fade){ g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(gain,t+fade); g.gain.setValueAtTime(gain,t+Math.max(fade,T-fade)); g.gain.linearRampToValueAtTime(0,t+T); } else g.gain.value=gain;
  n.connect(g); g.connect(p); p.connect(to); if(wet) p.connect(wet); s.start(t,from,dur!==undefined?dur*rate+.05:undefined); return s; }
const pick1=a=>a[R01()*a.length|0], panOf=p=>Math.sin(Math.atan2(p[0],p[1])-look.x)*.9, near=p=>Math.min(1.1,8/(3+Math.hypot(p[0],p[1])));
// Things that happen in the game call this. Silent while tests step the game faster than real time.
function hear(what,p,k=.5){ if(!AC||!isLive()||AC.state!=='running') return; const o=amb.one, at=p?{pan:panOf(p),gain:near(p)}:{pan:0,gain:1};
  if(what==='splash') play(o.splash[Math.min(3,Math.floor(k*3.2))],{...at,gain:at.gain*(.9+k*1.7),rate:.9+R01()*.25-.12*k});
  if(what==='land'){ play(pick1(o.plop),{...at,gain:at.gain*(.5+1.0*k),rate:1.1+R01()*.4}); if(k>.25) play(o.splash[k>.6?1:0],{...at,gain:at.gain*k*1.5,rate:1.25}); }
  if(what==='rise') play(pick1(o.plop),{...at,gain:at.gain*(.35+.7*k),rate:.62+R01()*.25});
  if(what==='snap') play(o.snap,{gain:1.1,rate:1.3});
  if(what==='mend'){ stirLine(.5); play(o.splash[0],{pan:.1,gain:.45,rate:1.5,at:.12}); play(pick1(o.plop),{gain:.3,rate:1.8,at:.34}); }
}
let lineStir=0; const stirLine=k=>{ lineStir=Math.min(1,lineStir+k); };

let gust=.5, gustTo=.5, gustT=0;
function soundFrame(dt){                                       // called once for every frame that is shown
  loopAt=performance.now(); if(!AC||AC.state!=='running') return; const t=AC.currentTime, S1=(g,v,s=.4)=>g.gain.setTargetAtTime(v,t,s), d=day, inMenu=menuOpen();
  S1(bus.duck,inMenu||cardOpen()?.35:busyTalking()?.62:1,busyTalking()?.12:.5); S1(bus.all,muted?0:1,.05);
  gustT-=dt; if(gustT<0){ gustTo=.25+R01()*.95; gustT=1.5+R01()*4; } gust+=(gustTo-gust)*(1-Math.exp(-dt*.8));
  const f=d.flowK, hush=1-.35*d.ground-.2*d.ice, blow=Math.min(1.3,d.mph/18), w=blow*blow*gust+.02*blow;
  S1(amb.deep,.075*f*f*hush); S1(amb.wash,.52*Math.pow(f,1.8)*hush); S1(amb.lap,1.05*f*hush); S1(amb.trickle,1.5*(1.25-.4*f)*hush); amb.wash.filter.frequency.setTargetAtTime(520+260*f,t,1);
  S1(amb.windLow,.95*w,.3); amb.windLow.filter.frequency.setTargetAtTime(190+260*gust*blow,t,.4); S1(amb.pines,.22*w,.3); amb.pines.filter.frequency.setTargetAtTime(1500+900*gust,t,.4); S1(amb.grass,.07*w*(1-d.ground),.2);
  S1(amb.rain,.17*d.rain,.8); S1(amb.drops,.62*d.rain,.8);
  // the rod's whistle follows how fast it really moves; the line hisses while the loop unrolls
  const v=Math.abs(rodVel), c=cast, sw=c?Math.min(1,Math.pow(v/9,2)):fight?0:Math.min(.25,Math.pow(v/12,2)); amb.rod.gain.setTargetAtTime(sw*2.3,t,.025); amb.rod.filter.frequency.setTargetAtTime(260+95*v,t,.03);
  const un=c&&(c.phase==='loop'?Math.max(0,1-(clock-c.tl)/.75):c.phase==='pause'?Math.max(0,.6-(clock-c.ts)):0); lineStir*=Math.exp(-dt*7); amb.line.gain.setTargetAtTime(.42*(un||0)+.55*lineStir,t,.03); amb.line.filter.frequency.setTargetAtTime(1900+1500*(un||lineStir),t,.05);
  reelSound(dt); wildLife(dt,inMenu); music(inMenu); guide(dt);
}
let lastL=null;
// A real Hardy Angel fly reel: single clicks played as fast as the spool turns, and a recording of line being torn off for the fast runs.
let reelNow=0, reelRun=null, reelLast=0;
async function loadReel(){ const get=async n=>AC.decodeAudioData(await (await fetch(`assets/sounds/${n}.wav?v=58`)).arrayBuffer()); try{ const [c,r]=await Promise.all([get('reel-clicks'),get('reel-run')]); reelRun=loop(r,bus.gear); amb.one.click=c; }catch{} }
function click(gain,at=0,rate=1){ const c=amb.one.click; if(!c) return; let i=R01()*16|0; if(i===reelLast) i=(i+5)%16; reelLast=i; play(c,{at,gain:gain*(.8+R01()*.3),pan:.22,rate:rate*(.985+R01()*.03),from:i*.04,dur:.027}); }
const reelRate=v=>v>0?v*26:-v*24;                        // clicks in a second for line leaving (+) or coming in (-), in metres a second
// Winding in with no fish on: the same reel, turned gently by hand. Taps and wheel notches bring line in all at once, so they are spread over a short turn of the handle.
let wound=0, crank=0; const windIn=m=>{ if(isLive()){ wound=Math.min(.6,wound+m); stirLine(m*.35); } };
function windSound(dt){
  if(fight||cast||menuOpen()) wound=0; if(wound<=0) return;
  const v=Math.min(1.6,Math.max(.5,wound/.12)), rate=v*16*(1+.16*Math.sin(crank)), was=reelPhase; crank+=v*dt*4.2; wound=Math.max(0,wound-v*dt); reelPhase+=rate*dt;      // the hand pushes and pulls a little on each turn
  for(let k=Math.floor(was)+1;k<=reelPhase;k++) click(.32,Math.max(0,(k-was)/rate)); }
function reelSound(dt){
  windSound(dt);
  const g=fight, t=AC.currentTime, v=g&&lastL!==null?(g.L-lastL)/dt:0; lastL=g?g.L:null; reelNow+=(v-reelNow)*(1-Math.exp(-dt/.05)); if(!g) reelNow=0;
  const out=reelNow>.12, inn=reelNow<-.12, rate=out||inn?Math.min(out?110:36,reelRate(reelNow)):0, fast=out?clamp01((rate-38)/22):0;
  if(reelRun){ reelRun.gain.setTargetAtTime(fast*(.62+.38*clamp01(rate/110)),t,fast?.03:.045); reelRun.src.playbackRate.setTargetAtTime(Math.min(1.3,Math.max(.72,rate/84)),t,.05); }
  if(!rate||fast>=1) return; const was=reelPhase; reelPhase+=rate*dt; for(let k=Math.floor(was)+1;k<=reelPhase;k++) click((out?.62:.36)*(1-fast*.8),Math.max(0,(k-was)/rate),out?.95:1); }

// ---- birds and animals ----
async function loadWild(){ try{ const r=await fetch('assets/sounds/cues.json?v=58'); if(r.ok) cues=await r.json(); }catch{} }
function want(k){ if(k in wild||!cues[k]) return; wild[k]=null; fetch(`assets/sounds/${k}.mp3?v=58`).then(r=>r.arrayBuffer()).then(b=>AC.decodeAudioData(b)).then(b=>{ wild[k]=b; }).catch(()=>{}); }      // only what lives here this month is loaded
function wildOdds(d){ const i=Object.keys(TIMES).indexOf(d.time), calm=(1-.75*Math.min(1,d.mph/22))*(1-.7*d.rain)*(1-.5*d.snowfall); return Object.keys(WILD).map(k=>[k,RIVERS[d.river].quiet?.includes(k)?0:WILD[k].m[d.month]*WILD[k].when[i]*(k==='frogs'?1-.3*Math.min(1,d.mph/22):calm)]); }
function wildLife(dt,quiet){
  const all=wildOdds(day); for(const [k,p] of all) if(p>0) want(k); const storm=day.rain>.55&&day.month>=4&&day.month<=8; if(storm) want('thunder');
  if(quiet) return; if(storm){ nextThunder-=dt; if(nextThunder<0){ nextThunder=35+R01()*70; callOut('thunder',{far:1.3}); } }
  nextWild-=dt; if(nextWild>0) return; const odds=all.filter(([k])=>wild[k]&&heard[0]!==k), sum=odds.reduce((a,b)=>a+b[1],0); nextWild=(5+R01()*14)/Math.min(1.3,Math.max(.22,sum/5)); if(!sum) return;
  let r=R01()*Math.max(sum,.8); for(const [k,p] of odds){ if((r-=p)<0){ callOut(k,WILD[k]); break; } } }
function callOut(k,o){ const b=wild[k], c=cues[k]; if(!b||!c) return null; const [from,dur,g]=pick1(c), dist=R01(), gain=g*(1-.62*dist)*(.55+.5*(o.far||.5)); heard.unshift(k); heard.length=Math.min(heard.length,12); return play(b,{to:bus.birds,wet:bus.air,gain,from,dur,fade:Math.min(o.long||k==='thunder'?1.2:.25,dur/3),pan:R01()*1.7-.85,low:o.low||0,high:Math.min(o.high||20000,11000-7500*dist)}); }

// ---- menu music: only while the menu is open ----
let tuneSrc=null, tuneG=null, tuneBusy=false, tuneOff=0;
function music(on){ const t=AC.currentTime; if(on&&!tune&&!tuneBusy){ tuneBusy=true; makeTune().then(b=>{ tune=b; }); }
  if(on&&tune&&!tuneSrc&&vol.music>0){ tuneG=AC.createGain(); tuneG.gain.setValueAtTime(0,t); tuneG.gain.linearRampToValueAtTime(1,t+1.6); const body=AC.createBiquadFilter(); body.type='peaking'; body.frequency.value=210; body.gain.value=4; body.Q.value=.9; tuneSrc=AC.createBufferSource(); tuneSrc.buffer=tune; tuneSrc.loop=true; tuneSrc.connect(body); body.connect(tuneG); tuneG.connect(bus.music); tuneG.connect(bus.room); tuneSrc.start(t,tuneOff%tune.duration); tuneSrc.t0=t-tuneOff; }
  if(!on&&tuneSrc){ tuneOff=t-tuneSrc.t0; tuneG.gain.cancelScheduledValues(t); tuneG.gain.setValueAtTime(tuneG.gain.value,t); tuneG.gain.linearRampToValueAtTime(0,t+.9); tuneSrc.stop(t+1); tuneSrc=null; } }

// ---- the guide: recorded lines, made on this computer with a free voice model (tools/make_voice.py). Nothing is sent anywhere. ----
const VOICES={am_michael:'Michael, American man',af_heart:'Heart, American woman',am_fenrir:'Fenrir, American man',bf_emma:'Emma, British woman'};
let LINES={}, said={}, talking=null, talkEnd=0; const told={}, spoken=[], lastPick={}; let talkAt=-99;
const theVoice=()=>VOICES[voiceName]?voiceName:'am_michael';
async function loadVoice(){ const v=theVoice(); if(said.of===v) return; const mine=said={of:v}; try{ if(!Object.keys(LINES).length) LINES=await (await fetch('assets/voice/lines.json?v=58')).json(); }catch{ return; }
  const all=Object.entries(LINES).flatMap(([k,a])=>a.map((_,i)=>`${k}_${i}`)); all.sort((a,b)=>/^sample/.test(b)-/^sample/.test(a));
  await Promise.all(all.map(k=>fetch(`assets/voice/${v}/${k}.mp3?v=58`).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>AC.decodeAudioData(b)).then(b=>{ mine[k]=b; }).catch(()=>{}))); }
function hush(){ if(!talking) return; const t=AC.currentTime; talking.g.gain.setTargetAtTime(0,t,.025); talking.s.forEach(s=>{ try{ s.stop(t+.15); }catch{} }); talking=null; talkEnd=0; }
const busyTalking=()=>AC.currentTime<talkEnd;
// key: what the tip is about. lines: one or more recordings, played one after the other. most: how often it may be said in one visit. gap: seconds before it may be said again. now: cut in.
function speak(key,lines,{most=3,gap=40,now=false}={}){
  if(!AC||AC.state!=='running'||!isLive()||muted||!voiceOn||vol.voice<=0) return false; const t=performance.now()/1000, h=told[key]??={n:0,at:-999}; if(h.n>=most||t-h.at<gap||(!now&&(t-talkAt<7||busyTalking()))) return false;
  const ids=[lines].flat().map(k=>{ const n=(LINES[k]||[]).length; if(!n) return null; let i=R01()*n|0; if(n>1&&i===lastPick[k]) i=(i+1)%n; lastPick[k]=i; return `${k}_${i}`; }).filter(k=>k&&said[k]); if(!ids.length) return false;
  hush(); const g=AC.createGain(); g.connect(bus.voice); let at=AC.currentTime+.01; const s=ids.map(k=>{ const s=AC.createBufferSource(); s.buffer=said[k]; s.connect(g); s.start(at); at+=said[k].duration+.28; return s; });
  talking={g,s}; talkEnd=at; h.n++; h.at=t; talkAt=t; spoken.push(ids.map(k=>{ const m=k.match(/(.*)_(\d+)$/); return LINES[m[1]][+m[2]]; }).join(' ')); return true; }
let dragFor=0, wasFight=false, greeted='', idle=0;
function dayAdvice(){ const h=hatch().filter(x=>x.id!=='baitfish'&&x.v>.2), w=day.water, more=w<40?'water_cold':w>=67?'water_warm':day.murk>.45?'water_high':day.low?'light_low':null; return [`hatch_${h.length?h[0].id:'none'}`,more].filter(Boolean); }
function guide(dt){
  if(menuOpen()||cardOpen()){ idle=0; return; } const sig=[trip.month,trip.time,trip.weather,trip.seed,trip.today,trip.spot].join(); idle+=dt;
  if(greeted!==sig&&idle>2.5&&!cast&&!fight&&!take){ if(speak('day'+sig,dayAdvice(),{most:1})) greeted=sig; }
  dragFor=drift.dragging&&drift.afloat&&!mend&&!cast&&!fight&&!take&&FLIES[trip.fly].kind!=='streamer'?dragFor+dt:0;
  if(dragFor>1.2&&lineOut()<=25) speak('drag','drag',{most:4,gap:35});
  const g=fight; if(g){ const m=tippetHolds(); if(g.T>m*.82) speak('tight','tight',{most:4,gap:14,now:true}); else if(g.slackT>.7) speak('loose','loose',{most:4,gap:14,now:true}); else if(g.mode==='tired'&&g.t>12) speak('tired','tired',{most:2,gap:60}); }
}
const ON_FISH={take:['set',{most:99,gap:1,now:true}],hooked:['on',{most:4,gap:20,now:true}],jump:['jump',{most:4,gap:12,now:true}],landed:['landed',{most:6,gap:10,now:true}],broke:['broke',{most:3,gap:20,now:true}],early:['early',{gap:30}],missed:['late',{gap:40}]};
function guideFish(k){ const f=ON_FISH[k]; if(f) speak(f[0],f[0],f[1]); }
const NOTES={'pause a little longer':'wait','let the line settle longer':'settle','start forward sooner':'late','match the speed of both strokes':'even','keep the stroke in line':'line','stop more sharply':'stop','draw back more slowly':'slow','push forward harder':'push','push forward before letting go':'drop'};
function guideCast(r){ if(r.dry||r.q>=.55) return; const n=r.notes&&NOTES[r.notes[0]]; if(n) speak('cast','cast_'+n,{most:4,gap:45}); }

// ---- menu controls ----
function setupSound(){
  $('sounds').innerHTML=Object.entries(SOUNDS).map(([k,[n]])=>`<label>${n}<input type="range" min="0" max="100" data-k="${k}" value="${Math.round(vol[k]*100)}"></label>`).join('')+`<label>Guide<select id="voice"></select></label><label class="tick"><input type="checkbox" id="guideon"${voiceOn?' checked':''}> Guide voice on</label><label class="tick"><input type="checkbox" id="mute"${muted?' checked':''}> Mute everything</label>`;
  $('voice').innerHTML=Object.entries(VOICES).map(([k,n])=>`<option value="${k}">${n}</option>`).join(''); $('voice').value=theVoice(); const level=$('sounds').querySelector('[data-k=voice]'), dim=()=>{ level.disabled=$('voice').disabled=!voiceOn; }; dim();
  $('sounds').addEventListener('input',e=>{ const k=e.target.dataset.k; if(!k) return; vol[k]=e.target.value/100; saveSound(); if(AC&&bus[k]) bus[k].gain.setTargetAtTime(vol[k],AC.currentTime,.05); });
  $('sounds').addEventListener('change',e=>{ if(e.target.dataset.k==='gear'&&AC) for(let i=0;i<14;i++) click(.5,i*.035); if(e.target.dataset.k==='voice'||e.target.id==='voice'||e.target.id==='guideon'){ if(e.target.id==='voice') voiceName=e.target.value; if(e.target.id==='guideon'){ voiceOn=e.target.checked; dim(); if(!voiceOn&&AC) hush(); } saveSound(); if(AC&&voiceOn){ loadVoice(); const v=theVoice(); let n=0; const go=()=>{ if(theVoice()!==v||!voiceOn) return; if(said.sample_0){ delete told.sample; speak('sample','sample',{now:true}); } else if(n++<60) setTimeout(go,50); }; go(); } } if(e.target.id==='mute') setMute(e.target.checked); });
  for(const e of ['pointerdown','keydown','pointerup','touchend','click']) addEventListener(e,startSound,{capture:true});      // a phone only allows sound once the finger lifts
  document.addEventListener('visibilitychange',()=>{ if(!AC) return; if(document.hidden){ AC.suspend(); } else AC.resume(); });
}
function setMute(on){ muted=on; $('mute').checked=on; saveSound(); if(on&&AC) hush(); if(AC) bus.all.gain.setTargetAtTime(on?0:1,AC.currentTime,.05); }
