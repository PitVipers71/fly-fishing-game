'use strict';
// Mouse, keyboard and PS5 controller, plus the on-screen hints. All three devices feed the same rod stroke.

const HINTS = {timing:'Line straightening bar', aim:'Aim marker', drag:'Drag and mend prompts', strike:'Strike cue', fight:'Line tension', cast:'Tips after each cast', day:'Time and weather', names:'Cast names'};
let show = Object.fromEntries(Object.keys(HINTS).map(k=>[k,true]));
try { Object.assign(show, JSON.parse(localStorage.getItem('fly.hints')||'{}')); } catch {}

let device=matchMedia('(hover: none) and (pointer: coarse)').matches?'touch':'mouse';                                            // whichever was used last decides the wording
const aim={az:-.25, d:16}, keys=new Set(), mouse={cast:false, mend:null, x:0, y:0}, kb={on:false, anim:null, idle:0}, pad={r2:false, flick:false, prev:[], seen:false};
let msg='', msgLeft=0, wheelStrip=0;

const aimPoint=()=>{ const h=hand(); return [h[0]+Math.sin(aim.az)*aim.d, h[1]+Math.cos(aim.az)*aim.d]; };
const wetAt=p=>p && flowAt(p[0],p[1])[2]>.5;
function tell(t, s=5){ msg=t; msgLeft=s; }
const feet=m=>Math.round(m*3.281)+' ft';
const WORDS={
  mouse:{cast:'Aim at the water, hold the left button, pull back, pause, push forward and let go', left:'hold the right button and flick left', right:'hold the right button and flick right', strip:'scroll down', set:'Flick the mouse up!', fight:'Hold left button to reel. Move the mouse to work the rod, scroll for drag', net:'Move the mouse up to lift the rod and net it'},
  keys: {cast:'Aim with the arrow keys. Hold Space to draw back, let go, pause, then tap Space', left:'press Q', right:'press E', strip:'press S', set:'Press W!', fight:'Hold Space to reel. Arrow keys work the rod, Z and X set the drag', net:'Hold the up arrow to lift the rod and net it'},
  touch:{cast:'Touch the water, pull down, pause, push up and let go', left:'swipe left', right:'swipe right', strip:'hold Reel in', set:'Tap now!', fight:'Hold Reel. Slide a finger on the water to work the rod', net:'Slide a finger up to lift the rod and net it'},
  pad:  {cast:'Aim with the left stick. Hold R2, right stick back, pause, then forward', left:'hold L2 and flick the right stick left', right:'hold L2 and flick the right stick right', strip:'tap R1', set:'Flick the right stick up!', fight:'Hold R2 to reel. Right stick works the rod, L1 and R1 set the drag', net:'Push the right stick up to lift the rod and net it'},
};
function use(d){ if(device!==d){ device=d; document.body.classList.toggle('touch',d==='touch'); if(!cast&&!drift.afloat) tell(WORDS[d].cast,12); } }
function chooseCast(i){ if(cast) return; castType=(i+4)%4; if(show.cast) tell(CASTS[castType].tip,4); }
function tryCast(p){
  if(lesson.on&&!lesson.cast){ tell('No casting in this part of the lesson',2.5); return false; }
  if(!wetAt(p)){ tell('Aim at the water',2.5); return false; }
  if(!beginCast(p)) return false; stroke.p=0; stroke.side=0; stroke.held=true; msgLeft=0; return true;
}
const SCREENS=['place','box','menu','sure','log','lessons','learn'], menuOpen=()=>SCREENS.some(d=>$(d).open);
function toggleMenu(id='menu'){ if(lesson.on&&id!=='menu') return; if($('learn').open||$('lessons').open&&lesson.on) lesson.end(); else if(menuOpen()) for(const d of SCREENS) $(d).close(); else { if(cast) release(); refresh(); $(id).showModal(); } }      // Location, Fly Box, or Difficulty & Controls

