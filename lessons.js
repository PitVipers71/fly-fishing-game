'use strict';
// The lessons: what they say, what the player does, and the final exercise. Opened from the Fly Box.
// Answers are never typed in by hand where the game can work them out: the right fly is whichever the game's own odds favour.
const lesson=(()=>{
  const L={on:false,cast:false,busy:false}; let id=null, i=0, keep=null, task=null, built=null, done={}, sits=null, got=[], miss=[], skipped=false;
  try{ done=JSON.parse(localStorage.getItem('fly.lessons')||'{}')||{}; }catch{}
  const HOME={madison:'bakers',henrys:'hf_lastchance',platte:'sp_elevenmile',ausable:'as_mason',deschutes:'de_oakbrook',kinni:'ki_glen'};                               // the spot used for lessons on each river: the fly must drag there, or lesson 7 has nothing to show
  // where the large trout are rainbows, the lessons say so
  const BIG=()=>siteOf(trip).big||'brown', local=x=>typeof x==='string'&&BIG()==='rainbow'?x.replace(/Big browns/g,'Big rainbows').replace(/brown trout/g,'rainbow trout').replace(/big brown/g,'big rainbow'):x;
  const el=(t,c,x)=>{ const e=document.createElement(t); if(c) e.className=c; if(x!==undefined) e.textContent=local(x); return e; }, fly=k=>FLIES.find(f=>f.id===k), at=k=>FLIES.indexOf(fly(k));
  const T=Object.keys(TIPPETS), ruleOf=f=>Math.min(6,Math.max(3,Math.round(f.size/3)))+'X', named=f=>`${f.name}, size ${f.size}`;

  // ---- the game's own odds ----
  // rise: fish are feeding on top. big: after one large brown trout.
  L.odds=(f,tippet,{rise=false,big=false}={})=>{ const s=f.kind==='streamer', F=big?[[BIG(),20]]:trip.river==='madison'?[['rainbow',13],['brown',14],['whitefish',12.5]]:Object.entries(siteOf(trip).fish).filter(([,v])=>v>.1).map(([k])=>[k,siteOf(trip).size?.[k]?.[0]||SPECIES[k].mean]); return F.reduce((a,[sp,len])=>a+takeChance({fly:f,month:day.month,hour:day.hour,fish:{sp,len,rising:rise},drag:s?.35:.03,strip:s?.25:0,splash:.35,tippet}).p,0)/F.length; };
  const topOdds=(f,s)=>Math.max(...T.map(t=>L.odds(f,t,s))), favourite=(list,s)=>list.map(f=>[f,topOdds(f,s)]).sort((a,b)=>b[1]-a[1])[0][0];
  const foods=()=>hatch().filter(h=>h.v>.15&&h.id!=='baitfish').slice(0,3), copies=f=>{ const k=Object.entries(f.eats).sort((a,b)=>b[1]-a[1])[0][0]; return k; };
  const listed=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a.at(-1), onWater=()=>{ const h=foods(); return h.length?'On the water: '+h.map(x=>x.name).join(', ')+'.':'Few insects about.'; };
  const when=()=>`${MONTHS[day.month]}, ${TIMES[trip.time].toLowerCase()}. The water is ${Math.round(day.water)}\u00b0F.`;
  const span=a=>{ const on=a.map(v=>v>=.35), out=[]; for(let m=0;m<12;m++) if(on[m]&&!on[(m+11)%12]){ let n=m; while(on[(n+1)%12]&&(n+1)%12!==m) n=(n+1)%12; out.push(m===n?MONTHS[m]:`${MONTHS[m]} to ${MONTHS[n]}`); } return listed(out); };

  // ---- plain diagrams ----
  const svg=(w,h,body,label)=>`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${body}</svg>`, tx=(x,y,s,a='middle',c='')=>`<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${s}</text>`;
  const PIC={
    heat(){ const X=f=>20+(f-32)*(600/43), z=[[32,50,'#4f7f9c','Slow'],[50,65,'#6fa36a','Feeding well'],[65,68,'#c9a24a',''],[68,75,'#a8503f','Leave alone']]; const w=day.water, p=X(Math.min(75,Math.max(32,w))); return svg(640,100,z.map(([a,b,c,t])=>`<rect x="${X(a)+1}" y="38" width="${X(b)-X(a)-2}" height="18" fill="${c}"/>${tx((X(a)+X(b))/2,28,t)}`).join('')+[40,50,65,68].map(f=>tx(X(f)+(f===65?-8:f===68?10:0),76,f+'\u00b0')).join('')+tx(X(66.5),96,'Fish early','middle'),'Water temperature: slow below 50 degrees, feeding well from 50 to 65, fish early from 65 to 68, leave trout alone from 68 up'); },
    hooks(){ const S=[[6,1],[10,.68],[16,.4],[20,.28]]; let x=20; return svg(640,150,S.map(([n,k])=>{ const g=`<g transform="translate(${x+70},${70}) scale(${k})"><path d="M62 -26H-34C-66 -26 -66 26 -34 26C-20 26 -12 18 -10 6L-22 12" class="hook"/><circle cx="68" cy="-26" r="6" class="hook"/></g>${tx(x+72,140,'Size '+n)}`; x+=155; return g; }).join(''),'Four hooks. Size 6 is the largest and size 20 the smallest'); },
    tippet(){ return svg(640,150,T.map((t,k)=>`${tx(20,34+k*32,t,'start')}<line x1="70" x2="440" y1="${29+k*32}" y2="${29+k*32}" stroke="#e9e4c4" stroke-width="${[7,5.4,4,2.8][k]}"/>${tx(460,34+k*32,['Thickest and strongest','','','Thinnest, hardest to see'][k],'start')}`).join(''),'Tippet from 3X, the thickest and strongest, to 6X, the thinnest'); },
    casts(){ const c=[['10-to-2 arc','M20 62Q80 14 140 62','M24 92H96A12 12 0 0 1 96 116H24'],['Straight-line tip path','M20 46H140','M24 98H120A6 6 0 0 1 120 110H24'],['Abrupt stop and pause','M30 46H130M30 34V58M130 34V58','M24 96H104A9 9 0 0 1 104 114H24'],['Roll cast','M34 60Q50 20 126 52','M24 116H70A20 20 0 0 0 70 76H50']]; return svg(700,150,c.map(([n,a,b],k)=>`<g transform="translate(${k*175+8},0)"><path d="${a}" class="path"/><path d="${b}" class="line"/>${tx(80,142,n)}</g>`).join(''),'For each cast, the path of the rod tip above and the shape of the loop below'); },
    falses(){ const r=[['10-to-2 arc',[60,100,100]],['Straight-line tip path',[60,100,136]],['Abrupt stop and pause',[60,96,96]]], x=[210,360,510]; return svg(680,150,['No false cast','One','More than one'].map((t,k)=>tx(x[k],18,t,'start')).join('')+r.map(([n,b],j)=>tx(8,53+j*38,n,'start')+b.map((w,k)=>`<rect x="${x[k]}" y="${40+j*38}" width="${w}" height="16" rx="3" fill="#338ced"/>`).join('')).join(''),'How far each cast reaches. With 10-to-2 and abrupt stop, one false cast adds distance and more add nothing. With straight-line, each one adds more'); },
    drag(){ const a=(x,y)=>`<path d="M${x} ${y}h44m-9 -6l9 6l-9 6" class="flow"/>`; return svg(680,170,[0,350].map((o,k)=>`<g transform="translate(${o},0)">${[[20,40],[120,64],[230,40],[60,98],[210,108]].map(p=>a(...p)).join('')}<path d="${k?'M160 150C40 120 110 66 170 28':'M160 150C300 122 290 66 170 28'}" class="line"/><circle cx="170" cy="28" r="6" fill="#e9e4c4"/>${tx(k?196:150,k?24:22,'Fly',k?'start':'end')}${tx(160,168,k?'Mended: the line lies upstream and the fly drifts':'The line bows downstream and pulls the fly')}</g>`).join(''),'Seen from above. Left: the current bows the line and drags the fly. Right: after an upstream mend the fly drifts freely'); },
  };

  // ---- pieces used by several steps ----
  const JUNE={month:5,time:'morning'};
  const flyAsk=(q,ids,s={})=>()=>{ const F=ids.map(fly), best=favourite(F,s), k=copies(best); return {q,opts:F.map(f=>({t:named(f),ok:f===best,why:f===best?`Yes. It copies ${FOODS[k].name}, the main food today.`:`It copies ${FOODS[copies(f)].name}. ${foodNow(copies(f),day.month,day.hour)<.15?'There are few or none about today.':'They are not the main food today.'}`}))}; };
  const tempAsk=()=>{ const w=day.water, a=w>=68?2:w>=50?0:1; return {q:`${when()} What kind of day is it?`,opts:['Good fishing','Slow fishing','Leave them alone'].map((t,k)=>({t,ok:k===a,why:k===a?['Yes. Trout are feeding well at this temperature.','Yes. They still eat, but not often. Fish slowly and be patient.','Yes. A trout that fights in water this warm may die, even if you let it go.'][a]:['It is in the best range, from 50 to 65\u00b0F.','Below 50\u00b0F trout slow down.','From 68\u00b0F up, trout are in danger. Come back at dawn, or on a cooler day.'][a]}))}; };
  const kindAsk=(q,right,why)=>({q,opts:[['dry','A dry fly'],['nymph','A nymph'],['streamer','A streamer']].map(([k,t])=>({t,ok:k===right,why:why[k]}))});
  const tipAsk=f=>({q:`Your fly is ${named(f)}. Which tippet?`,opts:T.map(t=>{ const r=ruleOf(f), d=+t[0]-+r[0]; return {t,ok:t===r,why:!d?`Yes. ${f.size} divided by 3 is ${f.size/3===Math.round(f.size/3)?'':'about '}${Math.round(f.size/3)}${Math.round(f.size/3)<3?', and 3X is the thickest in your box':Math.round(f.size/3)>6?', and 6X is the thinnest in your box':''}.`:d>0?'That is thinner than it needs to be. It breaks sooner'+(f.size<=10?', and it cannot turn over a fly this big.':'.'):'That is thick for this fly. Wary fish would see it.'}; })});
  const castAsk=(q,right,why)=>({q,opts:CASTS.map(c=>({t:c.name,ok:c.id===right,why:c.id===right?'Yes. '+why:{arc:'It would do, but another cast suits this better.',straight:right==='roll'?'It needs room behind you.':'It reaches far, but it lands harder.',stop:right==='roll'?'It needs room behind you.':'It lands softly, but it is not built for this.',roll:'It is short and lands heavily.'}[c.id]}))});

  const LESSONS=[
    {id:'heat',name:'Water temperature',sub:'When trout feed, and when to leave them alone',steps:[
      {set:JUNE,h:'Trout go by the water',p:['Trout are cold-blooded, so the water sets their pace. Before you choose a fly, look at the temperature. It is shown under Location.','They feed best from about 50 to 65\u00b0F. In colder water they slow down and eat less often.','From 65\u00b0F, fish early in the day and bring fish in quickly. At 68\u00b0F and above, leave trout alone. Warm water holds less oxygen, and a long fight can kill them.'],pic:'heat'},
      {set:{month:4,time:'midday'},ask:tempAsk},{set:{month:0,time:'midday'},ask:tempAsk},{set:{month:6,time:'afternoon',weather:'clear'},ask:tempAsk}]},
    {id:'season',name:'Season and river',sub:'Which insects are out, and the fly that copies them',steps:[
      {set:JUNE,h:'Every month has its own menu',p:['Trout mostly eat what is most plentiful. That changes with the month and the hour, and it is much the same each year on a given river.','You do not have to remember it. The line that starts \u201cOn the water\u201d, under Location, names the insects out right now, with the main one first.'],table:()=>[['Insect',`When, on the ${RIVERS[trip.river].name.replace(/,.*| River.*/,'')}`,'Dry fly','Nymph'],...Object.entries(FOODS).filter(([k,f])=>k!=='baitfish'&&Math.max(...f.m)>=.35).map(([k,f])=>{ const b=(kind,min)=>FLIES.filter(x=>x.kind===kind&&x.eats[k]>=min).sort((a,b)=>b.eats[k]-a.eats[k])[0]?.name||'\u2013'; return [f.name[0].toUpperCase()+f.name.slice(1),span(f.m),b('dry',.6),b('nymph',.45)]; })]},
      {set:{month:3,time:'midday',weather:'overcast'},ask:()=>flyAsk(`${when()} ${onWater()} Fish are rising. Which fly?`,['adams','salmon','hopper','gnat'],{rise:true})()},
      {set:{month:8,time:'midday',weather:'some',wind:'breezy'},ask:()=>flyAsk(`${when()} ${onWater()} Which fly?`,['gnat','pmd','hopper','salmon'],{rise:true})()}]},
    {id:'kind',name:'Type of fly',sub:'Dry fly, nymph or streamer',steps:[
      {set:JUNE,h:'Three kinds of fly',p:['A dry fly floats. Use it when you see rings on the water, because each ring is a trout taking something from the top.','A nymph drifts under the surface, where trout do most of their eating. Use it when you see no rings.','A streamer copies a small fish. You strip it in so that it swims. It is the one for a big trout, above all in low light and in autumn.']},
      {set:JUNE,river:'watch',rise:true,h:'Watch the water',p:['Look for rings that spread on the surface. Take your time.'],ask:()=>kindAsk('Which kind of fly suits these fish?','dry',{dry:'Yes. Those rings are trout feeding on top.',nymph:'It would catch a few, but these fish are looking up. Watch for the rings.',streamer:'These fish are busy with insects on top. Watch for the rings.'})},
      {set:{month:5,time:'dawn'},river:'watch',rise:false,h:'Another morning',p:['Give it a few seconds. Do you see any rings?'],ask:()=>kindAsk('Which kind of fly now?','nymph',{dry:'Nothing is feeding on top, so few fish would come up for it.',nymph:'Yes. No rings, so the fish are feeding below.',streamer:'It can work, but by day most trout are eating insects below the surface.'})},
      {set:{month:9,time:'dusk'},ask:()=>kindAsk('It is dusk in October. You see no rings, and you want one big brown trout. Which kind of fly?','streamer',{dry:'Nothing is feeding on top.',nymph:'You would catch trout, but a big brown in this light is hunting something larger.',streamer:'Yes. Big browns hunt small fish, and low light and autumn make them bold.'})}]},
    {id:'size',name:'Size of fly',sub:'Hook numbers run backwards',steps:[
      {set:JUNE,h:'A bigger number is a smaller fly',p:['Fly sizes are hook numbers, and they run backwards. A size 6 is large. A size 20 is tiny.','Match the size of the insect. When trout are used to seeing something tiny, a large fly looks wrong even if the colour is right.'],pic:'hooks'},
      {order:['gnat','hopper','adams','salmon'],h:'Put them in order',p:['Choose the flies from the largest to the smallest.']},
      {set:{month:0,time:'midday',weather:'overcast'},ask:()=>{ const a=flyAsk(`${when()} ${onWater()} A fish is rising. Midges are tiny. Which fly?`,['adams','gnat','caddis','hopper'],{rise:true})(); a.opts.forEach(o=>{ o.why=o.ok?'Yes. It is tiny, like the midges.':'It is much bigger than a midge.'; }); return a; }}]},
    {id:'tippet',name:'Tippet',sub:'The thin last piece of line',steps:[
      {set:JUNE,h:'Thin enough to fool them, thick enough to hold them',p:['Tippet is the thin last piece of line, next to the fly. As with hooks, a bigger number is thinner.','Thin tippet is hard to see and lets a small fly drift naturally, but it breaks sooner. Thick tippet turns over a big fly and holds a strong fish, but it puts wary fish off.','To start, divide the hook size by 3. A size 16 fly suits 5X. Then go thinner for wary fish, or thicker for big flies and strong fish.'],pic:'tippet'},
      {ask:()=>tipAsk(fly('pmd'))},{ask:()=>tipAsk(fly('bugger'))},{ask:()=>tipAsk(fly('zebra'))},
      {set:{...JUNE,level:'realistic',tippet:'6X'},river:'fight',h:'Play a strong fish on thin tippet',p:['You are about to play a big brown trout on 6X. Give it line when it pulls hard, and watch the bar.']},
      {set:{...JUNE,level:'realistic',tippet:'3X'},river:'fight',h:'Now the same fish on thick tippet',p:['This is the same trout on 3X. Notice how much harder you can pull.']}]},
    {id:'casts',name:'The four casts',sub:'What each one is for, and what false casts do',steps:[
      {set:JUNE,h:'Four casts, four jobs',pic:'casts',list:[['10-to-2 arc','The everyday cast. Good at most things.'],['Straight-line tip path','Reaches farthest. Its narrow loop cuts through wind, but it lands harder.'],['Abrupt stop and pause','Lands most softly. The one for a wary fish close by.'],['Roll cast','Needs no room behind you. It is short and lands heavily.']],p:['A hard landing scares fish close to it. So does dropping the line across a fish. The farthest cast is not always the best one.']},
      {h:'What a false cast does',pic:'falses',p:['A false cast is an extra back and forward stroke before you let the line go. It feeds out more line, so the cast can reach farther.','With 10-to-2 and abrupt stop and pause, false cast once for more distance. False casting more than once adds nothing, because that cast has already reached its limit.','Straight-line tip path is different. False cast several times, and each one adds more distance until all the line it can carry is out.','A roll cast gains nothing from false casts.']},
      {set:JUNE,river:'casts',h:'Try them',p:['Aim well out over the water. The bars show how much line each cast carried.'],list2:[[0,0],[0,1],[0,2],[1,1],[1,2],[2,1],[3,0]]},
      {ask:()=>castAsk('A strong wind is blowing. Which cast?','straight','Its narrow loop cuts through the wind.')},
      {ask:()=>castAsk('A wary trout is feeding close by, in calm water. Which cast?','stop','It lands the most softly.')},
      {ask:()=>castAsk('Trees are right behind you. Which cast?','roll','It never goes behind you.')},
      {ask:()=>({q:'A fish is rising far out. You are using 10-to-2, and one false cast did not reach it. What now?',opts:[{t:'False cast a few more times',ok:false,why:'10-to-2 is already at its limit, so more false casts add nothing.'},{t:'Change to straight-line tip path and false cast several times',ok:true,why:'Yes. With straight-line, each false cast adds more distance.'},{t:'Change to a roll cast',ok:false,why:'A roll cast is the shortest of the four.'}]})}]},
    {id:'drag',name:'Drag and mending',sub:'Why the best fly can still fail',steps:[
      {set:JUNE,h:'Let it drift',pic:'drag',p:['Insects drift at the speed of the water. The current also pushes on your line, and the line then pulls the fly. That is drag, and trout refuse a fly that drags.','A mend fixes it. You flip the line back over the water, away from the bend in it, and the fly drifts freely again.','Streamers are the exception. A small fish swims, so a streamer should move.']},
      {set:JUNE,river:'drag',h:'See it drag',p:['Cast across the river, then do nothing. Watch the fly begin to pull across the current.']},
      {set:JUNE,river:'mend',h:'Now mend it',p:['Cast again. When the fly drags, mend the line and keep it drifting.']}]},
    {id:'final',name:'Final exercise',sub:'Three new situations. Choose the fly and the tippet',steps:[
      {set:JUNE,h:'Put it together',p:['You will see three situations you have not met in the lessons. For each one, choose a fly and a tippet from your box.','Read the temperature and the insects, and note whether fish are rising. You need all three to pass, and you can try again with new ones as often as you like.']},{final:0},{final:1},{final:2},{end:true}]},
  ];
  L.list=LESSONS;

  // ---- the final exercise ----
  // Each kind of fly is the clear answer once. A situation counts only if no other kind comes within 70 percent of the best.
  const PASS=.7, KIND={dry:{rise:true},nymph:{},streamer:{big:true}};
  const used=()=>new Set(LESSONS.flatMap(l=>l.steps).filter(s=>s.set).map(s=>s.set.month+s.set.time));
  function situations(){ const was={...trip}, seen=used(), out={dry:[],nymph:[],streamer:[]};
    for(let month=0;month<12;month++) for(const time in TIMES){ if(seen.has(month+time)) continue; dress({month,time}); if(day.water>=66) continue;
      for(const k in KIND){ if(k==='dry'&&surfaceFood(day.month,day.hour)<.25||k==='streamer'&&!day.low&&!(month>=8&&month<=10)) continue; const by={dry:0,nymph:0,streamer:0}; for(const f of FLIES) by[f.kind]=Math.max(by[f.kind],topOdds(f,KIND[k])); const rest=Math.max(...Object.keys(by).filter(x=>x!==k).map(x=>by[x])); if(by[k]>.12&&rest<by[k]*PASS) out[k].push({kind:k,month,time}); } }
    Object.assign(trip,was); setDay(); return out; }
  L.situations=situations;
  L.mark=(s,f,tippet)=>{ const o=KIND[s.kind], best=Math.max(...FLIES.map(x=>topOdds(x,o))), pick=favourite(FLIES,o), score=L.odds(f,tippet,o)/best, close=Math.abs(+tippet[0]-+ruleOf(f)[0])<=1, flyOk=topOdds(f,o)/best>=PASS; return {score,close,flyOk,pick,ok:score>=PASS&&close}; };
  function explain(s,f,tippet,m){ const a=[], main=hatch().filter(h=>h.id!=='baitfish')[0];
    if(f.kind!==s.kind) a.push({dry:'Fish were rising, so a dry fly was the one to use.',nymph:'Nothing was rising, so the fish were feeding below, on nymphs.',streamer:'For one big brown trout in that light, a streamer was the one to use.'}[s.kind]);
    else if(!m.flyOk) a.push(`A ${f.kind==='dry'?'dry fly':f.kind} was right, but this one copies ${FOODS[copies(f)].name}, and the main food was ${main.name}.`);
    else a.push({dry:'Rising fish, a dry fly, and one that suits what is hatching.',nymph:'No rings, so a nymph, and one that suits what is in the water.',streamer:'A big brown trout in low light or autumn, so a streamer.'}[s.kind]);
    if(m.flyOk&&!m.ok) a.push(+tippet[0]>+ruleOf(f)[0]?`${tippet} is too thin for a size ${f.size} fly. It would break too easily.`:`${tippet} is too thick for a size ${f.size} fly.`);
    if(!m.ok||f!==m.pick) a.push(`The best choice was ${named(m.pick)}, on ${ruleOf(m.pick)} tippet.`); return a.join(' '); }
  L.explain=explain;

  // ---- setting the river up for a step ----
  function dress(o){ Object.assign(trip,{today:false,weather:'some',wind:'calm',seed:1,rod:'r5',line:'float',level:'relaxed',fly:1,tippet:'5X'},o); setDay(); }
  L.dress=dress;
  const empty=()=>{ school=[]; rises.length=0; };
  function rising(){ school=[]; const h=hand(), k=S.id==='bakers'?null:[[0,11],[.14,14],[-.12,13],[.08,17],[-.05,16]].map(([a,d])=>[h[0]+Math.sin(S.aim[0]+a)*d,h[1]+Math.cos(S.aim[0]+a)*d]).filter(p=>flowAt(...p)[2]>.6); for(const [n,[x,y]] of (k||[[-1,12],[1,16],[-3.5,15],[.5,20],[-2,18]]).entries()){ const f=makeFish(); if(!f) continue; Object.assign(f,{sp:'rainbow',len:15+n%4,x,y,rising:true,next:.6+n*.9,lesson:true}); school.push(f); } }

  // ---- showing things ----
  const shut=k=>{ if($(k).open) $(k).close(); };
  function openList(){ if(cast||fight||take||cardOpen()) return; for(const d of SCREENS) if(d!=='lessons'&&$(d).open) $(d).close(); fillList(); if(!$('lessons').open) $('lessons').showModal(); }
  function fillList(){ $('llist').replaceChildren(...LESSONS.map((l,n)=>{ const li=el('li'), b=el('button','row'); b.type='button'; b.append(el('b','',`${n+1}. ${l.name}`),el('span','',l.sub),el('em','',done[l.id]?l.id==='final'?'Passed':'Done':'')); b.addEventListener('click',()=>start(l.id)); li.append(b); return li; })); }
  async function start(k){ if(L.busy) return; L.busy=true; shut('lessons'); shut('learn'); try{
      while(todayBusy) await new Promise(r=>setTimeout(r,200));
      if(!L.on){ keep={trip:{...trip},cast:castType}; tally.hold(true); holdTrip=true; L.on=true; $('level').disabled=true; $('tabs').hidden=true; }
      const home=HOME[trip.river]||spotsOf(trip.river)[0][0]; if(S.id!==home) await goTo(home); restLine(); msgLeft=0; id=k; i=0; got=[]; miss=[]; skipped=false; sits=null; }finally{ L.busy=false; } step(); }
  async function end(){ if(!L.on||L.busy) return; L.busy=true; task=null; $('task').hidden=true; shut('learn'); shut('lessons'); fight=take=cast=mend=null; const spot=keep.trip.spot; Object.assign(trip,keep.trip);
    try{ if(S.id!==spot) await goTo(spot); }finally{ Object.assign(trip,keep.trip); castType=keep.cast; L.on=L.cast=false; restLine(); setDay(); stockPool(); holdTrip=false; tally.hold(false); $('level').disabled=false; $('tabs').hidden=false; keep=null; L.busy=false; refresh(); tell('Back to your own river',3); } }
  L.end=end;
  const now=()=>LESSONS.find(l=>l.id===id);
  function next(){ const l=now(); if(i<l.steps.length-1){ i++; step(); return; } finish(); }
  const passed=()=>[0,1,2].every(n=>got[n]);
  function finish(){ if(id==='final'?passed():!skipped){ done[id]=true; try{ localStorage.setItem('fly.lessons',JSON.stringify(done)); }catch{} } task=null; $('task').hidden=true; empty(); openList(); }
  function step(){ const s=now().steps[i]; built=null; task=null; L.cast=false; if(s.set) dress(s.set); if(s.final!==undefined){ if(!sits){ const all=situations(), any=a=>a[Math.random()*a.length|0]; sits=['dry','nymph','streamer'].map(k=>any(all[k])).sort(()=>Math.random()-.5); } dress({month:sits[s.final].month,time:sits[s.final].time}); }
    empty(); if(s.river) toRiver(s); else { $('task').hidden=true; card(s); } }
  function words(box,s){ for(const t of s.p||[]) box.append(el('p','',t)); }
  function choices(box,a,after){ box.append(el('p','ask',a.q)); const w=el('div','opts'), say=el('p','why'); say.setAttribute('role','status'); a.opts.forEach(o=>{ const b=el('button','opt',o.t); b.type='button'; b.addEventListener('click',()=>{ say.textContent=local(o.why); say.className='why '+(o.ok?'yes':'no'); if(o.ok){ [...w.children].forEach(x=>{ x.disabled=x!==b; }); b.classList.add('right'); after(); } else b.classList.add('wrong'); }); w.append(b); }); box.append(w,say); }
  function nav(box,ready,label){ const n=el('div','nav'), b=el('button','',label||(ready?'Next':'Skip')); b.type='button'; b.addEventListener('click',()=>{ if(b.textContent==='Skip') skipped=true; next(); }); if(i>0&&now().id!=='final'){ const k=el('button','dim','Back'); k.type='button'; k.addEventListener('click',()=>{ fight=take=cast=mend=null; restLine(); i--; step(); }); n.append(k); } n.append(b); box.append(n); return ()=>{ b.textContent='Next'; b.classList.remove('dim'); }; }
  function card(s){ const l=now(), box=$('lbody'); box.replaceChildren(); $('learnt').textContent=l.name; $('lstep').textContent=`Step ${i+1} of ${l.steps.length}`;
    if(s.h) box.append(el('h2','',s.h)); let ready=true;
    if(s.pic&&!s.list){ const d=el('div','pic'); d.innerHTML=PIC[s.pic](); words(box,s); box.append(d); }
    else if(s.list){ const d=el('div','pic'); d.innerHTML=PIC[s.pic](); box.append(d); const g=el('dl','facts'); for(const [a,b] of s.list){ const x=el('div'); x.append(el('dd','',a),el('dt','',b)); g.append(x); } box.append(g); words(box,s); } else words(box,s);
    if(s.table){ const [h,...r]=s.table(), t=el('table'), tr=el('tr'); h.forEach(x=>tr.append(el('th','',x))); t.append(tr); for(const q of r){ const y=el('tr'); q.forEach((x,k)=>y.append(el(k?'td':'th','',x))); t.append(y); } const d=el('div','scroll'); d.append(t); box.append(d); }
    let go=()=>{}; if(s.ask){ ready=false; choices(box,s.ask(),()=>go()); }
    if(s.order){ ready=false; const want=[...s.order].sort((a,b)=>fly(a).size-fly(b).size), w=el('div','opts'), y=el('p','why'); y.setAttribute('role','status'); let n=0; for(const k of s.order){ const b=el('button','opt',fly(k).name+', size '+fly(k).size); b.type='button'; b.addEventListener('click',()=>{ if(k===want[n]){ n++; b.disabled=true; b.classList.add('right'); b.textContent=`${n}. ${named(fly(k))}`; y.className='why yes'; y.textContent=n===want.length?'Yes. The numbers go up as the flies get smaller.':'Yes. And the next largest?'; if(n===want.length) go(); } else { y.className='why no'; y.textContent='There is a larger one. Look for the smallest number.'; } }); w.append(b); } box.append(w,y); }
    if(s.final!==undefined){ ready=false; finalCard(box,s.final,()=>go()); }
    if(s.end){ const ok=passed(), n=got.filter(Boolean).length; box.append(el('h2','',ok?'You passed':`You had ${n} of 3`),el('p','',ok?'You read the river and chose well three times out of three. The same steps work on any day: temperature, insects, rings, then fly and tippet.':miss.length?'These lessons cover what you missed. Then try three new situations.':'You need all three to pass.'));
      if(!ok&&miss.length){ const w=el('div','opts'); for(const k of new Set(miss)){ const q=LESSONS.find(l=>l.id===k), b=el('button','opt','Go to the lesson: '+q.name); b.type='button'; b.addEventListener('click',()=>start(k)); w.append(b); } box.append(w); }
      const a=el('button','dim','Try three new ones'); a.type='button'; a.addEventListener('click',()=>{ i=1; got=[]; miss=[]; sits=null; step(); }); box.append(a); go=nav(box,true,'All lessons'); } else go=nav(box,ready);
    if(!$('learn').open) $('learn').showModal(); $('learn').scrollTop=0; $('lbody').querySelector('.opt,.nav button:last-child,select')?.focus({preventScroll:true}); }
  function finalCard(box,n,after){ const s=sits[n]; box.append(el('h2','',`Situation ${n+1} of 3`),el('p','',`${when()} ${onWater()}`),el('p','',{dry:'Fish are rising. You can see their rings.',nymph:'You have watched for a while and seen no rings.',streamer:'You see no rings. You are after one big brown trout.'}[s.kind]));
    const w=el('div','pick'), mk=(t,list)=>{ const la=el('label','',t), q=el('select'); q.append(new Option('Choose',''),...list.map(([v,x])=>new Option(x,v))); la.append(q); w.append(la); return q; }, f=mk('Fly',FLIES.map((x,k)=>[k,`${named(x)}, ${x.kind==='dry'?'dry fly':x.kind}`])), t=mk('Tippet',T.map(x=>[x,x])), b=el('button','','Check my choice'), y=el('p','why'); y.setAttribute('role','status'); b.type='button';
    b.addEventListener('click',()=>{ if(f.value===''||!t.value){ y.className='why'; y.textContent='Choose a fly and a tippet first.'; return; } const x=FLIES[+f.value], m=L.mark(s,x,t.value); got[n]=m.ok; if(!m.ok) miss.push(x.kind!==s.kind?'kind':!m.flyOk?'season':'tippet'); y.className='why '+(m.ok?'yes':'no'); y.textContent=(m.ok?'Good choice. ':'Not this time. ')+local(explain(s,x,t.value,m)); b.hidden=true; f.disabled=t.disabled=true; after(); }); box.append(w,b,y); }

  // ---- on the river ----
  function toRiver(s){ shut('learn'); restLine(); settle=0; const p=$('task'); p.replaceChildren(); p.hidden=false; const top=el('div','ttop'); top.append(el('b','',now().name),el('span','',`Step ${i+1} of ${now().steps.length}`)); p.append(top,el('h2','',s.h)); words(p,s); task={kind:s.river,s,t:0,n:0,wait:0,ok:false,mends:0,free:0,rows:[]};
    if(s.river==='watch'){ if(s.rise) rising(); choices(p,s.ask(),()=>task.go()); }
    const live=el('p','live'); live.id='tlive'; p.append(live); if(s.river==='casts'){ task.bars=el('div','cbars'); task.bars.append(el('p','ckey','Cast and false casts, with the line carried')); p.append(task.bars); L.cast=true; castTask(); } if(s.river==='drag'||s.river==='mend') L.cast=true;
    if(s.river==='fight'){ const b=el('button','','Hook the fish'); b.type='button'; b.addEventListener('click',()=>{ b.hidden=true; hook(); }); p.append(b); task.btn=b; }
    task.go=nav(p,false); const x=el('button','dim leave','Leave the lessons'); x.type='button'; x.addEventListener('click',end); p.querySelector('.nav').append(x); }
  const live=t=>{ const e=$('tlive'); if(e&&e.textContent!==t) e.textContent=t; }, good=()=>{ if(task&&!task.ok){ task.ok=true; task.go(); } };
  function hook(){ restLine(); settle=0; const p=pts[N-1]; drift.afloat=true; empty(); document.activeElement?.blur?.(); startFight({sp:BIG(),len:20,lb:20**3/SPECIES[BIG()].k,x:p[0],y:p[1],spook:0,wait:0}); live(''); }
  const AGAIN={mouse:'before you let go, pull back again, pause and push forward',keys:'while the line is in the air, hold Space again, let go, pause and tap Space',touch:'before you let go, pull down again, pause and push up',pad:'keep R2 held, pull back again, pause and push forward'}, HOW=['No false casts','One false cast','Two or more false casts'];
  function castTask(){ const [c,f]=task.s.list2[task.n]; castType=c; restLine(); settle=0; live(''); task.ask=`Cast ${task.n+1} of ${task.s.list2.length}: ${CASTS[c].name}. ${HOW[f]}${f?`: ${AGAIN[device]}.`:'.'}`; live(task.ask); }
  L.landed=r=>{ if(!task||!cast) return; if(task.kind==='drag'||task.kind==='mend'){ task.t=0; task.mends=0; task.free=0; return; } if(task.kind!=='casts'||task.wait||task.ok) return;
    const [c,f]=task.s.list2[task.n], n=cast.s.falseCasts, k=CASTS.indexOf(CASTS.find(x=>x.id===r.type)); if(k!==c){ castType=c; live(`That was ${CASTS[k].name}. Try ${CASTS[c].name}. ${task.ask}`); task.retry=2.5; return; }
    if(f===2?n<2:n!==f){ live(`That had ${n===0?'no false casts':n===1?'one false cast':'more than one false cast'}. Try again. ${task.ask}`); task.retry=2.5; return; }
    const full=CASTS[1].max, w=cast.carry/full, row=el('div','cbar'), b=el('i'); b.style.width=w*100+'%'; const tr=el('span','track'); tr.append(b); row.append(el('span','',`${['10-to-2','Straight-line','Abrupt stop','Roll cast'][c]}, ${['none','one','two or more'][f]}`),tr); task.bars.append(row); task.rows.push([c,f,cast.carry]); task.n++;
    if(task.n===task.s.list2.length){ good(); live('See the bars. One false cast helped 10-to-2, and the extra ones did not. Straight-line kept gaining.'); } else task.wait=2.2; };
  // true: the lesson has dealt with it, so the game shows no catch card and writes nothing down
  L.fish=k=>{ if(!L.on) return false; if(!['landed','broke','thrown','slack','spooled'].includes(k)) return false; if(task?.kind!=='fight') return true; msgLeft=0; empty(); drift.afloat=false; const t=trip.tippet; if(k==='landed'){ live(t==='6X'?'Landed on 6X. You had to give line and take your time.':'Landed on 3X. You could lean on it much harder.'); good(); }
    else { live({broke:`The ${t} broke. ${t==='6X'?'Thin tippet cannot take a hard pull from a big fish.':'Even 3X breaks if you never give line.'}`,thrown:'It threw the hook. Lower the rod when it jumps.',slack:'The hook fell out. Keep the line tight.',spooled:'It took all your line. Tighten the drag a little.'}[k]+' You can go on, or try again.'); good(); task.btn.textContent='Try again'; task.btn.hidden=false; } return true; };
  L.holdLine=()=>L.on&&task?.kind==='drag';                     // where the current runs away he normally lets line out; here he holds it, so the drag shows
  L.tick=dt=>{ const t=task; if(!t||menuOpen()) return; if(t.kind==='watch'){ const p=pts[N-1]; [p[0],p[1]]=S.start; old[N-1]=[...p]; return; } if(t.kind!=='fight') school=[];
    if(t.retry&&!cast){ t.retry-=dt; if(t.retry<=0){ t.retry=0; restLine(); settle=0; } }
    if(t.wait&&!cast){ t.wait-=dt; if(t.wait<=0){ t.wait=0; castTask(); } }
    if((t.kind==='drag'||t.kind==='mend')&&!cast&&drift.afloat&&settle<=0){ t.t+=dt; if(mend&&!t.was) t.mends++; t.was=!!mend;
      if(t.kind==='drag'&&!t.ok){ if(drift.dragging){ t.n+=dt; live('There. The line is pulling the fly, and trout would refuse it.'); if(t.n>1.2) good(); } else live(t.t>12?'This one is drifting well. Cast again, farther across the current.':'Drifting freely. Keep watching the fly.'); }
      if(t.kind==='mend'&&!t.ok){ if(drift.dragging&&!mend){ t.free=0; live(mendAdvice()); } else if(t.mends){ t.free+=dt; live('Drifting freely again. Keep it there.'); if(t.free>3){ live('That is a good drift. In a real one, mend again whenever the fly drags.'); good(); } } else live(t.t>10?'This one is drifting well without help. Cast farther across the current.':'Drifting freely. Wait for it to drag, or mend early.'); } } };
  L.setup=()=>{ $('lessb').addEventListener('click',openList); // the player's own ways out: the button, or Esc. (Close events arrive late and merged, so they cannot be trusted here.)
    for(const k of ['lessons','learn']){ $(k).addEventListener('submit',end); $(k).addEventListener('cancel',end); } };
  L.fresh=()=>!journal.length&&!Object.keys(done).length; L.state=()=>({id,i,task,got,sits,done}); L.open=openList; L.start=start; L.next=next;
  return L;
})();
