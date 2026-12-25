'use strict';
// World axes, in metres: x right, y ahead, z up. The water surface is z = 0.
// The light of the day on land, angler and fish: weather.js works out the numbers
const GRADE = `uniform vec3 uAmb, uSunC; uniform float uSat;
vec3 grade(vec3 c){ float lum = dot(c, vec3(.25,.65,.1)); return mix(vec3(lum), c, uSat)*uAmb + smoothstep(.12,.55,lum)*c*uSunC; }
`;
const SCENE_FS = `#version 300 es
precision highp float;
uniform sampler2D uScene, uMask, uWater, uSky, uFlow, uRip, uSeason, uBare, uLeaf;
uniform vec4 uTrees; uniform vec3 uTone1, uTone2, uTone3; uniform float uBareOn, uOwn, uPine;      // leaves on the trees: how many, how far turned, how fresh; the autumn colours of this river's trees
uniform vec3 uZen, uHor, uGlow, uSun, uGl; uniform vec4 uGrey, uGrass, uBrush, uHaze; uniform vec2 uWind;
uniform float uFar, uGap, uSkyK, uClear, uSnow, uFresh, uRain, uMist, uMurk, uIce, uFlowK, uLeafy;
${GRADE}
uniform vec2 uRes, uPhoto, uLook;      // output pixels, photo pixels, yaw and pitch
uniform float uF, uTan, uT, uCam; uniform vec2 uPan;   // the wide photo is mapped by angle: left heading, top height
uniform vec4 uGrid, uRings[6], uWake, uLegs; uniform float uStood;      // flow map origin and size; landing ring x, y, age, strength; fly x, y and its slide over the water
out vec4 o;
const float PI = 3.14159265;

vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }

vec2 toPhoto(vec3 d){
  return vec2((atan(d.x, d.y) - uPan.x)*uF/uPhoto.x, (uPan.y - d.z/length(d.xy))*uF/uPhoto.y);
}
float puffs(vec2 p){ return noise(p)*.52 + noise(p*2.3 + 7.)*.30 + noise(p*5.1 + 3.)*.18; }

// The photo's June sky, changed for the hour and the cloud. fine: draw the folds in an overcast sky
vec3 gradeSky(vec3 c, vec3 d, bool fine){
  float z = max(d.z, 0.), toSun = max(dot(normalize(vec3(d.xy, z*.8 + min(uSun.z,.1))), uSun), 0.), h = exp(-z*5.5);
  if(uClear > .003){ float cl = smoothstep(.42, .80, c.r/max(c.b, .01)); vec3 blue = mix(vec3(.50,.66,.86), vec3(.17,.34,.70), sqrt(min(z*2.2, 1.))); c = mix(c, blue, uClear*max(cl, mix(.55, .94, uGap))); }
  float lum = dot(c, vec3(.25,.65,.1));
  vec3 warm = mix(uZen, uHor, h*(.52 + .48*pow(toSun, 4.)));
  vec3 e = warm*(.34 + .78*lum) + uGlow*(pow(toSun, 60.)*.55 + pow(toSun, 9.)*.22*h);
  c = mix(c, e, uSkyK);
  if(uGrey.a > .003){ float n = .5; if(fine){ vec2 q = d.xy/(z + .16)*.55 + uWind*uT*.006; n = puffs(q + puffs(q*.7)*1.3); n = mix(.5, n, smoothstep(.0, .12, z)); }
    c = mix(c, uGrey.rgb*(.74 + .52*n)*mix(1.10, .90, min(z*3., 1.)), uGrey.a); }
  return c;
}
vec3 cool(){ vec3 li = uAmb + uSunC; return mix(vec3(1.), vec3(dot(li, vec3(.33)))/li, .72); }
float tint = 1., bark = 0.;      // bark: bare wood here; 0 where leaves already have their colour
// Turning the June photo to another month. s: red evergreen, green willow, blue stalks that stand up through snow
vec3 season(vec3 c, vec3 s, vec3 d, float soft){
  float lum = dot(c, vec3(.25,.65,.1)), leaf = smoothstep(-.02, .17, (c.g - max(c.r*.86, c.b))/(c.g + .01))*(1. - s.r);
  vec4 to = mix(uGrass, uBrush, s.g); c = mix(c, to.rgb*lum*2.05, to.a*leaf*tint);
  if(uSnow > .003){
    float t = d.z < -.02 ? (uCam - .45)/-d.z : 90.; vec2 p = d.xy*min(t, 90.);
    vec2 g = vec2(atan(d.x, d.y)*34., d.z*230.); float near = smoothstep(30., 5., t);
    float lay = mix(noise(p*.8)*.5 + noise(p*2.7 + 4.)*.3 + noise(p*8.)*.2, noise(g)*.6 + noise(g*2.7)*.4, smoothstep(6., 16., t)) + (lum - .22)*.35 + s.b*.12;      // thawing snow lasts longest in the hollows
    float cover = smoothstep(-.03, .07, uSnow*1.35 - .20 - lay*(1. - uSnow*.45));
    float ground = cover*(1. - s.b*mix(.55, .95, near)*(1.15 - .35*uFresh)*mix(mix(.35, .85, uGap), 1., smoothstep(.40, .64, noise(p*.9 + 11.))));
    // drifts: soft humps shaded by the light, bluer on the side away from it
    vec2 e = vec2(.16, 0.), l = normalize(uSun.xy + vec2(.001)); float far = smoothstep(60., 14., t);
    float h0 = noise(p*.7)*.75 + noise(p*2.1 + 3.)*.22, h1 = noise((p + l*.22)*.7)*.75 + noise((p + l*.22)*2.1 + 3.)*.22;
    float slope = clamp((h0 - h1)*far*4.2, -.5, .5)*(1. - .55*uGrey.a), grain = (noise(p*14.) + noise(p*37.) - 1.)*.05*near;
    vec3 snow = mix(vec3(.97,.98,1.), vec3(.60,.71,.90), clamp(.34 - slope + .16*(h0 - .5)*far, 0., 1.))*(1. + grain);
    snow *= cool();      // snow shows the light less yellow than grass does
    float bushy = smoothstep(14., 40., t); snow *= mix(1., clamp(.42 + lum*2.6, .42, 1.06), bushy); ground *= mix(1., smoothstep(.015, .16, lum), bushy*.85);      // across the river brush and its shadows still show
    ground *= 1. - bark;
    // branches hold snow on their lit upper sides, brush lets most of it through
    float held = smoothstep(.85, 1.9, lum/(soft + .006))*uSnow*(.34 + .56*uFresh) + .07*uSnow;
    vec3 wood = mix(c, vec3(.70,.76,.84)*(.55 + 2.2*min(lum, .2)), held);
    c = mix(mix(c, snow, ground), mix(c, snow*.85, cover*(.18 + .55*smoothstep(.12, .42, lum))*(1. - bark*(1. - mix(.14, .45, uFresh)*smoothstep(.70, .95, uSnow)))), s.g);
    c = mix(c, wood, s.r);
  }
  return c;
}
// Leaves come and go clump by clump, each tree a little earlier or later than the next. Returns how much of the photo's own leaf is there; c becomes its colour.
float leaves(vec2 uv, inout vec3 c){
  if(uTrees.x < .004) return 0.; if(uTrees.x > .995 && uTrees.y + uTrees.z < .002) return 1.;
  vec2 p = uv*vec2(uPhoto.x/uPhoto.y, 1.); float tree = noise(vec2(p.x*17. + noise(p*9.)*.8, p.y*2.5 + 7.)), fresh = uTrees.z;
  float late = (tree - .5)*1.5, n = noise(p*48.)*.26 + noise(p*330.)*.36 + noise(p*760.)*.38 + (.5 - tree)*.35 + clamp(.55 - uv.y*1.5, -.2, .3)*.4*(1. - fresh);      // the tops thin out first
  float lum = dot(c, vec3(.25,.65,.1)), thin = 1. - smoothstep(.55, .98, uTrees.x), green = smoothstep(-.02, .15, (c.g - max(c.r*.86, c.b))/(c.g + .01)); green = max(green, thin*.8);
  n += thin*.30*(1. - smoothstep(.015, .13, lum)); c = mix(c, c*(.055 + lum*.85)/max(lum, .004), thin*(1. - smoothstep(.05, .20, lum))); lum = dot(c, vec3(.25,.65,.1));      // a thin crown lets the light in, so its shadows go first
  float turn = clamp(uTrees.y*(1.35 + late*.5) - .30 - late*.12, 0., 1.);
  if(uOwn < .5){ float pick = noise(vec2(p.x*23. + 40., p.y*4.)); vec3 to = mix(mix(uTone1, uTone2, smoothstep(.44, .58, pick)), uTone3, smoothstep(.62, .74, pick)); to *= .92 + .16*noise(p*60.);
    c = mix(c, to*(lum*1.75 + .006), turn*(.35 + .65*green)*.95); c = mix(c, vec3(.52,.56,.15)*(lum*2.0 + .01), fresh*.75*green); }
  return uTrees.x > .995 ? 1. : smoothstep(-.13, .13, uTrees.x*1.32 - .14 - smoothstep(.18, .88, n));
}
vec3 skyAt(vec2 uv, float lod);
vec3 skyAt(vec2 uv){ return skyAt(uv, 0.); }
vec3 skyAt(vec2 uv, float lod){                    // slow cloud drift, two cross-faded phases so it never jumps
  float p = uT/90., a = fract(p), b = fract(p+.5);
  vec2 v = vec2(-.022, .003);
  vec2 k = vec2(uv.x, 1. - max(uPan.y - uv.y*uPhoto.y/uF, 0.)/.34);      // the sky picture has its own height scale: 0 to .34
  vec3 A = textureLod(uSky, k + v*(a-.5), lod).rgb, B = textureLod(uSky, k + v*(b-.5), lod).rgb;
  return lin(mix(A, B, abs(a*2.-1.)));
}
// What a reflected ray sees; above the clouds it is open blue
vec3 env(vec3 d){
  d.z = abs(d.z) + .004; d = normalize(d);
  vec2 uv = toPhoto(d); uv.x = clamp(uv.x, .01, .99);
  float over = smoothstep(.09, -.05, uv.y); uv.y = max(uv.y, .006); vec3 L = uBareOn > .5 ? textureLod(uLeaf, uv, 4.).rgb : vec3(0.); float gone = L.r*(1. - uTrees.x); float sky = mix(mix(textureLod(uMask, uv, 5.).g, L.g*smoothstep(.6, .9, L.b), gone), 1., over);
  vec3 s = gradeSky(skyAt(uv, 4.), d, false);
  if(sky > .99) return s; vec3 l = lin(textureLod(uScene, uv, 5.).rgb); if(gone > 0.) l = mix(l, lin(textureLod(uBare, uv, 4.).rgb), gone); return mix(grade(season(l, textureLod(uSeason, uv, 4.).rgb, d, dot(l, vec3(.25,.65,.1)))), s, sky);
}
vec3 flowAt(vec2 p){ vec3 f = texture(uFlow, (p-uGrid.xy)/uGrid.zw).rgb; return vec3((f.rg*255.-128.)/80.*uFlowK, f.b); }

// Ripple slopes carried along by the current
vec2 carried(vec2 p, vec2 v, float tile, vec2 gx, vec2 gy, float T, float seed){
  float n = noise(p*.11 + seed)*.9 + seed;
  float a = fract(uT/T + n), b = fract(a + .5);
  float ia = floor(uT/T + n), ib = floor(uT/T + n + .5);
  vec2 ua = (p - v*T*(a-.5))/tile + vec2(.37,.71)*ia, ub = (p - v*T*(b-.5))/tile + vec2(.37,.71)*ib + .5;
  vec2 A = textureGrad(uRip, ua, gx/tile, gy/tile).rg, B = textureGrad(uRip, ub, gx/tile, gy/tile).rg;
  float w = abs(a*2.-1.);
  return (mix(A, B, w)*2.-1.004)/sqrt(w*w + (1.-w)*(1.-w));
}

// Rings from raindrops: one drop per cell, each on its own clock
vec2 rainRings(vec2 p, float cell, float seed){
  vec2 q = p/cell, i = floor(q), s = vec2(0.); float h = hash(i + seed), t = fract(uT*.9 + h*7.), k = floor(uT*.9 + h*7.);
  if(hash(i + k*.37 + seed) > uRain*1.1) return s; vec2 c = .3 + .4*vec2(hash(i + k + 1.3), hash(i + k + 5.7)), v = (q - i - c)*cell; float r = length(v), x = r - t*.24;
  return v/max(r, .01)*sin(x*70.)*exp(-x*x*900.)*(1.-t)*(1.-t)*.55;
}
vec3 water(vec3 d, vec2 uv){
  float t = uCam/max(-d.z, .004); vec2 p = d.xy*t;
  vec2 gx = dFdx(p), gy = dFdy(p);
  vec3 f = flowAt(p); vec2 v = f.xy; float sp = length(v);
  float patchy = noise(p*vec2(.16,.30) + 3.)*.65 + noise(p*vec2(.45,.8) + 9. - v*uT*.05)*.35;
  float rough = smoothstep(.15, 1.1, sp)*(.45 + 1.5*smoothstep(.42, .72, patchy)) + .22;
  float blow = length(uWind); vec2 wind = uWind*.09 + vec2(.10,-.03);
  float gusty = smoothstep(.30, .75, noise(p*vec2(.07,.11) - uWind*uT*.10))*smoothstep(1.5, 8., blow);      // cat's paws cross the pool
  vec2 s = carried(p, v, 9.0, gx, gy, 5.0, .13)*.055*rough
         + carried(p, v*1.05, 3.1, gx, gy, 2.6, .47)*.075*rough
         + carried(p, v*.9 + wind*.4, 1.05, gx, gy, 1.5, .79)*.060*(.35 + .65*rough + .10*blow + .9*gusty);
  if(uRain > .003){ float nearK = smoothstep(34., 6., length(p)); if(nearK > 0.) s += (rainRings(p, .42, 1.) + rainRings(p + 3.7, .27, 5.) + rainRings(p*1.03 + 9.1, .19, 9.)*.8)*nearK; }
  // a ring spreads where the line lands
  for(int i=0;i<6;i++){ float age = uRings[i].z; if(age > 4.) continue; vec2 q = p - uRings[i].xy; float r = length(q), x = r - age*.55; if(abs(x) < .5) s += q/max(r,.05)*sin(x*26.)*exp(-x*x*30.)*exp(-age*1.1)*.16*uRings[i].w; }
  // a dragging fly pulls a V-shaped wake, the sign that gives drag away
  float ws = length(uWake.zw), wk = 0.;
  if(ws > .05){ vec2 ax = uWake.zw/ws, w = p - uWake.xy; float back = -dot(w, ax), lat = dot(w, vec2(-ax.y, ax.x));
    if(back > -.15 && back < 4.5){ float arm = abs(lat) - max(back,0.)*.34, wd = .055 + max(back,0.)*.045, amp = mix(.45, 1., ax.x*ax.x)*smoothstep(.05,.24,ws)*exp(-max(back,0.)*1.25)*smoothstep(-.15,.05,back);
      s += (vec2(-ax.y, ax.x)*sign(lat)*.8 + ax*.5)*(arm/wd)*exp(-arm*arm/(wd*wd))*amp*.55; wk = amp*(exp(-pow((arm-wd*.5)/wd,2.)*2.) - .85*exp(-pow((arm+wd*.7)/wd,2.)*2.)); } }
  // the river parts around a wading man: a push of water in front of each leg, a V behind it, and broken water between
  float press = 0.; if(uStood > .5 && distance(p, uLegs.xy) < 6.){ vec2 vl = flowAt((uLegs.xy + uLegs.zw)*.5).xy; float sl = length(vl); vec2 ax = vl/max(sl, .04), ac = vec2(-ax.y, ax.x); float pace = smoothstep(.03, .45, sl), wob = noise(p*2.1 - vl*uT*.6) - .5;
    for(int i = 0; i < 2; i++){ vec2 q = p - (i == 0 ? uLegs.xy : uLegs.zw); float r = length(q), back = dot(q, ax), lat = dot(q, ac);
      s += q/max(r, .05)*sin(r*(34. + wob*8.) - uT*1.3)*exp(-r*r*11.)*(.05 + .10*pace*smoothstep(.15, -.25, back));
      if(back > 0. && back < 4.5){ float arm = abs(lat + wob*.22*min(back, 1.)) - .08 - back*.27, wd = .06 + back*.085, amp = (.25 + .75*pace)*exp(-back*.75)*smoothstep(0., .12, back)*(.8 + .2*sin(uT*2.3 + back*5. + float(i)*2.));
        s += (ac*sign(lat)*.8 + ax*.5)*(arm/wd)*exp(-arm*arm/(wd*wd))*amp*.22*(.6 + wob); wk += amp*.20*(.6 + wob)*(exp(-pow((arm - wd*.5)/wd, 2.)*2.) - .8*exp(-pow((arm + wd*.7)/wd, 2.)*2.));
        float mid = exp(-pow(lat/(.12 + back*.12), 2.))*exp(-back*.6); s += (texture(uRip, (p - vl*uT*.8)/.62 + float(i)*.37).rg*2. - 1.)*.16*mid*(.3 + .7*pace); }
      press = max(press, exp(-max(r - .10, 0.)*11.)); } }
  float dist = length(p);
  float lost = (.055*rough + .030*gusty + .05*uRain)*smoothstep(8., 55., dist);       // ripples too small to see become blur
  // facet tilt towards or away from the viewer is what moves the reflection
  vec3 V = -d; vec3 n = normalize(vec3(-s, 1.));
  vec3 R0 = reflect(d, vec3(0,0,1)), R = reflect(d, n);
  float away = dot(s, normalize(d.xy)), side = dot(s, vec2(d.y,-d.x));
  float squash = clamp(-d.z*3.2, .05, 1.);
  vec2 off = vec2(side*.10, away*.30)*squash;
  vec3 low = lin(texture(uWater, uv + off).rgb);
  if(uLeafy > 0.){ float gl0 = dot(low, vec3(.25,.65,.1)), leaf = smoothstep(.0, .20, (low.g - max(low.r*.90, low.b))/(low.g + .004)); vec3 tc = uBrush.rgb; float ta = uBrush.a; if(uBareOn > .5 && uOwn < .5){ tc = mix(uTone1, uTone2, .4)*.92; ta = uTrees.y*.8; } low = mix(low, tc*gl0*2.05, ta*leaf*uLeafy); if(uBareOn > .5) low = mix(low, vec3(1.10,1.0,.95)*gl0*1.45 + .016, max(leaf, .75*(1. - smoothstep(.08, .22, gl0)))*(1. - uTrees.x)*uLeafy); }      // trees mirrored in the water turn with the trees
  vec3 day = vec3(.46,.58,.78), tint = gradeSky(day, R0, false)/day; float lw = dot(low, vec3(.25,.65,.1));
  vec3 landy = grade(low)*(1. + .45*uSkyK) + vec3(.012,.012,.016)*uSkyK*uAmb;
  low = mix(landy, mix(low*tint, uGrey.rgb*(lw*1.75 + .02), uGrey.a*.85), smoothstep(.03, .26, lw));
  low = mix(low, vec3(.105,.100,.062)*(uAmb + uSunC)*(.7 + 1.6*lw), uMurk*.55*smoothstep(-.02, -.22, d.z));
  vec3 up3 = vec3(0,0,lost*1.6);
  vec3 e0 = lost > .004 ? (env(R0) + env(R0 + up3))*.5 : env(R0);
  vec3 e1 = lost > .004 ? (env(R) + env(R + up3))*.5 : env(R);
  float cosV = clamp(dot(n, V), 0., 1.), cos0 = clamp(-d.z, 0., 1.);
  float fr = .02 + .98*pow(1.-cosV, 5.), fr0 = .02 + .98*pow(1.-cos0, 5.);
  vec3 bed = mix(vec3(.030,.034,.026), vec3(.075,.066,.038), uMurk)*uAmb;
  vec3 dl = (e1*fr + bed*(1.-fr)) - (e0*fr0 + bed*(1.-fr0));
  float ll = dot(low, vec3(.25,.65,.1)) + .004, dd = dot(dl, vec3(.25,.65,.1));
  float gain = clamp(dd/ll, -.55, .8);
  dl = mix(low*gain, clamp(dl, -low*.5, low*.7 + .01), .45);
  vec3 c = low*(clamp(fr/fr0, .5, 1.6)*.6 + .4) + dl;
  c *= (1. + wk*.55)*(1. - press*.38);
  // sun glitter
  vec3 S = uSun, hv = normalize(V + S); vec3 nf = normalize(vec3(-s*mix(2.1,1.35,uSkyK), 1.));
  float g = pow(max(dot(nf, hv), 0.), mix(900., 420., uSkyK));
  c += uGl*g;
  return max(c, 0.);
}

void main(){
  vec2 k = (gl_FragCoord.xy*2. - uRes)/uRes.y*uTan;
  float cy = cos(uLook.x), sy = sin(uLook.x), cp = cos(uLook.y), sp = sin(uLook.y);
  vec3 d = vec3(k.x, cp - k.y*sp, sp + k.y*cp);
  d = normalize(vec3(d.x*cy + d.y*sy, -d.x*sy + d.y*cy, d.z));
  vec2 uv = toPhoto(d);
  // breeze in the bank grass
  float fr = texture(uMask, uv).b;
  float gust = (.45 + .55*sin(uT*.6 + uv.x*9.))*(.45 + .22*length(uWind))*(1. - .75*uSnow);
  vec2 sway = vec2(sin(uT*2.1 + uv.x*55. + noise(uv*vec2(160.,40.))*5.)*gust, 0.)*fr*.00075;
  vec2 uvg = uv + sway;
  vec4 m = texture(uMask, uvg);
  vec3 raw = lin(texture(uScene, uvg).rgb), kind = texture(uSeason, uvg).rgb, col; float gone = 0.;
  if(uBareOn > .5){ vec3 L = texture(uLeaf, uvg).rgb; if(L.r > .01){ vec3 lf = raw; float k = leaves(uvg, lf); gone = L.r*(1. - k); vec3 bc = lin(texture(uBare, uvg).rgb);
    raw = mix(raw, mix(bc, lf, k), L.r); kind = mix(kind, vec3(uPine*L.g, .82*(1. - L.g*smoothstep(.45, .25, abs(L.b - .5))), 0.), gone); tint = uOwn > .5 ? 1. - gone : 1. - L.r; bark = gone*(1. - L.g);
    m.g = mix(m.g, L.g*smoothstep(.62, .88, L.b), gone); m.r = mix(m.r, L.g*smoothstep(.38, .12, L.b), gone); } }
  col = raw;
  if(m.g < .997 && m.r < .997){ float soft = uSnow > .003 && kind.r > .01 ? dot(gone > .01 ? mix(lin(textureLod(uScene, uvg, 4.).rgb), lin(textureLod(uBare, uvg, 3.5).rgb), gone) : lin(textureLod(uScene, uvg, 4.).rgb), vec3(.25,.65,.1)) : 0.; col = grade(season(raw, kind, d, soft));
    float gap = mix(kind.r, smoothstep(.70, .95, kind.r), uGap)*smoothstep(.20, .34, dot(raw, vec3(.25,.65,.1)))*smoothstep(.0, .02, d.z); if(gap > .003) col = mix(col, gradeSky(raw, d, false), gap); }   // sky showing between branches
  if(m.g > .003){ vec3 still = lin(texture(uScene, uv).rgb);
    col = mix(col, gradeSky(mix(still, skyAt(uv), max(gone, smoothstep(.032, .064, uPan.y - uv.y*uPhoto.y/uF))), d, true), m.g); }
  float wet = m.r;
  if(uIce > .003 && m.r > .003){                       // a shelf of ice along the edges in the hardest cold
    vec2 p = d.xy*uCam/max(-d.z, .01); float edge = 1. - textureLod(uMask, uv, 5.).r*.55 - textureLod(uMask, uv, 6.5).r*.45, shelf = smoothstep(.10, .16, edge*uIce - .10*noise(p*1.7) - .05*noise(p*6.));
    vec3 ice = grade(cool()*mix(vec3(.60,.68,.74), vec3(.80,.85,.91), smoothstep(.12, .30, edge*uIce))*(.80 + .25*noise(p*2.6))); wet *= 1. - shelf; col = mix(col, ice, shelf*step(.5, m.r)); }
  if(wet > .003 && d.z < -.002) col = mix(col, water(d, uv), wet);
  // air between here and there: haze, falling snow, and mist lying on the river
  float el = d.z/length(d.xy), far = d.z < -.012 ? min(uCam/-d.z, min(150., uFar*.5)) : mix(min(150., uFar*.5), uFar, smoothstep(.95, 1.25, raw.b/max(raw.g, .01))*smoothstep(.006, .024, el)*(1. - kind.r));
  float thick = 1. - exp(-far*uHaze.a*mix(1., .30, m.g*smoothstep(.0, .25, el)));
  if(m.g > .5) thick = (1. - exp(-1500.*uHaze.a))*exp(-max(el, 0.)*16.);
  if(uMist > .02){ float lift = uCam + min(far, 110.)*el; vec2 q = vec2(atan(d.x, d.y)*7., el*26.); float curl = puffs(q + vec2(uT*.05 + uWind.x*uT*.05, -uT*.035)), roll = puffs(q*.45 - vec2(uT*.022, 0.));
    thick = max(thick, uMist*smoothstep(.16, .85, curl*.6 + roll*.65)*exp(-max(lift - 1.5, 0.)*.16)*smoothstep(4., 40., far)*(m.g > .5 ? exp(-max(el,0.)*9.) : 1.)*.95); }
  col = mix(col, uHaze.rgb, clamp(thick, 0., .97));
  vec2 q = gl_FragCoord.xy/uRes - .5;
  col *= 1. - .42*dot(q,q);
  col = pow(col/(1. + max(col-.8, 0.)*.55), vec3(1./2.2));
  col += (hash(gl_FragCoord.xy*.731 + fract(uT*7.13)*61.) - .5)*.020;
  o = vec4(col, 1.);
}`;
const QUAD_VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;
// Ribbons for the rod, line and leader, already placed on screen
const LINE_VS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec2 e;
uniform vec2 uRes; out vec4 vc; out vec2 ve;
void main(){ vc = b; ve = e; gl_Position = vec4(a.xy/uRes*2.-1., 0., 1.); }`;
const LINE_FS = `#version 300 es
precision highp float; uniform sampler2D uMask; uniform vec2 uRes, uPhoto, uLook; uniform float uTan, uF; uniform vec2 uPan;
in vec4 vc; in vec2 ve; out vec4 o;
void main(){
  float a = vc.a;
  if(ve.y > .5){                         // on the water: hide behind bank grass
    vec2 k = (gl_FragCoord.xy*2. - uRes)/uRes.y*uTan;
    float cy = cos(uLook.x), sy = sin(uLook.x), cp = cos(uLook.y), sp = sin(uLook.y);
    vec3 d = vec3(k.x, cp - k.y*sp, sp + k.y*cp); d = vec3(d.x*cy + d.y*sy, -d.x*sy + d.y*cy, d.z);
    a *= max(texture(uMask, vec2((atan(d.x, d.y) - uPan.x)*uF/uPhoto.x, (uPan.y - d.z/length(d.xy))*uF/uPhoto.y)).r, ve.y < .88 ? .72 : .35);   // the line can always be followed: faint behind grass, clearer where it lies on the bank
  }
  float x = ve.x, edge = 1. - smoothstep(.55, 1., abs(x));
  vec3 c = vc.rgb*(.62 + .38*sqrt(max(1.-x*x, 0.))) + vc.rgb*.9*pow(max(1.-abs(x+.35)*1.6, 0.), 3.);
  o = vec4(c*a*edge, a*edge);
}`;

// The angler: pictures at each rod angle, standing on an upright plane where he fishes. One man, one outfit.
const MAN_FS = `#version 300 es
precision highp float; precision highp sampler2DArray; uniform sampler2DArray uMan; uniform sampler2D uScene, uMask; uniform float uWade; uniform vec2 uFlowAt;
uniform vec2 uRes, uLook, uPhoto, uPan; uniform float uTan, uT, uK, uF, uTuck, uSnow; uniform vec4 uGrey; uniform vec3 uR, uU, uFw, uAt, uOff; uniform vec4 uBox;   // box: left, bottom, width, height in tangents
${GRADE}out vec4 o;
vec4 layer(sampler2DArray s, vec2 p, vec4 box){ vec2 q = (p - box.xy)/box.zw; if(any(lessThan(q, vec2(0))) || any(greaterThan(q, vec2(1)))) return vec4(0.); q.y = 1. - q.y; return mix(texture(s, vec3(q, floor(uK))), texture(s, vec3(q, floor(uK) + 1.)), fract(uK)); }
vec3 lin(vec4 c){ return pow(c.rgb/max(c.a, .004), vec3(2.2)); }
float solidity(vec4 c){ return smoothstep(.02, .06, max(c.r, max(c.g, c.b))/max(c.a, .02)); }      // the picture's own shadow is pure black
// Him upside down in the river, smeared by the ripples
vec4 mirrored(vec3 d){
  float cam = -(uAt.z + uWade); vec2 w = d.xy*cam/max(-d.z, .004) - uFlowAt*uT; vec4 sum = vec4(0.);
  float s1 = sin(dot(w, vec2(7.3, 2.9)) + uT*1.9) + sin(dot(w, vec2(-4.1, 9.7)) - uT*2.6) + .7*sin(dot(w, vec2(15.7, -6.3)) + uT*3.7), s2 = sin(dot(w, vec2(3.3, 8.9)) + uT*2.2) + sin(dot(w, vec2(-9.1, 5.3)) - uT*3.1) + .7*sin(dot(w, vec2(4.7, 19.)) - uT*4.3);
  for(int i = 0; i < 7; i++){ float k = (float(i) - 3.)/3.; vec3 r = normalize(vec3(d.x, d.y, -d.z + k*.030 + s2*.011)); r.x += s1*.0016 + k*s2*.0009;
    float f = dot(r, uFw); if(f < .1) continue; vec3 o0 = vec3(0., 0., -2.*cam), P = o0 + r*dot(uAt - o0, uFw)/f - uAt; if(P.z < uWade) continue;
    vec4 c = layer(uMan, (vec2(dot(P, uR), dot(P, uU)) + uOff.xy)/uOff.z, uBox); sum += vec4(lin(c), 1.)*c.a*solidity(c)*exp(-(P.z - uWade)*.45); }
  return sum/7.;
}
void main(){
  vec2 k = (gl_FragCoord.xy*2. - uRes)/uRes.y*uTan;
  float cy = cos(uLook.x), sy = sin(uLook.x), cp = cos(uLook.y), sp = sin(uLook.y);
  vec3 d = vec3(k.x, cp - k.y*sp, sp + k.y*cp); d = vec3(d.x*cy + d.y*sy, -d.x*sy + d.y*cy, d.z);
  float f = dot(d, uFw); if(f < .1) discard;
  vec3 P = d*dot(uAt, uFw)/f - uAt; vec2 p = (vec2(dot(P, uR), dot(P, uU)) + uOff.xy)/uOff.z;
  float h = smoothstep(.4, 1.8, P.z); p += vec2(sin(uT*.62)*.00028, sin(uT*1.45)*.00024)*h;      // breathing and balance
  vec4 c = layer(uMan, p, uBox);
  vec3 b = lin(c); float a = c.a;
  float solid = solidity(c);
  if(uWade > 0.){                                              // standing in the river
    float x = dot(P, uR), line = uWade + .008*sin(x*13. + uT*2.7) + .004*sin(x*31. - uT*4.1), up = P.z - line; a *= solid;
    b *= mix(.50, 1., smoothstep(.03, .13 + .03*sin(x*31.) + .02*sin(x*77.), up));                    // the cloth is dark where it has been wet
    float under = up < 0. ? .20*exp(up*6.) : 1.; b = mix(vec3(.030,.040,.030)*(uAmb + uSunC*.4)*1.5, b, up < 0. ? .45 : 1.); a *= mix(under, 1., smoothstep(-.012, .012, up));
    if(d.z < -.01 && a < .99 && abs(x) < 1.1 && P.z > -4.){ vec4 m = mirrored(d); vec2 uv = vec2((atan(d.x, d.y) - uPan.x)*uF/uPhoto.x, (uPan.y - d.z/length(d.xy))*uF/uPhoto.y); float ma = m.a*.74*texture(uMask, uv).r; vec3 mb = m.rgb/max(m.a, .004)*.70;
      float A = a + ma*(1. - a); b = (b*a + mb*ma*(1. - a))/max(A, .004); a = A; }
    float ahead = -(uAt.z + uWade)/max(-d.z, .004); if(d.z < 0. && ahead < length(uAt.xy) + .1) a *= smoothstep(.2, .8, texture(uMask, vec2((atan(d.x, d.y) - uPan.x)*uF/uPhoto.x, (uPan.y - d.z/length(d.xy))*uF/uPhoto.y)).r);      // the bank in the foreground hides him
    solid = 1.; }
  // the lowest part of him stands among the plants on the bank: bright blades in the photo pass in front
  if(P.z < uTuck && a > .004){ vec2 uv = vec2((atan(d.x, d.y) - uPan.x)*uF/uPhoto.x, (uPan.y - d.z/length(d.xy))*uF/uPhoto.y); vec3 w = vec3(.25,.65,.1);
    vec3 ph = texture(uScene, uv).rgb; float l = dot(ph, w), l0 = dot(textureLod(uScene, uv, 5.).rgb, w); float blade = smoothstep(-.03, .10, l - l0 + (1. - P.z/uTuck)*.05)*(1. - uSnow)*smoothstep(1.12, 1.35, ph.g/max(ph.b, .02));      // grass and brush, not gravel
    a *= mix(1., smoothstep(.02, .09, P.z + .03*sin(d.x*900.)*sin(d.y*700.)), uSnow);
    a *= 1. - blade*(1. - smoothstep(uTuck*.35, uTuck, P.z))*solid; }
  a *= mix(mix(.60, .14, uGrey.a), 1., solid);                 // his shadow is soft, and all but gone under cloud
  if(a < .004) discard;
  b = grade(b); vec2 q = gl_FragCoord.xy/uRes - .5; b *= 1. - .42*dot(q,q);
  o = vec4(pow(b, vec3(1./2.2))*a, a);
}`;

// Fish: cut-out photographs bent along the body. b: alpha, how far under water, unused
const FISH_VS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec2 b; uniform vec2 uRes; out vec2 uv; out vec2 k;
void main(){ uv = a.zw; k = b; gl_Position = vec4(a.xy/uRes*2.-1., 0., 1.); }`;
const FISH_FS = `#version 300 es
precision highp float; uniform sampler2D uFish; uniform float uT; ${GRADE}in vec2 uv; in vec2 k; out vec4 o;
void main(){
  // under water: ripples bend the outline and pale bands of reflected sky slide over the back
  float w1 = sin(gl_FragCoord.y*.55 + uT*5. + sin(gl_FragCoord.x*.06 + uT*2.)*2.), w2 = sin(gl_FragCoord.y*.23 - uT*3.1 + gl_FragCoord.x*.045);
  vec2 q = uv + vec2(.009*w1 + .010*w2, .018*w2)*k.y; vec4 c = texture(uFish, q, k.y*.8); c.a *= smoothstep(0.,.012,q.x)*smoothstep(1.,.988,q.x)*smoothstep(0.,.02,q.y)*smoothstep(1.,.98,q.y); vec3 b = pow(c.rgb, vec3(2.2)); float lum = dot(b, vec3(.25,.65,.1));
  b = mix(b*1.05, mix(vec3(lum), b, .55)*vec3(.40,.50,.34) + vec3(.010,.014,.010), k.y);
  b = grade(b);
  float al = c.a*k.x*mix(1., .74 + .26*w1*w2 - .16*max(w2, 0.), k.y); o = vec4(pow(b, vec3(1./2.2))*al, al);
}`;