// ---- fish messages and the catch card ----
const LOST={missed:'Missed it. The fish let go',early:'Too soon. Let it turn down with the fly first',slack:'Missed it. Too much loose line to set the hook',broke:'The tippet broke. Give line when it runs',thrown:'It threw the hook. Lower the rod when it jumps',spooled:'It took all your line'};
const inches=x=>`${Math.round(x*2)/2} inches`.replace('.5','\u00bd'), pounds=x=>x<1?`${Math.round(x*16)} ounces`:`${x.toFixed(1)} pounds`;
let strikeOn=false;
fishMsg=(k,e)=>{ if(lesson.fish(k)) return; tally.fish(k,e); guideFish(k);
  if(k==='take'){ strikeOn=true; return; } strikeOn=false;
  if(k==='hooked'){ if(show.fight||show.strike) tell(WORDS[device].fight,7); return; }
  if(k==='jump'){ if(show.fight) tell('It jumps! Lower the rod',1.6); return; }
  if(k==='landed'){ showCatch(e); return; }
  if(LOST[k]||k==='slack') tell(k==='slack'&&lastFight&&lastFight.how==='slack'&&lastFight.t>1?'The hook fell out. Keep the line tight':LOST[k],5);
};
let cardT=0;
function showCatch(e){
  const best=journal.filter(j=>j.sp===e.sp).every(j=>j.len<e.len)&&journal.some(j=>j.sp===e.sp); journal.push(e); try{ localStorage.setItem('fly.journal',JSON.stringify(journal.slice(-500))); }catch{}
  $('cfish').src=`assets/fish/${e.sp}.webp?v=59`; $('cfish').alt=SPECIES[e.sp].name; $('cfish').style.width=clamp(38+e.len*2.3,50,92)+'%'; $('cname').textContent=SPECIES[e.sp].name; $('csize').textContent=`${inches(e.len)}, ${pounds(e.lb)}`;
  $('cinfo').textContent=`${best?'Your biggest so far. ':''}Taken on a size ${e.size} ${e.fly} in ${e.sec<90?e.sec+' seconds':Math.round(e.sec/60)+' minutes'}.`; snap=true; cardT=performance.now(); msgLeft=0; $('card').showModal();
}
const cardOpen=()=>$('card').open;
function letGo(){ if(cardOpen()&&performance.now()-cardT>600){ $('card').close(); tell('Back it goes',3); } }
// ---- the catch journal ----
function setupLog(){
  $('logb').addEventListener('click',()=>openLog()); $('statb').addEventListener('click',()=>openLog('stat')); $('helpb').addEventListener('click',()=>{ if(!menuOpen()) lesson.open(); });
  $('lreset').addEventListener('click',()=>{ const n=journal.length; ask('Reset your journal?',`This erases ${n===1?'the 1 fish':`all ${n} fish`} in your journal, including your biggest catches. It cannot be undone. Your statistics stay.`,'Keep my journal',()=>{ journal.length=0; try{ localStorage.setItem('fly.journal','[]'); }catch{} fillLog(); }); });
  $('keep').addEventListener('click',()=>$('sure').close());
  $('erase').addEventListener('click',()=>{ $('sure').close(); erasing(); }); statScreen.setup();
}
let erasing=()=>{}; function ask(title,text,keep,yes){ put('suret',title); put('surep',text); put('keep',keep); erasing=yes; $('sure').showModal(); $('keep').focus(); }
const spotName=j=>(SPOTS[j.spot]?.name||(j.spot?j.spot:"Baker's Hole"))+(j.river&&j.river!=='madison'&&RIVERS[j.river]?`, ${RIVERS[j.river].name.replace(/( River)?,.*/,'')}`:'');
function openLog(tab='fish'){ if(lesson.on||cast||fight||take||menuOpen()||cardOpen()) return; statScreen.tab(tab); $('log').showModal(); }
function fillLog(){
  const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  $('lbest').innerHTML=Object.entries(SPECIES).map(([k,s])=>{ const a=journal.filter(j=>j.sp===k), b=a.reduce((m,j)=>!m||j.len>m.len?j:m,null); return `<figure class="${b?'':'none'}"><img src="assets/fish/${k}.webp?v=59" alt=""><figcaption><b>${s.name}</b>${b?`${a.length} landed. Biggest ${inches(b.len)}, ${pounds(b.lb)}, at ${esc(spotName(b))}`:'None yet'}</figcaption></figure>`; }).join('');
  $('lrows').innerHTML=journal.slice().reverse().map(j=>`<tr><td>${new Date(j.at).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}</td><td>${SPECIES[j.sp]?.name||esc(j.sp)}</td><td>${inches(j.len)}, ${pounds(j.lb)}</td><td>${esc(j.fly)}, size ${esc(j.size)}${RODS[j.rod]?`, ${RODS[j.rod].name.split(',')[0]} rod`:''}</td><td>${esc(spotName(j))}</td><td>${esc(j.month)} ${esc(j.time)}, ${esc(j.sky)}${j.air!==undefined?`, ${esc(j.air)}\u00b0F, water ${esc(j.water)}\u00b0F`:''}</td><td>${LEVELS[j.level]?.name||''}</td></tr>`).join('');
  $('ltab').hidden=!journal.length; put('lsum',journal.length?`${journal.length} fish landed, newest first.`:'No fish yet. Every fish you land is written down here.'); $('lfoot').hidden=!journal.length;
}
function chooseFly(i){ if(lesson.on||cast||fight||take) return; trip.fly=(i+FLIES.length)%FLIES.length; saveTrip(); const f=FLIES[trip.fly]; $('fly').value=trip.fly; tell(`${f.name}, size ${f.size} ${f.kind}`,3); }
function refresh(){ $('weather').disabled=$('wind').disabled=false; put('tnews',todayNews()); $('today').classList.toggle('on',trip.today); const h=hatch().filter(x=>x.v>.15&&x.id!=='baitfish').slice(0,3).map(x=>x.name), w=Math.round(day.water); $('now').textContent=`${dayWords(day)}. Water ${w}\u00b0F${day.murk>.45?', high and cloudy':day.ice>.3?', with ice along the banks':''}.${w>=67?' That is warm for trout. Dawn is cooler.':''} ${h.length?'On the water: '+h.join(', ')+'.':'Few insects about.'}`; const k=gearFit(FLIES[trip.fly],day), r=rodNow(), z=FLIES[trip.fly].size; put('gnote',`Rod: ${ROD_NOTE[trip.rod]}. Line: ${lineNow().note}.${k<.8?` ${lineNow().sink&&FLIES[trip.fly].kind!=='streamer'?'This line does not suit the fly you have on.':z<r.hook[0]?'The fly you have on is big for this rod.':z>r.hook[1]?'The fly you have on is small for this rod.':''}`:''}`); }
// ---- Fish Today ----
let todayAt=0, todayBusy=false;
function newDay(){ setDay(); if(!fight&&!take) stockPool(); refresh(); }
async function fishToday(){
  if(todayBusy) return; todayBusy=true; $('today').disabled=true; put('tnews','Asking the river gauge and the weather service');
  const r=await fetchToday(trip).catch(()=>null); todayBusy=false; $('today').disabled=false; todayAt=performance.now(); live=r; trip.today=!!r;
  if(r){ trip.month=r.month; const s=sunAt(siteOf(trip),r.month,r.date,12), t=(r.hour-s.rise)/(s.set-s.rise); trip.time=t<.09?'dawn':t<.4?'morning':t<.6?'midday':t<.93?'afternoon':'dusk'; $('month').value=trip.month; $('time').value=trip.time; }
  saveTrip(); newDay(); if(!menuOpen()&&!cardOpen()&&show.day) tell(r?`Fish Today: ${dayWords(day)}`:'Fish Today could not load',6);
}
function todayNews(){
  if(!trip.today||!live) return ''; const r=live, a=[r.air_ok?'Weather is live from the National Weather Service.':'The weather service did not answer, so the sky is the usual pattern for the month.'];
  a.push(r.water!==undefined?`Water temperature is live from the river gauge${r.flow?`, and so is the flow, ${Math.round(r.flow)} cubic feet per second`:r.iced?'. The gauge has ice on it, so the flow is the usual for the month':', but the flow is the usual for the month'}.`:r.flow?'The flow is live from the river gauge, but the water temperature is the usual for the month.':'The river gauge did not answer, so the water is the usual pattern for the month.');
  if(r.dark) a.push(`It is ${clockText(r.real)} there, outside fishing light, so you are fishing at ${r.dark}.`); return a.join(' ');
}
function setupTrip(){
  const opt=(id,list,v)=>{ $(id).innerHTML=list.map(([a,b])=>`<option value="${a}">${b}</option>`).join(''); $(id).value=v; };
  const kinds={dry:'Dry flies, float on top',nymph:'Nymphs, drift under an indicator',streamer:'Streamers, strip them in'};
  $('fly').innerHTML=Object.entries(kinds).map(([k,n])=>`<optgroup label="${n}">${FLIES.map((f,i)=>f.kind===k?`<option value="${i}">${f.name}, size ${f.size}</option>`:'').join('')}</optgroup>`).join(''); $('fly').value=trip.fly;
  opt('river',Object.entries(RIVERS).map(([k,v])=>[k,v.name]),trip.river); opt('month',MONTHS.map((m,i)=>[i,m]),trip.month); for(const [id,list] of [['time',TIMES],['weather',WEATHERS],['wind',WINDS]]) opt(id,Object.entries(list),trip[id]); opt('tippet',Object.entries(TIPPETS).map(([k,v])=>[k,`${k}, ${v} pound`]),trip.tippet); opt('level',Object.entries(LEVELS).map(([k,v])=>[k,v.name]),trip.level); const spotList=()=>opt('spot',spotsOf(trip.river).map(([k,v])=>[k,v.name]),trip.spot); spotList(); opt('rod',Object.entries(RODS).map(([k,v])=>[k,v.name]),trip.rod); opt('line',Object.entries(FLYLINES).map(([k,v])=>[k,v.name]),trip.line);
  const move=async id=>{ const live0=trip.today; trip.today=false; await goTo(id); $('river').value=trip.river; spotList(); refresh(); if(S.id!==id){ $('now').textContent=msg+'.'; trip.today=live0; return; } if(live0) fishToday(); };      // Fish Today carries on with the new spot's own gauge
  $('spot').addEventListener('change',e=>move(e.target.value)); $('river').addEventListener('change',e=>{ trip.river=e.target.value; move(spotsOf(trip.river)[0][0]); }); setupLog();
  for(const id of ['river','fly','month','time','weather','wind','tippet','level','rod','line']) $(id).addEventListener('change',e=>{ trip[id]=id==='fly'||id==='month'?+e.target.value:e.target.value; if(id==='river') return; if(!['fly','tippet','level','rod','line'].includes(id)){ trip.today=false; saveTrip(); newDay(); } else { saveTrip(); refresh(); } });
  $('today').addEventListener('click',fishToday); $('another').addEventListener('click',()=>{ trip.seed=1+Math.random()*1e6|0; trip.today=false; trip.weather=trip.wind='typical'; $('weather').value=$('wind').value='typical'; saveTrip(); newDay(); });
  $('place').addEventListener('close',()=>{ if(show.day) tell(dayWords(day)[0].toUpperCase()+dayWords(day).slice(1),5); });
  if(trip.today){ trip.today=false; fishToday(); }
  lesson.setup(); $('letgo').addEventListener('click',letGo); $('card').addEventListener('cancel',e=>{ e.preventDefault(); letGo(); }); refresh();
}

