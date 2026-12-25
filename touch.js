'use strict';
// Touch controls for a phone or tablet. A finger does nothing until it moves: pull down to cast, swipe sideways to mend. Buttons do what the wheel and keys do on a PC.
// The buttons show while touch is in use and go away when a mouse, keyboard or controller is used (see use() in input.js).
const finger={id:null,x:0,y:0,x0:0,y0:0,low:0,t:0,mode:null,up:[]}, thumb={reel:null,drag:null,dir:0};
const onTouch=()=>device==='touch', byTouch=e=>e.pointerType==='touch'||e.pointerType==='pen';

function fingerDown(e){
  use('touch'); e.preventDefault(); $('casts').classList.remove('open'); if(finger.id!==null||menuOpen()||cardOpen()) return; try{ cv.setPointerCapture(e.pointerId); }catch{}
  Object.assign(finger,{id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,low:e.clientY,t:performance.now(),mode:null,up:[]});
  if(take&&!cast){ setHook(); finger.mode='done'; }            // a fish has the fly: any tap lifts the rod
}
function fingerMove(e){
  if(e.pointerId!==finger.id) return; const f=finger, dx=e.clientX-f.x, dy=e.clientY-f.y, now=performance.now(); f.x=e.clientX; f.y=e.clientY;
  if(f.mode==='cast'&&!cast) f.mode='done';
  if(take&&f.mode!=='cast'){ f.up=dy>2?[]:f.up.filter(a=>now-a[1]<130); if(dy<=2) f.up.push([dy,now]); if(f.up.reduce((s,a)=>s+a[0],0)<-Math.max(22,innerHeight*.045)){ f.up=[]; f.mode='done'; setHook(); } return; }
  if(fight){ const g=fight; g.up=clamp(g.up-dy/(innerHeight*.42),0,1); g.side=clamp(g.side+dx/(Math.min(innerWidth,600)*.34),-1,1); return; }      // the rod moves with the finger, wherever it started
  if(f.mode==='cast'){ const u=innerHeight*.20; stroke.p=clamp(stroke.p+dy/u,-1,1); stroke.side+=dx/u; return; }
  if(f.mode==='mend'){ const d=e.clientX-f.x0, t=(now-f.t)/1000; if(Math.abs(d)>swipe()){ f.mode='done'; startMend(Math.sign(d),clamp(Math.abs(d)/Math.max(innerWidth,700)/Math.max(t,.03)*1.6,.5,1.4)); } return; }
  if(f.mode) return;
  f.low=Math.min(f.low,e.clientY); const down=e.clientY-f.low, side=e.clientX-f.x0;
  if(down>10&&down>Math.abs(side)*.8){                         // pulling back: the cast goes to the place first touched
    f.mode='done'; if(cast) return; const p=pick(f.x0,f.y0); if(tryCast(p)){ f.mode='cast'; const h=hand(); aim.az=Math.atan2(p[0]-h[0],p[1]-h[1]); aim.d=Math.hypot(p[0]-h[0],p[1]-h[1]); stroke.p=clamp(down/(innerHeight*.20),0,1); } }
  else if(Math.abs(side)>10&&Math.abs(side)>Math.abs(down)&&drift.afloat&&!cast&&!mend){ f.mode='mend'; f.x0=e.clientX-Math.sign(side)*10; f.t=now-30; }
}
const swipe=()=>Math.min(46,innerWidth*.07);
function fingerUp(e){
  if(e.pointerId!==finger.id) return; const f=finger; f.id=null; if(f.mode==='cast') release();
  else if(f.mode===null&&e.type==='pointerup'&&!cast&&!fight&&!take&&msgLeft<=0&&Math.hypot(e.clientX-f.x0,e.clientY-f.y0)<10) tell(drift.afloat?'Pull down to cast again, or swipe sideways to mend':'Touch the water where you want the fly, and pull down to cast',4);
  f.mode=null;
}
function letGoAll(){ if(finger.id!==null&&finger.mode==='cast') release(); finger.id=null; finger.mode=null; thumb.reel=thumb.drag=null; }