// Rain and snow in the air, in front of everything
const FALL_FS = `#version 300 es
precision highp float; uniform vec2 uRes, uLook, uWind; uniform float uTan, uT, uRain, uFall; uniform vec3 uAmb; out vec4 o;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
void main(){
  vec2 k = (gl_FragCoord.xy*2. - uRes)/uRes.y*uTan + vec2(uLook.x, uLook.y); float a = 0., px = 2.*uTan/uRes.y; vec3 c = min(uAmb*1.15 + .06, vec3(1.));
  if(uRain > .003) for(int i=0;i<4;i++){                 // each layer is a sheet at its own distance
    float D = 2.2 + float(i)*2.6, v = 7.5/D, sl = clamp(uWind.x*.085, -.7, .7), w = .055/D*2.2, y = k.y + uT*v; vec2 q = vec2(k.x + k.y*-sl, y); q.x /= w; float id = floor(q.x), len = .62/D*2.4; q.y = q.y/len + hash(vec2(id, float(i)))*9.; float cell = floor(q.y);
    if(hash(vec2(id*1.7 + float(i)*31., cell)) > uRain*.62) continue; float x = abs(fract(q.x) - .3 - .4*hash(vec2(cell, id)))*w, wd = max(.0016/D, px*.55), f = fract(q.y);
    a += smoothstep(wd*1.6, wd*.3, x)*smoothstep(0., .25, f)*smoothstep(.62, .35, f)*(.30/(1. + float(i)*.22))*min(1., .0016/D/(px*.55) + .35); }
  if(uFall > .003) for(int i=0;i<7;i++){
    float D = 1.6 + float(i)*float(i)*.42 + float(i)*.9, s = .30/D*1.6; vec2 q = k; q.x -= uT*uWind.x*.55/D + sin(uT*.7 + float(i)*2.1 + k.y*3.)*.05/D; q.y += uT*(1.15 + .1*float(i))/D; q = q/s + float(i)*17.3; vec2 id = floor(q); float h = hash(id + float(i)*3.1);
    if(h > .30 + uFall*.70) continue; vec2 pos = .22 + .56*vec2(hash(id + 4.4), hash(id + 9.2)); pos.x += .12*sin(uT*1.6 + h*40.); float r = max((.0055 + .0065*hash(id + 2.2))/D, px*.9), l = length((q - id - pos)*s*vec2(1., 1. + .2*h));
    a += smoothstep(r*1.25, r*.25, l)*(i == 0 ? .50 : .85); }
  a = min(a, .92); o = vec4(pow(c, vec3(1./2.2))*a, a);
}`;

