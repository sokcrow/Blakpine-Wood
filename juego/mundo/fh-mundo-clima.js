/* Lumen · mundo sin cuadrícula — lo que se ve del clima: lluvia, salpicaduras, nieve y la luz de los faroles.
 * Todo cae en la tarjeta gráfica: el procesador solo dice cuánto y hacia dónde. El mapa de techos detiene cada gota donde topa. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoClima = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FIRES = 10, LAMPS = 6, HOUSES = 4, {max, min} = Math;
  // Techos: rojo = altura entre lo más bajo y lo más alto del mapa.
  const ROOF = `uniform sampler2D fhRoof;uniform vec4 fhRoofAt;uniform vec4 fhRoofRect;uniform float fhRoofStrict;
bool fhRoofIn(vec2 p){return fhRoofStrict<.5||(all(greaterThanEqual(p,fhRoofRect.xy))&&all(lessThan(p,fhRoofRect.zw)));}
float fhTop(vec2 p){if(fhRoofStrict>.5){if(!fhRoofIn(p))return 1.e9;return texture2D(fhRoof,(p-fhRoofRect.xy)/(fhRoofRect.zw-fhRoofRect.xy)).r*fhRoofAt.w+fhRoofAt.z;}return texture2D(fhRoof,(p+fhRoofAt.x)/fhRoofAt.y).r*fhRoofAt.w+fhRoofAt.z;}
`;
  // Lo que cada superficie recibe del clima y de los faroles. Entra antes de la luz (piel) y después de ella (lumbre).
  const SKIN = {
    head: ROOF + `uniform vec4 fhSky;uniform vec3 fhShine;uniform vec4 fhLamp[${LAMPS}];uniform vec4 fhLampTone[${LAMPS}];uniform vec4 fhHouse[${HOUSES}];uniform vec4 fhHalf[${HOUSES}];uniform vec4 fhWarm[${FIRES}];varying vec3 fhN;
float fhHash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float fhNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fhHash(i),fhHash(i+vec2(1,0)),f.x),mix(fhHash(i+vec2(0,1)),fhHash(i+1.),f.x),f.y);}
float fhRoom(vec3 p){for(int i=0;i<${HOUSES};i++){if(fhHalf[i].x<=0.)continue;vec2 q=p.xz-fhHouse[i].xy;float c=cos(fhHouse[i].z),s=sin(fhHouse[i].z);vec2 l=abs(vec2(q.x*c-q.y*s,q.x*s+q.y*c));if(l.x<fhHalf[i].x&&l.y<fhHalf[i].y&&p.y<fhHalf[i].z)return fhHouse[i].w;}return 0.;}
vec3 fhGlow(vec3 p,vec3 n){vec3 sum=vec3(0.);float room=fhRoom(p);fhIndoor=room;float lit=dot(n,n);for(int i=0;i<${LAMPS};i++){float R=fhLamp[i].w;if(R<=0.)continue;vec3 v=fhLamp[i].xyz-p;float d=length(v);if(d>R)continue;float where=fhLampTone[i].w;if(where>-.5&&abs(where-room)>.5)continue;float k=1.-d/R;float face=lit>.2?.10+.90*max(0.,dot(n,v/max(d,.01))):.7;sum+=fhLampTone[i].rgb*k*k*(.42+.9*exp(-d*.55))*face*(where>.5?1.9:1.);}
 vec2 uv=(p.xz+n.xz*.55+fhMemoAt.x)/fhMemoAt.y; if(fhMemoStrict>.5)uv=(p.xz-fhMemoOrigin+n.xz*.55+fhMemoAt.x)/fhMemoAt.y;vec3 map=vec3(0.);if(fhMemoStrict<.5||(all(greaterThanEqual(p.xz,fhMemoBounds.xy))&&all(lessThan(p.xz,fhMemoBounds.zw))))map=texture2D(fhMemo,uv).rgb;float far=room>.5?map.b*1.7:(fhRoofIn(p.xz+n.xz*.9)?map.g*(1.-smoothstep(3.,6.5,p.y-fhTop(p.xz+n.xz*.9))):0.);return max(sum,vec3(1.,.62,.27)*far*.62);}
`,
    // x: mojado, y: nieve, z: qué tanto refleja el cielo, w: tiempo
    skin: (sway, tibio = 0) => `
 { float up=fhN.y,open=smoothstep(-.55,-.18,fhW.y-fhTop(fhW.xz)),n=fhNoise(fhW.xz*1.6)*.65+fhNoise(fhW.xz*6.)*.35;
  if(fhSky.x>.01){float wet=fhSky.x*open;diffuseColor.rgb*=1.-wet*(up>.4?.42:.24);${sway ? '' : `float pool=smoothstep(.64,.76,fhNoise(fhW.xz*.75)*.8+n*.2)*smoothstep(.965,.99,up)*smoothstep(.45,.9,fhSky.x)*open;diffuseColor.rgb=mix(diffuseColor.rgb,fhShine,pool*.48*(.8+.2*sin(fhNoise(fhW.xz*9.+fhSky.w*1.3)*12.)));`}}
  // Junto a un fuego no cuaja la nieve, y en la orilla el suelo queda mojado. fhWarm: x, z, hasta dónde y a qué altura.
  if(fhSky.y>.005){float hot=0.;for(int i=0;i<${FIRES};i++){float R=fhWarm[i].z;if(R<=0.)break;if(abs(fhW.y-fhWarm[i].w)>1.8)continue;hot=max(hot,1.-smoothstep(R*.62,R,distance(fhW.xz,fhWarm[i].xy)+(n-.5)*.9));}
   diffuseColor.rgb*=1.-.26*hot*open;float lay=smoothstep(1.02-fhSky.y*1.15,1.22-fhSky.y*1.05,n)*smoothstep(.45,.8,up)*open*(1.-hot)${tibio ? `*(1.-${tibio.toFixed(2)}*smoothstep(.30,.62,fhNoise(fhW.xz*.9+7.)))` : ''};diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.86,.96),lay*${sway ? '.55' : '.94'});}
 }`,
    fire: `
 {vec3 lamp=fhGlow(fhW,fhN);fhLit=dot(lamp,vec3(.3,.55,.15));fhAlb=dot(diffuseColor.rgb,vec3(.3,.55,.15));outgoingLight+=diffuseColor.rgb*lamp;}
 // Caricatura: la luz cae en escalones, no en degradado. En proporción, para que de noche también se noten.
 {float base=max(dot(diffuseColor.rgb,vec3(.3,.55,.15)),.004),L=dot(outgoingLight,vec3(.3,.55,.15))/base,v=log2(max(L,.004))*2.1+.35,f=fract(v),q=floor(v)+smoothstep(.44,.56,f);outgoingLight*=exp2((q-.35)/2.1-log2(max(L,.004)));float g=dot(outgoingLight,vec3(.3,.55,.15));outgoingLight=max(vec3(0.),mix(vec3(g),outgoingLight,1.16));}`
  };

  function create({THREE, scene, roof, phone = false, flat = false, house}) {
    const metricRoof = roof.bounds !== undefined;
    if (metricRoof && (!Array.isArray(roof.bounds) || roof.bounds.length !== 4 || ![...roof.bounds].every(Number.isFinite) ||
        ![128,256,384].includes(roof.bounds[2]-roof.bounds[0]) || ![128,256,384].includes(roof.bounds[3]-roof.bounds[1]) ||
        roof.widthMeters !== roof.bounds[2]-roof.bounds[0] || roof.depthMeters !== roof.bounds[3]-roof.bounds[1] ||
        !Array.isArray(roof.origin) || roof.origin.length !== 2 || roof.origin[0] !== roof.bounds[0]+roof.widthMeters/2 || roof.origin[1] !== roof.bounds[1]+roof.depthMeters/2 ||
        !Number.isSafeInteger(roof.n) || roof.n <= 0 || roof.n > 256 || !(roof.H instanceof Float32Array) || roof.H.length !== roof.n**2 || !roof.H.every(Number.isFinite) ||
        !Number.isFinite(roof.lo) || !Number.isFinite(roof.span) || roof.span <= 0)) throw new RangeError('Techo métrico inválido');
    const V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w), pic = new Uint8Array(roof.n * roof.n * 4); for (let i = 0; i < roof.n * roof.n; i++) pic[i * 4] = min(255, max(0, Math.round((roof.H[i] - roof.lo) / roof.span * 255)));
    const map = new THREE.DataTexture(pic, roof.n, roof.n, THREE.RGBAFormat); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
    const U = {fhRoof: {value: map}, fhRoofAt: {value: V4(metricRoof?0:roof.half, metricRoof?1:roof.size, roof.lo, roof.span)}, fhRoofRect: {value: V4(...(metricRoof?roof.bounds:[0,0,0,0]))}, fhRoofStrict: {value: metricRoof?1:0}, fhSky: {value: V4()}, fhShine: {value: new THREE.Vector3()}, fhLamp: {value: Array.from({length: LAMPS}, () => V4())}, fhLampTone: {value: Array.from({length: LAMPS}, () => V4())}, fhWarm: {value: Array.from({length: FIRES}, () => V4())}, fhHouse: {value: Array.from({length: HOUSES}, () => V4())}, fhHalf: {value: Array.from({length: HOUSES}, () => V4())}};
    const own = {at: {value: new THREE.Vector3()}, t: {value: 0}, wind: {value: new THREE.Vector2()}, much: {value: 0}, tone: {value: new THREE.Vector3()}, big: {value: 1}, ...house, fhRoof: U.fhRoof, fhRoofAt: U.fhRoofAt, fhRoofRect: U.fhRoofRect, fhRoofStrict: U.fhRoofStrict}, parts = [];
    const rnd = (() => { let s = 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    // Dentro de una casa abierta no se ven gotas flotando sobre el corte.
    const INSIDE = 'uniform vec4 fhBox;uniform vec2 fhSize;bool fhIn(vec2 p){if(fhSize.x<=0.)return false;vec2 q=p-fhBox.xy;float c=cos(fhBox.w),s=sin(fhBox.w);vec2 l=abs(vec2(q.x*c-q.y*s,q.x*s+q.y*c));return l.x<fhSize.x&&l.y<fhSize.y;}\n';
    const top = `attribute vec4 seed;uniform vec3 at;uniform float t;uniform vec2 wind;uniform float much;uniform float big;varying float a;\n${ROOF}${INSIDE}`;
    function layer(kind, n, vertex, fragment, uniforms) {
      const pair = kind === 'line' ? 2 : 1, p = new Float32Array(n * pair * 3), s = new Float32Array(n * pair * 4); for (let i = 0; i < n; i++) { const q = [rnd(), rnd(), rnd(), rnd()]; for (let k = 0; k < pair; k++) { p[(i * pair + k) * 3] = k; s.set(q, (i * pair + k) * 4); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 4)); const m = new THREE.ShaderMaterial({uniforms: {...own, ...uniforms}, vertexShader: top + vertex, fragmentShader: 'uniform vec3 tone;varying float a;\n' + fragment, transparent: true, depthWrite: false, fog: false}), o = kind === 'line' ? new THREE.LineSegments(g, m) : new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 6; scene.add(o); parts.push(o); return o;
    }
    let rain, splash, snow, glow; const drops = {value: 0}, flakes = {value: 0};
    if (!flat) {
      const HIDE = 'gl_Position=vec4(2.,2.,2.,1.);a=0.;return;';
      rain = layer('line', phone ? 1500 : 3000, `void main(){vec3 B=vec3(24.,13.,24.);if(seed.w>much){${HIDE}}float v=11.+seed.w*4.;vec3 d=normalize(vec3(wind.x*.32,-1.,wind.y*.32));vec3 q=seed.xyz*B+d*v*t;q=at+mod(q-at+B*.5,B)-B*.5;if(!fhRoofIn(q.xz)||q.y<fhTop(q.xz)||fhIn(q.xz)){${HIDE}}vec2 e=abs(q.xz-at.xz)/12.;a=(1.-smoothstep(.7,1.,max(e.x,e.y)))*(position.x>.5?.04:.5);if(!fhRoofIn((q-d*(.42+.35*seed.w)).xz)){${HIDE}}q-=d*position.x*(.42+.35*seed.w);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, 'void main(){if(a<.01)discard;gl_FragColor=vec4(tone,a);}', {much: drops});
      splash = layer('dot', phone ? 260 : 600, `varying float k;void main(){if(seed.w>much){${HIDE}}float T=t*2.1+seed.z*9.,n=floor(T);k=fract(T);vec2 h=fract(sin(vec2(dot(vec2(seed.x,n*.013),vec2(127.1,311.7)),dot(vec2(seed.y,n*.017),vec2(269.5,183.3))))*43758.5)*18.;vec2 q=at.xz+mod(h-at.xz,18.)-9.;if(!fhRoofIn(q)||fhIn(q)){${HIDE}}a=(1.-k)*.55;gl_Position=projectionMatrix*viewMatrix*vec4(q.x,fhTop(q)+.05,q.y,1.);gl_PointSize=big*(.05+.17*k)/max(.5,gl_Position.w);}`, 'varying float k;void main(){vec2 c=(gl_PointCoord-.5)*vec2(2.,4.4);float r=length(c);float w=smoothstep(.5,.75,r)*(1.-smoothstep(.85,1.,r));if(a*w<.02)discard;gl_FragColor=vec4(tone,a*w);}', {much: drops});
      snow = layer('dot', phone ? 1300 : 2600, `void main(){vec3 B=vec3(22.,11.,22.);if(seed.w>much){${HIDE}}vec3 q=seed.xyz*B;q.y-=t*(.9+seed.w*.7);q.xz+=wind*t*1.6+vec2(sin(t*.9+seed.x*40.),cos(t*.7+seed.z*40.))*.45;q=at+mod(q-at+B*.5,B)-B*.5;if(!fhRoofIn(q.xz)||q.y<fhTop(q.xz)||fhIn(q.xz)){${HIDE}}vec2 e=abs(q.xz-at.xz)/11.;a=(1.-smoothstep(.7,1.,max(e.x,e.y)))*.95;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);gl_PointSize=clamp(big*(.045+.05*seed.x)/max(.5,gl_Position.w),2.,22.);}`, 'void main(){float r=length(gl_PointCoord-.5)*2.;float w=1.-smoothstep(.55,1.,r);if(a*w<.02)discard;gl_FragColor=vec4(tone,a*w);}', {much: flakes});
      // La llama de cada farol: un punto de luz que se ve de lejos.
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(24 * 3), 3)); glow = new THREE.Points(g, new THREE.ShaderMaterial({uniforms: {big: own.big}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 color;uniform float big;varying vec3 c;void main(){c=color;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);gl_PointSize=clamp(big*.95/max(.5,gl_Position.w),6.,220.);}', fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;float k=max(0.,1.-r);gl_FragColor=vec4(c*(k*k*.42+smoothstep(.86,.98,k)*.35),1.);}'})); glow.frustumCulled = false; glow.renderOrder = 5; scene.add(glow); parts.push(glow);
    }
    // El vaivén de la llama: lento, y cada una a su paso.
    const beat = (t, i) => .92 + .05 * Math.sin(t * 7.3 + i * 2.1) + .03 * Math.sin(t * 17.1 + i);
    function step({sky, lamps, houses, warm = [], eye, camera, high}) {
      const q = sky.horizon, dist = l => Math.hypot(l.p[0] - eye[0], l.p[2] - eye[2]) - (l.carried ? 50 : 0); U.fhSky.value.set(sky.wet, sky.snow, 0, sky.time); U.fhShine.value.set(...q.map(v => Math.pow(v, 2.2) * .9));
      const on = lamps.filter(l => l.on).sort((a, b) => dist(a) - dist(b)); on.forEach((l, i) => { l.beat = beat(sky.time, l.p[0] + i * 0); }); for (let i = 0; i < LAMPS; i++) { const l = on[i], a = U.fhLamp.value[i], b = U.fhLampTone.value[i]; if (l) { a.set(...l.p, l.dim * (l.short || .8)); b.set(l.tone[0] * l.beat, l.tone[1] * l.beat, l.tone[2] * l.beat, l.carried ? -1 : l.house ? houses.indexOf(l.house) + 1 : 0); } else a.w = 0; }
      if (sky.snow > .005) { const w = warm.map(q => [q, Math.hypot(q[0] - eye[0], q[1] - eye[2])]).sort((a, b) => a[1] - b[1]); for (let i = 0; i < FIRES; i++) { const q = w[i]?.[0], v = U.fhWarm.value[i]; if (q) v.set(...q); else v.z = 0; } }
      const close = houses.map((h, i) => ({h, i, d: Math.hypot(h.center[0] - eye[0], h.center[1] - eye[2])})).sort((a, b) => a.d - b.d); for (let i = 0; i < HOUSES; i++) { const c = close[i]; if (c) { U.fhHouse.value[i].set(c.h.center[0], c.h.center[1], c.h.yaw, c.i + 1); U.fhHalf.value[i].set(c.h.half[0], c.h.half[1], c.h.ridge, 0); } else U.fhHalf.value[i].x = 0; }
      if (flat) return; const light = .30 + .62 * (1 - sky.night) + sky.flash * .4; own.at.value.copy(camera.position); own.at.value.x += (eye[0] - camera.position.x) * .8; own.at.value.z += (eye[2] - camera.position.z) * .8; own.at.value.y = max(eye[1] + 1.5, camera.position.y - 2); own.t.value = sky.time % 3600; own.wind.value.set(sky.wind * 1.1, sky.wind * .5); own.tone.value.set(light * .88, light * .94, light); own.big.value = high * .9;
      drops.value = sky.rain; flakes.value = sky.flakes; rain.visible = splash.visible = sky.rain > .02; snow.visible = sky.flakes > .02;
      const P = glow.geometry.attributes.position, C = glow.geometry.attributes.color, seen = on.filter(l => !l.hidden).slice(0, 24); seen.forEach((l, i) => { P.setXYZ(i, ...l.p); C.setXYZ(i, ...l.tone.map(v => Math.pow(v, .5) * l.beat)); }); glow.geometry.setDrawRange(0, seen.length); glow.visible = seen.length > 0; P.needsUpdate = C.needsUpdate = true;
    }
    return {U, step, dispose() { for (const o of parts) { scene.remove(o); o.geometry.dispose(); o.material.dispose(); } map.dispose(); }};
  }
  return {create, SKIN, LAMPS, HOUSES};
});
