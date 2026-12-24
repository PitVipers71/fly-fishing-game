'use strict';
// The day on the river: month, time, sky, wind, snow, air and water. It decides both the light in the picture and how the fish behave.
// Sources are listed in PLAN.md under "What Phase 5 taught us". Values marked (tuned) are my own.

const RIVERS={ madison:{ name:'Madison River, Montana', place:'Baker\'s Hole, near West Yellowstone', lat:44.70, lon:-111.10, zone:'America/Denver', heading:109,   // heading: compass direction the camera faces
  gauge:'06037500', grid:'TFX/89,12', gridNote:'National Weather Service', baseFlow:650,
  hi:[25,30,38,47,55,66,75,74,64,50,35,26], lo:[5,7,14,23,31,38,43,42,35,27,17,8],                    // air, Fahrenheit
  cloudy:[.59,.59,.60,.56,.52,.37,.23,.24,.32,.43,.54,.58],                                            // share of time mostly cloudy or overcast
  wet:[7.4,6.6,7.1,8.0,10.7,8.5,5.9,5.7,5.5,6.0,7.9,8.2],                                              // days a month with rain or snow
  wind:[7,7,8,9,8.5,8,7.5,7,7.5,7.5,7.5,7], from:225,                                                  // mph (tuned between sources that disagree), usual direction (estimate)
  water:[38.3,39.7,46,51.1,56.1,63.5,68.5,65.8,59,50.4,42.4,37.9],                                     // river gauge, mean of about 14 years, Fahrenheit
  flow:[400,395,405,493,829,780,483,422,416,427,418,410], flowSd:[.12,.12,.11,.14,.30,.32,.27,.21,.20,.19,.18,.14],   // river gauge, mean of about 100 years, cubic feet per second
  snow:[1,1,.92,.5,.06,0,0,0,0,.10,.62,.96],                                                           // snow lying on the ground (tuned)
  // colour of the grass and of the willows, and how far each has turned from the June photo (tuned by eye)
  grass:[[.50,.40,.25,.95],[.50,.40,.25,.95],[.48,.39,.25,.95],[.50,.43,.25,.85],[.44,.47,.20,.40],[.4,.5,.2,0],[.50,.50,.20,.30],[.64,.50,.22,.72],[.70,.49,.20,.90],[.62,.43,.23,.95],[.52,.41,.26,.95],[.50,.40,.25,.95]],
  brush:[[.36,.23,.18,.95],[.36,.23,.18,.95],[.38,.24,.18,.95],[.42,.30,.20,.88],[.42,.45,.20,.45],[.4,.5,.2,0],[.4,.5,.2,.05],[.50,.49,.16,.40],[.92,.56,.07,.88],[.70,.39,.12,.94],[.38,.25,.18,.95],[.36,.23,.18,.95]] }};

const TIMES={dawn:'Dawn',morning:'Morning',midday:'Midday',afternoon:'Afternoon',dusk:'Dusk'};
const WEATHERS={typical:'Usual for the month',clear:'Clear',some:'Some cloud',overcast:'Overcast',rain:'Rain',snow:'Snow',mist:'River mist'};
const WINDS={typical:'Usual for the month',calm:'Calm',breezy:'Breezy',windy:'Windy'};
const COMPASS=['north','northeast','east','southeast','south','southwest','west','northwest'];
const wmix=(a,b,t)=>a+(b-a)*t, wlim=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), wease=t=>{ t=wlim(t); return t*t*(3-2*t); }, rad=Math.PI/180;

// Sun height and compass bearing for a place, day of the year and clock hour
const daylight=(month,date)=>{ const d=month*30.44+date; return d>68&&d<306?1:0; };                    // clocks go forward in March and back in November
function sunAt(R,month,date,hour){
  const n=month*30.44+date, B=2*Math.PI*(n-81)/365, eot=(9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B))/60, dec=23.44*rad*Math.sin(2*Math.PI*(n-80.5)/365.25);
  const noon=12+((R.mer??-105)-R.lon)/15-eot+daylight(month,date), H=(hour-noon)*15*rad, la=R.lat*rad;
  const el=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(H)), az=Math.atan2(-Math.cos(dec)*Math.sin(H),Math.sin(dec)*Math.cos(la)-Math.cos(dec)*Math.sin(la)*Math.cos(H));
  const half=Math.acos(wlim(-Math.tan(la)*Math.tan(dec)-.0145/(Math.cos(la)*Math.cos(dec)),-1,1))/rad/15;
  return {el:el/rad, az:(az/rad+360)%360, rise:noon-half, set:noon+half, noon};
}
function clockHour(R,month,date,time){ const s=sunAt(R,month,date,12); return {dawn:s.rise+.35, morning:(s.rise+s.noon)/2, midday:s.noon, afternoon:wmix(s.noon,s.set,.62), dusk:s.set-.25}[time]; }
const clockText=h=>{ const m=Math.round(h*12)*5, H=Math.floor(m/60)%24; return `${(H+11)%12+1}:${String(m%60).padStart(2,'0')} ${H<12?'am':'pm'}`; };

