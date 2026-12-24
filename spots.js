'use strict';
// The places to fish on each river. Compass headings and the way the current runs were read from the photos, so they are estimates.
// stand: heading from the camera and metres away. flip: he stands on the left bank and casts left-handed, so he faces the water. hold: where fish may lie (x, y, heading limits).
// aim: usual cast, heading and metres from his hand, then the limits. feed: the current runs away from him, so he lets line out to follow the fly. pass: the current brings the fly back; nearer than this it has gone by and he takes the line in.
// water: used in place of the lines above when he is seen from behind, to have him wade. wade: how deep he stands, in metres. zoom: below 1 looks closer. Take it out and he fishes from the bank.
// tuck: how much of his legs the bank plants may hide, in metres.
const LOWER={ gauge:'06041000', grid:'TFX/79,56', lat:45.60, lon:-111.57, baseFlow:1650, ice:.3,          // below Ennis Lake: lower, warmer and a bigger river. Monthly means from the gauge there and from the Norris weather station
  hi:[39,42,50,57,66,75,85,85,75,60,47,38], lo:[24,25,30,36,43,50,57,56,49,39,30,24], wet:[4.9,5.9,6.9,10.2,11.6,11.4,7,6.9,5.9,7.7,5.8,6.1],
  water:[34.2,34.9,37.8,45,53.2,59.9,67.6,66.9,58.5,47.1,36.5,34.2], flow:[1367,1373,1427,1527,2036,2888,1830,1490,1553,1764,1838,1472], flowSd:[.14,.16,.18,.32,.35,.38,.30,.17,.24,.29,.28,.19],
  snow:[.62,.52,.30,.06,0,0,0,0,0,.03,.28,.56] };                                                  // share of days with snow on the ground, a little more than the station's because these banks are shaded (tuned)
const PARK={ grass:RIVERS.madison.grass.map(([a,b,c,k])=>[a*.97,b,c*1.08,k*.80]) };                      // these photos are lusher, so they turn a little less
const SPOTS={
  bakers:  {river:'madison', name:"Baker's Hole", place:"Baker's Hole, near West Yellowstone", dir:'', heading:109, stand:[Math.atan2(.9,5),Math.hypot(.9,5)], look:[-.075,-.105], start:[-3,13], aim:[-.25,16,-.62,.40], hold:[-15,5,9,28,-.448,.346], water:{stand:[-.124,12.093], wade:.5, zoom:.85, look:[-.197,-.08], start:[-5.5,19.9], aim:[-.5,13,-.85,0], hold:[-15,2,14,33,-.62,.16]}, tuck:.17},
  mountain:{river:'madison', name:'National Park Mountain', place:'National Park Mountain, Yellowstone', dir:'spots/mountain/', heading:190, stand:[.60,5.1], look:[.18,-.06], start:[3.5,16], feed:true, aim:[-.05,14,-.60,.22], hold:[-5,14,8,27,-.30,.62], water:{stand:[.214,10.847], wade:.55, zoom:.88, look:[.072,-.08], start:[-1.3,18.7], aim:[-.45,13,-.78,.02], hold:[-10,8,14,32,-.44,.34]}, tuck:.24, site:PARK},
  meadow:  {river:'madison', name:'Meadow bend', place:'a meadow bend in Yellowstone', dir:'spots/meadow/', heading:306, stand:[-.13,9.3], flip:true, look:[.05,-.06], start:[3,17], feed:true, aim:[.42,12,.10,.80], hold:[-2,14,12,31,-.06,.44], water:{flip:false, stand:[.286,13.132], wade:.5, zoom:.85, look:[.163,-.08], start:[.8,21], aim:[-.36,12,-.54,-.12], hold:[-5,5,16,33,-.2,.26]}, tuck:.20, site:PARK},
  beartrap:{river:'madison', name:'Bear Trap Canyon', place:'Bear Trap Canyon, below Ennis Lake', dir:'spots/beartrap/', heading:157, stand:[-.12,9.2], flip:true, look:[.03,-.09], start:[3,19], pass:12.6, aim:[.30,13,-.10,.62], hold:[-1,12,13,33,-.02,.38], tuck:.45, site:LOWER},      // on the bank: the current comes straight at anyone wading here and brings the fly to his feet
  blacks:  {river:'madison', name:"Black's Ford", place:"Black's Ford, on the lower river", dir:'spots/blacks/', heading:20, stand:[.02,10.8], look:[-.03,-.09], start:[-5,22], feed:true, aim:[-.32,13,-.52,-.12], hold:[-10,1,15,31,-.31,-.03], water:{flip:true, stand:[-.301,16.542], wade:.6, zoom:.68, look:[-.232,-.08], start:[-4.1,24.8], aim:[.06,13,-.14,.13], hold:[-11,-1,20,39,-.32,-.05]}, tuck:.30, site:LOWER},
};
const spotsOf=r=>Object.entries(SPOTS).filter(([,s])=>s.river===r), siteOf=t=>{ const s=SPOTS[t.spot]&&SPOTS[t.spot].river===t.river?SPOTS[t.spot]:spotsOf(t.river)[0][1]; return {...RIVERS[t.river],...s.site,heading:s.heading,place:s.place}; };