const cv = document.getElementById('c'), gl = cv.getContext('webgl2', {antialias:false, alpha:false, powerPreference:'high-performance'});
const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
function fail(t){ $('msg').textContent = t; }
if(!gl) fail('This browser has no WebGL 2, which the game needs. Try Chrome or Edge.');

function program(vs, fs){
  const p = gl.createProgram();
  for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const h = gl.createShader(t); gl.shaderSource(h,s); gl.compileShader(h);
    if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h));
    gl.attachShader(p,h);
  }
  gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const u = {}; for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){ const n=gl.getActiveUniform(p,i).name; u[n]=gl.getUniformLocation(p,n); }
  return {p,u};
}
// The small server on this computer can turn a request away when many come at once, so ask again before giving up.
// The browser keeps a copy of every spot, so moving still works if the program that serves the game stops.
const STORE='fly?v=59', spotFiles=id=>['scene.json','scene.jpg','mask.png','water.jpg','sky.jpg','flow.png','season.png',...SPOTS[id].trees?['bare.jpg','leaf.png']:[]].map(n=>'assets/'+SPOTS[id].dir+n+'?v=59');
const kept=async url=>{ try{ return await (await caches.open(STORE)).match(url); }catch{} };
async function keepSpots(){ try{ for(const k of await caches.keys()) if(k.startsWith('fly?')&&k!==STORE) await caches.delete(k); const c=await caches.open(STORE);
  for(const id in SPOTS) for(const u of spotFiles(id)) if(!await c.match(u)){ const a=await fetch(u,{priority:'low'}); if(a.ok) await c.put(u,a); } return true; }catch(e){ console.warn('Not every spot could be kept',e); return false; } }