function setupInput(){
  setupTrip();
  say.feedback=r=>{ tally.cast(r); lesson.landed(r); guideCast(r); if(!show.cast) return;
    const word=r.dry?'The fly landed on the bank':r.tangle?'The loop tailed and tangled':r.q>.8?'Clean loop':r.q>.55?'Good cast':r.q>.3?'Loose loop':'The cast fell short', blown=Math.abs(r.push)>.8?` The wind carried it ${feet(Math.abs(r.push))} to the ${r.push>0?'right':'left'}`:r.head>3.5?' The wind held it back':'', note=blown?'':r.notes[0]||(r.limited&&r.more>0?`add ${['','one false cast','two false casts'][r.more]||'three false casts'} to reach farther`:''),
      full=r.limited&&!(r.more>0)&&!note&&!blown?(r.type==='straight'?'. That is as far as you can cast':'. That is the limit for this cast. Straight-line tip path goes farther'):'';
    tell(`${word}, ${feet(Math.hypot(r.at[0]-hand()[0],r.at[1]-hand()[1])-extra())}${note?'. Next time, '+note:blown?'.'+blown:full}`,6); };
  say.tug=(k=.5)=>{ const g=activePad(); if(device==='pad' && g?.vibrationActuator?.playEffect) g.vibrationActuator.playEffect('dual-rumble',{duration:70,weakMagnitude:Math.min(1,.4+k*.6),strongMagnitude:Math.min(1,k*.6)}).catch(()=>{}); };

  cv.addEventListener('contextmenu',e=>e.preventDefault());
  cv.addEventListener('pointerdown',e=>{ if(byTouch(e)){ fingerDown(e); return; } use('mouse'); mouse.x=e.clientX; mouse.y=e.clientY; try{ cv.setPointerCapture(e.pointerId); }catch{}
    if(fight){ if(e.button===0) fight.reel=true; return; }
    if(e.button===0 && !cast){ const p=pick(e.clientX,e.clientY); if(tryCast(p)){ mouse.cast=true; const h=hand(); aim.az=Math.atan2(p[0]-h[0],p[1]-h[1]); aim.d=Math.hypot(p[0]-h[0],p[1]-h[1]); } }
    if(e.button===2) mouse.mend={x:e.clientX,t:performance.now(),done:false}; });
  addEventListener('pointermove',e=>{ if(byTouch(e)) return; const dx=e.clientX-mouse.x, dy=e.clientY-mouse.y; mouse.x=e.clientX; mouse.y=e.clientY;
    if(take&&!mouse.cast){ const t=performance.now(); mouse.up=dy>2?[]:(mouse.up||[]).filter(a=>t-a[1]<130); if(dy<=2) mouse.up.push([dy,t]); if(mouse.up.reduce((s,a)=>s+a[0],0)<-innerHeight*.055){ mouse.up=[]; use('mouse'); setHook(); return; } }
    if(fight){ if(device==='mouse'){ fight.up=clamp(1.12-1.25*e.clientY/innerHeight,0,1); fight.side=clamp((e.clientX/innerWidth-.5)*2.4,-1,1); } else if(Math.abs(dx)+Math.abs(dy)>6) use('mouse'); return; }
    if(mouse.cast&&!(e.buttons&1)){ mouse.cast=false; release(); }           // the button came up without telling us
    if(mouse.cast){ const u=innerHeight*.20; stroke.p=clamp(stroke.p+dy/u,-1,1); stroke.side+=dx/u; return; }
    if(mouse.mend){ const m=mouse.mend, d=e.clientX-m.x, t=(performance.now()-m.t)/1000;
      if(!m.done && Math.abs(d)>innerWidth*.045){ m.done=true; startMend(Math.sign(d), clamp(Math.abs(d)/innerWidth/Math.max(t,.03)*1.1,.5,1.4)); } else if(!m.done && t>.25){ m.x=e.clientX; m.t=performance.now(); } return; }
    look.tx=S.look[0]+(e.clientX/innerWidth-.5)*.10; look.ty=S.look[1]-(e.clientY/innerHeight-.5)*.09; });
  addEventListener('pointerup',e=>{ if(byTouch(e)) return; if(fight&&e.button===0) fight.reel=false; if(e.button===0 && mouse.cast){ mouse.cast=false; release(); } if(e.button===2) mouse.mend=null; });
  addEventListener('pointercancel',()=>{ if(mouse.cast){ mouse.cast=false; release(); } mouse.mend=null; });
  addEventListener('blur',()=>{ keys.clear(); if(mouse.cast){ mouse.cast=false; release(); } mouse.mend=null; });
  addEventListener('wheel',e=>{ if(!menuOpen()) wheelStrip+=e.deltaY; },{passive:true});

  addEventListener('keydown',e=>{ if(e.ctrlKey||e.metaKey||e.altKey) return; const k=e.key.toLowerCase();
    if(k==='escape'){ if(!menuOpen()&&!cardOpen()){ e.preventDefault(); toggleMenu(); } return; } if(menuOpen()||cardOpen()) return;
    if([' ','arrowup','arrowdown'].includes(k)) e.preventDefault(); if(e.repeat) return; keys.add(k);
    if(k>='1'&&k<='4') chooseCast(+k-1);
    if(k===' '){ use('keys'); spaceDown(); }
    if(k==='w'){ use('keys'); setHook(); } if(k==='[') chooseFly(trip.fly-1); if(k===']') chooseFly(trip.fly+1);
    if(k==='q'||k==='e'){ use('keys'); startMend(k==='e'?1:-1,1); }
    if(k==='l') toggleMenu('place'); if(k==='b') toggleMenu('box'); if(k==='j') openLog(); if(k==='v') setView(!third); if(k==='t'&&!fight&&!take&&!lesson.on){ const T=Object.keys(TIMES); trip.time=T[(T.indexOf(trip.time)+1)%T.length]; trip.today=false; $('time').value=trip.time; saveTrip(); newDay(); tell(`${TIMES[trip.time]}. ${dayWords(day)}`,4); } if(k==='m'){ setMute(!muted); tell(muted?'Sound off':'Sound on',2); } if(k==='f') $('stats').hidden=!$('stats').hidden; if(k==='h') document.body.classList.toggle('bare'); });
  addEventListener('keyup',e=>{ const k=e.key.toLowerCase(); keys.delete(k); if(k===' ') spaceUp(); });

  $('casts').innerHTML=CASTS.map((c,i)=>`<li><kbd>${i+1}</kbd> <span>${c.name}</span></li>`).join('');
  $('opts').innerHTML=Object.entries(HINTS).map(([k,v])=>`<label><input type="checkbox" data-k="${k}" ${show[k]?'checked':''}> ${v}</label>`).join('');
  $('opts').addEventListener('change',e=>{ show[e.target.dataset.k]=e.target.checked; try{ localStorage.setItem('fly.hints',JSON.stringify(show)); }catch{} });
  for(const [b,d] of [['placeb','place'],['boxb','box'],['gear','menu']]) $(b).addEventListener('click',()=>toggleMenu(d));
  document.body.classList.toggle('touch',device==='touch'); setupTouch(); setupFull();
  tell(WORDS[device].cast+(lesson.fresh()?'. New to this? Open Tutorial/Help':''),14);
}

