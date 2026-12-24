'use strict';
// Where trout hold, what they eat, whether they take, and how they fight. No drawing here.
// Sources for the numbers are listed in PLAN.md under "What Phase 4 taught us". Values marked (tuned) are my own.

// share: mix of fish in the pool. mean and spread are in inches (tuned to survey proportions; most fish are small).
const SPECIES = {
  rainbow:  {name:'Rainbow trout', share:.47, mean:12.8, spread:.24, max:23, k:2750, warm:0, jump:.9, wary:.45, pull:1.10, stream:.35},
  brown:    {name:'Brown trout',   share:.30, mean:13.8, spread:.27, max:27, k:2750, warm:2, jump:.25,wary:.75, pull:1.00, stream:.80},
  whitefish:{name:'Mountain whitefish', share:.23, mean:12.6, spread:.20, max:20, k:2950, warm:0, jump:.03, wary:.30, pull:.75, stream:.02},
  brook:    {name:'Brook trout',   share:0,   mean:8.5,  spread:.20, max:15, k:2650, warm:-3,jump:.15,wary:.30, pull:.95, stream:.45},
};
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
// Food on the water: strength by month, the hour it peaks and how long it lasts, hook size, and whether trout eat it on top
const FOODS = {
  midge:   {name:'midges',             m:[.9,.9,.7,.4,.2,.1,.1,.1,.15,.4,.7,.9], hour:13, wide:4, size:20, top:.6},
  bwo:     {name:'blue-winged olives', m:[0,0,.5,.8,.7,.2,0,0,.4,.8,.3,0],       hour:14, wide:3, size:18, top:.8},
  caddis:  {name:'caddis',             m:[0,0,0,.25,.7,.8,.9,.6,.4,.1,0,0],      hour:19.5,wide:3.5,size:15,top:.9},
  pmd:     {name:'pale morning duns',  m:[0,0,0,0,0,.75,.9,.4,0,0,0,0],          hour:10.5,wide:3, size:16, top:.9},
  salmon:  {name:'salmonflies',        m:[0,0,0,0,0,.45,.25,0,0,0,0,0],          hour:13, wide:4, size:6,  top:.8},
  hopper:  {name:'grasshoppers',       m:[0,0,0,0,0,.05,.35,.9,.6,.05,0,0],      hour:14, wide:4, size:10, top:1},
  hendrickson:{name:'Hendricksons',    m:NONE, hour:14.5,wide:2.8, size:14, top:.9},
  drake:   {name:'green drakes',       m:NONE, hour:11.5,wide:2.8, size:10, top:.95},
  hex:     {name:'Hex mayflies',       m:NONE, hour:21.7,wide:1.5, size:6,  top:1},
  trico:   {name:'tricos',             m:NONE, hour:8.5, wide:2.2, size:22, top:.9},
  octcaddis:{name:'October caddis',    m:NONE, hour:17,  wide:3.5, size:8,  top:.8},
  baitfish:{name:'small fish',         m:[.25,.25,.3,.35,.35,.3,.25,.3,.5,.9,.7,.3], hour:20, wide:5, size:6, top:0},
};
// Each river has its own calendar and, for some insects, its own local name
for(const [k,f] of Object.entries(FOODS)){ const m=f.m, n=f.name; Object.defineProperties(f,{m:{get:()=>RIVERS[trip.river].foods?.[k]||m},name:{get:()=>RIVERS[trip.river].names?.[k]||n}}); }
const FLIES = [
  {id:'adams',  name:'Parachute Adams',      size:16, kind:'dry',     eats:{bwo:.85,pmd:.6,hendrickson:.6,trico:.4,midge:.35,caddis:.35}},
  {id:'pmd',    name:'PMD Sparkle Dun',      size:16, kind:'dry',     eats:{pmd:1,bwo:.45,caddis:.2}},
  {id:'caddis', name:'Elk Hair Caddis',      size:14, kind:'dry',     eats:{caddis:1,pmd:.3,hopper:.2,salmon:.15}},
  {id:'salmon', name:'Salmonfly dry',        size:6,  kind:'dry',     eats:{salmon:1,hopper:.45}},
  {id:'hopper', name:'Foam Hopper',          size:10, kind:'dry',     eats:{hopper:1,salmon:.4,caddis:.1}},
  {id:'gnat',   name:"Griffith's Gnat",      size:20, kind:'dry',     eats:{midge:1,bwo:.35}},
  {id:'pt',     name:'Pheasant Tail nymph',  size:16, kind:'nymph',   eats:{pmd:.9,bwo:.9,hendrickson:.9,drake:.5,trico:.5,caddis:.45,midge:.4}},
  {id:'zebra',  name:'Zebra Midge',          size:18, kind:'nymph',   eats:{midge:1,bwo:.5,pmd:.25}},
  {id:'legs',   name:"Pat's Rubber Legs",    size:8,  kind:'nymph',   eats:{salmon:1,hopper:.1}},
  {id:'bugger', name:'Woolly Bugger',        size:6,  kind:'streamer',eats:{baitfish:1}},
  {id:'hend',   name:'Hendrickson',          size:14, kind:'dry',     eats:{hendrickson:1,bwo:.3,pmd:.2}},
  {id:'drake',  name:'Green Drake',          size:10, kind:'dry',     eats:{drake:1,hendrickson:.2}},
  {id:'hex',    name:'Hex dry',              size:6,  kind:'dry',     eats:{hex:1,drake:.3}},
  {id:'trico',  name:'Trico Spinner',        size:22, kind:'dry',     eats:{trico:1,midge:.45,bwo:.2}},
  {id:'stim',   name:'Orange Stimulator',    size:8,  kind:'dry',     eats:{octcaddis:1,salmon:.5,hopper:.3,caddis:.2}},
  {id:'pupa',   name:'October Caddis pupa',  size:8,  kind:'nymph',   eats:{octcaddis:1,caddis:.25}},
  {id:'nymph6', name:'Hex Nymph',            size:6,  kind:'nymph',   eats:{hex:1,drake:.4}},
];
const TIPPETS = {'3X':8.5,'4X':6.4,'5X':4.8,'6X':3.5};         // breaking strain in pounds, typical nylon
const LEVELS = {                                               // take odds, seconds to react, fight forgiveness (tuned)
  super:    {name:'Super Easy',odds:0, window:3.5, tough:.5,  slack:4, wind:.3, every:3},   // one cast in every 3 gets a take, whatever the season or tackle
  relaxed:  {name:'Relaxed',  odds:.46, window:2.2, tough:.75, slack:2.6, wind:.5},
  realistic:{name:'Realistic',odds:.20, window:1.25,tough:1,   slack:1.5, wind:.85},
  expert:   {name:'Expert',   odds:.13,  window:.8,  tough:1.15,slack:.9, wind:1},
};
const trip={river:'madison', spot:'bakers', rod:'r5', line:'float', month:5, time:'morning', weather:'typical', wind:'typical', seed:1, today:false, fly:1, tippet:'5X', level:'realistic'};   // month counts from 0
try{ Object.assign(trip,JSON.parse(localStorage.getItem('fly.trip')||'{}')); if(!RIVERS[trip.river]) trip.river='madison'; if(SPOTS[trip.spot]?.river!==trip.river) trip.spot=spotsOf(trip.river)[0][0]; if(!RODS[trip.rod]) trip.rod='r5'; if(!FLYLINES[trip.line]) trip.line='float'; if(!TIMES[trip.time]) trip.time='morning'; if(!WEATHERS[trip.weather]) trip.weather='typical'; if(!WINDS[trip.wind]) trip.wind='typical'; if(!FLIES[trip.fly]) trip.fly=1; if(!TIPPETS[trip.tippet]) trip.tippet='5X'; if(!LEVELS[trip.level]) trip.level='realistic'; }catch{}
let holdTrip=false;                                            // lessons borrow the settings, so nothing may be saved meanwhile
const saveTrip=()=>{ if(holdTrip) return; try{ localStorage.setItem('fly.trip',JSON.stringify(trip)); }catch{} };
const hourNow=()=>day.hour;