async function get(url){ for(let n=0;;n++){ try{ let a; try{ a=await fetch(url); }catch(e){ a=await kept(url); if(!a) throw e; } if(a.ok) return a; if(a.status===404) n=9; throw Error(url+' '+a.status); }catch(e){ if(n>=6) throw e; await new Promise(w=>setTimeout(w,80*2**n+Math.random()*80)); } } }
const loadImg = async n => createImageBitmap(await (await get('assets/'+n+'?v=59')).blob(), {colorSpaceConversion:'none', premultiplyAlpha:'none'});
const units={};
function texture(unit, img, {repeat, mirror, mips=true}={}){
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0+unit); if(units[unit]) gl.deleteTexture(units[unit]); units[unit]=t; gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,img);
  const w = repeat ? gl.REPEAT : mirror ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,w); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,w);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
  if(mips) gl.generateMipmap(gl.TEXTURE_2D);
  const ex = gl.getExtension('EXT_texture_filter_anisotropic');
  if(ex && repeat) gl.texParameterf(gl.TEXTURE_2D,ex.TEXTURE_MAX_ANISOTROPY_EXT,8);
}

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t, ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], mix3=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];

let S, flowPx, scale = 1, day = null, light = null, lightTo = null;       // the day being fished, and the light on screen moving towards it
let fade=0, snap=false, live=null;                              // live: today's readings while Fish Today is on
function setDay(){ day=makeDay(trip,trip.today?live:null); lightTo=lightFor(day); fade=0; if(!light) light=lightTo; }
const look = {x:-.075, y:-.105, tx:-.075, ty:-.105, tan:Math.tan(.7*.5)};     // 40 degrees tall

function flowAt(x,y){                                          // same map the shader uses
  const [x0,y0,r,w,h] = S.flow, fx = clamp((x-x0)/r-.5,0,w-1.01), fy = clamp((y-y0)/r-.5,0,h-1.01), i=fx|0, j=fy|0, a=fx-i, b=fy-j;
  const at=(i,j,c)=>flowPx[(j*w+i)*4+c], bl=c=>mix(mix(at(i,j,c),at(i+1,j,c),a),mix(at(i,j+1,c),at(i+1,j+1,c),a),b);
  const k=day?day.flowK/80:1/80; return [(bl(0)-128)*k,(bl(1)-128)*k,bl(2)/255];
}

// ---- rod and line ----
const N = 72, LEADER = 14;                                     // the last points are the thin leader
let pts=[], old=[], seg=.2, cast=null, ring=[0,0,99,1], rodAng=.36, rodVel=0, rodSide=-.13, bend=0;
let mend=null, settle=2, restSide=-.13;
let fed=0, gather=false; const drift={drag:0, rel:[0,0], clean:0, t:0, dragging:false, over:0, belly:0, loose:1, afloat:false};
// first person: the hand sits just below the camera. Third person: it is wherever the angler's hand is at this rod angle
let man=null, third=false; try{ third=localStorage.getItem('fly.view')!=='first'; }catch{}
const manK = () => clamp((rodAng-man.a0)/(man.a1-man.a0),0,1)*(man.n-1.001);
const joint = list => { const k=manK(), i=k|0; return mix3(list[i],list[i+1],k-i); };
const hand = () => third&&man ? joint(man.hand) : [.34,.62,S.cam-.50];
const side3 = s => third&&man ? man.face+clamp(s-man.face,-.45,.45)*.4 : s;     // his whole body faces the river, so the rod swings less
function rodCurve(k){                                          // k: 0 at the grip, 1 at the tip
  const h=hand(), L=rodNow().len*.985, a=rodAng - bend*k*k, r=L*k, b=side3(rodSide);
  return [h[0]+Math.sin(b)*Math.cos(a)*r, h[1]+Math.cos(b)*Math.cos(a)*r, h[2]+Math.sin(a)*r];
}
const reach = p => { const h=hand(); return Math.hypot(p[0]-h[0],p[1]-h[1]); };
const lineOut = () => seg*(N-1);
function pick(ex,ey){
  const w=innerWidth,h=innerHeight,kx=(2*ex-w)/h*look.tan,ky=(h-2*ey)/h*look.tan,cy=Math.cos(look.x),sy=Math.sin(look.x),cp=Math.cos(look.y),sp=Math.sin(look.y);
  const d0=[kx,cp-ky*sp,sp+ky*cp], d=[d0[0]*cy+d0[1]*sy,-d0[0]*sy+d0[1]*cy,d0[2]];
  if(d[2]>-.02) return null; const t=-S.cam/d[2], dist=Math.hypot(d[0],d[1])*t, m=Math.min(1,(S.id==='bakers'||!third?26:21+S.stand[1])/dist);
  return [d[0]*t*m,d[1]*t*m];
}
const BANK=.6, floorAt=(x,y)=>BANK*clamp(1-flowAt(x,y)[2]*2,0,1);        // the grassy bank stands above the water
function tighten(count){
  for(let c=0;c<count;c++) for(let i=1;i<N;i++){ const a=pts[i-1], b=pts[i], dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], l=Math.hypot(dx,dy,dz)||1e-6;
    if(l<=seg) continue; const ma=a[2]>.004?1:.12, mb=b[2]>.004?1:.12, e=(l-seg)/l, wa=i>1?ma/(ma+mb):0, wb=1-wa;     // a line pulls but never pushes; water grips the floating part
    a[0]+=dx*e*wa; a[1]+=dy*e*wa; a[2]+=dz*e*wa; b[0]-=dx*e*wb; b[1]-=dy*e*wb; b[2]=Math.max(0,b[2]-dz*e*wb); }
}

