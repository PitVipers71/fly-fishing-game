'use strict';
// Reads the rod stroke and turns it into a cast. No drawing and no input devices here, so it can be tested alone.
// The stroke is a number from -1 (rod pushed forward) through 0 to 1 (rod pulled back).

// give: loose line left on the water. A little buys drag-free drift; a dead straight line drags soonest.
const CASTS = [
  {id:'arc',      name:'10-to-2 arc',            swing:.75, max:20, tol:.45, soft:.35, aim:.90, loop:.46, give:.022, tip:'Even strokes both ways'},
  {id:'straight', name:'Straight-line tip path', swing:.55, max:26, tol:.30, soft:.50, aim:.85, loop:.26, give:.004, tip:'Pull and push in one straight line'},
  {id:'stop',     name:'Abrupt stop and pause',  swing:.60, max:19, tol:.33, soft:.14, aim:1.0, loop:.34, give:.034, tip:'Stop the rod dead, then wait'},
  {id:'roll',     name:'Roll cast',              swing:.75, max:14, tol:.90, soft:.60, aim:.80, loop:.85, give:.014, tip:'Drag back slowly, then one push'},
];
const lim = (x,a=0,b=1) => Math.min(b,Math.max(a,x));

// Seconds the line needs to straighten behind the caster (or for the roll cast, to settle into its loop)
const idealPause = (type, line) => type.id==='roll' ? .65 : .30 + .026*line;

class Stroke {
  constructor(type, line){ this.type=type; this.line=line; this.state='ready'; this.falseCasts=0; this.reset(); }
  reset(){ this.back={peak:0,tPeak:0,tStart:0,tStop:0,dx:0,dp:1e-3}; this.fwd={peak:0,tPeak:0,tStart:0,tStop:0,dx:0,dp:1e-3}; }
  // p: stroke, side: sideways movement in the same units, t: seconds. Returns an event name when something happens.
  update(p, side, t){
    if(this.t===undefined){ this.t=t; this.p=p; this.s=side; this.v=0; return null; }
    const dt=t-this.t; if(dt<=0) return null;
    const raw=(p-this.p)/dt, ds=side-this.s; this.v += (raw-this.v)*(1-Math.exp(-dt/.022));
    this.t=t; this.p=p; this.s=side; const v=this.v, b=this.back, f=this.fwd;
    const track=(k,sp)=>{ if(sp>k.peak){ k.peak=sp; k.tPeak=t; } k.dx+=Math.abs(ds); k.dp+=Math.abs(raw*dt); };
    switch(this.state){
      case 'ready': case 'loop':
        if(v>.8 && p>-.75 && raw>0){ if(this.state==='loop') this.falseCasts++; this.reset(); this.back.tStart=t; this.state='back'; track(this.back,v); return 'back'; }
        break;
      case 'back':
        track(b,v);
        if(p>.42 && (v<.5 || raw<=0)){ b.tStop=t; this.state='pause'; return 'backstop'; }
        break;
      case 'pause':
        if(v>1.2) b.tStop=t;                                   // still travelling back
        if(v<-1.1 && p<.98){ f.tStart=t; this.state='forward'; track(f,-v); return 'forward'; }
        break;
      case 'forward':
        track(f,-v);
        if(p<.05 && (v>-.9 || raw>=0 || p<=-.999)){ f.tStop=t; this.state='loop'; return 'loop'; }
        if(v>.8 && p>.3){ this.state='back'; return null; }    // changed their mind
        break;
    }
    return null;
  }
  finish(t){ this.fwd.tStop=t; this.state='loop'; }           // let go before the forward stroke was complete: it ends here
  grade(){ return gradeStroke(this.type, this.back, this.fwd, this.line); }
}

function gradeStroke(type, b, f, line){
  const pause=f.tStart-b.tStop, ideal=idealPause(type,line), x=(pause-ideal)/ideal;
  // waiting a little long costs less on a roll cast, whose line is resting on the water
  const timing=Math.exp(-Math.pow(x/(type.id==='roll'&&x>0?type.tol*2.2:type.tol),2)*.7);
  const crooked=Math.max(b.dx/b.dp, f.dx/f.dp), straight=1-lim((crooked-.10)/.5);
  const power=lim((f.peak-1.4)/3.2), even=1-lim(Math.abs(Math.log(f.peak/Math.max(b.peak,.1)))-.65);
  const stopTime=Math.max(b.tStop-b.tPeak, f.tStop-f.tPeak), abrupt=1-lim((stopTime-.09)/.20), slow=1-lim((b.peak-3)/5);
  const form={arc:.55*even+.25*straight+.20*power, straight:.70*straight+.30*power, stop:.72*abrupt+.28*straight, roll:.65*slow+.35*power}[type.id];
  const q=Math.pow(timing,.8)*(.35+.65*form);
  const notes=[];
  if(x<-.35) notes.push(type.id==='roll'?'let the line settle longer':'pause a little longer');
  else if(x>(type.id==='roll'?1.6:.45)) notes.push('start forward sooner');
  if(type.id==='arc' && even<.5) notes.push('match the speed of both strokes');
  if((type.id==='straight'||type.id==='stop') && straight<.55) notes.push('keep the stroke in line');
  if(type.id==='stop' && abrupt<.5) notes.push('stop more sharply');
  if(type.id==='roll' && slow<.5) notes.push('draw back more slowly');
  if(power<.2) notes.push('push forward harder');
  return {q, timing, form, pause, ideal, early:x<0, straight, power, even, abrupt, slow, notes, tangle:type.id==='straight' && x<-.6 && q<.4};
}

// Where a graded cast lands. carry is how much line is in the air; rnd is 0 to 1.
function landing(type, g, aimDist, carry, rnd=Math.random){
  const reach=.42+.58*lim(g.q*1.3), want=Math.min(aimDist, carry, type.max);
  const dist=g.tangle ? want*.45 : want*reach, err=(1-type.aim*(.55+.45*g.q))*dist*.22;
  return {dist, side:(rnd()*2-1)*err, splash:lim(type.soft+(1-g.q)*.6), slack:.012+(1-g.q)*.05, limited:aimDist>Math.min(carry,type.max)+.5,
    more:Math.ceil((Math.min(aimDist,type.max)-carry)/4-.01)};
}