function tempScore(f,warm=0){ const p=[[33,.12],[40,.35],[46,.65],[52,1],[64,1],[68,.5],[73,.08]]; f-=warm; if(f<=33) return .12; for(let i=1;i<p.length;i++) if(f<=p[i][0]){ const [a,b]=p[i-1],[c,d]=p[i]; return b+(d-b)*(f-a)/(c-a); } return .05; }
function foodNow(id,m,h){ const f=FOODS[id], d=(h-f.hour)/f.wide; 
  // weather moves the hatch (tuned): olives like dull days, grasshoppers need warmth and a breeze, wind and hard rain clear small flies off the water
  const k=id==='bwo'?.7+.55*day.cloud:id==='hopper'?lim((day.air-48)/20)*(.75+.4*lim(day.mph/12)):id==='baitfish'?1+.35*day.murk:(1-.35*lim((day.mph-10)/12))*(1-.3*lim(day.rain-.5));
  return Math.min(1,f.m[m]*k)*(.18+.82*Math.exp(-d*d)); }
const hatch=(m=day.month,h=hourNow())=>Object.keys(FOODS).map(id=>({id,name:FOODS[id].name,v:foodNow(id,m,h)})).sort((a,b)=>b.v-a.v);
const surfaceFood=(m,h)=>Math.max(...Object.keys(FOODS).map(k=>foodNow(k,m,h)*FOODS[k].top));