// ---- casting ----
// input fills in stroke: {on, p, side, held}. on: the angler is holding the line ready to cast.
const stroke={on:false, p:0, side:0, held:false};
let castType=0, clock=0, lastCast=null; const say={feedback(){}, tug(){}};
function beginCast(aim){                                       // aim: a point on the water
  if(cast||fight||take) return false;
  const type=CASTS[castType], far=type.max*rodNow().far+extra(), out=clamp(lineOut(),6,far);
  gather=false; cast={type, aim, phase:'ready', t0:clock, tb:0, from:null, far, carry:Math.min(far,Math.max(16+extra(),out)), s:new Stroke({...type,tol:type.tol*rodNow().ease}, 0), straightened:false}; mend=null;
  cast.s.line=Math.min(cast.carry, reach(aim)); drift.afloat=false;
  return true;
}
function release(){                                            // let go of the line
  if(!cast) return; stroke.held=false;
  if(cast.phase==='ready'){ cast=null; settle=.6; old=pts.map(p=>[...p]); return; }
  if(cast.phase==='back'||cast.phase==='pause'){ cast.dropped=true; launch(); }
  else if(cast.phase==='forward'){ cast.s.finish(clock); launch(); }      // a short push still makes a cast, only a weaker one
  if(cast.phase==='loop' && cast.tc===undefined) cast.tc=clock;
}
function launch(){                                             // the forward stop: the loop is formed
  const c=cast, h=hand(), aimD=Math.hypot(c.aim[0]-h[0],c.aim[1]-h[1]);
  if(c.dropped){ const s=c.s; s.fwd.tStart=s.back.tStop+3; s.fwd.tStop=s.fwd.tStart; }
  const g=c.s.grade(); if(c.dropped){ g.q=.05; g.notes=['push forward before letting go']; }
  const l=landing({...c.type,max:c.far,soft:clamp(c.type.soft+rodNow().soft,.05,1)},g,aimD,c.carry), ux=(c.aim[0]-h[0])/aimD, uy=(c.aim[1]-h[1])/aimD;
  // wind: across the cast it carries the fly sideways, in the face it shortens it. Tight loops cut through it best.
  const ease1=LEVELS[trip.level].wind*rodNow().wind*lineNow().wind, puff=.8+.4*Math.random(), size=(.35+c.type.loop*1.5)*ease1*puff, head=-(day.wx*ux+day.wy*uy), push=(day.wx*uy-day.wy*ux)*.0085*l.dist*size;
  l.dist*=clamp(1-head*.030*size,.55,1.10); l.side+=push; l.push=push; l.head=head*size;
  c.land=[h[0]+ux*l.dist+uy*l.side, h[1]+uy*l.dist-ux*l.side]; c.res={...g,...l}; c.phase='loop'; c.tl=clock; c.tc=c.dropped||!stroke.held?clock:undefined; c.landed=false;
  const tip=rodCurve(1); seg=Math.hypot(c.land[0]-tip[0],c.land[1]-tip[1],tip[2])*(1.03+l.slack)/(N-1);
}
function stepCast(){
  if(!stroke.held&&cast.phase!=='loop'){ release(); if(!cast) return; }     // nobody is holding the rod, so no cast may wait for more input
  const c=cast, ev=stroke.held||c.phase==='forward' ? c.s.update(stroke.p,stroke.side,clock) : null;
  if(ev==='back'){ if(c.phase==='loop') c.carry=Math.min(c.far,c.carry+4); c.s.line=Math.min(c.carry,reach(c.aim)); c.phase='back'; c.tb=clock; c.from=pts.map(p=>[...p]); c.straightened=false; }
  if(ev==='backstop'){ c.phase='pause'; c.ts=clock; }
  if(ev==='forward') c.phase='forward';
  if(ev==='loop') launch();
  if(c.phase==='pause' && !c.straightened && clock-c.s.back.tStop>=idealPause(c.type,c.s.line)*.92){ c.straightened=true; bend+=.16; say.tug(); }
}
function placeCast(tip){
  const c=cast, tg=c.phase==='loop'?c.land:c.aim, dx=tg[0]-tip[0], dy=tg[1]-tip[1], D=Math.hypot(dx,dy), ux=dx/D, uy=dy/D, L=lineOut(), roll=c.type.id==='roll';
  if(c.phase==='ready') return false;
  if(c.phase!=='loop'){
    const t=clock-c.tb;
    for(let i=0;i<N;i++){ const s=i*seg, r=i/(N-1); let q;
      if(roll){                                                // the line slides in and hangs in a deep curve beside the rod
        const sag=Math.min(L*.24,3.6), a=s/sag, front=1.6;
        q = s<sag ? [tip[0]+ux*(front+1.2)*a-ux*Math.sin(a*Math.PI)*1.3+uy*.25*Math.sin(a*Math.PI), tip[1]+uy*(front+1.2)*a-uy*Math.sin(a*Math.PI)*1.3-ux*.25*Math.sin(a*Math.PI), tip[2]*Math.pow(1-a,1.25)]
                  : [tip[0]+ux*(front+1.2+(s-sag)*.93), tip[1]+uy*(front+1.2+(s-sag)*.93), .0];
        const k=ease(t/.75-r*.25); const p=mix3(c.from[i],q,k); p[2]=Math.max(floorAt(p[0],p[1]),p[2]); pts[i]=i?p:tip; continue; }
      const late=c.phase==='pause'?Math.max(0,clock-c.ts-idealPause(c.type,c.s.line)):0;
      q=[tip[0]-ux*s, tip[1]-uy*s, Math.max(.7,tip[2]+.35+.25*Math.sin(s*.5)-late*late*3*r)];
      const u=ease(t/.62), k=ease(u*1.7-r*.7), p=mix3(c.from[i],q,k); p[2]+=Math.sin(Math.PI*k)*2.2*(.4+.6*r); pts[i]=i?p:tip; }
    return true;
  }
  // the loop unrolls forward, then the line settles
  const t=clock-c.tl, Tf=(roll?.55:.42)+.021*D, u=clamp(t/Tf,0,1);
  if(c.tc===undefined && t>Tf+.35) c.tc=clock;                 // nobody can hold a line in the air for ever
  const front=mix(-L*.15,L,1-Math.pow(1-u,1.45)), R=c.type.loop*(1.25-.45*c.res.q)*(1-.55*u), fall=c.tc===undefined?0:clamp((clock-Math.max(c.tc,c.tl+Tf*.45))/.9,0,1);
  const messy=(1-c.res.q)*.9, low=roll?ease(u*1.6):0;
  for(let i=0;i<N;i++){ const s=i*seg; let x,z;
    if(s<=front){ x=s; z=0; } else { const e=s-front, half=Math.PI*R; if(e<half){ const a=e/R; x=front+Math.sin(a)*R; z=R-Math.cos(a)*R; } else { x=front-(e-half); z=2*R; } }
    const r=x/L, wig=(Math.sin(s*1.1+1.3)*.09+Math.sin(s*.47)*.12+Math.sin(s*1.9+c.tl)*messy*.35)*Math.max(r,0)*u;
    const base=mix(mix(tip[2],roll?.7:1.25,clamp(r,0,1))+.10*Math.sin(r*3), Math.max(0,tip[2]*(1-r*1.35)-.55*Math.sin(clamp(r*1.35,0,1)*Math.PI)*.5), Math.max(ease(fall),low*.85));
    const g=x*D/(L*.965), p=[tip[0]+ux*g-uy*wig, tip[1]+uy*g+ux*wig, 0]; p[2]=Math.max(x>1?floorAt(p[0],p[1]):0,base+z); pts[i]=i?p:tip; }
  if(fall>.8 && !c.landed){ c.landed=true; const f=pts[N-1]; ring=[f[0],f[1],0,.35+1.5*c.res.splash]; if(flowAt(f[0],f[1])[2]>.5) hear('land',f,c.res.splash); }
  if(fall>=1){ lastCast={type:c.type.id,...c.res,at:[...pts[N-1]],dry:flowAt(pts[N-1][0],pts[N-1][1])[2]<=.5}; say.feedback(lastCast); flyLanded(lastCast); cast=null; settle=1.1; tighten(80); old=pts.map(p=>[...p]);
    const f=pts[N-1]; Object.assign(drift,{drag:0,rel:[0,0],clean:0,t:0,dragging:false,over:0,belly:0,afloat:flowAt(f[0],f[1])[2]>.5}); restSide=Math.atan2(f[0]-hand()[0],f[1]-hand()[1]); }
  return true;
}

// ---- mending and stripping ----
// dir: 1 throws the line to the right as the angler sees it, -1 to the left. power: about .5 gentle, 1 normal, above 1.2 moves the fly.
function startMend(dir, power=1){
  if(cast||mend||fight||!drift.afloat) return false; if(lineNow().sink===1){ tell('A sinking line cannot be mended',3); return false; }
  const f=pts[N-1], t=pts[0], l=Math.hypot(f[0]-t[0],f[1]-t[1])||1;
  mend={t:0, n:[(f[1]-t[1])/l*dir,-(f[0]-t[0])/l*dir], amp:(.7+.9*power)*clamp(l/14,.5,1.25), reach:power>1.2?1:.80, feed:Math.max(0,Math.min(1.5*power,27+extra()-lineOut()))}; hear('mend'); tally.mend(); return true;
}
// wind: line coming in on the reel, which clicks. A missed strike lifts line without the reel, so it only swishes.
function strip(metres,wind=true){ fed=1.5; if(!cast&&!fight&&metres>0&&lineOut()>4.2){ if(wind) windIn(Math.min(metres,lineOut()-4)); else stirLine(metres*3.5); } dragLog.strip+=metres*1.1; if(!cast&&!fight) seg=clamp(lineOut()-metres,4,28+extra())/(N-1); }

function setView(on){                                          // switch cameras without disturbing the fly
  if(cast||mend||fight||(on&&!man)) return false; const a=rodCurve(1); third=on;
  if(SPOTS[S.id].water){ stance(); gridUp(); Object.assign(aim,{az:S.aim[0],d:S.aim[1]}); [look.x,look.y]=[look.tx,look.ty]=S.look; restLine(); if(!take) stockPool(); try{ localStorage.setItem('fly.view',on?'third':'first'); }catch{} return true; }      // from the bank to the water or back
  const b=rodCurve(1), f=pts[N-1];
  for(let i=0;i<N;i++){ const w=Math.pow(1-i/(N-1),2), p=pts[i]; for(let m=0;m<3;m++) p[m]+=(b[m]-a[m])*w; p[2]=Math.max(floorAt(p[0],p[1]),p[2]); }
  seg=Math.max(4,Math.hypot(f[0]-b[0],f[1]-b[1],f[2]-b[2])*1.03)/(N-1); tighten(60); old=pts.map(p=>[...p]); settle=.6; if(S.id!=='bakers'&&!take) stockPool(); restSide=Math.atan2(f[0]-hand()[0],f[1]-hand()[1]);
  try{ localStorage.setItem('fly.view',on?'third':'first'); }catch{} return true;
}