// Full screen: a button, and a setting that does it on the first click or key press of a visit (browsers refuse it any sooner).
function setupFull(){
  const el=document.documentElement, b=$('fullb'), tick=$('fullon'), isOn=()=>!!document.fullscreenElement, filled=()=>isOn()||matchMedia('(display-mode: fullscreen)').matches; let always=false, armed;
  if(!document.fullscreenEnabled){ b.hidden=true; $('fullset').hidden=true; return; }
  try{ always=localStorage.getItem('fly.full')==='1'; }catch{} armed=always; tick.checked=always;
  const enter=()=>{ armed=false; el.requestFullscreen({navigationUI:'hide'}).catch(()=>tell('Your browser did not allow full screen. F11 does the same',5)); };
  b.addEventListener('click',()=>{ b.blur(); armed=false; if(isOn()) document.exitFullscreen(); else enter(); });
  tick.addEventListener('change',()=>{ always=armed=tick.checked; try{ localStorage.setItem('fly.full',always?'1':'0'); }catch{} });
  document.addEventListener('fullscreenchange',()=>{ b.textContent=isOn()?'Exit Full Screen':'Full Screen'; });
  const first=e=>{ if(!armed||menuOpen()||cardOpen()||e.key==='Escape'||b.contains(e.target)) return; if(filled()) armed=false; else enter(); };
  addEventListener('click',first); addEventListener('keyup',first);      // once the button is let go, so a cast is never disturbed half way
}