// Every factor from the plan's formula. c: {fly, month, hour, fish, drag (m/s over the water), splash, lined, tippet}
function takeChance(c){
  const f=c.fly, s=SPECIES[c.fish.sp], big=lim((c.fish.len-11)/11), low=day.low;
  const activity=tempScore(day.water,s.warm)*(low?1:mix(.74,.98,day.cloud));      // trout feed more boldly in low or dull light
  // match: how near the fly is to what is most plentiful, judged harder when one food dominates
  let best=0, most=0; for(const k in FOODS){ if(k==='baitfish') continue; const v=foodNow(k,c.month,c.hour); most=Math.max(most,v); const e=f.eats[k]; if(e) best=Math.max(best,v*e*Math.exp(-Math.pow((f.size-FOODS[k].size)/5,2))); }
  let match, depth, drift;
  if(f.kind==='streamer'){
    match=1.7*lim(.18+foodNow('baitfish',c.month,c.hour))*(.25+.75*s.stream)*(.45+.9*big)*(1+.3*day.murk); depth=low?1:mix(.6,.85,day.cloud);
    drift=(.06+.94*lim((c.drag-.08)/.20)*lim((2.6-c.drag)/1.2))*(.45+.55*lim((c.strip||0)/.22));   // streamers must swim, and strips beat a plain swing
  } else {
    match=.10+.90*Math.pow(lim(best/Math.max(most,.25)),1.1)*(.55+.45*lim(most/.6));
    depth=f.kind==='dry' ? (c.fish.rising?1:.28*(.4+surfaceFood(c.month,c.hour))) : (c.fish.rising?.55:.95);
    if(c.fish.sp==='whitefish'&&f.kind==='dry') depth*=.45; if(f.kind==='dry') depth*=1-.35*day.murk;
    const tol=.13-.05*s.wary*big; drift=.03+.97*Math.exp(-Math.pow(c.drag/tol,2));
  }
  const present=(1-.55*(1-.45*day.ripple)*c.splash*(f.kind==='dry'?1:.6))*(c.lined?.35+.2*day.ripple:1);      // a broken surface hides a clumsy cast
  // tippet: the usual rule is hook size divided by three. Thick tippet puts fish off; very thin tippet with a big fly lands badly.
  const x=+c.tippet[0]-f.size/3, tackle=x<0?Math.max(.45,1+x*.16*(.6+s.wary)):Math.max(.7,1-x*.05);
  const p=lim(activity*match*depth*drift*present*tackle*gearFit(f,day)*(1-.30*big*s.wary)*1.55,0,.92);
  return {p,activity,match,depth,drift,present,tackle};
}