// left pair: mend, or the drag while a fish is on. Right: hold to bring line in.
function pressSide(dir,id){ use('touch'); if(take){ setHook(); return; } if(fight){ thumb.drag=id; thumb.dir=dir; nudgeDrag(dir); return; } if(!startMend(dir,1)&&!cast&&!mend&&!drift.afloat&&msgLeft<=0) tell('Cast first, then mend while the fly drifts',3); }
function readTouch(dt){                                        // every frame
  if(!onTouch()) return; if(menuOpen()||cardOpen()){ if(finger.id!==null||thumb.reel!==null||thumb.drag!==null) letGoAll(); return; }
  if(fight){ fight.reel=thumb.reel!==null; if(thumb.drag!==null&&performance.now()-thumb.t>350) nudgeDrag(thumb.dir*dt*5); }
  else if(thumb.reel!==null) strip(1.2*dt);
}
let touchSays=''; function drawTouch(){
  if(!onTouch()) return; const says=fight?'fight':drift.afloat&&!cast?'drift':'idle'; if(says===touchSays) return; touchSays=says; const on=says==='fight';
  put('tleft',on?'Drag looser':'Mend left'); put('tright',on?'Drag tighter':'Mend right'); put('treel',on?'Reel':'Reel in'); document.body.classList.toggle('fighting',on); $('touch').classList.toggle('idle',says==='idle');
  if(says==='drift'&&innerHeight>innerWidth&&innerWidth<=700&&!tipSeen){ tipSeen=true; try{ localStorage.setItem('fly.turned','1'); }catch{} setTimeout(()=>{ if(!fight&&!take) tell('Turn the phone sideways to see more of the river and the whole line',5); },2500); }      // said once
}
let tipSeen=false; try{ tipSeen=!!localStorage.getItem('fly.turned'); }catch{}
function setupTouch(){
  new ResizeObserver(()=>{ const h=$('tabs').offsetHeight; if(h) document.body.style.setProperty('--tabs',h+'px'); }).observe($('tabs'));      // messages sit just below the menu buttons, however many rows they take
  const press=(el,down)=>{ el.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); try{ el.setPointerCapture(e.pointerId); }catch{} el.classList.add('held'); thumb.t=performance.now(); down(e.pointerId); }); for(const t of ['pointerup','pointercancel','lostpointercapture']) el.addEventListener(t,()=>el.classList.remove('held')); el.addEventListener('contextmenu',e=>e.preventDefault()); };
  press($('tleft'),id=>pressSide(-1,id)); press($('tright'),id=>pressSide(1,id)); press($('treel'),id=>{ use('touch'); if(take) setHook(); thumb.reel=id; });
  const up=e=>{ if(e.pointerId===thumb.reel) thumb.reel=null; if(e.pointerId===thumb.drag) thumb.drag=null; fingerUp(e); };
  for(const t of ['pointerup','pointercancel']) addEventListener(t,up); addEventListener('blur',letGoAll); addEventListener('pointermove',e=>{ if(byTouch(e)) fingerMove(e); });
  [...$('casts').children].forEach((li,i)=>li.addEventListener('click',()=>{ if(!onTouch()) return; const c=$('casts').classList, small=innerWidth<=700&&innerHeight>innerWidth; if(small&&!c.contains('open')){ if(!cast) c.add('open'); return; } c.remove('open'); chooseCast(i); }));      // a narrow phone shows only the cast in use until it is tapped
  $('viewb').addEventListener('click',()=>{ if(!setView(!third)) tell('Finish this cast or fish first',3); });
  for(const t of ['gesturestart','dblclick']) document.addEventListener(t,e=>{ if(onTouch()) e.preventDefault(); });      // no accidental page zoom
  addEventListener('orientationchange',()=>{ for(const ms of [150,500]) setTimeout(()=>dispatchEvent(new Event('resize')),ms); });      // iOS reports the new size a little late
  $('homeset').hidden=!!navigator.standalone||matchMedia('(display-mode: standalone)').matches||document.fullscreenEnabled;
}