// Keyboard: hold to draw back, let go to stop the rod, tap to push forward
function spaceDown(){
  const slow=CASTS[castType].id==='roll';
  if(!cast){ if(!tryCast(aimPoint())) return; kb.on=true; kb.idle=0; kb.anim={from:0,to:.92,t:0,T:slow?.95:.34,up:false}; }
  else if(kb.on && cast.phase==='pause') kb.anim={from:stroke.p,to:-.8,t:0,T:.27,up:true};
  else if(kb.on && cast.phase==='loop' && cast.tc===undefined) kb.anim={from:stroke.p,to:.92,t:0,T:.40,up:false};
}
function spaceUp(){ const a=kb.anim; if(kb.on && a && !a.up) a.stop=true; }

const activePad=()=>[...(navigator.getGamepads?.()||[])].find(g=>g&&g.connected&&g.axes.length>=4);
function readPad(dt){
  // while a fish is on, the right stick is the rod
  const g=activePad(); if(!g){ if(pad.cast){ pad.cast=false; release(); } pad.r2=false; return; } const b=i=>g.buttons[i]?.pressed||g.buttons[i]?.value>.35, edge=i=>b(i)&&!pad.prev[i], dz=x=>Math.abs(x)<.14?0:x;
  const lx=dz(g.axes[0]), ly=dz(g.axes[1]), rx=dz(g.axes[2]), ry=dz(g.axes[3]);
  if(lx||ly||rx||ry||g.buttons.some((_,i)=>b(i))) use('pad');
  if(edge(9)&&!cardOpen()) toggleMenu();
  if(cardOpen()){ if(edge(0)||edge(1)) letGo(); }
  else if(fight){ if(device==='pad'){ fight.up=clamp(.6-ry*.6,0,1); fight.side=rx; fight.reel=b(7); if(edge(4)) nudgeDrag(-1); if(edge(5)) nudgeDrag(1); } pad.r2=b(7); }
  else if(!menuOpen()){
    if(take&&ry<-.6&&(pad.ry??0)>-.35&&!pad.cast) setHook(); if(edge(12)) chooseFly(trip.fly-1); if(edge(13)) chooseFly(trip.fly+1);
    if(!cast){ aim.az+=lx*.55*dt; aim.d-=ly*9*dt; }
    if(edge(15)) chooseCast(castType+1); if(edge(14)) chooseCast(castType-1); if(edge(5)) strip(.6); if(edge(3)) setView(!third);
    const r2=b(7); if(r2&&!pad.r2) pad.cast=tryCast(aimPoint());
    if(pad.cast){ stroke.p=clamp(ry,-1,1); stroke.side=rx; if(!r2){ pad.cast=false; release(); } }
    pad.r2=r2;
    if(b(6)&&!pad.cast){ if(Math.abs(rx)>.65&&!pad.flick){ pad.flick=true; startMend(Math.sign(rx),1); } }
    if(Math.abs(rx)<.3) pad.flick=false;
  }
  pad.ry=ry; pad.prev=g.buttons.map((_,i)=>b(i));
}
const nudgeDrag=d=>{ const m=tippetHolds(); fight.drag=clamp(fight.drag+d*m*.05,.2,m*1.1); };
function readInput(dt){
  readTouch(dt);
  if(fight&&!menuOpen()){ const on=(...k)=>k.some(x=>keys.has(x)), g=fight, y=on('arrowup')-on('arrowdown'), x=on('arrowright','d')-on('arrowleft','a'); if(x||y||on(' ')) use('keys');
    if(device==='keys'){ g.up=clamp(g.up+y*1.8*dt,0,1); g.side=x?clamp(g.side+x*3*dt,-1,1):g.side*(1-Math.min(1,dt*3)); g.reel=on(' '); }
    if(on('x')) nudgeDrag(dt*5); if(on('z')) nudgeDrag(-dt*5); if(wheelStrip){ nudgeDrag(-wheelStrip/100); wheelStrip=0; } readPad(dt); return; }
  if(!menuOpen()){
    const on=(...k)=>k.some(x=>keys.has(x)), x=on('arrowright','d')-on('arrowleft','a'), y=on('arrowup')-on('arrowdown');
    if((x||y)&&!cast){ use('keys'); aim.az+=x*.42*dt; aim.d+=y*8*dt; }
    if(on('s')){ use('keys'); strip(1.6*dt); }
    if(wheelStrip){ strip(clamp(wheelStrip,-300,300)/100*.35); wheelStrip=0; }
  }
  if(kb.on){ const a=kb.anim;
    if(a){ a.t+=dt; const r=clamp(a.t/a.T,0,1), id=CASTS[castType].id, e=id==='arc'||id==='roll'?ease(r)*.6+r*.4:Math.pow(r,1.5); stroke.p=mix(a.from,a.to,e);
      if(r>=1||(a.stop&&stroke.p>.55&&!a.up)) kb.anim=null; }
    if(cast?.phase==='pause'){ kb.idle+=dt; if(kb.idle>4){ kb.idle=0; release(); } } else kb.idle=0;
    if(!cast) kb.on=false; }
  readPad(dt);
  aim.az=clamp(aim.az,S.aim[2],S.aim[3]); aim.d=clamp(aim.d,7+extra(),26+extra());
}