// ---- the fish in the pool ----
let school=[], take=null, fight=null, rnd=Math.random, fishMsg=()=>{}; const rises=[], drops=[], dragLog={v:0,strip:0};
const gauss=()=>{ let u=0; for(let i=0;i<6;i++) u+=rnd(); return (u-3)/.707; };
function makeFish(){
  const oct=day.month>=8&&day.month<=10; let r=rnd(), sp='rainbow', home=siteOf(trip), w=Object.entries(home.fish).map(([k,s])=>[k,s*(k==='brown'&&oct?1.9:1)]), t=w.reduce((a,b)=>a+b[1],0)*r;
  for(const [k,v] of w){ if(t<v){ sp=k; break; } t-=v; }
  const s=SPECIES[sp], [mean,max]=home.size?.[sp]||[s.mean,s.max], len=lim(mean*Math.exp(s.spread*gauss())*(sp==='brown'&&oct?1.18:1),sp==='brook'?5:6.5,max);
  let p=null; const [hx0,hx1,hy0,hy1,a0,a1]=S.hold, base=S.id==='bakers'; for(let i=0;i<500;i++){                          // hold where a slow lie sits beside faster food-carrying water
    const x=hx0+rnd()*(hx1-hx0), y=hy0+rnd()*(hy1-hy0), f=flowAt(x,y), az=Math.atan2(x,y); if(f[2]<=.62||az<a0||az>a1||!base&&(reach([x,y])>23+extra()||reach([x,y])<(S.wade?7.5:4))) continue; const v=Math.hypot(f[0],f[1]), g=Math.abs(Math.hypot(...flowAt(x+.9,y+.9).slice(0,2))-Math.hypot(...flowAt(x-.9,y-.9).slice(0,2)));
    const good=Math.exp(-Math.pow((v-.55)/.30,2))*(.35+2.2*g); if(rnd()<good*1.6 && !school.some(o=>Math.hypot(o.x-x,o.y-y)<1.1)){ p=[x,y]; break; } }
  if(!p) return null;
  return {sp,len,lb:len**3/s.k,x:p[0],y:p[1],rising:rnd()<lim(surfaceFood(day.month,hourNow())*.75*(sp==='whitefish'?.4:1)),spook:0,wait:0,inside:null,next:rnd()*20};
}
function stockPool(n=24){ school=[]; for(let i=0;i<n;i++){ const f=makeFish(); if(f) school.push(f); } }
const spookNear=(x,y,r,sec)=>{ for(const f of school) if(Math.hypot(f.x-x,f.y-y)<r*(.7+.6*SPECIES[f.sp].wary)) f.spook=Math.max(f.spook,sec*(.6+.8*rnd())); };
function splashAt(p,k,n){ hear('splash',p,lim((k-.35)/1.5)); for(let i=0;i<n;i++){ const a=rnd()*6.28, s=(.3+rnd())*k; drops.push({p:[p[0],p[1],.02],v:[Math.cos(a)*s*.9,Math.sin(a)*s*.9,(1+rnd()*1.7)*k],t:0,w:.003+.006*rnd()*k}); } if(drops.length>170) drops.splice(0,drops.length-170); }
function ringAt(x,y,k){ rises.push([x,y,0,k]); if(rises.length>5) rises.shift(); }

