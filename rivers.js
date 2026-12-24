'use strict';
// The rivers added in Phase 8. Same fields as the Madison in weather.js; sources are in PLAN.md under "What Phase 8 taught us".
// Air is the 2015 to 2024 mean of daily highs and lows from the ERA5 weather record. Cloud, wet days and wind are from the same record, scaled so that they read like the Madison's weather-station figures (tuned).
// Flow is each river's own gauge. The South Platte's is near Trumbull, well downstream of Eleven Mile Canyon, because the one by the canyon gives no live reading. Water temperature is from the gauge on the Au Sable and Deschutes. The other three gauges do not measure it, so those are estimates.
// mer: the meridian the local clock is set by. clear: the flow at which the river starts to colour. fish: share of each kind; size: mean and largest in inches where they differ from the Madison's (tuned). big: the large trout people hope for. quiet: birds and animals not found there.
// foods: strength by month where it differs from the Madison, and names used locally.
const NONE=Array(12).fill(0);
// mirror: how far trees reflected in the water change colour with the season. haze: thinner air where the far bank is close. The Deschutes canyon is mostly bare in winter, so snow lies there only when it falls.
// Leaves through the year. Photos were taken in different months, so each spot can add how far summer must turn it back to green (g) or how much autumn is already in it (k).
const LEAVES={
  west:{ grass:RIVERS.madison.grass, brush:RIVERS.madison.brush },
  north:{ grass:[[.50,.42,.28,.92],[.50,.42,.28,.92],[.48,.41,.27,.92],[.46,.46,.23,.70],[.40,.50,.18,.25],[.4,.5,.2,0],[.4,.5,.2,0],[.43,.49,.2,.10],[.50,.48,.2,.35],[.60,.46,.22,.75],[.54,.42,.26,.92],[.50,.42,.28,.92]],
    brush:[[.40,.31,.25,.95],[.40,.31,.25,.95],[.42,.31,.24,.95],[.46,.38,.22,.88],[.42,.50,.17,.35],[.4,.5,.2,0],[.4,.5,.2,0],[.42,.49,.19,.06],[.62,.50,.13,.42],[.86,.44,.10,.88],[.48,.34,.22,.95],[.40,.31,.25,.95]] },
  dry:{ grass:[[.54,.44,.27,.85],[.52,.45,.26,.80],[.46,.48,.23,.60],[.41,.50,.2,.30],[.4,.5,.2,.10],[.4,.5,.2,0],[.48,.49,.21,.12],[.54,.47,.22,.22],[.58,.46,.22,.35],[.62,.45,.23,.60],[.58,.44,.25,.78],[.55,.44,.27,.85]],
    brush:[[.42,.32,.23,.92],[.42,.32,.23,.90],[.42,.40,.21,.75],[.41,.50,.18,.35],[.4,.5,.2,.05],[.4,.5,.2,0],[.4,.5,.2,0],[.42,.49,.19,.05],[.52,.50,.17,.20],[.78,.54,.12,.72],[.55,.40,.18,.88],[.42,.32,.23,.92]] } };
const leaves=(l,{g=0,k=1}={})=>{ const f=a=>a.map(([r,G,b,w],m)=>m>=4&&m<=7&&g?[.4,.5,.2,m===4?g*.9:g]:[r,G,b,Math.min(.97,w*k)]); return {grass:f(LEAVES[l].grass),brush:f(LEAVES[l].brush)}; };