function step(dt){
  clock+=dt; if(cast) stepCast(); stepFish(dt); hookT=Math.max(0,hookT-dt);
  if(fight){                                                   // the rod bends to the pull and the line runs straight to the fish
    const g=fight, h=hand(); for(let i=0;i<10;i++){ const s=dt/10; rodVel+=((mix(.18,1.30,g.up)-rodAng)*130-rodVel*21)*s; rodAng+=rodVel*s; }
    bend=mix(bend,.08+1.25*(1-Math.exp(-g.T/1.7)),1-Math.exp(-dt*14)); rodSide+=(Math.atan2(g.x-h[0],g.y-h[1])+g.side*.6-rodSide)*(1-Math.exp(-dt*6));
    const tip=rodCurve(1), m=g.mouth?[g.x+g.mouth[0],g.y+g.mouth[1],g.z+g.mouth[2]]:[g.x,g.y,g.z], D=Math.hypot(m[0]-tip[0],m[1]-tip[1],m[2]-tip[2]), sag=clamp((g.L-D)*.45,0,1.6)+.012*D*Math.exp(-g.T*1.6);
    seg=D/(N-1); for(let i=0;i<N;i++){ const k=i/(N-1), p=mix3(tip,m,k); p[2]-=sag*Math.sin(Math.PI*k); if(m[2]<=0||k<.9) p[2]=Math.max(k>.97?m[2]:floorAt(p[0],p[1]),p[2]); pts[i]=p; } old=pts.map(p=>[...p]); return;
  }
  const c=cast; let want=.36, side=restSide, k=60, d=14;
  if(c){ k=900; d=52; side=Math.atan2(c.aim[0]-hand()[0],c.aim[1]-hand()[1]);
    const a=1.42+stroke.p*c.type.swing;
    if(c.phase==='loop'){ const f=c.tc===undefined?0:clamp((clock-c.tc-.45)/.7,0,1); want=mix(c.tc===undefined?a:.80,.36,ease(f)); if(f>0){ k=120; d=22; } }
    else want=mix(rodAng,a,ease((clock-c.t0)/.18)); }
  else { const f=pts[N-1]; restSide+=clamp(Math.atan2(f[0]-hand()[0],f[1]-hand()[1])-restSide,-.10*dt,.10*dt); restSide=clamp(restSide,straight()-(S.flip?.35:.42),straight()+(S.flip?.42:.35)); if(gather&&!third) side=restSide=mix(restSide,look.x+.12,1-Math.exp(-dt*4)); if(mend) want=.36+.42*Math.sin(Math.PI*clamp(mend.t/.5,0,1)); if(gather&&third) want=.78,k=14,d=8; if(mend) k=400,d=36; if(hookT>0){ want=.36+.75*Math.sin(Math.PI*clamp(1-hookT/.5,0,1)); k=420; d=34; } }
  for(let i=0;i<10;i++){ const h=dt/10; rodVel+=((want-rodAng)*k-rodVel*d)*h; rodAng+=rodVel*h; }
  bend=mix(bend, clamp(-rodVel*.05,-.5,.5)+.06, 1-Math.exp(-dt*16)); rodSide+=(side-rodSide)*(1-Math.exp(-dt*5));
  const tip=rodCurve(1);
  if(c && placeCast(tip)) return;

  // just after landing the angler takes up loose line; after that the length is the player's job
  if(settle>0){ settle-=dt; const f=pts[N-1], w=clamp(Math.hypot(f[0]-tip[0],f[1]-tip[1],f[2]-tip[2])*(1.002+(lastCast?CASTS.find(k=>k.id===lastCast.type).give+lastCast.slack*.4:.02)),3,28+extra())/(N-1); seg+=clamp(w-seg,-5*dt/(N-1),2*dt/(N-1)); }
  if(mend){ const a=mend.t, b=Math.min(.5,a+dt); mend.t+=dt; const ds=ease(b/.5)-ease(a/.5); seg+=mend.feed*ds/(N-1);
    for(let i=1;i<N;i++){ const r=i/(N-1)/mend.reach; if(r>=1) break; const w=Math.pow(Math.sin(Math.PI*Math.pow(r,.8)),1.1), p=pts[i], o=old[i], lift=.55*w*(Math.sin(Math.PI*b/.5)-Math.sin(Math.PI*a/.5));
      for(const m of [0,1]){ const e=mend.n[m]*mend.amp*w*ds; p[m]+=e; o[m]+=e; } p[2]=Math.max(0,p[2]+lift); o[2]=p[2]; }
    if(mend.t>=.5) mend=null; }

  // a fly going away downstream is followed with loose line; one that comes back past him is taken in for the next cast
  fed=Math.max(0,fed-dt); const fl0=pts[N-1];
  if(S.feed&&!lesson.holdLine()&&drift.afloat&&settle<=0&&!mend&&!fed&&!take&&FLIES[trip.fly].kind!=='streamer'&&lineOut()<25+extra()){ const D=Math.hypot(fl0[0]-tip[0],fl0[1]-tip[1])||1, v=flowAt(fl0[0],fl0[1]), out=(v[0]*(fl0[0]-tip[0])+v[1]*(fl0[1]-tip[1]))/D; if(out>0&&drift.loose<1.09) seg+=(out*1.12+.05)*dt/(N-1); }
  if(S.pass&&drift.afloat&&!take&&!mend&&settle<=0&&fl0[1]<S.pass){ drift.afloat=false; gather=true; if(show.drag) tell('The fly has drifted past you. Cast again',4); }
  if(gather) seg=Math.max(Math.min(seg,(third?Math.max(2.4,tip[2]-.45):.9)/(N-1)),seg-Math.max(7,lineOut()*1.1)*dt/(N-1));      // he lifts the rod and holds the fly clear of the water until the next cast
  // drift: water carries the floating line, the rest hangs from the rod tip
  const n=Math.max(1,Math.ceil(dt/.012)), h=dt/n, before=[...pts[N-1]];
  for(let q=0;q<n;q++){
    for(let i=1;i<N;i++){ const p=pts[i], o=old[i]; let vx=(p[0]-o[0])/h, vy=(p[1]-o[1])/h, vz=(p[2]-o[2])/h; old[i]=[...p];
      const sp=Math.hypot(vx,vy,vz); if(sp>4){ vx*=4/sp; vy*=4/sp; vz*=4/sp; }
      const f=flowAt(p[0],p[1]), w=f[2]>.5?1:0, fl=BANK*clamp(1-f[2]*2,0,1);
      if(p[2]<=fl+.004){ const g=1-Math.exp(-h*(w?30:2.5));      // water grips, grass lets it slide
        vx+=(f[0]*w-vx)*g; vy+=(f[1]*w-vy)*g; vz=0; }
      else { const e=Math.exp(-h*3.2); vx*=e; vy*=e; vz=(vz-9.8*h)*e; }
      p[0]+=vx*h; p[1]+=vy*h; p[2]=Math.max(floorAt(p[0],p[1]),p[2]+vz*h); }
    pts[0]=[...tip];
    for(let i=1;i<N-1;i++){ const a=pts[i-1],b=pts[i],e=pts[i+1],s=b[2]>.02?.10:.015; for(let m=0;m<3;m++) b[m]+=((a[m]+e[m])/2-b[m])*s; }   // slight stiffness
    tighten(22);
  }
  // drag: how fast the fly slides across the water it sits on
  if(drift.afloat){ const p=pts[N-1], f=flowAt(p[0],p[1]), e=1-Math.exp(-dt*5); drift.t+=dt;
    for(const m of [0,1]) drift.rel[m]+=((p[m]-before[m])/dt-f[m]-drift.rel[m])*e;
    drift.drag=f[2]>.5?Math.hypot(...drift.rel):0; drift.over=drift.drag>.13?drift.over+dt:0; 
    if(settle<=0){ drift.dragging=drift.over>.35; if(!drift.dragging) drift.clean+=dt; }
    let sum=0,wt=0; const t=pts[0], l=Math.hypot(p[0]-t[0],p[1]-t[1])||1; for(let i=8;i<N-LEADER;i++){ const o=pts[i]; if(o[2]<.05){ sum+=((o[0]-t[0])*(p[1]-t[1])-(o[1]-t[1])*(p[0]-t[0]))/l; wt++; } } drift.belly=wt?sum/wt:0; drift.loose=lineOut()/Math.max(3,Math.hypot(p[0]-t[0],p[1]-t[1],p[2]-t[2])); }
}