// Super Easy: casts on the water are dealt in threes and one of each three, at random, gets a take. If you pick up too soon it carries over to the next cast.
const luck={left:0,hit:0,owed:false,at:0};
function dealCast(every){ if(luck.left<=0){ luck.left=every; luck.hit=1+Math.floor(rnd()*every); } if(luck.left--===luck.hit) luck.owed=true; luck.at=clock+1.3+rnd()*2.2; }
function flyLanded(r){                                          // called when a cast settles
  take=null; dragLog.v=0; for(const f of school) f.inside=null; const [x,y]=r.at; if(r.dry) return;
  if(LEVELS[trip.level].every) dealCast(LEVELS[trip.level].every);
  if(r.splash>.5) spookNear(x,y,.6+r.splash*1.3,45); dragLog.splash=r.splash;
}
const flyLine=()=>pts.slice(12,N-LEADER);
function stepFish(dt){
  for(const r of rises) r[2]+=dt; while(rises.length&&rises[0][2]>4) rises.shift();
  for(const d of drops){ d.t+=dt; d.v[2]-=9.8*dt; for(let m=0;m<3;m++) d.p[m]+=d.v[m]*dt; } for(let i=drops.length-1;i>=0;i--) if(drops[i].p[2]<0) drops.splice(i,1);
  for(const f of school){ f.spook=Math.max(0,f.spook-dt); f.wait=Math.max(0,f.wait-dt);
    if(f.rising&&!f.spook&&!fight){ f.next-=dt; if(f.next<=0){ f.next=f.lesson?3.5+rnd()*2:7+rnd()*26; ringAt(f.x,f.y,f.lesson?2.2:.32+f.len/40); hear('rise',[f.x,f.y],lim(f.len/24)); if(f.len>14) splashAt([f.x,f.y],.45,3); } } }
  if(fight) return stepFight(dt);
  if(take){ if(clock-take.t>take.window){ const f=take.fish; f.spook=20+rnd()*25; take=null; fishMsg('missed'); } return; }
  if(!drift.afloat||cast||settle>.4) return;
  dragLog.v+=(drift.drag-dragLog.v)*(1-Math.exp(-dt*2.2));      // trout judge the last second or so of the drift
  dragLog.strip*=Math.exp(-dt*1.1); const p=pts[N-1], fly=FLIES[trip.fly], see=fly.kind==='streamer'?1.5:.80;
  if(p[2]>.08) return;
  if(LEVELS[trip.level].every){ if(luck.owed&&clock>=luck.at&&flowAt(p[0],p[1])[2]>.5){ const f=makeFish()||{...school[0]}; f.x=p[0]; f.y=p[1]; f.rising=false; luck.owed=false; startTake(f,p); } return; }
  for(const f of school){ if(f.spook||f.wait) continue; const d=Math.hypot(f.x-p[0],f.y-p[1]);
    if(d>see){ if(f.inside!==null){ f.inside=null; } continue; }
    if(f.inside===null){ f.inside=d; continue; }
    if(d<f.inside-.002&&d>.12){ f.inside=d; continue; }        // still coming closer; it decides as the fly reaches it
    const lined=fly.kind!=='streamer'&&flyLine().some(q=>q[2]<.1&&Math.hypot(q[0]-f.x,q[1]-f.y)<.45);
    const c=takeChance({fly,month:day.month,hour:hourNow(),fish:f,drag:dragLog.v,splash:dragLog.splash||0,strip:dragLog.strip,lined,tippet:trip.tippet});
    looks.n++; looks.p+=lined?0:Math.min(1,c.p*LEVELS[trip.level].odds); f.wait=9+rnd()*14; f.last=c; if(lined&&rnd()<.5){ f.spook=40; continue; }
    if(rnd()<c.p*LEVELS[trip.level].odds){ startTake(f,p); return; } if(c.drift<.35&&fly.kind!=='streamer'&&rnd()<.35*SPECIES[f.sp].wary) f.spook=25; }
}
function startTake(f,p){
  const kind=FLIES[trip.fly].kind; take={fish:f,t:clock,window:LEVELS[trip.level].window*(kind==='nymph'?.8:kind==='streamer'?1.15:1),kind};
  ringAt(p[0],p[1],kind==='nymph'?.25:.55+f.len/28); hear('rise',p,lim(f.len/18)); if(kind!=='nymph') splashAt(p,.5+f.len/34,6+f.len*.7|0); say.tug(kind==='streamer'?1:.4); fishMsg('take');
}
// Lift the rod. Too soon pulls the fly away, too late and it is spat out; loose line takes the sting out of it.
let hookT=0; const looks={n:0,p:0};
function setHook(){
  if(cast||mend||fight||hookT>0||!drift.afloat) return false; hookT=.5;
  if(!take){ const p=pts[N-1]; spookNear(p[0],p[1],1.2,25); strip(1.0,false); dragLog.v=1; return 'none'; }
  const el=clock-take.t, f=take.fish, slack=lim((drift.loose-1.15)*.9,0,.55), kind=take.kind; take=null;
  if(LEVELS[trip.level].every){ startFight(f); return 'hooked'; }     // Super Easy: a hook set in time always holds
  if(kind==='dry'&&el<.12*(f.sp==='brown'?1.5:1)){ f.spook=30; fishMsg('early'); return 'early'; }
  if(rnd()<slack+.04){ f.spook=30; fishMsg(slack>.15?'slack':'missed'); return 'slack'; }
  startFight(f); return 'hooked';
}