Object.assign(RIVERS,{
  henrys:{ mirror:.9, name:"Henry's Fork, Idaho", place:'Last Chance, Island Park', lat:44.42, lon:-111.39, zone:'America/Boise', heading:270, gauge:'13042500', grid:'PIH/151,114', baseFlow:900, clear:1500,
    hi:[26,28,37,45,56,70,79,77,67,50,35,26], lo:[10,12,18,23,31,42,49,49,41,30,16,9], cloudy:[.58,.56,.50,.47,.48,.36,.24,.27,.30,.41,.53,.60], wet:[8.3,9.1,8.3,7.7,9.1,6.1,2.8,3.2,4.4,7.2,7.6,8.9], wind:[5,6.5,7,7.5,7,7.5,7,6.5,6.5,6.5,5.5,5.5], from:225,
    water:[36,37,40,44,51,57,62,61,55,47,40,36.5], flow:[284,313,334,486,943,968,1156,1062,687,389,292,289], flowSd:[.45,.45,.45,.45,.35,.31,.28,.29,.32,.40,.45,.45], snow:[1,1,1,.72,.14,0,0,0,0,.08,.50,.95], ...leaves('west'),
    fish:{rainbow:.80,whitefish:.13,brook:.05,brown:.02}, size:{rainbow:[14.5,25]}, big:'rainbow', quiet:['killdeer'],
    foods:{bwo:[0,0,.4,.8,.7,.3,0,0,.6,.8,.3,0],caddis:[0,0,0,0,.5,.9,.7,.5,.3,0,0,0],pmd:[0,0,0,0,0,.8,1,.4,0,0,0,0],salmon:[0,0,0,0,.2,.5,0,0,0,0,0,0],hopper:[0,0,0,0,0,0,.3,.8,.6,0,0,0],drake:[0,0,0,0,0,.60,.45,0,0,0,0,0],trico:[0,0,0,0,0,0,.2,.6,.5,0,0,0]} },
  platte:{ mirror:.9, haze:0.5, name:'South Platte River, Colorado', place:'Eleven Mile Canyon', lat:38.93, lon:-105.45, zone:'America/Denver', heading:45, gauge:'06701900', grid:'BOU/44,26', baseFlow:210, clear:330,
    hi:[29,30,37,46,56,71,75,73,68,55,40,31], lo:[3,3,11,19,29,42,47,46,40,27,15,6], cloudy:[.37,.32,.37,.36,.41,.35,.35,.34,.26,.28,.28,.34], wet:[3,4.5,4.9,6.5,10.2,8.4,9.8,7.6,4.6,3.9,3.4,3.3], wind:[8,8.5,8,8.5,8,7.5,6.5,6.5,7,8,8,8], from:270,
    water:[36,37,40,44.5,50,55,59,60,57,50,42,37], flow:[127,119,140,178,291,342,345,329,265,159,111,128], flowSd:[.34,.4,.38,.44,.5,.5,.5,.31,.33,.41,.34,.33], snow:[.60,.58,.42,.20,.04,0,0,0,0,.06,.30,.52], ...leaves('west'),
    fish:{rainbow:.64,brown:.36}, size:{rainbow:[12.5,23],brown:[12.5,25]}, big:'brown', quiet:['crane','frogs','redwing'],
    foods:{midge:[1,1,.9,.7,.4,.3,.3,.3,.4,.6,.9,1],bwo:[.1,.1,.6,.9,.6,.2,0,.1,.6,.9,.5,.1],caddis:[0,0,0,.4,.8,.8,.6,.5,.2,0,0,0],pmd:[0,0,0,0,.1,.6,.9,.5,0,0,0,0],salmon:NONE,hopper:[0,0,0,0,0,0,.3,.7,.5,0,0,0],trico:[0,0,0,0,0,0,.5,.9,.7,0,0,0]} },
  ausable:{ mirror:.9, haze:0.55, name:'Au Sable River, Michigan', place:'Whirlpool Access, on the lower river', lat:44.65, lon:-84.13, zone:'America/Detroit', mer:-75, heading:95, gauge:'04136500', grid:'APX/79,45', baseFlow:950, clear:1150,
    hi:[28,30,41,52,67,76,80,78,72,57,44,34], lo:[13,12,22,31,44,54,59,58,53,41,30,22], cloudy:[.68,.61,.55,.53,.49,.45,.39,.43,.42,.54,.58,.68], wet:[7.2,6.3,7.4,8.2,7.8,7.1,7.8,7.8,6.7,9.1,6.3,8], wind:[8,8.5,8.5,8.5,7.5,7.5,6.5,6.5,7,8.5,9,8.5], from:255,
    water:[33.8,33.8,37.4,46.4,57.2,65.5,68.5,67,61,50,41,35.6], flow:[929,908,1137,1442,1183,1001,855,798,819,924,994,970], flowSd:[.17,.15,.21,.26,.23,.18,.16,.15,.18,.19,.21,.20], snow:[.88,.90,.62,.18,0,0,0,0,0,.02,.22,.62], ice:.3, ...leaves('north'),
    fish:{brown:.70,rainbow:.24,brook:.06}, size:{brown:[12.6,27],rainbow:[12,22]}, big:'brown', quiet:['dipper','meadowlark','elk','raven'],
    foods:{midge:[.9,.9,.8,.5,.2,.15,.15,.15,.2,.4,.7,.9],bwo:[0,0,.3,.7,.6,.2,.1,.1,.5,.8,.2,0],caddis:[0,0,0,.5,.9,.7,.5,.5,.3,0,0,0],pmd:[0,0,0,0,.6,.8,.1,0,0,0,0,0],salmon:NONE,hopper:[0,0,0,0,0,0,.3,.8,.5,0,0,0],hendrickson:[0,0,0,.60,.85,0,0,0,0,0,0,0],hex:[0,0,0,0,0,.85,.75,0,0,0,0,0],trico:[0,0,0,0,0,0,.6,.8,.4,0,0,0]}, names:{pmd:'sulphurs'} },
  deschutes:{ mirror:.9, name:'Deschutes River, Oregon', place:'the lower canyon near Maupin', lat:45.18, lon:-121.08, zone:'America/Los_Angeles', mer:-120, heading:10, gauge:'14092500', grid:'PDT/53,91', baseFlow:4000,
    hi:[43,47,54,62,72,81,91,90,79,65,51,42], lo:[30,32,36,41,49,56,62,62,54,45,36,30], cloudy:[.65,.57,.53,.47,.41,.32,.14,.20,.29,.40,.55,.63], wet:[9.1,8,7.8,5.7,3.9,2.3,.5,.9,2.5,5.2,7.6,9.5], wind:[5.5,7,6.5,8,8,8.5,7.5,7,6.5,6.5,6,6], from:270,
    water:[44.4,44.1,45.6,48.8,52.6,54.8,56.3,56.5,55.7,54,50.8,46.7], flow:[5032,5213,5389,5254,4479,4239,3911,3814,3860,4067,4495,4837], flowSd:[.18,.2,.2,.21,.15,.13,.1,.09,.09,.11,.1,.13], snow:NONE, ...leaves('dry'), ice:.2,
    fish:{rainbow:.80,whitefish:.20}, size:{rainbow:[13.5,22]}, big:'rainbow', quiet:['elk','crane','snipe'],
    foods:{midge:[.8,.8,.6,.3,.15,.1,.1,.1,.15,.3,.6,.8],bwo:[.1,.4,.8,.8,.4,.1,0,0,.3,.7,.6,.2],caddis:[0,0,0,.4,.7,.9,1,.9,.7,.2,0,0],pmd:[0,0,0,0,.5,.7,.6,.3,0,0,0,0],salmon:[0,0,0,.1,1,.5,0,0,0,0,0,0],hopper:[0,0,0,0,0,0,.3,.5,.4,0,0,0],octcaddis:[0,0,0,0,0,0,0,0,.5,.8,.2,0]} },
  kinni:{ mirror:.9, haze:0.45, name:'Kinnickinnic River, Wisconsin', place:'the upper river, near River Falls', lat:44.86, lon:-92.62, zone:'America/Chicago', mer:-90, heading:225, gauge:'05342000', grid:'MPX/126,65', baseFlow:115, clear:125,
    hi:[25,28,43,54,69,79,82,79,74,58,43,31], lo:[9,9,25,35,49,61,64,63,58,43,29,16], cloudy:[.55,.47,.50,.52,.49,.42,.36,.39,.38,.46,.49,.57], wet:[4.3,3.3,5.6,7.4,8.7,7.6,6.9,7.4,6.5,6.5,5.5,5], wind:[8,8.5,9,9.5,8.5,8,7,7,8.5,9,9,8.5], from:290,
    water:[37.5,38.5,42,47.5,53.5,58.5,61,60,56,49,43,39], flow:[96,97,166,125,120,134,111,111,108,111,108,103], flowSd:[.2,.22,.4,.26,.28,.36,.33,.35,.27,.25,.19,.19], snow:[.90,.92,.50,.08,0,0,0,0,0,.02,.14,.58], ...leaves('north'), ice:.4,
    fish:{brown:.80,brook:.19,rainbow:.01}, size:{brown:[9.8,21],brook:[8,14],rainbow:[11,18]}, big:'brown', quiet:['dipper','meadowlark','elk','raven','snipe'],
    foods:{midge:[.9,.9,.7,.4,.2,.15,.15,.15,.2,.4,.7,.9],bwo:[0,.1,.5,.8,.6,.2,.1,.1,.5,.8,.3,0],caddis:[0,0,0,.6,.9,.7,.6,.6,.5,.1,0,0],pmd:[0,0,0,0,.5,.9,.3,0,0,0,0,0],salmon:NONE,hopper:[0,0,0,0,0,.05,.4,.8,.6,.05,0,0],trico:[0,0,0,0,0,0,.5,.8,.6,0,0,0]}, names:{pmd:'sulphurs'} },
});
RIVERS.madison.fish={rainbow:.47,brown:.30,whitefish:.23}; RIVERS.madison.big='brown';
const MASON={ haze:.3, gauge:'04135700', grid:'APX/68,42', lat:44.61, lon:-84.46, baseFlow:155, clear:260,     // the South Branch: small, shaded and cooler than the big river below
  water:[34.4,34.9,38.5,47.4,57.2,63,65.7,63,57.8,50.2,41.2,35.9], flow:[192,181,259,391,286,208,154,137,153,192,221,219], flowSd:[.2,.18,.28,.31,.26,.27,.21,.18,.29,.28,.28,.24],
  fish:{brown:.66,brook:.28,rainbow:.06}, size:{brown:[11,25],brook:[8.2,14],rainbow:[10.5,18]} };