// The camera turns, and widens a little if it must, so the whole line stays in the picture from the angler to the fly.
const onLine=()=>!!(cast||drift.afloat||fight);
function follow(dt){
  const asp=cv.width/cv.height, up=cast&&cast.phase!=='ready', f=cast&&!cast.landed?[...cast.aim,0]:pts[N-1], live=onLine(), him=third&&man, roof=S.id==='bakers'?.37:Math.atan(S.top)-.004, floor=Math.atan(S.top-S.H/S.F)+.01, all=Math.min(Math.tan(S.W/S.F/2-.028)/asp,Math.tan((roof-floor)/2)), base=Math.min(look.base,all)*S.zoom, most=Math.min(Math.tan(.48),Math.tan(.75)/asp,all);
  const be=S.stand[0], k=5.08/S.stand[1], flip=S.flip, edge=(g,hw)=>{ const l=S.az0+hw+.045, r=S.az0+S.W/S.F-hw-.006; return l>r?(l+r)/2:clamp(g,l,r); };      // never look past the edge of the photo
  look.wide=Math.atan(most*asp); look.floor=floor;
  let want=base;
  if(up) look.y+=((third?-.070:-.035)-look.y)*(1-Math.exp(-dt*5));
  if(live){
    const a=Math.atan2(f[0],f[1]), ta=Math.atan2(pts[0][0],pts[0][1]); let L, R, goal;
    if(!him){ L=Math.min(a,ta)-.09; R=Math.max(ta+.05,a+.1); } else if(flip){ L=Math.min(be-.152*k,a-.1); R=Math.max(a,ta)+.09; } else { L=Math.min(a,ta)-.09; R=Math.max(be+.152*k,a+.1); }
    if(fight){                                                 // a fish on: it comes first, as near the middle as leaves the angler (or the rod tip) in the picture
      const l=Math.min(L,a-.10), r=Math.max(R,a+.10), hw=clamp((r-l)/2,Math.atan(base*asp),Math.max(Math.atan(base*asp),look.wide)); want=Math.tan(hw)/asp;
      const now=Math.atan(look.tan*asp); goal=r-l<=2*now?clamp(a,r-now,l+now):a-l>r-a?r>a+.10?a+.10-now:r-now:a-l>.10?r-now:a-.10+now; if(r-l>2*now) goal=clamp(goal,a+.10-now,a-.10+now);
    } else if(cast&&!cast.landed){                             // casting: the angler and the target
      want=clamp(Math.tan((R-L)/2)/asp,base,Math.max(base,most)); const hw=Math.atan(look.tan*asp); goal=him&&flip?Math.max(R-hw,be-.022):Math.min(L+hw,him?be+.022:.2);
    } else {                                                   // fishing: the fly sits a little off the middle, with as much line and rod beside it as fits
      let off=him?.26*clamp((be-a)/.15,-1,1):.26; const far=off>0?R-a:a-L, b0=Math.atan(base*asp)*(him&&all<look.base&&S.zoom===1?.74:1), wide=Math.max(b0,Math.min(Math.atan(most*asp),.75)); if(Math.abs(off)>.25) off=Math.sign(off)*clamp(far/wide-1,.26,asp<1?.76:.5);      // a far drift: the fly moves off the middle only as much as the line needs
      let hw=clamp(Math.max(far,him?.1*k:0)/(1+Math.abs(off)),b0,wide);
      while(hw>b0&&Math.abs(Math.tan(a-edge(a+off*.31,hw))/Math.tan(hw))>Math.abs(off)+.10) hw-=.01;      // near the end of the scene a closer view keeps the fly central
      want=Math.tan(hw)/asp; goal=a+Math.atan(off*look.tan*asp);
    }
    look.x+=(goal-look.x)*(1-Math.exp(-dt*(fight?2.4:1.6)));
    const low=Math.atan2(f[2]-S.cam,Math.hypot(f[0],f[1]))-.05, hy=Math.atan(look.tan); if(low<look.y-hy) look.y=low+hy;       // a fly near the bank stays above the bottom edge
  }
  look.tan+=(want-look.tan)*(1-Math.exp(-dt*(live?1.6:2.6))); look.tan=Math.min(look.tan,all);
  const hx=Math.atan(look.tan*asp); if(fight){ const a=Math.atan2(f[0],f[1]), m=Math.min(hx*.8,hx-.05); look.x=clamp(look.x,a-m,a+m); } look.x=edge(look.x,hx);      // however fast it runs, the fish stays in the picture
  if(!live&&him){ const to=flip?Math.min(look.x,be-.107*k+hx):Math.max(look.x,be+.107*k-hx); look.x+=(to-look.x)*(1-Math.exp(-dt*3)); }
  const hy=Math.atan(look.tan); if(him&&S.wade) look.y=Math.min(look.y,hy-Math.atan2(S.cam,S.stand[1])-.055);      // where he meets the water stays in the picture
  look.y=clamp(look.y,floor+hy,Math.max(floor+hy,roof-hy));
}
function toScreen(p){
  const cy=Math.cos(look.x), sy=Math.sin(look.x), cp=Math.cos(look.y), sp=Math.sin(look.y), z=p[2]-S.cam;
  const x=p[0]*cy-p[1]*sy, y=p[0]*sy+p[1]*cy, f=y*cp+z*sp, u=-y*sp+z*cp; if(f<.12) return null;
  const s=cv.height/2/look.tan/f; return [cv.width/2+x*s, cv.height/2+u*s, s];
}
let verts=[];
function ribbon(list, water){                                  // list: {p, w (metres), min (px), c, a}
  let prev=null; const sc=list.map(o=>toScreen(o.p));
  for(let i=0;i<list.length;i++){
    const s=sc[i]; if(!s){ prev=null; continue; }
    const n0=sc[i-1]||s, n1=sc[i+1]||s, dx=n1[0]-n0[0], dy=n1[1]-n0[1], l=Math.hypot(dx,dy)||1, o=list[i], px=cv.height/1080;
    const real=o.w*s[2], w=Math.max(real,o.min*px)/2+.5, al=o.a*clamp(real/(o.min*px)+.35,0,1), nx=-dy/l*w, ny=dx/l*w, on=water?1:(o.wet?(o.wet===true?1:.75):0);
    const A=[s[0]+nx,s[1]+ny,0,0,...o.c,al,-1,on], B=[s[0]-nx,s[1]-ny,0,0,...o.c,al,1,on];
    if(prev) verts.push(...prev[0],...prev[1],...A,...A,...prev[1],...B); prev=[A,B];
  }
}
function drawTackle(P, over){
  const him=third&&man, front=him&&rodAng>1.5; verts=[]; const L=[0,1,2].map(i=>Math.pow(Math.min(1.1,light.uAmb[i]+light.uSunC[i]*.8),1/2.2)), lit=(c,k=1)=>[c[0]*L[0]*k,c[1]*L[1]*k,c[2]*L[2]*k];
  const under=lineNow().sink, cream=lit([.93,.90,.70]), send=()=>{ const arr=new Float32Array(verts); gl.useProgram(P.p); gl.bindVertexArray(P.vao); gl.bindBuffer(gl.ARRAY_BUFFER,P.buf); gl.bufferData(gl.ARRAY_BUFFER,arr,gl.DYNAMIC_DRAW);
    common(P); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES,0,arr.length/10); gl.disable(gl.BLEND); };
  if(him && !over){ const l=joint(man.left), g=rodCurve(.24); ribbon([0,.25,.5,.75,1].map(k=>{ const p=mix3(l,g,k); p[2]-=.05*Math.sin(Math.PI*k); return {p,w:.0021,min:1.1,c:cream,a:.9}; })); }   // his left hand holds the line, in front of him
  if(him && over!==front){ if(!over) send(); return; }
  const lead=lit([.78,.82,.80]), body=[],leader=[],refl=[],shade=[];
  const smooth=[]; for(let i=0;i<N-1;i++) for(let k=0;k<3;k++){ const a=pts[Math.max(0,i-1)],b=pts[i],c=pts[i+1],d=pts[Math.min(N-1,i+2)],t=k/3,r=[0,0,0];
    for(let m=0;m<3;m++) r[m]=.5*(2*b[m]+(c[m]-a[m])*t+(2*a[m]-5*b[m]+4*c[m]-d[m])*t*t+(3*b[m]-a[m]-3*c[m]+d[m])*t*t*t); r[2]=Math.max(0,r[2]); smooth.push([r,(i+t)/(N-1)]); }
  smooth.push([pts[N-1],1]);
  for(const [p,s] of smooth){ const thin=s>1-LEADER/N, wet=p[2]<BANK+.05&&floorAt(p[0],p[1])>0?.75:p[2]<.03;
    const o={p,w:thin?.0005:.0021,min:thin?(S.wade?1.15:.75):S.wade?1.5:1.35,c:thin?lead:cream,a:(thin?(S.wade?.85:.55):.96)*(under&&wet===true&&!cast&&!fight&&s>(under===1?.02:.62)?.5:1),wet}; (thin?leader:body).push(o);
    if(wet===true&&!thin) shade.push({p:[p[0],p[1]-.012,0],w:.004,min:1.5,c:[.05,.06,.06],a:.30});
    if(!wet&&p[2]<6) refl.push({p:[p[0],p[1],-p[2]],w:.002,min:1.1,c:cream.map(x=>x*.6),a:.20*Math.exp(-p[2]*.35)}); else if(refl.length){ ribbon(refl,true); refl.length=0; } }
  ribbon(refl,true); ribbon(shade,true); leader.unshift(body[body.length-1]); ribbon(leader); ribbon(body);
  // rod: graphite blank, thread wraps, guides
  const rod=[]; for(let i=him?2:0;i<=40;i++){ const k=i/40; rod.push({p:rodCurve(k),w:mix(.0092,.0017,Math.pow(k,.8)),min:1.4,c:lit([.115,.125,.105]),a:1}); } ribbon(rod);
  for(const k of [.24,.38,.51,.63,.74,.84,.93,.995]){ const a=rodCurve(k-.0035), b=rodCurve(Math.min(1,k+.0035)), w=mix(.0108,.0028,Math.pow(k,.8)); ribbon([{p:a,w,min:1.6,c:lit([.17,.075,.045]),a:1},{p:b,w,min:1.6,c:lit([.17,.075,.045]),a:1}]);
    const m=rodCurve(k), r=mix(.010,.003,k), g=[]; for(let j=0;j<=10;j++){ const t=j/10*Math.PI*2; g.push({p:[m[0]+Math.sin(t)*r*.55,m[1],m[2]-r-Math.cos(t)*r],w:.0011,min:.9,c:lit([.40,.42,.43]),a:.85}); } ribbon(g); }
  for(const d of drops){ const q=[d.p[0]-d.v[0]*.014,d.p[1]-d.v[1]*.014,d.p[2]-d.v[2]*.014]; ribbon([{p:d.p,w:d.w*1.5,min:1.1,c:lit([.93,.95,.97]),a:.75},{p:q,w:d.w,min:.8,c:lit([.80,.86,.92]),a:.35}]); }
  const kind=FLIES[trip.fly].kind;
  if(kind==='nymph'&&!cast&&!fight&&!take){ const f=pts[N-1]; ribbon([{p:[f[0],f[1],f[2]+.002],w:.022,min:3.4,c:lit([.93,.93,.90]),a:1,wet:true},{p:[f[0],f[1],f[2]+.016],w:.022,min:3.4,c:lit([.93,.93,.90]),a:1,wet:true}]); ribbon([{p:[f[0],f[1],f[2]+.016],w:.022,min:3.4,c:lit([.95,.33,.08]),a:1,wet:true},{p:[f[0],f[1],f[2]+.032],w:.016,min:2.4,c:lit([.95,.33,.08]),a:1,wet:true}]); }
  // fly: a small dry fly with a pale wing so it can be followed
  const f=pts[N-1], z=f[2], sz=.011*Math.sqrt(16/FLIES[trip.fly].size); if(!fight&&!take&&(kind==='dry'||cast)&&(!cast||cast.phase==='loop'||cast.phase==='ready'||cast.type.id==='roll')){
    ribbon([{p:[f[0]-sz*1.6,f[1],z+.003],w:.012,min:3.2,c:lit([.17,.11,.06]),a:1,wet:z<.03},{p:[f[0]+sz*1.6,f[1],z+.003],w:.009,min:2.4,c:lit([.17,.11,.06]),a:1,wet:z<.03}]);
    ribbon([{p:[f[0],f[1],z+.004],w:.011,min:2.6,c:lit([.97,.95,.88]),a:1,wet:z<.03},{p:[f[0]-sz*.3,f[1],z+.034],w:.007,min:1.6,c:lit([.97,.95,.88]),a:.95,wet:z<.03}]); }
  send();
}
let F=null;
function drawFish(){
  const list=[]; if(fight) list.push(fight); if(take&&take.kind==='dry'&&clock-take.t<.5&&take.fish.len>9){ const u=(clock-take.t)/.5, p=pts[N-1]; list.push({fish:take.fish,x:p[0],y:p[1],z:-.10+.13*Math.sin(Math.PI*u),vx:.4,vy:-.2,t:u,rise:.75-1.5*u,T:0,st:1}); }
  for(const g of list){
    const f=g.fish, img=F.tex[f.sp], L=f.len*.0254, H=L*img.r, tip=pts[0], fast=Math.hypot(g.vx,g.vy);
    let want=g.mode==='tired'||fast<.25?Math.atan2(tip[0]-g.x,tip[1]-g.y):Math.atan2(g.vx,g.vy); g.hd??=want; let dh=(want-g.hd+Math.PI*9)%(Math.PI*2)-Math.PI; if(fight===g) g.hd+=dh*(1-Math.exp(-1/60*5)); else g.hd=want;
    // seen from behind a flat picture would vanish, so it is always turned at least partly side-on
    const az=Math.atan2(g.x,g.y), rel=Math.sin(g.hd-az), sg=(g.sg=Math.abs(rel)>.18||!g.sg?Math.sign(rel)||1:g.sg), lat=Math.max(.55,Math.abs(rel)), a=az+sg*Math.asin(Math.min(1,lat)), hx=Math.sin(a), hy=Math.cos(a);
    const pit=g.jump?clamp(Math.atan2(g.jump.vz,1.6),-1.2,1.15):g.rise??clamp(-(g.vz||0),-.4,.4)+(g.mode==='tired'?.10*Math.sin(g.t*1.7):0), cp=Math.cos(pit), sp=Math.sin(pit), wag=g.jump?16:4+fast*7, amp=(g.jump?.085:.030+.02*fast)*L, arch=g.jump?Math.sin(g.t*11+g.jump.spin)*.16*L:0;
    g.mouth=[hx*cp*L*.48,hy*cp*L*.48,sp*L*.48-H*.08];
    const V=[], n=18, D=Math.hypot(g.x,g.y,S.cam), clear=clamp(.10+1.9*S.cam/D,.12,.80);
    for(let i=0;i<=n;i++){ const u=i/n, s=(u-.5)*L, tail=Math.pow(1-u,1.6), w=Math.sin(g.t*wag+u*4.5)*amp*(tail+.12), v=arch*(4*(u-.5)*(u-.5)-.4)+(g.jump?w:w*.35);
      for(const e of [.5,-.5]){ const p=[g.x+hx*(cp*s-sp*(e*H+v))+hy*w, g.y+hy*(cp*s-sp*(e*H+v))-hx*w, g.z+sp*s+cp*(e*H+v)], q=toScreen(p); if(!q){ V.length=0; i=99; break; } const sub=clamp(-p[2]/.05+.3,0,1); V.push(q[0],q[1],u,.5-e,mix(1,clear*Math.exp(Math.min(0,p[2])*1.6),sub),sub); } }
    if(!V.length) continue; gl.useProgram(F.p); gl.bindVertexArray(F.vao); gl.bindBuffer(gl.ARRAY_BUFFER,F.buf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(V),gl.DYNAMIC_DRAW); gl.uniform2f(F.u.uRes,cv.width,cv.height); setLight(F); gl.uniform1f(F.u.uT,clock%1000); gl.uniform1i(F.u.uFish,img.unit);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP,0,V.length/6); gl.disable(gl.BLEND); }
}
function drawMan(M){
  const u=M.u, at=manAt(); gl.useProgram(M.p); common(M); setLight(M); gl.uniform1f(u.uT,clock%3600);
  gl.uniform1f(u.uK,manK()); gl.uniform3f(u.uR,...turned(man.right)); gl.uniform3f(u.uU,...turned(man.up)); gl.uniform3f(u.uFw,...turned(man.fwd)); gl.uniform3f(u.uAt,at[0],at[1],at[2]-S.cam); gl.uniform3f(u.uOff,...man.off); gl.uniform1f(u.uTuck,S.wade?-9:S.tuck); gl.uniform1f(u.uWade,S.wade); gl.uniform2f(u.uFlowAt,...flowAt(at[0],at[1]).slice(0,2));
  gl.uniform4f(u.uBox,...man.box);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES,0,3); gl.disable(gl.BLEND);
}
// One picture for each rod angle, all in one texture array.
async function dressMan(){
  const P=await (await get('assets/angler/man.json?v=59')).json(), ims=await Promise.all(P.frames.map(async f=>createImageBitmap(await (await get(`assets/angler/${f}?v=59`)).blob(),{premultiplyAlpha:'premultiply',colorSpaceConversion:'none'})));
  const t=gl.createTexture(), w=ims[0].width, h=ims[0].height, T=gl.TEXTURE_2D_ARRAY; gl.activeTexture(gl.TEXTURE0+6); units[6]=t; gl.bindTexture(T,t); gl.texStorage3D(T,4,gl.RGBA8,w,h,ims.length); ims.forEach((im,i)=>{ gl.texSubImage3D(T,0,0,0,i,w,h,1,gl.RGBA,gl.UNSIGNED_BYTE,im); im.close(); }); gl.generateMipmap(T);
  gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const v=[HOME[0],HOME[1],HOME[2]-2.3], dot=a=>a[0]*v[0]+a[1]*v[1]+a[2]*v[2]; man={...P,n:ims.length,raw:P.hand,rawLeft:P.left,off:[dot(P.right),dot(P.up),dot(P.fwd)]}; standMan();
}
function standMan(){ if(!man) return; man.hand=man.raw.map(placed); man.left=man.rawLeft.map(placed); man.face=facing(); }
function setLight(P){ for(const k in light){ const u=P.u[k], v=light[k]; if(u===undefined) continue; if(!Array.isArray(v)) gl.uniform1f(u,v); else gl['uniform'+v.length+'fv'](u,v); } }
function common(P){ const u=P.u; gl.uniform2f(u.uRes,cv.width,cv.height); gl.uniform2f(u.uPhoto,S.W,S.H); gl.uniform2f(u.uLook,look.x,look.y); gl.uniform1f(u.uTan,look.tan); gl.uniform1f(u.uF,S.F); gl.uniform2f(u.uPan,S.az0,S.top); }