// ---- the fight ----
// Tension comes from the stretch between the fish and the line that is out. A raised rod is a soft spring, a rod pointed at the fish is not.
function startFight(f){
  const p=pts[N-1], tip=rodCurve(1), s=SPECIES[f.sp], d=Math.hypot(p[0]-tip[0],p[1]-tip[1],tip[2]);
  school=school.filter(o=>o!==f);
  fight={fish:f,x:p[0],y:p[1],z:-.15,vx:0,vy:0,L:d+.05,T:.3,st:1,up:.75,side:0,reel:false,drag:Math.min(1.7,TIPPETS[trip.tippet]*.33),mode:'run',mt:1.2+f.lb*.4,dir:[0,0],t:0,slackT:0,overT:0,jump:null,F:(.55+1.25*Math.pow(f.lb,.8))*s.pull,maxT:0,far:d,jumps:0};
  drift.dragging=false; drift.over=0; drift.drag=0; aimRun(); spookNear(p[0],p[1],4,60); fishMsg('hooked');
}
// The part of the river the camera can show. A hooked fish turns back before it leaves it: heading limits, and the nearest it may come.
function inSight(){ let lo=S.az0+.105, hi=S.az0+S.W/S.F-.066; if(third&&S.wade){ const apart=Math.max(.3,2*(look.wide||.5)-.772/S.stand[1]-.11); lo=Math.max(lo,S.stand[0]-apart); hi=Math.min(hi,S.stand[0]+apart); } return [lo,hi,S.cam/Math.tan(Math.max(.05,-(look.floor??-.35)-.035))]; }
function aimRun(){ const g=fight,h=hand(),ax=g.x-h[0],ay=g.y-h[1],l=Math.hypot(ax,ay)||1,c=flowAt(g.x,g.y),v=Math.hypot(c[0],c[1])||1,w=rnd()*1.2-.6; let dx=ax/l*(.75+rnd()*.5)+c[0]/v*.5-ay/l*w, dy=ay/l*(.75+rnd()*.5)+c[1]/v*.5+ax/l*w; const [lo,hi]=inSight(), a=Math.atan2(g.x,g.y), b=Math.atan2(g.x+dx*4,g.y+dy*4), t=dx*Math.cos(a)-dy*Math.sin(a);      // t: how much of the run goes across the view
  if(b<lo+.04&&t<0||b>hi-.04&&t>0){ dx-=1.7*t*Math.cos(a); dy+=1.7*t*Math.sin(a); } const k=Math.hypot(dx,dy)||1; g.dir=[dx/k,dy/k]; }