// The spots. See the notes at the top of spots.js.
Object.assign(SPOTS,{
  hf_lastchance:{river:'henrys', name:'Last Chance', place:'Last Chance, Island Park', dir:'spots/hf_lastchance/', heading:270, stand:[.09,9.3], look:[-.02,-.07], start:[-1,20], feed:true, aim:[-.02,13,-.20,.28], hold:[-11,10,13,31,-.30,.34], water:{stand:[.055,14.422], wade:.55, zoom:.72, look:[.005,-.08], start:[-1,23.1], aim:[-.24,13,-.46,.14], hold:[-8,8,18,36,-.24,.24]}, tuck:.22, site:{...leaves('west',{k:.95,g:.25})}},
  hf_island:{river:'henrys', name:'Island Park', place:'a quiet reach in Island Park', dir:'spots/hf_island/', heading:240, stand:[.285,9.3], look:[-.02,-.08], start:[-3,19], feed:true, aim:[-.36,13,-.72,.04], hold:[-14,8,11,31,-.48,.30], water:{stand:[.059,11.821], wade:.55, zoom:.85, look:[-.037,-.08], start:[-2.7,20], aim:[-.42,13,-.74,0], hold:[-13,6,15,33,-.46,.24]}, tuck:.22, site:{...leaves('west',{k:.75,g:.45})}},
  de_oakbrook:{river:'deschutes', name:'Oak Brook', place:'Oak Brook, on the lower river', dir:'spots/de_oakbrook/', heading:10, stand:[-.31,9.6], flip:true, look:[.02,-.08], start:[3,19], feed:true, aim:[.34,13,.10,.74], hold:[-2,16,11,31,-.12,.42], water:{stand:[-.064,9.419], wade:.55, zoom:1, look:[.058,-.08], start:[3.2,17.7], aim:[.4,13,.08,.74], hold:[-1,15,13,31,-.06,.42]}, tuck:.40, site:{...leaves('dry',{k:.9})}},
  de_maupin:{river:'deschutes', name:'Alder bend', place:'a bend in the lower canyon', dir:'spots/de_maupin/', heading:30, stand:[-.245,10.7], flip:true, look:[.02,-.05], start:[4,21], feed:true, aim:[.42,13,.24,.66], hold:[-3,13,14,33,-.12,.33], water:{flip:false, stand:[.188,12.827], wade:.6, zoom:.82, look:[.148,-.08], start:[2.3,21.6], aim:[-.04,13,-.26,.3], hold:[-4,10,17,34,-.12,.27]}, tuck:.22},
  sp_elevenmile:{river:'platte', name:'Eleven Mile Canyon', place:'Eleven Mile Canyon', dir:'spots/sp_elevenmile/', heading:45, stand:[-.17,9.4], flip:true, look:[.04,-.08], start:[3,18], feed:true, aim:[.20,12,.02,.52], hold:[-3,12,12,30,-.08,.38], water:{flip:false, stand:[.343,10.406], wade:.45, zoom:.96, look:[.202,-.08], start:[1.1,18.4], aim:[-.3,12,-.5,.06], hold:[-3,8,14,31,-.1,.3]}, tuck:.40, site:{...leaves('west',{k:.6,g:.35})}},
  sp_canyon:{river:'platte', name:'The rock wall', place:'the rock wall in Eleven Mile Canyon', dir:'spots/sp_canyon/', heading:60, stand:[-.25,8.7], flip:true, look:[-.02,-.08], start:[-1,17], feed:true, aim:[-.02,11,-.18,.24], hold:[-7,8,11,28,-.32,.38], water:{flip:false, stand:[0,14.4], wade:.45, zoom:.76, look:[-.059,-.08], start:[-2.7,22.9], aim:[-.34,11,-.5,-.1], hold:[-7,2,18,33,-.32,.1]}, tuck:.25, site:{...leaves('west',{k:.9})}},
  as_whirl:{river:'ausable', name:'Whirlpool Access', place:'Whirlpool Access, on the lower river', dir:'spots/as_whirl/', heading:95, stand:[.306,9.5], look:[-.02,-.08], start:[-2,20], feed:true, aim:[-.30,13,-.62,-.02], hold:[-14,5,12,31,-.46,.20], water:{stand:[.022,9.202], wade:.55, zoom:1, look:[-.079,-.08], start:[-3.2,17.4], aim:[-.42,13,-.72,-.02], hold:[-13,5,13,32,-.46,.16]}, tuck:.30},
  as_alder:{river:'ausable', name:'The fallen tree', place:'near Whirlpool Access', dir:'spots/as_alder/', heading:75, stand:[.205,9.4], look:[-.02,-.08], start:[-3,20], feed:true, aim:[-.30,13,-.70,.08], hold:[-14,7,12,31,-.44,.28], water:{stand:[-.086,10.439], wade:.55, zoom:.92, look:[-.156,-.08], start:[-4.3,18.6], aim:[-.42,13,-.72,0], hold:[-13,6,14,32,-.46,.22]}, tuck:.22},
  as_mason:{river:'ausable', name:'Mason Tract', place:'the Mason Tract, on the South Branch', dir:'spots/as_mason/', heading:277, stand:[.133,8.1], look:[-.02,-.06], start:[-3,17], aim:[-.26,12,-.66,.20], hold:[-13,10,10,27,-.46,.46], water:{stand:[.064,12.426], wade:.5, zoom:.84, look:[-.042,-.08], start:[-3.1,20.4], aim:[-.48,12,-.74,.02], hold:[-13,8,15,31,-.48,.32]}, tuck:.22, site:{...MASON,...leaves('north',{k:.85})}},
  ki_upper:{river:'kinni', name:'Upper river', place:'the upper river, above River Falls', dir:'spots/ki_upper/', heading:225, stand:[-.19,9.0], flip:true, look:[.04,-.06], start:[1,16], feed:true, aim:[.10,9,-.02,.30], hold:[-4,8,11,27,-.12,.33], water:{flip:false, stand:[.269,12.033], wade:.4, zoom:.86, look:[.151,-.08], start:[.7,20.1], aim:[-.32,9,-.48,-.14], hold:[-6,6,15,30,-.24,.2]}, tuck:.60},
  ki_glen:{river:'kinni', name:'River Falls', place:'a slow pool at River Falls', dir:'spots/ki_glen/', heading:215, stand:[-.268,9.7], flip:true, look:[.02,-.12], start:[1,18], feed:true, aim:[.18,12,-.12,.56], hold:[-6,12,12,30,-.22,.42], water:{stand:[.249,11.351], wade:.55, zoom:.9, look:[.254,-.08], start:[5.2,19.7], aim:[.24,12,-.04,.46], hold:[0,12,15,33,.02,.4]}, tuck:.22},
});