function seeded(s){ return ()=>{ s=(s+0x6D2B79F5)|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
// One day drawn from the river's own monthly pattern, so sky, warmth, rain and wind agree. live: today's readings, which win over the pattern.
function makeDay(t, live){
  const R=siteOf(t), m=t.month, r=seeded((t.seed||1)*131+m*17), g=()=>{ let u=0; for(let i=0;i<6;i++) u+=r(); return (u-3)/.707; };
  const date=live?live.date:15, hour=live?live.hour:clockHour(R,m,date,t.time), sun=sunAt(R,m,date,hour), a=r(), b=r(), c=r(), d=r(), e=r(), n1=g(), n2=g(), n3=g(), n4=g(), w=t.weather, L=live||{};
  const pw=R.wet[m]/30*.6; let cloud=a<(R.cloudy[m]-pw)/(1-pw)?.62+.38*b:.55*b, wet=c<pw?.3+.7*d*d:0;
  if(wet) cloud=Math.max(cloud,.88);
  if(!live){ if(w==='clear'){ cloud=.04; wet=0; } if(w==='some'){ cloud=.42; wet=0; } if(w==='overcast'){ cloud=.97; wet=0; } if(w==='rain'||w==='snow'){ cloud=Math.max(.95,cloud); wet=Math.max(wet,.62); } if(w==='mist'){ cloud=Math.min(cloud,.3); wet=0; } }
  if(live){ cloud=L.cloud??cloud; wet=L.wet??wet; }
  // air: coldest just before sunrise, warmest mid-afternoon; cloud narrows the range
  const mean=(R.hi[m]+R.lo[m])/2+n1*7-(wet?4:0), half=(R.hi[m]-R.lo[m])/2*(1.18-.5*cloud), warm=sun.noon+2.5, low=sun.rise, x=hour<low?0:hour<warm?(hour-low)/(warm-low):1-(hour-warm)/(24-warm+low);
  let air=L.air??mean+half*(2*wease(x)-1); if(!live){ if(w==='rain') air=Math.max(air,35); if(w==='snow') air=Math.min(air,31); }
  const snowing=wet&&(live&&L.kind?L.kind==='snow':air<34), rain=wet&&!snowing?wet:0, snowfall=snowing?wet:0;
  // wind: light at dawn, strongest in the afternoon
  let mph=R.wind[m]*Math.max(.15,1+.45*n2)*({dawn:.45,morning:.8,midday:1.15,afternoon:1.35,dusk:.8}[t.time]||1), from=(R.from+n3*35+360)%360;
  if(!live){ if(t.wind==='calm') mph=1.5; if(t.wind==='breezy') mph=11; if(t.wind==='windy') mph=21; if(w==='mist') mph=Math.min(mph,2.5); }
  mph=L.mph??mph; from=L.from??from; const to=(from+180-R.heading)*rad;
  const flow=L.flow||R.flow[m]*Math.exp(n4*R.flowSd[m]*.7), water=Math.max(32,L.water??R.water[m]+n1*1.2+(1.2+2.6*(1-cloud))*Math.sin((hour-11)/24*2*Math.PI));
  let ground=wlim(R.snow[m]+(R.snow[m]>.02&&R.snow[m]<.95?n1*-.10:0)); if(snowfall) ground=Math.max(ground,.55+.3*snowfall);
  const calm=wlim(1-(mph-2)/6), steam=wlim((water-air-16)/30)*calm*(sun.el<14?1:.35), mist=!live&&w==='mist'?.95:L.fog?.9:Math.max(steam*(1-.4*cloud), snowfall||rain?.12:0);
  const murk=wlim((flow/(R.clear??R.flow[8])-1.25)/1.1)+(rain>.7?.12:0), ice=wlim((34.5-water)/2)*(m<3||m>9?1:0)*(R.ice??1);
  return {river:t.river,spot:t.spot,month:m,date,hour,time:t.time,sun,cloud,wet,rain,snowfall,air,mph,from,to,flow,water,ground,mist,murk:wlim(murk),ice,
    flowK:Math.pow(flow/R.baseFlow,.4), wx:Math.sin(to)*mph*.447, wy:Math.cos(to)*mph*.447, ripple:wlim(mph/18+rain*.5), low:sun.el<9, live:!!live};
}
function skyWords(d){ if(d.snowfall) return d.snowfall>.6?'snow':'light snow'; if(d.rain) return d.rain>.6?'rain':'light rain'; if(d.mist>.6) return 'river mist'; return d.cloud<.15?'clear':d.cloud<.6?'some cloud':d.cloud<.85?'mostly cloudy':'overcast'; }
const windWords=d=>d.mph<2.5?'calm':`wind ${Math.round(d.mph)} mph from the ${COMPASS[Math.round(d.from/45)%8]}`;
const dayWords=d=>`${clockText(d.hour)}, ${Math.round(d.air)}\u00b0F, ${skyWords(d)}, ${windWords(d)}`;

// ---- light ----
// Everything the picture needs, as plain numbers, so one day can fade into the next. Rows are by sun height in degrees; the last leaves the photo as it was taken.
const LIGHT=[ // height, land light, sunlit extra, haze and sky: overhead, horizon, glow round the sun; how far the sky leaves the photo; brightness under cloud; sun glint
  [-6, [.10,.13,.20],[0,0,0],        [.05,.08,.17],[.34,.22,.21],[.55,.24,.12],1,  .13,[0,0,0]],
  [0,  [.36,.34,.38],[.20,.10,.05],  [.13,.20,.38],[.78,.46,.30],[1.0,.48,.20],1,  .33,[1.0,.42,.16]],
  [7,  [.64,.50,.37],[.40,.21,.06],  [.20,.30,.52],[1.0,.62,.36],[1.0,.58,.26],.92,.52,[2.6,1.5,.62]],
  [20, [.92,.89,.84],[.15,.11,.06],  [.24,.42,.74],[.86,.80,.72],[1.0,.80,.55],.38,.66,[2.5,2.1,1.6]],
  [38, [1,1,1],      [0,0,0],        [.24,.45,.80],[.75,.84,.95],[1,.95,.85],  0,  .74,[2.4,2.33,2.16]] ];
function lightFor(d){
  const el=wlim(d.sun.el,-6,38), i=Math.max(1,LIGHT.findIndex(r=>r[0]>=el)), A=LIGHT[i-1], B=LIGHT[i], k=(el-A[0])/(B[0]-A[0]), at=j=>Array.isArray(A[j])?A[j].map((v,n)=>wmix(v,B[j][n],k)):wmix(A[j],B[j],k);
  const over=wease((d.cloud-.5)/.45), dim=at(7)*(1-.16*d.wet), R=siteOf(d), az=(d.sun.az-R.heading)*rad, h=Math.max(1.5,d.sun.el)*rad, amb=at(1), low=wease((12-d.sun.el)/16);
  const grey=[wmix(.90,.80,low)*dim,wmix(.96,.88,low)*dim,wmix(1.04,1.06,low)*dim], cover=over>.0?over:0, damp=d.rain?.88:1, sunK=1-over;
  const back=wlim(-Math.cos(az));                                                                       // sun behind the camera lights the far bank face on
  return { uAmb:amb.map((v,n)=>wmix(v+at(2)[n]*back*.75,grey[n]*.98,over)*damp), uSunC:at(2).map(v=>v*sunK*(1+1.6*back)), uSat:wmix(wmix(1,.88,at(6)),.80,over), uZen:at(3), uHor:at(4), uGlow:at(5).map(v=>v*sunK), uSkyK:at(6),
    uGrey:[grey[0]*.74,grey[1]*.76,grey[2]*.80,cover], uClear:wlim((.40-d.cloud)/.34), uGl:at(8).map(v=>v*sunK*(1-.8*d.mist)), uSun:[Math.sin(az)*Math.cos(h),Math.cos(az)*Math.cos(h),Math.sin(h)],
    ...leavesOn(d), uSnow:d.ground, uFresh:wlim(d.snowfall*1.2+(d.month<2||d.month>10?.55:.15)), uGrass:R.grass[d.month], uBrush:R.brush[d.month], uWind:[d.wx,d.wy], uRain:d.rain, uFall:d.snowfall, uMist:d.mist, uMurk:d.murk, uIce:d.ice, uFlowK:d.flowK,
    uHaze:[...at(4).map((v,n)=>wmix(wmix(v,[.80,.86,.93][n],.45)*wmix(1,dim*1.1,.55),grey[n]*.80,over)), .0009*(R.haze??1)+.0012*d.wet+.0030*d.snowfall+.0010*(1-Math.abs(el-7)/40)+.010*d.mist] };
}
const blendLight=(a,b,t)=>{ const o={}; for(const k in b) o[k]=Array.isArray(b[k])?b[k].map((v,i)=>wmix(a[k][i],v,t)):wmix(a[k],b[k],t); return o; };

// ---- Fish Today ----
// Asks the river gauge and the National Weather Service for the river's own location. Nothing about the player is sent.
const FROM={N:0,NNE:22,NE:45,ENE:67,E:90,ESE:112,SE:135,SSE:157,S:180,SSW:202,SW:225,WSW:247,W:270,WNW:292,NW:315,NNW:337};
function readSky(t){ t=t.toLowerCase(); const wet=/heavy/.test(t)?.95:/slight|chance|isolated|scattered/.test(t)?0:/rain|shower|snow|drizzle|storm|flurr|sleet|wintry/.test(t)?(/light|drizzle|flurr/.test(t)?.35:.6):0;
  const cloud=wet?.95:/mostly cloudy/.test(t)?.76:/partly/.test(t)?.42:/mostly (sunny|clear)/.test(t)?.2:/cloudy|overcast/.test(t)?.95:/sunny|clear/.test(t)?.04:/rain|snow|shower|storm/.test(t)?.75:.5;
  return {cloud,wet,kind:/snow|flurr|wintry/.test(t)?'snow':/rain|shower|drizzle|storm/.test(t)?'rain':'',fog:/fog|mist/.test(t)}; }
async function fetchToday(where, get=u=>fetch(u,{signal:AbortSignal.timeout(9000)}).then(r=>{ if(!r.ok) throw Error(r.status); return r.json(); })){
  const R=siteOf(where), now=new Date(), P=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:R.zone,month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,+p.value]));
  const month=P.month-1, date=P.day, real=P.hour+P.minute/60, s=sunAt(R,month,date,real), first=s.rise+.35, last=s.set-.25, hour=wlim(real,first,last), out={month,date,hour,real,dark:hour!==real?(real<first?'first light':'last light'):'',notes:[]};
  const [g,w]=await Promise.allSettled([get(`https://waterservices.usgs.gov/nwis/iv/?format=json&sites=${R.gauge}&parameterCd=00060,00010`),get(`https://api.weather.gov/gridpoints/${R.grid}/forecast/hourly`)]);
  try{ if(g.status!=='fulfilled') throw 0; for(const t of g.value.value.timeSeries){ const v=t.values[0]?.value?.at(-1); if(!v) continue; const x=+v.value, c=t.variable.variableCode[0].value; if(c==='00060'){ if(x>0) out.flow=x; else if((v.qualifiers||[]).includes('Ice')) out.iced=true; } if(c==='00010'&&x>-5&&x<40) out.water=x*1.8+32; } }catch{}
  try{ if(w.status!=='fulfilled') throw 0; const p=w.value.properties.periods.find(p=>new Date(p.endTime)>now)||w.value.properties.periods[0]; Object.assign(out,{air:p.temperatureUnit==='C'?p.temperature*1.8+32:p.temperature,mph:Math.max(...(p.windSpeed.match(/\d+/g)||[0]).map(Number)),from:FROM[p.windDirection]??R.from,sky:p.shortForecast},readSky(p.shortForecast)); }catch{}
  out.gauge=out.water!==undefined||out.flow!==undefined; out.air_ok=out.air!==undefined; return out;
}