// On the bank or in the river: seen from behind he wades where the spot has a water entry. First person keeps the photo's own viewpoint on the bank.
function stance(){ const s=SPOTS[S.id]; Object.assign(S,{wade:0,zoom:1,flip:s.flip,pass:s.pass,feed:s.feed,stand:s.stand,look:s.look,start:s.start,aim:s.aim,hold:s.hold},third?s.water:null); standMan(); }

// Moves anything measured beside the rendered angler to where he stands here, turned or mirrored to match.
const HOME=[.90,5.0,.60], HOMEAZ=Math.atan2(.9,5);
const manAt=()=>[Math.sin(S.stand[0])*S.stand[1],Math.cos(S.stand[0])*S.stand[1],S.wade?-S.wade:.60];
function turned(v){ const a=v[0]*Math.sin(HOMEAZ)+v[1]*Math.cos(HOMEAZ), r=(v[0]*Math.cos(HOMEAZ)-v[1]*Math.sin(HOMEAZ))*(S.flip?-1:1), s=Math.sin(S.stand[0]), c=Math.cos(S.stand[0]); return [a*s+r*c,a*c-r*s,v[2]]; }
const placed=p=>{ const o=manAt(), v=turned([p[0]-HOME[0],p[1]-HOME[1],p[2]-HOME[2]]); return [o[0]+v[0],o[1]+v[1],o[2]+v[2]]; };
const facing=()=>S.stand[0]+(S.flip?1:-1)*(.22+HOMEAZ), straight=()=>S.stand[0]+(S.flip?1:-1)*HOMEAZ;

// ---- rods and lines ----
// far: distance; wind: how much a breeze moves the cast; ease: timing forgiveness; soft: splash; hook: smallest and largest hook it casts well; guard: protects thin tippet; lift: how hard it can lean on a fish. The 9 foot 5 weight is the yardstick; the rest are tuned around it.
const RODS={
  r3:{name:"3 weight, 7'6\", slow",       len:2.29, far:.84, wind:1.6, ease:1.22, soft:-.12, hook:[12,24], guard:1.20, lift:.86},
  r4:{name:"4 weight, 8'6\", medium",     len:2.59, far:.93, wind:1.25, ease:1.10, soft:-.06, hook:[10,22], guard:1.10, lift:.94},
  r5:{name:"5 weight, 9', medium-fast",   len:2.74, far:1,   wind:1,    ease:1,    soft:0,    hook:[6,20],  guard:1,    lift:1},
  r6:{name:"6 weight, 9', fast",          len:2.74, far:1.06,wind:.75,  ease:.92,  soft:.07,  hook:[4,16],  guard:.90,  lift:1.12},
  r7:{name:"7 weight, 9'6\", fast",       len:2.90, far:1.10,wind:.58,  ease:.86,  soft:.14,  hook:[2,12],  guard:.82,  lift:1.22} };
const ROD_NOTE={r3:'Gentle and accurate up close with small flies. Struggles in wind and with big flies',r4:'Delicate casts with small and medium flies',r5:'The all-rounder',r6:'Handles wind, nymph rigs and streamers. Lands less softly',r7:'For big streamers, wind and big fish. Too heavy for small dry flies'};
const FLYLINES={
  float:{name:'Floating',             wind:1,   sink:0,  note:'For dry flies and nymphs, and easy to mend'},
  tip:  {name:'Floating with sinking tip', wind:.90, sink:.5, note:'Takes streamers down while most of the line still floats. Poor for dry flies'},
  sink: {name:'Full sinking',         wind:.78, sink:1,  note:'Deep and slow, best for streamers in high or cold water. It cannot be mended'} };
const rodNow=()=>RODS[trip.rod]||RODS.r5, lineNow=()=>FLYLINES[trip.line]||FLYLINES.float;
// How well the rod and line suit the fly and the water: 1 is as good as the usual outfit.
function gearFit(fly,d){
  const r=rodNow(), s=lineNow().sink, off=fly.size<r.hook[0]?(r.hook[0]-fly.size)/r.hook[0]:fly.size>r.hook[1]?(fly.size-r.hook[1])/r.hook[1]:0; let k=Math.max(.55,1-off*.9);
  if(fly.kind==='dry') k*=1-.85*s; else if(fly.kind==='nymph') k*=1-.40*s;
  else { const deep=wlim((52-d.water)/14+d.murk*.6+(d.low?0:.25)); k*=s===0?1:s<1?1.12+.22*deep:.92+.55*deep; }
  return k;
}
const tippetHolds=()=>TIPPETS[trip.tippet]*rodNow().guard;                                              // a soft rod cushions thin tippet, a stiff one does not
// First person looks from where the photo was taken, which at some spots is a few steps back from the water. Casts reach that much farther there, and the distance shown leaves it out.
const extra=()=>third&&man?0:Math.max(0,S.stand[1]-5.1);