// ---- leaves on the trees ----
// Days of the year: buds open, full leaf, first colour, peak colour, leaves start to fall in earnest, bare. Peak colour is from state and park fall colour reports (see PLAN.md); the rest are estimates for each river's height and climate.
const TREES={
  madison:{days:[136,164,240,266,268,288]}, henrys:{days:[134,162,240,265,268,288]}, platte:{days:[134,162,246,269,272,292]}, ausable:{days:[125,152,258,281,280,307]}, deschutes:{days:[78,112,284,308,308,336]}, kinni:{days:[118,146,262,285,284,308]} };
// Autumn colours, as light: gold of aspen, birch and cottonwood; orange-red of maple; russet of oak; alder and Russian olive hardly turn at all.
const TONES={gold:[1.0,.66,.10],lemon:[.86,.70,.14],flame:[.98,.38,.08],russet:[.62,.36,.16],olive:[.50,.50,.20],silver:[.56,.57,.44],tan:[.66,.50,.24]};
const dayOfYear=d=>Math.round((d.month+(d.date-1)/30.5)*30.44)+1;
function leavesOn(d){
  const s=SPOTS[d.spot]||{}, [bud,full,first,peak,fall,bare]=s.trees?.days||TREES[d.river].days, n=dayOfYear(d), out=wease((n-bud)/(full-bud)), left=1-wease((n-fall)/(bare-fall)), late=wlim((n-peak)/(bare-peak)), T=(s.trees?.tones||['gold','lemon','tan']).map(k=>TONES[k]);
  const dull=c=>c.map((v,i)=>wmix(v,TONES.russet[i],late*.45));
  return {uTrees:[out*left,n<200?0:wlim((n-first)/(peak-first)),n<200?1-wease((n-bud-8)/(full-bud+10)):0,0],uTone1:dull(T[0]),uTone2:dull(T[1]),uTone3:dull(T[2])};
}
// Spots whose photo has leafy trees, with the colours those kinds turn. own: the leaves keep to the river's brush colours. pines: evergreens stand behind them.
for(const [id,t] of Object.entries({
  as_whirl:{tones:['gold','flame','russet']}, as_alder:{tones:['flame','gold','russet']}, as_mason:{pines:true, tones:['olive','tan','olive'],days:[122,150,255,278,276,303]},
  ki_glen:{tones:['gold','lemon','flame']}, ki_upper:{tones:['lemon','gold','russet']},
  de_maupin:{tones:['olive','silver','lemon']}, de_oakbrook:{tones:['olive','lemon','tan']}, hf_island:{own:true} })) SPOTS[id].trees=t;