function stepFight(dt){
  const g=fight, f=g.fish, s=SPECIES[f.sp], lv=LEVELS[trip.level], tip=rodCurve(1), rod=rodNow(), max=tippetHolds(); g.t+=dt; g.mt-=dt;
  // the fish chooses: run, sulk against the current, shake its head, or jump
  if(g.mt<=0&&!g.jump){ const r=rnd();
    if(g.st<.22){ g.mode='tired'; g.mt=1.5; }
    else if(r<s.jump*.34*g.st&&g.jumps<6&&flowAt(g.x,g.y)[2]>.7){ g.jump={t:0,vz:2.3+1.1*rnd()+f.len*.02,spin:(rnd()-.5)*3}; g.jumps++; splashAt([g.x,g.y],.9+f.len/40,16+f.len|0); ringAt(g.x,g.y,1.1); fishMsg('jump'); }
    else if(r<.62){ g.mode='run'; g.mt=.8+1.9*g.st*rnd()+f.lb*.25; aimRun(); } else if(r<.8){ g.mode='shake'; g.mt=.9; } else { g.mode='hold'; g.mt=1.2+rnd()*1.6; } }
  const dx=tip[0]-g.x, dy=tip[1]-g.y, dz=tip[2]-g.z, D=Math.hypot(dx,dy,dz), low=1-g.up, k=(1.5+5.5*low*low)*lv.tough;
  let T=Math.max(0,(D-g.L)*k); const drag=g.drag*(1+.25*g.up);
  if(T>drag){ const slip=Math.min(9*dt,(T-drag)/k*Math.min(1,dt*14)); g.L+=slip; g.out=slip/dt; } else g.out=0;      // the reel gives line
  if(g.reel&&T<drag*1.05) g.L=Math.max(2.2,g.L-1.05*dt);
  if(g.reel&&T>=drag*1.05) g.L-=.10*dt;
  const fierce=g.st*.8+.2; let F=g.F*({run:1,hold:.5,shake:.65,tired:.12}[g.mode])*fierce*(1+.25*Math.sin(g.t*7));
  if(g.near&&g.st<.5) F*=.45;                                   // half beaten and in the shallows, it cannot pull away like before
  if(g.mode==='shake'){ T*=1+.35*Math.sin(g.t*26); }
  g.T+=(Math.max(0,T)-g.T)*(1-Math.exp(-dt*18)); g.maxT=Math.max(g.maxT,g.T);
  const c=flowAt(g.x,g.y), carry=g.mode==='tired'?.55:.22, drg=.42+.33*f.lb, h2=Math.hypot(dx,dy)||1;
  // side pressure turns a fish; pulling across its path tires it fastest
  const across=Math.abs(g.dir[0]*dy/h2-g.dir[1]*dx/h2), px=dx/h2*g.T-dy/h2*g.side*g.T*.35, py=dy/h2*g.T+dx/h2*g.side*g.T*.35;
  const [lo,hi,close]=inSight(), az=Math.atan2(g.x,g.y), turn=lim((lo+.07-az)/.07,0,1.5)-lim((az-hi+.07)/.07,0,1.5);
  const held=(x,y)=>{ const a=Math.atan2(x,y), d=Math.hypot(x,y), d0=Math.hypot(g.x,g.y), a1=a<lo&&a<az?Math.min(lo,az):a>hi&&a>az?Math.max(hi,az):a, d1=d<close&&d<d0?Math.min(close,d0):d; return a1===a&&d1===d?[x,y]:[Math.sin(a1)*d1,Math.cos(a1)*d1]; };
  if(!g.jump){ const wx=(g.dir[0]*F+px)/drg+c[0]*carry+turn*1.1*Math.cos(az), wy=(g.dir[1]*F+py)/drg+c[1]*carry-turn*1.1*Math.sin(az), e=1-Math.exp(-dt*5); g.vx+=(wx-g.vx)*e; g.vy+=(wy-g.vy)*e;
    const [nx,ny]=held(g.x+g.vx*dt,g.y+g.vy*dt); const wet=(x,y)=>flowAt(x,y)[2]>.56; if(wet(nx,ny)){ g.x=nx; g.y=ny; } else if(wet(nx,g.y)) g.x=nx; else if(wet(g.x,ny)) g.y=ny; else { g.vx*=.2; g.vy*=.2; if(!(g.t<g.turned)){ g.turned=g.t+.7;      // nose against a bank: it picks open water and goes
      for(let i=0;i<14;i++){ const a=rnd()*6.283, q=[g.x+Math.sin(a)*1.6,g.y+Math.cos(a)*1.6], h1=held(...q); if(i===13||wet(...q)&&Math.hypot(h1[0]-q[0],h1[1]-q[1])<.01){ g.dir=[Math.sin(a),Math.cos(a)]; break; } } if(g.mode==='hold'){ g.mode='run'; g.mt=1; } } }
    const near=lim(1-(D-4)/9); g.z+=((g.mode==='tired'?-.06:-.42+.28*near+.1*g.up)-g.z)*(1-Math.exp(-dt*2)); }
  else { const j=g.jump; j.t+=dt; j.vz-=9.8*dt; g.z+=j.vz*dt; [g.x,g.y]=held(g.x+g.vx*dt*.6,g.y+g.vy*dt*.6);
    if(g.T>max*.12&&rnd()<dt*(g.up<.45?.05:.5)*lv.tough) return endFight('thrown');            // hold too hard on a jump and it comes off
    if(g.z<-.05&&j.vz<0){ splashAt([g.x,g.y],1+f.len/32,20+f.len|0); ringAt(g.x,g.y,1.5); g.jump=null; g.mode='run'; g.mt=1; g.st-=.05; aimRun(); } }
  g.st=Math.max(0,g.st-dt*(.003+.0165*rod.lift*g.T/(.45+.75*f.lb)*(.6+.55*across+.35*Math.abs(g.side))));
  if(g.T<drag*.3) g.st=Math.min(1,g.st+dt*.006);                // let it rest and it recovers
  g.slackT=g.T<.06?g.slackT+dt:Math.max(0,g.slackT-dt*2); g.overT=g.T>max?g.overT+dt:0;
  g.far=Math.max(g.far,D);
  if(g.overT>.10) return endFight('broke'); if(g.slackT>lv.slack&&rnd()<dt*1.6) return endFight('slack'); if(g.t>100&&g.st>.6&&rnd()<dt*.012) return endFight('thrown'); if(g.L>75) return endFight('spooled');
  if(g.T>max*.8||g.out>1.5) say.tug(.25);
  // at the bank: it wears itself out in the shallows, and a rod held high slides it over the net
  g.near=reach([g.x,g.y])<13+extra()&&openWater()<(g.near?2.5:2.0); const tight=g.T>.06&&!g.jump;
  if(g.near&&tight) g.st=Math.max(0,g.st-dt*.035);
  g.net=g.near&&tight&&g.st<.5&&g.up>.6?(g.net||0)+dt:Math.max(0,(g.net||0)-dt*2);
  if(g.near&&!g.jump&&(g.st<.24||g.net>.8)) return endFight('landed');
}
// metres of water still between the fish and the angler's bank, or the bottom of the picture in first person
function openWater(){ const h=hand(), D=reach([fight.x,fight.y]); if(S.wade) return Math.max(0,D-2.4); let w=0;      // wading, he nets it beside him, an arm and a net away
  const close=inSight()[2]; for(let d=.125;d<D;d+=.25) if(Math.hypot(mix(h[0],fight.x,d/D),mix(h[1],fight.y,d/D))>close&&flowAt(mix(h[0],fight.x,d/D),mix(h[1],fight.y,d/D))[2]>.5) w+=.25; return w; }
const journal=(()=>{ try{ return JSON.parse(localStorage.getItem('fly.journal')||'[]'); }catch{ return []; } })();
function endFight(how){
  const g=fight, f=g.fish; fight=null; hookT=0; const at=[g.x,g.y]; seg=Math.max(4,g.L)/(N-1); old=pts.map(p=>[...p]); drift.afloat=false; settle=1; let e=null;
  if(how==='landed'){ e={sp:f.sp,len:+f.len.toFixed(1),lb:+f.lb.toFixed(1),fly:FLIES[trip.fly].name,size:FLIES[trip.fly].size,month:MONTHS[day.month],time:day.time,level:trip.level,river:trip.river,spot:trip.spot,rod:trip.rod,line:trip.line,sky:skyWords(day),air:Math.round(day.air),water:Math.round(day.water),hour:+day.hour.toFixed(1),sec:Math.round(g.t),at:new Date().toISOString()}; }
  setTimeout(()=>{},0); const n=makeFish(); if(n){ n.spook=60; school.push(n); }                 // another fish moves into the lie in time
  if(how==='broke') hear('snap'); if(how==='landed') hear('splash',hand(),.55); lastFight={how,...g}; fishMsg(how,e); return how;
}
let lastFight=null;
