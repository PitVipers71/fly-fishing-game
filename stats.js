'use strict';
// Statistics: one record for every cast that lands, and the sums made from them. The screen is in statscreen.js.
// Records are kept in the browser in blocks of 500, so a long history never has to be rewritten for each cast.
const tally=(()=>{
  const COLS=['id','river','spot','month','time','water','level','fly','tippet','rod','line','cast','dist','q','bank','mends','sec','free','up','ev','sp','len','lb','fight'];
  // id: when it landed (ms). month counts from 0. dist: metres. q: cast quality. sec and free: seconds drifting, and of those without drag. up: seconds with the line out.
  // ev: how each hit ended, in order. sp: the kind of fish for each hit. len, lb, fight: the fish that was hooked.
  const FOUGHT=['landed','broke','thrown','slack','spooled','hooked'], BLOCK=500, IDLE=90;
  const disk={get:k=>localStorage.getItem(k),set:(k,v)=>localStorage.setItem(k,v),del:k=>localStorage.removeItem(k)};
  const T={disk,full:false,rec:null}; let up=0, lastId=0, off=false;
  const key=i=>'fly.casts.'+i, count=()=>+T.disk.get('fly.casts.n')||0, pack=r=>COLS.map(k=>typeof r[k]==='number'&&k!=='id'?+r[k].toFixed(2):r[k]??null), unpack=a=>Object.fromEntries(COLS.map((k,i)=>[k,a[i]]));
  const block=i=>{ try{ const a=JSON.parse(T.disk.get(key(i))||'[]'); return Array.isArray(a)?a:[]; }catch{ return []; } };
  T.all=()=>{ const out=[]; try{ for(let i=0,n=count();i<n;i++) for(const a of block(i)) out.push(unpack(a)); }catch{} return out.sort((a,b)=>a.id-b.id); };
  // Read before write, so two open copies of the game add to the same history. A record that has vanished was reset, and stays gone.
  function save(fresh){ const r=T.rec; if(!r) return; try{ let n=count();
      if(fresh){ let b=n?block(n-1):[]; if(!n||b.length>=BLOCK){ n++; b=[]; } b.push(pack(r)); T.disk.set(key(n-1),JSON.stringify(b)); T.disk.set('fly.casts.n',String(n)); }
      else for(let i=n-1;i>=Math.max(0,n-2);i--){ const b=block(i), j=b.findIndex(a=>a[0]===r.id); if(j>=0){ b[j]=pack(r); T.disk.set(key(i),JSON.stringify(b)); break; } }
      T.full=false; }catch(e){ T.full=true; } }
  T.write=list=>{ const old=count(), n=Math.ceil(list.length/BLOCK); for(let i=0;i<n;i++) T.disk.set(key(i),JSON.stringify(list.slice(i*BLOCK,(i+1)*BLOCK).map(pack))); T.disk.set('fly.casts.n',String(n)); for(let i=n;i<old;i++) T.disk.del(key(i)); };
  T.reset=()=>{ T.rec=null; up=0; lastId=0; for(let i=0,n=count();i<n;i++) T.disk.del(key(i)); T.disk.del('fly.casts.n'); T.full=false; };
  const setting=()=>({river:trip.river,spot:trip.spot,month:day.month,time:trip.time,water:Math.round(day.water),level:trip.level,fly:FLIES[trip.fly].id,tippet:trip.tippet,rod:trip.rod,line:trip.line});

  // ---- called by the game ----
  T.hold=on=>{ save(false); T.rec=null; up=0; off=on; };
  T.cast=r=>{ if(off) return; save(false); const h=hand(), id=lastId=Math.max(Date.now(),lastId+1);
    T.rec={id,...setting(),cast:r.type,dist:+Math.max(0,Math.hypot(r.at[0]-h[0],r.at[1]-h[1])-extra()).toFixed(1),q:+r.q.toFixed(2),bank:r.dry?1:0,mends:0,sec:0,free:0,up:Math.round(up),ev:[],sp:[]}; up=0; save(true); };
  T.mend=()=>{ if(T.rec) T.rec.mends++; };
  T.tick=dt=>{ if(off) return; if(cast){ up+=dt; return; } const r=T.rec; if(!r) return; if(fight){ r.up+=dt; return; }
    if(drift.afloat&&settle<=0&&!take&&r.sec<IDLE){ r.sec+=dt; r.up+=dt; if(!drift.dragging) r.free+=dt; } };      // a line left lying on the water stops counting after a while
  T.fish=(k,e)=>{ const r=T.rec; if(!r||k==='jump') return; const n=r.ev.length-1;
    if(k==='take'){ Object.assign(r,setting()); r.ev.push('take'); r.sp.push(take.fish.sp); }                    // the fly may have been changed since it landed
    else if(n<0) return;
    else if(k==='hooked') r.ev[n]='hooked';
    else { const on=r.ev[n]==='hooked'; if(!on&&r.ev[n]!=='take') return; r.ev[n]=k==='slack'&&!on?'loose':k;
      if(on&&lastFight){ const f=lastFight.fish; r.len=+f.len.toFixed(1); r.lb=+f.lb.toFixed(1); r.fight=Math.round(lastFight.t); } }
    save(false); };
  T.flush=()=>save(false); addEventListener('pagehide',T.flush); addEventListener('visibilitychange',()=>{ if(document.hidden) T.flush(); });

  // ---- filters and sums ----
  const kindOf=id=>FLIES.find(f=>f.id===id)?.kind;
  // The latest session runs back from the last cast to the first gap of an hour or more.
  T.latest=list=>{ let i=list.length-1; while(i>0&&list[i].id-list[i-1].id<3600e3) i--; return list.slice(Math.max(0,i)); };
  // f: {when, river, month, level, kind, fly}. An empty value means all; all difficulties leaves out Super Easy, 'every' puts it in.
  T.pick=(list,f={})=>{ if(f.when==='latest') list=T.latest(list);
    return list.filter(r=>(!f.river||r.river===f.river)&&(f.month===undefined||f.month===''||r.month===+f.month)&&(f.level==='every'||(f.level?r.level===f.level:!LEVELS[r.level]?.every))&&(!f.kind||kindOf(r.fly)===f.kind)&&(!f.fly||r.fly===f.fly)); };
  const hitsOf=(r,sp)=>r.bank?[]:sp?r.ev.filter((_,i)=>r.sp[i]===sp):r.ev;
  const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
  T.sum=(list,sp='')=>{ const s={bank:0,casts:0,hits:0,hooked:0,landed:0,lost:{},dry:0,streak:0,up:0,sec:0,free:0,clean:0,fish:{},mended:{casts:0,hits:0},still:{casts:0,hits:0}}, dist=[], fights=[[],[],[]]; let gap=0, run=0; s.gap=0;
    for(const r of list){ s.up+=r.up; if(r.bank){ s.bank++; continue; } s.casts++; dist.push(r.dist); if(r.q>.8) s.clean++;
      const ev=hitsOf(r,sp), n=ev.length; s.hits+=n; if(n){ gap=0; run++; } else { gap++; run=0; } s.gap=Math.max(s.gap,gap); s.streak=Math.max(s.streak,run);
      for(const k of ev){ if(FOUGHT.includes(k)) s.hooked++; if(k==='landed') s.landed++; else { const w=k==='take'||k==='hooked'?'left':k; s.lost[w]=(s.lost[w]||0)+1; } }
      if(ev.includes('landed')){ const f=s.fish[r.sp.at(-1)]??={n:0,len:0,big:null}; f.n++; f.len+=r.len; if(!f.big||r.len>f.big.len) f.big=r; }
      if(r.fight!=null&&ev.some(k=>FOUGHT.includes(k))) fights[r.len<12?0:r.len<16?1:2].push(r.fight);
      if(kindOf(r.fly)!=='streamer'){ s.sec+=r.sec; s.free+=r.free; const m=r.mends?s.mended:s.still; m.casts++; m.hits+=n; } }
    s.dist=mean(dist); s.fights=fights.map(a=>({n:a.length,sec:mean(a)})); s.dry=gap; return s; };
  T.by=(list,sp,get)=>{ const m=new Map(); for(const r of list){ if(r.bank) continue; const k=get(r); if(k==null) continue; if(!m.has(k)) m.set(k,{k,casts:0,hits:0,landed:0}); const g=m.get(k), ev=hitsOf(r,sp); g.casts++; g.hits+=ev.length; g.landed+=ev.filter(x=>x==='landed').length; } return [...m.values()]; };
  T.trend=(list,sp)=>{ const a=list.filter(r=>!r.bank), size=Math.max(20,Math.ceil(a.length/12)), n=Math.floor(a.length/size), skip=a.length-n*size, out=[];      // equal groups, newest complete; the oldest few left over are not drawn
    for(let i=0;i<n;i++){ const g=a.slice(skip+i*size,skip+(i+1)*size), s=T.sum(g,sp); out.push({from:g[0].id,to:g[size-1].id,first:skip+i*size+1,last:skip+(i+1)*size,casts:size,hits:s.hits,landed:s.landed}); } return {size,skip,points:out}; };

  // ---- copies ----
  T.copy=()=>JSON.stringify({game:'fly-fishing',kind:'casts',version:1,saved:new Date().toISOString(),casts:T.all()});
  const ENDS=[...FOUGHT,'take','missed','early','loose','left'], num=(v,a,b)=>typeof v==='number'&&v>=a&&v<=b;
  const good=r=>r&&typeof r==='object'&&Number.isInteger(r.id)&&num(r.id,1.5e12,4e12)&&r.river in RIVERS&&r.spot in SPOTS&&Number.isInteger(r.month)&&num(r.month,0,11)&&r.time in TIMES&&r.level in LEVELS&&FLIES.some(f=>f.id===r.fly)&&r.tippet in TIPPETS&&CASTS.some(c=>c.id===r.cast)
    &&num(r.water,20,100)&&num(r.dist,0,60)&&num(r.q,0,1.01)&&[0,1].includes(r.bank)&&num(r.mends,0,1e4)&&num(r.sec,0,1e4)&&num(r.free,0,1e4)&&num(r.up,0,1e6)&&Array.isArray(r.ev)&&r.ev.length<50&&r.ev.every(k=>ENDS.includes(k))
    &&Array.isArray(r.sp)&&r.sp.length===r.ev.length&&r.sp.every(k=>k in SPECIES)&&(!r.ev.some(k=>FOUGHT.includes(k)&&k!=='hooked')||num(r.len,1,60)&&num(r.lb,0,60)&&num(r.fight,0,1e5));
  T.load=text=>{ let o; try{ o=JSON.parse(text); }catch{ return {error:'That file is not a copy of your statistics.'}; } if(o?.game!=='fly-fishing'||o.kind!=='casts'||!Array.isArray(o.casts)) return {error:'That file is not a copy of your statistics.'};
    T.flush(); const have=T.all(), ids=new Set(have.map(r=>r.id)); let bad=0, same=0, added=0; for(const r of o.casts){ if(!good(r)) bad++; else if(ids.has(r.id)) same++; else { ids.add(r.id); have.push(r); added++; } }
    if(added){ const before=T.all(); try{ T.write(have.sort((a,b)=>a.id-b.id)); }catch{ try{ T.write(before); }catch{} return {error:'There is no room left in this browser for those casts.'}; } } return {added,same,bad}; };
  return T;
})();