// ---- hints ----
const html={}; const put=(id,t)=>{ if(html[id]!==t){ html[id]=t; $(id).textContent=t; } }, vis=(id,on)=>$(id).classList.toggle('on',!!on);
function mendDirection(){                                       // away from the bend in the line; upstream if the line is straight
  if(Math.abs(drift.belly)>.3) return drift.belly>0?-1:1;
  const f=pts[N-1], t=pts[0], c=flowAt(f[0],f[1]); return (f[1]-t[1])*c[0]-(f[0]-t[0])*c[1]>0?-1:1;
}
function mendAdvice(){
  const w=WORDS[device]; if(lineOut()>25+extra()) return `All your line is out. Cast again`;
  const dir=mendDirection(), f=pts[N-1], t=pts[0], c=flowAt(f[0],f[1]), up=((f[1]-t[1])*c[0]-(f[0]-t[0])*c[1])*dir<0;
  return `The fly is dragging. Mend ${up?'upstream':'downstream'}: ${dir>0?w.right:w.left}`;
}
let advice='', adviceT=0;
function drawHud(dt){
  msgLeft-=dt; adviceT-=dt; const c=cast;
  const dragging=show.drag && FLIES[trip.fly].kind!=='streamer' && drift.afloat && drift.dragging && !mend && !c && !fight && !take;   // with a fish on, the line is tight and there is nothing to mend
  if(dragging && adviceT<=0){ advice=mendAdvice(); adviceT=1.2; }
  const loose=show.drag && !fight && !take && drift.afloat && !c && settle<=0 && drift.loose>1.22;
  const text=strikeOn&&take&&show.strike?WORDS[device].set:msgLeft>0?msg:dragging?advice:loose?`Loose line on the water. To take it up, ${WORDS[device].strip}`:''; if(text) put('cue',text); vis('cue',text); $('cue').classList.toggle('now',!!(strikeOn&&take&&show.strike));
  const ten=show.fight&&fight; vis('ten',ten); if(ten){ const m=tippetHolds(), g=fight; $('tfill').style.width=clamp(g.T/m*100,0,100)+'%'; $('tdrag').style.left=clamp(g.drag/m*100,0,100)+'%'; $('ten').className='hint on '+(g.T>m*.78?'hot':g.T<.07?'loose':''); put('tnote',g.T>m*.78?'Close to breaking':g.T<.07?'Line is loose':g.out>.4?'It is taking line':!g.near?'':g.st>=.5?'Still strong. Keep the line tight':g.up<=.6?WORDS[device].net:'Hold it there'); }
  const wait=show.timing && c && c.phase==='pause'; vis('bar',wait);
  if(wait){ const T=idealPause(c.type,c.s.line), r=(clock-c.s.back.tStop)/T; $('fill').style.width=clamp(r/1.7*100,0,100)+'%'; $('bar').classList.toggle('now',Math.abs(r-1)<c.type.tol*.55); $('zone').style.left=(1-c.type.tol*.55)/1.7*100+'%'; $('zone').style.width=c.type.tol*1.1/1.7*100+'%'; }
  $('casts').hidden=!show.names&&device!=='touch'; drawTouch(); [...$('casts').children].forEach((li,i)=>li.classList.toggle('sel',i===castType));
  const mark=show.aim && !fight && !take && !menuOpen() && (c ? c.phase!=='loop' : device!=='mouse'&&device!=='touch'); vis('aim',mark);
  if(mark){ const p=c?c.aim:aimPoint(), s=toScreen([p[0],p[1],0]); if(s){ $('aim').style.transform=`translate(${s[0]/cv.width*innerWidth}px,${(1-s[1]/cv.height)*innerHeight}px)`; $('aim').classList.toggle('dry',!wetAt(p)); } }
}
