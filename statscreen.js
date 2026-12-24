'use strict';
// The statistics screen, inside the journal. The sums come from stats.js.
const statScreen=(()=>{
  const FAIR=20, S1={when:'',river:'',month:'',level:'',kind:'',fly:'',sp:''}, KINDS={dry:'Dry flies',nymph:'Nymphs',streamer:'Streamers'}; let by='fly', note='';
  const el=(tag,cls,text)=>{ const e=document.createElement(tag); if(cls) e.className=cls; if(text!==undefined) e.textContent=text; return e; };
  const add=(p,...k)=>{ p.append(...k); return p; }, n0=x=>x.toLocaleString('en-US'), many=(n,w)=>`${n0(n)} ${w}${n===1?'':/ch$|sh$/.test(w)?'es':'s'}`, fishes=n=>`${n0(n)} fish`;
  const pct=(a,b)=>b?(x=>x>0&&x<.095?(x*100).toFixed(1):Math.round(x*100))(a/b)+'%':'\u2013';
  const mins=s=>s==null?'\u2013':s<90?`${Math.round(s)} seconds`:`${(s/60).toFixed(1)} minutes`, date=t=>new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  const LOSS={missed:'Missed the strike',early:'Struck too soon',loose:'Loose line when striking',thrown:'Threw the hook',broke:'Tippet broke',slack:'Line went slack in the fight',spooled:'Took all the line',left:'Left before it was over'};
  const flyName=id=>FLIES.find(f=>f.id===id)?.name||id, kind=id=>FLIES.find(f=>f.id===id)?.kind;
  const BY={fly:['Fly',r=>r.fly,flyName],kind:['Type of fly',r=>kind(r.fly),k=>KINDS[k]],tippet:['Tippet',r=>r.tippet,k=>k],cast:['Cast',r=>r.cast,k=>CASTS.find(c=>c.id===k)?.name||k],month:['Month',r=>r.month,k=>MONTHS[k]],time:['Time of day',r=>r.time,k=>TIMES[k]],spot:['Spot',r=>r.spot,k=>SPOTS[k].name],level:['Difficulty',r=>r.level,k=>LEVELS[k].name]};

  function setup(){
    const opts=(id,all,list)=>{ $(id).replaceChildren(...[['',all],...list].map(([v,t])=>{ const o=el('option','',t); o.value=v; return o; })); };
    opts('fwhen','All time',[['latest','Latest session']]); opts('friver','All rivers',Object.entries(RIVERS).map(([k,v])=>[k,v.name])); opts('fmonth','All months',MONTHS.map((m,i)=>[i,m]));
    opts('flevel','All but Super Easy',[['every','All, with Super Easy'],...Object.entries(LEVELS).map(([k,v])=>[k,v.name])]); opts('fkind','All types',Object.entries(KINDS)); opts('fsp','All fish',Object.entries(SPECIES).map(([k,v])=>[k,v.name]));
    const flies=()=>{ opts('ffly','All flies',FLIES.filter(f=>!S1.kind||f.kind===S1.kind).map(f=>[f.id,f.name])); if(S1.fly&&S1.kind&&kind(S1.fly)!==S1.kind) S1.fly=''; $('ffly').value=S1.fly; }; flies();
    $('sby').replaceChildren(...Object.entries(BY).map(([k,v])=>{ const o=el('option','',v[0]); o.value=k; return o; }));
    for(const [id,k] of [['fwhen','when'],['friver','river'],['fmonth','month'],['flevel','level'],['fkind','kind'],['ffly','fly'],['fsp','sp']]) $(id).addEventListener('change',e=>{ S1[k]=e.target.value; if(k==='kind') flies(); fill(); });
    $('sby').addEventListener('change',e=>{ by=e.target.value; fill(); }); $('sall').addEventListener('click',()=>{ $('flevel').value=S1.level='every'; fill(); $('flevel').focus(); });
    $('sclear').addEventListener('click',()=>{ for(const k in S1) S1[k]=''; for(const id of ['fwhen','friver','fmonth','flevel','fkind','fsp']) $(id).value=''; flies(); fill(); $('fwhen').focus(); });
    $('sreset').addEventListener('click',()=>{ const n=tally.all().length; ask('Reset your statistics?',`This erases ${n===1?'the 1 cast':`all ${n0(n)} casts`} counted so far, for every river, month and difficulty. It cannot be undone. The fish in your journal stay.`,'Keep my statistics',()=>{ tally.reset(); note='Your statistics are reset. Counting starts again with your next cast.'; fill(); $('tstat').focus(); }); });
    $('ssave').addEventListener('click',()=>{ const a=el('a'); a.href=URL.createObjectURL(new Blob([tally.copy()],{type:'application/json'})); a.download=`fly-fishing-statistics-${new Date().toLocaleDateString('en-CA')}.json`; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),9000); note='A copy went to your Downloads folder.'; fill(); });
    $('sload').addEventListener('click',()=>$('sfile').click());
    $('sfile').addEventListener('change',async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; const r=tally.load(await f.text()); note=r.error||`${r.added?`${many(r.added,'cast')} added.`:'Nothing new to add.'}${r.same?` ${many(r.same,'cast')} ${r.same===1?'was':'were'} already here.`:''}${r.bad?` ${many(r.bad,'record')} could not be read.`:''}`; fill(); });
    for(const [id,t] of [['tfish','fish'],['tstat','stat']]){ $(id).addEventListener('click',()=>tab(t)); $(id).addEventListener('keydown',e=>{ if(e.key==='ArrowLeft'||e.key==='ArrowRight'){ tab(t==='fish'?'stat':'fish'); $(t==='fish'?'tstat':'tfish').focus(); } }); }
  }
  let now='fish';
  function tab(t=now){ now=t; note=''; for(const [b,p,k] of [['tfish','pfish','fish'],['tstat','pstat','stat']]){ const on=k===t; $(b).setAttribute('aria-selected',on); $(b).tabIndex=on?0:-1; $(p).hidden=!on; } $('sreset').hidden=true; if(t==='stat') fill(); else fillLog(); }

  function table(id,head,rows){ const t=el('table'), h=el('tr'); head.forEach(x=>h.append(el('th','',x))); const b=el('tbody'); for(const r of rows){ const tr=el('tr',r.cls||''); (r.cells||r).forEach((c,i)=>{ const x=el(i?'td':'th'); x.append(c); tr.append(x); }); b.append(tr); } add(t,add(el('thead'),h),b); $(id).replaceChildren(t); }
  function fill(){
    tally.flush(); const all=tally.all(), f=S1, list=tally.pick(all,f), sp=f.sp, s=tally.sum(list,sp), some=s.casts>0;
    $('sreset').hidden=$('ssave').hidden=!all.length; $('sfilters').hidden=!all.length; $('sbody').hidden=!some;
    put('snote',tally.full?'This browser has run out of room, so new casts are not being saved. Save a copy, then reset to carry on.':note);
    const out=f.level?0:tally.pick(all,{...f,level:'every'}).length-list.length; $('ssuper').hidden=!out; if(out) put('ssupert',`${many(out,'Super Easy cast')} left out, because ${out===1?'its hit is':'their hits are'} guaranteed.`);
    const filtered=Object.values(f).some(Boolean); $('sclear').hidden=!filtered;
    put('sempty',!all.length?'No casts counted yet. Every cast you make from now on is counted here.':some?'':out?'':'No casts match these filters.');
    if(!some) return;
    // the three main numbers
    const tile=(name,a,b,what)=>{ const d=el('div','tile'); add(d,el('div','tn',name),el('div','tv',pct(a,b)),el('div','ts',what)); if(b&&b<FAIR) d.append(el('div','tw','Too few to judge yet')); return d; };
    $('stiles').replaceChildren(tile('Hit rate',s.hits,s.casts,`${many(s.hits,'hit')} in ${many(s.casts,'cast')}`),tile('Catch rate',s.landed,s.casts,`${fishes(s.landed)} landed in ${many(s.casts,'cast')}`),tile('Catch-to-hit rate',s.landed,s.hits,`${fishes(s.landed)} landed from ${many(s.hits,'hit')}`));
    const facts=(id,rows)=>$(id).replaceChildren(...rows.filter(Boolean).map(([k,v,sub])=>{ const d=el('div'), dd=el('dd','',v); if(sub) dd.append(el('small','',sub)); return add(d,el('dt','',k),dd); }));
    const hrs=s.up/3600, rate=x=>hrs>=1/6?(x/hrs).toFixed(1):'\u2013', early=hrs>=1/6?'':'after 10 minutes of fishing';
    facts('smore',[['Hook-up rate',pct(s.hooked,s.hits),`${n0(s.hooked)} hooked of ${many(s.hits,'hit')}`],['Landing rate',pct(s.landed,s.hooked),`${n0(s.landed)} landed of ${n0(s.hooked)} hooked`],['Hits per hour',rate(s.hits),early],['Fish per hour',rate(s.landed),early],['Casts per fish',s.landed?(s.casts/s.landed).toFixed(1):'\u2013'],['Longest run without a hit',many(s.gap,'cast')],['Best streak',s.streak?`${many(s.streak,'cast')} in a row with a hit`:'\u2013']]);
    // why fish got away: one measure, one colour
    const lost=Object.entries(s.lost).sort((a,b)=>b[1]-a[1]), top=lost[0]?.[1]||1; $('slost').replaceChildren(...lost.map(([k,v])=>{ const r=el('div','bar'), t=el('span','track'), b=el('i'); b.style.width=v/top*100+'%'; add(t,b); return add(r,el('span','bn',LOSS[k]||k),t,el('b','',n0(v))); })); if(!lost.length) $('slost').append(el('p','quiet',s.hits?'Every hit was landed.':'No hits yet.'));
    // fish landed
    const F=Object.entries(s.fish).sort((a,b)=>b[1].n-a[1].n); if(F.length) table('sfish',['Fish','Landed','Average','Biggest'],F.map(([k,v])=>[SPECIES[k].name,n0(v.n),inches(v.len/v.n),`${inches(v.big.len)}, ${pounds(v.big.lb)}, ${date(v.big.id)}`])); else $('sfish').replaceChildren(el('p','quiet','None landed yet.'));
    trend(list,sp);
    // what works
    const best=['fly','kind','tippet','cast','month','time'].map(k=>{ const g=tally.by(list,sp,BY[k][1]).filter(x=>x.casts>=FAIR); if(g.length<2) return null; const m=g.sort((a,b)=>b.hits/b.casts-a.hits/a.casts); if(!m[0].hits||m[0].hits/m[0].casts===m[1].hits/m[1].casts) return null; return [{fly:'Best fly',kind:'Best type of fly',tippet:'Best tippet',cast:'Best cast',month:'Best month',time:'Best time of day'}[k],BY[k][2](m[0].k),`${pct(m[0].hits,m[0].casts)} hit rate in ${many(m[0].casts,'cast')}`]; }).filter(Boolean);
    facts('sbest',best); $('sbestn').hidden=best.length>0; put('sbestn',`Your best fly, tippet, cast and time show here once at least two of a kind have ${FAIR} casts each and one is ahead.`);
    const rows=tally.by(list,sp,BY[by][1]).sort((a,b)=>(b.casts>=FAIR)-(a.casts>=FAIR)||b.hits/b.casts-a.hits/a.casts||b.casts-a.casts); table('stable',[BY[by][0],'Casts','Hits','Hit rate','Landed','Catch rate'],rows.map(g=>({cls:g.casts<FAIR?'few':'',cells:[BY[by][2](g.k),n0(g.casts),n0(g.hits),pct(g.hits,g.casts),n0(g.landed),pct(g.landed,g.casts)]}))); $('sfew').hidden=!rows.some(g=>g.casts<FAIR);
    // casting and fights
    const m=s.mended, u=s.still; facts('scast',[['Average distance',feet(s.dist)],['Clean casts',pct(s.clean,s.casts),`${n0(s.clean)} of ${many(s.casts,'cast')}`],s.sec>0&&['Drift without drag',pct(s.free,s.sec),'dry flies and nymphs'],m.casts&&['Hit rate with a mend',pct(m.hits,m.casts),many(m.casts,'cast')],u.casts&&['Hit rate without a mend',pct(u.hits,u.casts),many(u.casts,'cast')]]);
    facts('sfights',['Under 12 inches','12 to 16 inches','16 inches and up'].map((t,i)=>[t,mins(s.fights[i].sec),s.fights[i].n?many(s.fights[i].n,'fight'):'none yet']));
    put('sfoot',`Counting since ${date(all[0].id)}. ${s.bank?`${many(s.bank,'cast')} landed on the bank and ${s.bank===1?'is':'are'} not in the rates. `:''}Hours count only the time your line is out.`);
  }
  // hit rate and catch rate for equal groups of casts, oldest to newest
  function trend(list,sp){
    const {size,skip,points:P}=tally.trend(list,sp), box=$('strend'); if(P.length<3){ const have=list.filter(r=>!r.bank).length; box.replaceChildren(el('p','quiet',`The chart starts at ${FAIR*3} casts. You have ${n0(have)} with these filters.`)); return; }
    const W=940,H=230,L=44,R=92,T=14,B=30, NS='http://www.w3.org/2000/svg', sv=(t,a,x)=>{ const e=document.createElementNS(NS,t); for(const k in a) e.setAttribute(k,a[k]); if(x!==undefined) e.textContent=x; return e; };
    const hi=Math.max(...P.map(p=>p.hits/p.casts),.04), step=[.02,.05,.1,.2,.25,.5].find(q=>hi/q<=4)||1, max=Math.ceil(hi/step-1e-9)*step, X=i=>L+(W-L-R)*i/(P.length-1), Y=v=>T+(H-T-B)*(1-v/max);
    const g=sv('svg',{viewBox:`0 0 ${W} ${H}`,role:'img',tabindex:0,'aria-label':`Hit rate went from ${pct(P[0].hits,size)} to ${pct(P.at(-1).hits,size)}, and catch rate from ${pct(P[0].landed,size)} to ${pct(P.at(-1).landed,size)}, in groups of ${size} casts. Use the arrow keys to read each group.`});
    for(let v=0;v<=max+1e-9;v+=step){ g.append(sv('line',{x1:L,x2:W-R,y1:Y(v),y2:Y(v),class:'grid'}),sv('text',{x:L-8,y:Y(v)+5,'text-anchor':'end'},Math.round(v*100)+'%')); }
    g.append(sv('text',{x:L,y:H-6},`Cast ${n0(P[0].first)}`),sv('text',{x:W-R,y:H-6,'text-anchor':'end'},`Cast ${n0(P.at(-1).last)}`));
    const hair=sv('line',{y1:T,y2:H-B,class:'hair',visibility:'hidden'}); g.append(hair); const dots=[], ends=[];
    for(const [k,name,cls] of [['hits','Hit rate','c1'],['landed','Catch rate','c2']]){ const y=p=>Y(p[k]/p.casts); g.append(sv('polyline',{points:P.map((p,i)=>`${X(i)},${y(p)}`).join(' '),class:'ln '+cls})); const d=sv('circle',{r:4.5,cx:X(P.length-1),cy:y(P.at(-1)),class:'dot '+cls}); g.append(d); dots.push([d,y]); ends.push([y(P.at(-1)),name]); }
    if(Math.abs(ends[0][0]-ends[1][0])>=18) for(const [y,name] of ends) g.append(sv('text',{x:W-R+12,y:y+5},name));       // the legend carries the names when the ends meet
    const tip=el('div','tip'); tip.hidden=true; let at=P.length-1;
    const showAt=i=>{ at=i; const p=P[i]; hair.setAttribute('x1',X(i)); hair.setAttribute('x2',X(i)); hair.setAttribute('visibility','visible'); dots.forEach(([d,y])=>{ d.setAttribute('cx',X(i)); d.setAttribute('cy',y(p)); }); const row=(c,v,t)=>add(el('div'),el('i',c),el('b','',v),' '+t);
      tip.replaceChildren(el('div','',`Casts ${n0(p.first)} to ${n0(p.last)}, ${date(p.from)}`),row('c1',pct(p.hits,p.casts),`hit rate, ${many(p.hits,'hit')}`),row('c2',pct(p.landed,p.casts),`catch rate, ${fishes(p.landed)}`)); tip.hidden=false; const w=box.clientWidth, x=X(i)/W*w, tw=tip.offsetWidth; tip.style.left=(x+14+tw>w?Math.max(0,x-tw-14):x+14)+'px'; };
    const hide=()=>{ tip.hidden=true; hair.setAttribute('visibility','hidden'); dots.forEach(([d,y])=>{ d.setAttribute('cx',X(P.length-1)); d.setAttribute('cy',y(P.at(-1))); }); };
    g.addEventListener('pointermove',e=>{ const b=g.getBoundingClientRect(), x=(e.clientX-b.left)/b.width*W; showAt(clamp(Math.round((x-L)/(W-L-R)*(P.length-1)),0,P.length-1)); }); g.addEventListener('pointerleave',hide); g.addEventListener('focus',()=>{ if(g.matches(':focus-visible')) showAt(at); }); g.addEventListener('blur',hide);
    g.addEventListener('keydown',e=>{ const d={ArrowLeft:-1,ArrowRight:1}[e.key]; if(d){ e.preventDefault(); showAt(clamp(at+d,0,P.length-1)); } });
    const key=add(el('div','key'),add(el('span'),el('i','c1'),'Hit rate'),add(el('span'),el('i','c2'),'Catch rate'),el('span','quiet',`Each point is ${size} casts${skip?`. The oldest ${skip} are not drawn`:''}`)); box.replaceChildren(key,g,tip);
  }
  return {setup,tab,fill,filters:S1};
})();