// Bring in one fishing spot and let go of the last one.
async function loadSpot(id){
  const d=SPOTS[id].dir, json=await (await get('assets/'+d+'scene.json?v=59')).json(), [scene,mask,water,sky,flow,kinds,bare,leaf]=await Promise.all(['scene.jpg','mask.png','water.jpg','sky.jpg','flow.png','season.png',...SPOTS[id].trees?['bare.jpg','leaf.png']:[]].map(n=>loadImg(d+n)));
  S={...json,...SPOTS[id],id}; const c2=new OffscreenCanvas(flow.width,flow.height).getContext('2d'); c2.drawImage(flow,0,0); flowPx=c2.getImageData(0,0,flow.width,flow.height).data;
  texture(0,scene); texture(1,mask); texture(2,water); texture(3,sky); texture(4,flow,{mips:false}); texture(10,kinds); for(const b of [scene,mask,water,sky,flow,kinds]) b.close(); if(bare){ texture(12,bare); texture(13,leaf); bare.close(); leaf.close(); }
  stance(); Object.assign(aim,{az:S.aim[0],d:S.aim[1]}); [look.x,look.y]=[look.tx,look.ty]=S.look;
}
function restLine(){                                           // a line already lying on the water
  cast=mend=take=fight=null; gather=false; bend=0; rodAng=.36; rodVel=0; const h=hand(), [x,y]=S.start; rodSide=restSide=S.id==='bakers'?-.13:Math.atan2(x-h[0],y-h[1]); const tip=rodCurve(1); pts=[]; seg=Math.hypot(x-tip[0],y-tip[1],tip[2])*1.03/(N-1);
  for(let i=0;i<N;i++){ const k=i/(N-1); pts.push([mix(tip[0],x,k),mix(tip[1],y,k),tip[2]*(1-Math.min(1,k*1.4))]); } old=pts.map(p=>[...p]); drift.afloat=false; settle=2;
}
let moving=false;
async function goTo(id){
  if(moving) return; moving=true; const m=$('msg'); m.textContent='Going to '+SPOTS[id].name; m.style.opacity=1; m.hidden=false; fight=take=cast=null;
  try{ await loadSpot(id); trip.spot=id; gridUp(); restLine(); setDay(); light=lightTo; stockPool(); saveTrip(); tell(`${SPOTS[id].name}. ${dayWords(day)}`,6); }catch(e){ console.error(e); trip.river=S.river; trip.spot=S.id; restLine(); tell(e instanceof TypeError?(location.hostname==='localhost'?'The game program has stopped. Start the game again from its folder':'The game could not reach the internet. Check your connection, then try again'):'That spot could not load, so you are still at '+S.name,10); }
  moving=false; m.style.opacity=0; setTimeout(()=>{ if(!moving) m.hidden=true; },700);
}
let gridUp=()=>{};

(async()=>{ try{
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE); await loadSpot(trip.spot); texture(5,await loadImg('ripple.png'),{repeat:true});
  const tA=performance.now(), A=program(QUAD_VS,SCENE_FS), B=program(LINE_VS,LINE_FS), M=program(QUAD_VS,MAN_FS), W=program(QUAD_VS,FALL_FS); F=program(FISH_VS,FISH_FS); F.vao=gl.createVertexArray(); F.buf=gl.createBuffer(); gl.bindVertexArray(F.vao); gl.bindBuffer(gl.ARRAY_BUFFER,F.buf); [[4,0],[2,16]].forEach(([n,o],i)=>{ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,n,gl.FLOAT,false,24,o); });
  F.tex={}; await Promise.all(Object.keys(SPECIES).map(async(k,i)=>{ const im=await loadImg('fish/'+k+'.webp'); const n=i<3?7+i:8+i; texture(n,im); F.tex[k]={unit:n,r:im.height/im.width}; })); gl.useProgram(M.p); for(const [n,i] of [['uMan',6],['uScene',0],['uMask',1]]) gl.uniform1i(M.u[n],i);
  try{ await dressMan(); }catch(e){ console.warn('The angler pictures are missing, so only first person is available',e); third=false; stance(); }
  const empty=gl.createVertexArray(); B.vao=gl.createVertexArray(); B.buf=gl.createBuffer(); gl.bindVertexArray(B.vao); gl.bindBuffer(gl.ARRAY_BUFFER,B.buf);
  [[4,0],[4,16],[2,32]].forEach(([n,o],i)=>{ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,o); });
  gl.useProgram(A.p); ['uScene','uMask','uWater','uSky','uFlow','uRip'].forEach((n,i)=>gl.uniform1i(A.u[n],i)); gl.uniform1i(A.u.uSeason,10); gl.uniform1i(A.u.uBare,12); gl.uniform1i(A.u.uLeaf,13);
  gridUp=()=>{ const [x,y,r,w,h]=S.flow; gl.useProgram(A.p); gl.uniform1f(A.u.uCam,S.cam); gl.uniform1f(A.u.uFar,S.id==='bakers'?4000:120); gl.uniform1f(A.u.uGap,S.id==='bakers'?0:1); gl.uniform1f(A.u.uLeafy,RIVERS[S.river].mirror||0); gl.uniform1f(A.u.uBareOn,S.trees?1:0); gl.uniform1f(A.u.uOwn,S.trees?.own?1:0); gl.uniform1f(A.u.uPine,S.trees?.pines?1:0); gl.uniform4f(A.u.uGrid,x,y,w*r,h*r); }; gridUp(); gl.useProgram(B.p); gl.uniform1i(B.u.uMask,1);

  const legs=()=>{ const on=third&&man&&S.wade; gl.uniform1f(A.u.uStood,on?1:0); if(!on) return; const at=manAt(), R=turned(man.right), leg=c=>{ const s=(man.box[0]+c*man.box[2])*man.off[2]-man.off[0]; return [at[0]+R[0]*s,at[1]+R[1]*s]; }; gl.uniform4f(A.u.uLegs,...leg(.140),...leg(.375)); };      // where his legs meet the water, across the picture
  restLine();
  const lens=()=>{ look.base=Math.min(Math.tan(.295),Math.tan(.415)*cv.height/cv.width); look.tan??=look.base; };   // the usual zoom; following() may widen it
  const size=()=>{ const f=Math.min(1,1920/(innerWidth*devicePixelRatio))*devicePixelRatio*scale; cv.width=Math.max(2,Math.round(innerWidth*f)); cv.height=Math.max(2,Math.round(innerHeight*f)); lens(); }; size(); addEventListener('resize',size);
  window.loadTimes={shaders:[tA|0,performance.now()|0]}; setDay(); light=lightTo; stockPool(); setupInput(); setupSound();

  let T=+q.get('t')||20;
  const frame=dt=>{                                            // one simulated and drawn frame
    T+=dt; ring[2]+=dt; if(light!==lightTo){ fade+=dt; light=fade>4?lightTo:blendLight(light,lightTo,1-Math.exp(-dt*1.5)); }
    const s=1-Math.exp(-dt*3); if(!onLine()) look.x+=(look.tx-look.x)*s; look.y+=(look.ty-look.y)*s;
    follow(dt);
    readInput(dt); if(cast||!menuOpen()||!(drift.afloat||fight)){ step(dt); tally.tick(dt); lesson.tick(dt); } drawHud(dt);      // a drift or a fight waits while a screen is open
    gl.viewport(0,0,cv.width,cv.height); gl.useProgram(A.p); gl.bindVertexArray(empty); common(A); gl.uniform1f(A.u.uT,T); legs(); setLight(A); { const a=new Float32Array(24).fill(99); [ring,...rises].slice(0,6).forEach((r,i)=>a.set(r,i*4)); gl.uniform4fv(A.u['uRings[0]'],a); } { const f=pts[N-1]; const g=fight; if(g&&!g.jump) gl.uniform4f(A.u.uWake,g.x,g.y,g.vx*.16*(1+g.z*1.4),g.vy*.16*(1+g.z*1.4)); else gl.uniform4f(A.u.uWake,f[0],f[1],...(drift.afloat&&!cast&&!g?drift.rel:[0,0])); }
    gl.drawArrays(gl.TRIANGLES,0,3); drawFish(); drawTackle(B,false); if(third&&man){ gl.bindVertexArray(empty); drawMan(M); drawTackle(B,true); }
    if(light.uRain>.003||light.uFall>.003){ gl.useProgram(W.p); gl.bindVertexArray(empty); setLight(W); const u=W.u; gl.uniform2f(u.uRes,cv.width,cv.height); gl.uniform2f(u.uLook,look.x,look.y); gl.uniform1f(u.uTan,look.tan); gl.uniform1f(u.uT,T%3600); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES,0,3); gl.disable(gl.BLEND); }
    if(snap){ const b=$('cback'), x=b.getContext('2d'); x.drawImage(cv,cv.width*.12,cv.height*.18,cv.width*.5,cv.height*.5,0,0,b.width,b.height); snap=false; }
  };
  const px1=new Uint8Array(4), sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px1);
  window.game={goTo,dressMan,restLine,frame,drift,stroke,step,beginCast,release,startMend,strip,setView,line:lineOut,cast:()=>cast,last:()=>lastCast,setType:i=>{castType=i;},pts:()=>pts,flowAt,look,setDay(o){ Object.assign(trip,o); setDay(); light=lightTo; return dayWords(day); },
    advance(sec){ for(let i=0;i<sec*30;i++){ step(1/30); ring[2]+=1/30; T+=1/30; } frame(1/60); sync(); },
    bench(n=40,w=1920,h=1080){ const a=[cv.width,cv.height]; cv.width=w; cv.height=h; frame(1/60); sync(); const t=performance.now(); for(let i=0;i<n;i++) frame(1/60); sync(); const ms=(performance.now()-t)/n; [cv.width,cv.height]=a; return {ms,fps:1000/ms,size:w+'x'+h}; }};
  let last=performance.now(), acc=0, cnt=0, slow=0, started=false;
  const loop=now=>{ const dt=Math.min(.05,(now-last)/1000), raw=now-last; last=now; frame(dt); soundFrame(dt); acc+=raw; cnt++;
    if(acc>1000){ const fps=cnt*1000/acc; $('stats').textContent=fps.toFixed(0)+' frames per second\n'+cv.width+' x '+cv.height;
      if(document.visibilityState==='visible' && fps<26) slow++; else slow=0; if(slow>=3&&scale>.6){ scale-=.12; slow=0; size(); } acc=cnt=0; }
    requestAnimationFrame(loop); };
  setTimeout(keepSpots,6000); requestAnimationFrame(loop); setTimeout(()=>{ $('msg').style.opacity=0; setTimeout(()=>{ if(!moving) $('msg').hidden=true; },700); },150);
}catch(e){ console.error(e); fail('The river could not load: '+e.message); } })();
