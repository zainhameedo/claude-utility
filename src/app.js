// The viewer. One scene shows one level at a time (Navy, ship, vehicle, engine); every level works the same way.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { WORLDS, TEXT, TOUR, QUIZ, FLEET, CLASSES, SEEN, PUBLISHED, SOURCES } from './data.js';
import { clamp, smooth } from './ship.js';

const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('view'), stage = $('stage');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true }); }
catch (e) { $('sub').textContent = 'This browser cannot show 3D graphics. Try another browser or turn on hardware acceleration.'; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .05, 9000), controls = new OrbitControls(camera, canvas);
controls.enableDamping = !calm; controls.dampingFactor = .09; controls.zoomToCursor = true;

/* light, sky, sea, floor */
const hemi = new THREE.HemisphereLight('#dcecf7', '#5d6f7c', 1.7), sun = new THREE.DirectionalLight('#fff3df', 3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004;
const root = new THREE.Group(); scene.add(hemi, sun, sun.target, root);
const col = c => ({ value: new THREE.Color(c) });
const skyU = { top: col('#5f9fd0'), low: col('#c4dcea'), under: col('#9fb9c9') };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: skyU,
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);}',
  fragmentShader: 'varying vec3 d;uniform vec3 top,low,under;void main(){float h=normalize(d).y;gl_FragColor=vec4(h>0.?mix(low,top,pow(min(h*1.7,1.),.7)):mix(low,under,min(-h*4.,1.)),1.);\n#include <colorspace_fragment>\n}' }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
const seaU = { t: { value: 0 }, deep: col('#154a78'), hi: col('#5d95bd'), haze: skyU.low, hull: { value: 0 }, far: { value: 2600 }, k: { value: 1 } };
const sea = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: seaU, transparent: true,
  vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;\n#include <logdepthbuf_vertex>\n}',
  fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 w;uniform float t,hull,far,k;uniform vec3 deep,hi,haze;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){
#include <logdepthbuf_fragment>
vec2 p=w.xz/k;float r=distance(w,cameraPosition),fade=exp(-r/(k*700.));
float a=ns(p*.11+vec2(t*.25,t*.1)),b=ns(p*.42-vec2(t*.3,t*.5)),c=ns(p*1.5+vec2(t*.7,0.));
float v=a*.2+.16+mix(.25,b*.3+c*.24,fade);
vec3 q=mix(deep,hi,smoothstep(.38,.86,v)*.75);
float foam=0.;
if(hull>.5){float bx=clamp((p.x-76.)/43.,0.,1.),sx=clamp((-60.-p.x)/60.,0.,1.),hw=25.*sqrt(max(0.,1.-bx*bx*bx))-3.*sx;
 float e=abs(p.y)-hw;float along=smoothstep(-122.,-112.,p.x)*(1.-smoothstep(119.,124.,p.x));
 foam=along*smoothstep(3.6+5.*bx,0.,e)*smoothstep(.3,.62,c*.5+b*.6);
 float wk=smoothstep(-118.,-126.,p.x)*exp((p.x+120.)/150.);foam+=wk*smoothstep(27.,8.,abs(p.y))*smoothstep(.35,.7,b*.55+c*.5)*.8;}
q=mix(q,vec3(.93,.96,.97),clamp(foam,0.,.92));
q=mix(q,haze,smoothstep(.12,1.,r/far));
gl_FragColor=vec4(q,.97);
#include <colorspace_fragment>
}` }));
const floorMat = new THREE.MeshStandardMaterial({ color: '#7d8b95', roughness: .95 }), floor = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), floorMat);
floor.receiveShadow = true; scene.add(sea, floor);
function theme() {
  const f = document.documentElement.dataset.theme, dark = f ? f === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const s = (u, c) => u.value.set(c);
  s(skyU.top, dark ? '#12283c' : '#5f9fd0'); s(skyU.low, dark ? '#52718a' : '#c4dcea'); s(skyU.under, dark ? '#24394a' : '#9fb9c9'); s(seaU.deep, dark ? '#0b2a42' : '#154a78'); s(seaU.hi, dark ? '#36617f' : '#5d95bd');
  hemi.intensity = dark ? .8 : 1.05; sun.intensity = dark ? 2.5 : 3.4; floorMat.color.set(dark ? '#33424d' : '#66757f');
}
theme(); new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);

/* materials: colour lives in the geometry, so three materials cover everything */
const base = { vertexColors: true, roughness: .56, metalness: .18, side: THREE.DoubleSide };
const wear = { size: { value: 1 }, seams: { value: 0 } };
// Faint stains, streaks and plate seams, so large surfaces do not look like plain plastic.
function weather(m) {
  m.onBeforeCompile = s => { s.uniforms.wSize = wear.size; s.uniforms.wSeam = wear.seams;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;varying vec3 wn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=position;wn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 wp;varying vec3 wn;uniform float wSize,wSeam;
float wh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float wv(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{vec3 q=wp/wSize;vec3 an=abs(wn);vec2 uv=an.y>.7?q.xz:vec2(an.x>an.z?q.z:q.x,q.y);float wall=an.y>.7?0.:1.;
float n=wv(uv*.35)*.5+wv(uv*1.7)*.3+wv(uv*vec2(5.,mix(5.,.5,wall)))*.2;diffuseColor.rgb*=.86+.26*n;
if(wSeam>.5){vec2 g=uv/vec2(6.,2.7),d=abs(fract(g-.5)-.5)*vec2(6.,2.7);float px=max(length(fwidth(uv)),.001);float l=1.-smoothstep(0.,max(.05,px),min(d.x,d.y));diffuseColor.rgb*=1.-.16*l*clamp(.25/px,0.,1.);}}`); };
  return m;
}
const solid = new THREE.MeshStandardMaterial(base), hot = new THREE.MeshStandardMaterial({ ...base, emissive: '#ff4a10', emissiveIntensity: .62 }), warm = new THREE.MeshStandardMaterial({ ...base, emissive: '#ff6a2a', emissiveIntensity: .16 });
const ghost = new THREE.MeshStandardMaterial({ ...base, transparent: true, opacity: .13, depthWrite: false });

[solid, hot, warm].forEach(weather);
// reflections from a soft studio sky
{ const p = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), q = new THREE.Mesh(sky.geometry, sky.material); q.scale.setScalar(50); s.add(q); scene.environment = p.fromScene(s, .03).texture; scene.environmentIntensity = .5; p.dispose(); }

/* ---------- state ---------- */
const cache = {}; let W, id, path = [], sel = null, sys = null, only = false, xray = false, names = false, explode = 0, tour = -1, quiz = null, clock = 0;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const dirOf = a => new THREE.Vector3(...a).normalize();

function load(key) {
  if (cache[key]) return cache[key];
  const def = WORLDS[key], pieces = def.build(), group = new THREE.Group(), w = { key, def, pieces, group, sys: {} };
  const kids = { fuselage: 'blackhawk', mainrotor: 'blackhawk', tailrotor: 'blackhawk', stabilator: 'blackhawk', cabindoor: 'blackhawk', gear: 'blackhawk', rhib: 'rhib', lifeboat: 'lifeboat', forklift: 'forklift' };
  for (const p of pieces) {
    if (key === 'ship') p.enter = p.sys === 'air' ? 'blackhawk' : p.sys === 'power' && p.kind === 'engine' ? 'diesel' : kids[p.kind] && p.sys !== 'air' ? kids[p.kind] : null;
    const m = p.mesh = new THREE.Mesh(p.geometry, solid); m.userData.p = p; m.castShadow = m.receiveShadow = true;
    (p.parent ? p.parent.mesh : group).add(m);
    p.k = 0; p.to = 0; p.a = 0; p.d = { p: new THREE.Vector3(), r: new THREE.Euler(), s: new THREE.Vector3(1, 1, 1) };
    p.box = p.geometry.boundingBox.clone().translate(p.home); p.mid = p.box.getCenter(new THREE.Vector3()); p.r = p.box.getSize(new THREE.Vector3()).length() / 2;
    (w.sys[p.sys] ||= { list: [], box: new THREE.Box3() }).list.push(p); w.sys[p.sys].box.union(p.box);
  }
  w.box = new THREE.Box3(); pieces.forEach(p => w.box.union(p.box)); w.mid = w.box.getCenter(new THREE.Vector3()); w.size = w.box.getSize(new THREE.Vector3()).length();
  for (const s of Object.values(w.sys)) s.mid = s.box.getCenter(new THREE.Vector3());
  // Any part without a movement of its own can still be pulled out for a look.
  for (const p of pieces) if (!p.op) {
    const s = w.sys[p.sys], out = p.mid.clone().sub(s.mid); out.y = Math.abs(out.y) + p.r * .6; if (out.lengthSq() < 1e-6) out.y = 1;
    out.normalize().multiplyScalar(Math.min(p.r * 1.5 + w.size * .012, w.size * .18));
    p.op = { on: 'Pull out', off: 'Put back', dur: 1.4, generic: 1, pose: (k, t, d) => d.p.copy(out).multiplyScalar(smooth(k)) };
  }
  layout(w); return cache[key] = w;
}
// Resting place of every piece when fully taken apart: rows on a flat tray, grouped by system.
function layout(w) {
  const order = Object.keys(w.def.systems).filter(k => w.sys[k]), all = order.flatMap(k => [...w.sys[k].list].sort((a, b) => b.r - a.r));
  let area = 0; const dim = p => { const s = p.box.getSize(new THREE.Vector3()), g = Math.max(w.size * .004, Math.min(s.x, s.z) * .25); return [s.x + g, s.z + g]; };
  for (const p of all) { const [a, b] = dim(p); area += a * b; }
  const wide = Math.max(Math.sqrt(area * 2.6), ...all.map(p => dim(p)[0])); let x = 0, z = 0, row = 0; const base = w.box.min.y;
  for (const p of all) { const [a, b] = dim(p); if (x + a > wide) { x = 0; z += row; row = 0; } p.slot = new THREE.Vector3(x + a / 2, base, z + b / 2); x += a; row = Math.max(row, b); }
  z += row;
  for (const p of all) { p.slot.x += w.mid.x - wide / 2; p.slot.z += w.mid.z - z / 2; p.slot.x += p.home.x - p.mid.x; p.slot.z += p.home.z - p.mid.z; p.slot.y += p.home.y - p.box.min.y; }
}
const spread = (p, e, out) => {
  const s = W.sys[p.sys], a = smooth(e / .55), b = smooth((e - .55) / .45);
  out.copy(p.mid).sub(s.mid).multiplyScalar(id === 'ship' || W.def.systems === undefined ? .16 * a : .5 * a).add(p.home);
  out.y += a * (W.def.systems[p.sys]?.lift || 0);
  return b ? out.lerp(p.slot, b) : out;
};
const bounds = e => { const b = new THREE.Box3(), q = new THREE.Box3(); for (const p of W.pieces) if (shown(p)) { spread(p, e, v1); b.union(q.copy(p.box).translate(v1.sub(p.home))); } return b; };

/* ---------- camera ---------- */
let fly = null;
function fit(box, dir, pad = 1.08) {
  const c = box.getCenter(new THREE.Vector3()), tv = Math.tan(camera.fov * Math.PI / 360), th = tv * camera.aspect;
  const f = dir.clone(), r = new THREE.Vector3().crossVectors(UP, f).normalize(), u = new THREE.Vector3().crossVectors(f, r); let d = 0;
  for (let i = 0; i < 8; i++) { v2.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c); d = Math.max(d, Math.abs(v2.dot(r)) / th + v2.dot(f), Math.abs(v2.dot(u)) / tv + v2.dot(f)); }
  return { target: c, pos: c.clone().addScaledVector(f, d * pad) };
}
const go = (to, dur = 1.1) => { if (calm || !dur) { camera.position.copy(to.pos); controls.target.copy(to.target); fly = null; } else fly = { a: camera.position.clone(), b: to.pos, c: controls.target.clone(), d: to.target, t: 0, dur }; };
const here = () => camera.position.clone().sub(controls.target).normalize();
const home = (dur, dir) => go(fit(bounds(explode), dir || dirOf(explode > .75 ? [.02, .8, -.6] : W.def.view), camera.aspect < 1 ? 1 : W.def.many ? .84 : .98), dur);
function look(list, dir, min = 0) {
  const b = new THREE.Box3(); for (const p of list) { p.mesh.updateWorldMatrix(true, false); b.union(v3box.copy(p.geometry.boundingBox).applyMatrix4(p.mesh.matrixWorld)); }
  const grow = Math.max(0, min - b.getSize(v1).length()) / 2; if (grow) b.expandByScalar(grow * .58); go(fit(b, dir || here(), 1.35));
}
const v3box = new THREE.Box3();

/* ---------- levels ---------- */
function enter(key, trail) {
  if (!WORLDS[key]) return;
  if (W) { W.pieces.forEach(p => { p.to = p.k = p.a = 0; rest(p); }); root.remove(W.group); }
  path = trail || (path.includes(key) ? path.slice(0, path.indexOf(key) + 1) : [...path, key]); id = key; W = load(key); root.add(W.group);
  sel = sys = null; only = xray = names = false; if (W.def.many) names = true; setExplode(0, 1); $('find').value = '';
  const s = W.size; controls.minDistance = s * .004; controls.maxDistance = s * 6; camera.near = s * .0008; camera.far = s * 60; camera.updateProjectionMatrix();
  wear.size.value = key === 'navy' ? 2 : key === 'ship' || W.def.cls ? 1 : Math.max(.01, s / 60); wear.seams.value = key === 'navy' || W.def.cls ? 0 : 1;
  sun.position.copy(W.mid).add(v1.set(.28, .75, -.55).multiplyScalar(s)); sun.target.position.copy(W.mid);
  const c = sun.shadow.camera; c.left = c.bottom = -s * .56; c.right = c.top = s * .56; c.near = s * .1; c.far = s * 2; c.updateProjectionMatrix(); sun.shadow.bias = W.def.cls ? -.0012 : -.0004; sun.shadow.normalBias = s * (W.def.cls ? .0011 : .0004);
  seaU.k.value = key === 'navy' ? 1.6 : key === 'ship' ? 1 : Math.max(.045, s / 270); seaU.hull.value = key === 'ship' ? 1 : 0; seaU.far.value = s * 11; sea.scale.setScalar(s * 40);
  sea.position.set(W.mid.x, 0, W.mid.z); floor.scale.setScalar(s * .56); floor.position.set(W.mid.x, W.box.min.y - s * .002, W.mid.z);
  home(0); if (!calm && !trail0) { const p = camera.position.clone(); camera.position.lerp(controls.target, -.35); go({ pos: p, target: controls.target.clone() }, 1); }
  $('tree').scrollTop = $('tree').parentElement.scrollTop = 0;
  try { if (tour < 0) history.replaceState(null, '', '#' + key); } catch { /* the address is a convenience */ }
  paint(); draw();
}
let trail0 = false;
const up = () => { if (path.length > 1) { const t = path.slice(0, -1); endTour(); enter(t.at(-1), t); } else if (W.def.up) { endTour(); enter(W.def.up, [W.def.up]); } };
const chain = key => { const t = [key]; while (WORLDS[t[0]].up) t.unshift(WORLDS[t[0]].up); return t; };

/* ---------- appearance ---------- */
const shown = p => !only || (sel ? p === sel : sys ? p.sys === sys : true);
function paint() {
  for (const p of W.pieces) {
    const on = shown(p), kids = W.pieces.some(q => q.parent === p);
    p.vis = on; const m = p.mesh;
    m.material = p === sel ? hot : !sel && sys === p.sys && sys !== 'crew' && !W.def.many ? warm : xray && p.shell && !(only && on) ? ghost : solid;
    m.castShadow = m.material !== ghost; m.visible = on || kids; m.layers.set(on ? 0 : 1);
  }
  sea.visible = !!W.def.water && explode === 0 && !only && !xray; floor.visible = !sea.visible && !only && (!!W.def.ground && explode < .56);
  const press = (b, v) => $(b).setAttribute('aria-pressed', v); press('xray', xray); press('names', names); press('runall', W.pieces.every(p => p.to || p.op.generic) && W.pieces.some(p => p.to));
}
function rest(p) { p.mesh.rotation.set(0, 0, 0); p.mesh.scale.set(1, 1, 1); }
function setExplode(v, quiet) { explode = v; $('explode').value = Math.round(v * 100); $('pct').textContent = v === 0 ? 'Assembled' : v === 1 ? 'All laid out' : Math.round(v * 100) + '%'; if (!quiet) { paint(); } }
function run(p, on = !p.to) { p.to = on ? 1 : 0; if (p.op.link) W.pieces.forEach(q => { if (p.op.link(q)) q.to = p.to; }); }

/* ---------- words ---------- */
const textOf = p => TEXT[id]?.[p.kind] || (id === 'navy' && TEXT[p.sys]?.[p.kind]) || (W.def.many && TEXT[p.sys]?.[p.kind]) || (id === 'ship' && p.sys === 'air' && p.kind === 'engine' && TEXT.all.turbine) || TEXT.all[p.kind] || W.def.systems[p.sys].text;
const words = p => id === 'ship' && p.sys === 'air' && p.kind === 'engine' ? 'One of two jet engines that turn the rotors. Open the helicopter to get to it.' : textOf(p);
const bars = (rows, unit = '') => { const m = Math.max(...rows.map(r => r[1])); return `<div class="rows">${rows.map(([n, v, me]) => `<div class="row${me ? ' me' : ''}"><span>${esc(n)}</span><i style="width:${v / m * 100}%"></i><b>${v.toLocaleString('en-US')}${unit}</b></div>`).join('')}</div>`; };
function compare(k) {
  const c = CLASSES[k], w = CLASSES.woody; if (k === 'woody') return '';
  const one = (t, a, b, u) => `<div><h3>${t}</h3>${bars([[k === 'volendam' ? 'Cruise ship' : 'This ship', a], ['Woody', b, 1]], u)}</div>`;
  return `<div class="cmp">${one('Length, feet', Math.round(c.m * 3.281), Math.round(w.m * 3.281), '')}${one('Speed, knots', c.kn, w.kn, '')}${one('Crew', c.crew, w.crew, '')}</div>${c.crewNote ? `<p class="from">Crew shown is ${esc(c.crewNote)}.</p>` : ''}`;
}
const btn = (act, label, cls = '') => `<button data-act="${act}"${cls ? ` class="${cls}"` : ''}>${esc(label)}</button>`;
// News about each asset, kept in updates.json so that it can change without touching the code.
let NEWS = { roles: {}, entries: [] };
const newsFor = k => k === 'cuba' ? NEWS.entries : NEWS.entries.filter(e => e.assets.includes(k));
const clockET = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const stamp = t => clockET.format(new Date(t)).replace(/ AM$/, ' a.m.').replace(/ PM$/, ' p.m.') + ' ET';
const nameOf = k => k === 'ship' ? 'Woody' : WORLDS[k].title;
function news(k) {
  const l = newsFor(k); if (!l.length) return '';
  return `<section class="news"><h3>${k === 'cuba' ? 'Updates' : esc(NEWS.event) + ' updates'}</h3>${NEWS.roles[k] ? `<p class="role">${esc(NEWS.roles[k])}</p>` : ''}<ol>${l.map(e => `<li><time datetime="${esc(e.at)}">${esc(e.when || stamp(e.at))}</time><p>${esc(e.text)}</p><p class="from">${e.sources.map(([n, u]) => `<a href="${esc(u)}">${esc(n)}</a>`).join(', ')}</p>${k === 'cuba' ? `<div class="acts">${e.assets.filter(a => WORLDS[a]).map(a => btn('enter:' + a, nameOf(a))).join('')}</div>` : ''}</li>`).join('')}</ol>${k === 'cuba' ? `<p class="from">Last checked ${esc(stamp(NEWS.checked))}. From published reports only.</p>` : `<div class="acts">${btn('enter:cuba', 'All updates and aircraft')}</div>`}</section>`;
}
function info() {
  const d = W.def; let h;
  if (quiz) {
    const [q, o, a, why] = QUIZ[quiz.i] || [];
    h = q ? `<h2>${esc(q)}</h2><div class="opts">${o.map((t, i) => `<button data-act="ans:${i}"${quiz.pick != null ? ` disabled class="${i === a ? 'right' : i === quiz.pick ? 'wrong' : ''}"` : ''}>${esc(t)}</button>`).join('')}</div>${quiz.pick != null ? `<p>${quiz.pick === a ? 'Right. ' : 'Not quite. '}${esc(why)}</p><div class="acts">${btn('nextq', quiz.i + 1 < QUIZ.length ? 'Next question' : 'See result', 'go')}</div>` : `<p class="from">Question ${quiz.i + 1} of ${QUIZ.length}</p>`}`
      : `<h2>You got ${quiz.n} of ${QUIZ.length}</h2><p>Woody is a floating base: helicopters on top, boats underneath, civilians running the ship and sailors running the mission. Other ships do the fighting.</p><div class="acts">${btn('endquiz', 'Explore on your own', 'go')}${btn('tour', 'Take the tour again')}</div>`;
  } else if (tour >= 0) {
    const s = TOUR[tour];
    h = `<h2>${esc(s.h)}</h2><p>${esc(s.p)}</p><div class="acts">${tour ? btn('back', 'Back') : ''}${btn('next', tour + 1 < TOUR.length ? 'Next' : 'Check what you learned', 'go')}${btn('endtour', 'Leave tour')}</div><p class="from">Stop ${tour + 1} of ${TOUR.length}. You can turn the model and click parts at any stop.</p>`;
  } else if (sel) {
    const e = sel.enter, seen = id === 'ship' && sel.sys !== 'crew' ? SEEN.has(sel.kind) && !['tailrotor', 'stabilator'].includes(sel.kind) ? 'You can see this in the photograph.' : PUBLISHED.has(sel.kind) ? 'Published sources say the ship or its class has this. Its exact position here is an estimate.' : 'Typical of a ship like this. Its shape and position here are illustrative.' : '';
    h = `<h2>${esc(sel.name)}</h2><p>${esc(words(sel))}</p><div class="acts">${e ? btn('enter:' + e, 'Open ' + (e === 'ship' ? 'Woody' : WORLDS[e].title), 'go') : ''}${btn('op', sel.to ? sel.op.off : sel.op.on, e ? '' : 'go')}${btn('only', only ? 'Show everything' : 'Show only this')}${btn('zoom', 'Zoom to it')}${btn('sys:' + sel.sys, W.def.systems[sel.sys].name)}</div>`;
    if (id === 'navy') h += `<p>${esc(CLASSES[sel.sys].vs)}</p>${compare(sel.sys)}`;
    if (seen) h += `<p class="from">${seen}</p>`;
  } else if (sys) {
    const s = d.systems[sys], list = W.sys[sys].list, e = list[0].enter, ops = list.filter(p => !p.op.generic);
    h = `<h2>${esc(s.name)}</h2>${id === 'navy' ? `<p class="from">${esc(CLASSES[sys].cls)}</p>` : ''}<p>${esc(s.text)}</p><div class="acts">${W.def.many && e ? btn('enter:' + e, 'Open ' + (e === 'ship' ? 'Woody' : WORLDS[e].title), 'go') : ''}${ops.length ? btn('runsys', ops.some(p => p.to) ? 'Stop' : 'Run it all') : ''}${btn('only', only ? 'Show everything' : 'Show only this')}${btn('zoom', 'Zoom to it')}${id === 'ship' && sys === 'air' ? btn('enter:blackhawk', 'Open Black Hawk', 'go') + btn('enter:aircraft', 'What else can land here?') + btn('enter:airwing', 'All Navy aircraft') : ''}${btn('clear', 'Back to overview')}</div>`;
    if (d.many && e) h += news(e);
    if (id === 'navy') h += (CLASSES[sys].vs ? `<p>${esc(CLASSES[sys].vs)}</p>` : '') + compare(sys);
  } else {
    h = `<h2>${id === 'ship' ? 'A floating base' : esc(d.title)}</h2><p>${esc(d.text)}</p>${news(id)}`;
    if (d.cls) h += `<p>${esc(CLASSES[d.cls].vs)}</p>${compare(d.cls)}${W.sys.air ? `<div class="acts">${btn('enter:airwing', 'All Navy aircraft')}</div>` : ''}<p class="from">Length, width and main equipment follow published figures. The layout inside is illustrative.</p>`; if (d.many && d.note) h += `<p>${esc(d.note)}</p>`;
    if (id === 'navy') h += `<div class="acts">${btn('enter:airwing', 'See the aircraft too', 'go')}${btn('enter:cuba', 'Cuba strike updates')}</div><h3>The whole fleet: 291 ships in May 2026</h3>${bars(FLEET)}<p class="from">Source: Congressional Budget Office. The total moves by a few ships as some join and others retire.</p>`;
    if (d.facts) h += `<dl>${d.facts.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
    if (id === 'ship') h = h.replace('</p>', `</p><div class="acts">${btn('tour', 'Start the guided tour', 'go')}${btn('enter:aircraft', 'What can land here?')}${btn('up', 'Compare with other ships')}${btn('enter:airwing', 'All Navy aircraft')}</div>`) + `<p>${esc(d.note)}</p><details><summary>How accurate is this?</summary><p>The outline follows the news photograph and published dimensions. Engine rooms, tanks, people and small fittings are illustrative, drawn to show how a ship like this works. It is not a plan of the real ship.</p><p>${SOURCES.map(([n, u]) => `<a href="${u}">${esc(n)}</a>`).join(', ')}</p></details>`;
    else h += `<p class="from">Click any part to see what it does. ${W.pieces.some(p => p.enter) ? 'Click it again to open it, if it opens.' : ''}</p>`;
  }
  $('info').innerHTML = h;
}
function tree() {
  const q = $('find').value.trim().toLowerCase(), S = W.def.systems; let h = '';
  for (const k of Object.keys(S)) {
    const list = W.sys[k]?.list; if (!list) continue; const hit = q ? list.filter(p => p.name.toLowerCase().includes(q)) : (sel?.sys || sys) === k ? list : [];
    if (q && !hit.length && !S[k].name.toLowerCase().includes(q)) continue;
    h += `<button data-act="sys:${k}" class="${!sel && sys === k ? 'on' : ''}"><span>${esc(S[k].name)}</span><span class="n">${list.length}</span></button>` + hit.map(p => `<button data-act="part:${p.id}" class="part${p === sel ? ' on' : ''}">${esc(p.name)}</button>`).join('');
  }
  $('tree').innerHTML = h || '<p>No part by that name here.</p>';
}
const VIEWS = { ship: [['As photographed', [.5, .075, -.86]], ['Front', [1, .16, -.12]], ['Back', [-1, .22, -.25]], ['Above', [0, 1, -.04]]] };
function draw() {
  const d = W.def;
  $('title').textContent = d.title; $('sub').textContent = d.sub;
  $('crumbs').innerHTML = path.length > 1 || d.up ? `<button data-act="up">Up one level</button>` + path.map((k, i) => i < path.length - 1 ? `<button data-act="crumb:${i}">${esc(k === 'ship' ? 'Woody Williams' : WORLDS[k].title)}</button><span class="sep">/</span>` : `<b>${esc(k === 'ship' ? 'Woody Williams' : d.title)}</b>`).join('') : '';
  const vs = VIEWS[id] || [['Start', d.view], ['Front', [1, .2, -.1]], ['Side', [0, .12, -1]], ['Above', [0, 1, -.04]]];
  $('views').innerHTML = vs.map(([n, v]) => `<button data-act="view:${v}">${n}</button>`).join('');
  info(); tree(); label();
}
let tags = [];
function label() {
  const L = $('labels'); L.textContent = ''; tags = []; if (!names) return;
  for (const [k, s] of Object.entries(W.sys)) { const e = document.createElement('span'); e.textContent = W.def.systems[k].name; if (id !== 'cuba' && W.def.many && newsFor(s.list[0].enter).length) e.className = 'live'; L.append(e); tags.push({ e, k, s }); }
}
function placeLabels() {
  const w = stage.clientWidth, h = stage.clientHeight, used = [];
  for (const t of tags) {
    const c = v1.set(0, 0, 0); let n = 0, topY = -1e9; for (const p of t.s.list) if (p.vis) { v2.setFromMatrixPosition(p.mesh.matrixWorld).add(p.mid).sub(p.home); c.add(v2); topY = Math.max(topY, v2.y); n++; }
    if (!n) { t.e.hidden = true; continue; } c.multiplyScalar(1 / n); if (explode < .56) c.y = topY; c.project(camera);
    t.w ||= t.e.offsetWidth; let x = clamp((c.x + 1) / 2 * w - t.w / 2, 4, w - t.w - 4), y = (1 - c.y) / 2 * h - 24; const off = c.z > 1 || y < 0 || y > h || Math.abs(c.x) > 1.1;
    for (let i = 0; i < 12 && used.some(u => Math.abs(u.y - y) < 23 && x < u.x + u.w + 4 && u.x < x + t.w + 4); i++) y -= 24;
    if (!off) used.push({ x, y, w: t.w }); t.e.hidden = off || y < 0; t.e.style.transform = `translate(${x | 0}px,${y | 0}px)`;
  }
}

/* ---------- actions ---------- */
function pick(p, zoom) { const was = only; sel = p; sys = p ? p.sys : null; if (!p) only = false; paint(); draw(); if (p && zoom) look([p], null, W.size * .02); if (was && !only) home(); if (innerWidth > 820) $('tree').querySelector('.on')?.scrollIntoView({ block: 'nearest' }); else if (p && !zoom) $('info').scrollIntoView({ block: 'nearest' }); }
function stop(i) {
  tour = i; quiz = null; const s = TOUR[i]; if (id !== s.w) enter(s.w, chain(s.w));
  W.pieces.forEach(p => p.to = 0); if (s.w === 'ship') { only = false; } sel = null; sys = s.sys || null; xray = !!s.xray; only = false; names = s.w !== 'ship'; setExplode((s.e || 0) / 100);
  for (const k of s.run || []) W.pieces.filter(p => p.kind === k).forEach(p => p.to = 1);
  paint(); draw(); $('info').scrollTop = 0;
  if (s.near) { const l = W.pieces.filter(p => p.kind === s.near[0] && (s.near[2] == null || p === W.pieces.filter(q => q.kind === s.near[0])[s.near[2]])); const b = new THREE.Box3(); l.forEach(p => b.union(p.box)); const c = b.getCenter(new THREE.Vector3()), r = s.near[1] / 2; go(fit(new THREE.Box3(c.clone().subScalar(r * .8), c.clone().addScalar(r * .8)).union(b), dirOf(s.view), 1.05)); }
  else home(1.1, dirOf(s.view));
}
function endTour() { if (tour >= 0 || quiz) { tour = -1; quiz = null; W.pieces.forEach(p => p.to = 0); xray = false; } }
function act(a) {
  const i = a.indexOf(':'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
  if (k === 'enter') { endTour(); enter(v); } else if (k === 'up') up(); else if (k === 'crumb') { endTour(); const t = path.slice(0, +v + 1); enter(t.at(-1), t); }
  else if (k === 'part') { tour = -1; quiz = null; pick(W.pieces[+v], true); } else if (k === 'sys') { tour = -1; quiz = null; sel = null; sys = v; only = false; paint(); draw(); look(W.sys[v].list, null, W.size * .05); }
  else if (k === 'clear') { sel = sys = null; only = false; paint(); draw(); home(); } else if (k === 'view') { home(1, dirOf(v.split(',').map(Number))); }
  else if (k === 'op') { run(sel); info(); paint(); } else if (k === 'runsys') { const l = W.sys[sys].list.filter(p => !p.op.generic), on = !l.some(p => p.to); l.forEach(p => p.to = +on); info(); paint(); }
  else if (k === 'only') { only = !only; paint(); draw(); if (only) look(sel ? [sel] : W.sys[sys].list); else home(); } else if (k === 'zoom') look(sel ? [sel] : W.sys[sys].list, null, W.size * .012);
  else if (k === 'tour') stop(0); else if (k === 'next') { if (tour + 1 < TOUR.length) stop(tour + 1); else { tour = -1; quiz = { i: 0, n: 0, pick: null }; info(); } } else if (k === 'back') stop(tour - 1);
  else if (k === 'endtour' || k === 'endquiz') { endTour(); if (k === 'endquiz' && id !== 'ship') enter('ship', chain('ship')); else { sys = null; setExplode(0); paint(); draw(); home(); } }
  else if (k === 'ans') { if (quiz.pick == null) { quiz.pick = +v; if (+v === QUIZ[quiz.i][2]) quiz.n++; info(); } } else if (k === 'nextq') { quiz = { i: quiz.i + 1, n: quiz.n, pick: null }; info(); }
}
// Large levels take a moment to build the first time, so say so before starting.
function soon(key, fn) { if (cache[key] || !WORLDS[key]) return fn(); $('busy').textContent = `Building ${WORLDS[key].title}…`; $('busy').hidden = false; requestAnimationFrame(() => setTimeout(() => { try { fn(); } finally { $('busy').hidden = true; } }, 20)); }
const target = a => a.startsWith('enter:') ? a.slice(6) : a === 'up' ? path.at(-2) || W.def.up : a === 'next' ? TOUR[tour + 1]?.w : a === 'back' ? TOUR[tour - 1]?.w : a.startsWith('crumb:') ? path[+a.slice(6)] : null;
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) soon(target(b.dataset.act), () => act(b.dataset.act)); });
$('find').addEventListener('input', tree);
let before = 0;
$('explode').addEventListener('input', e => { const v = e.target.value / 100; if (!before && v) W.pieces.forEach(p => { if (!p.op.spin) p.to = 0; }); before = v; setExplode(v); home(0, v <= .5 ? here() : dirOf(W.def.view).lerp(dirOf([.02, .8, -.6]), smooth((v - .5) * 2)).normalize()); });
$('xray').onclick = () => { xray = !xray; paint(); };
$('names').onclick = () => { names = !names; paint(); label(); };
$('runall').onclick = () => { const l = W.pieces.filter(p => !p.op.generic), on = !W.pieces.some(p => p.to && !p.op.generic); if (on && explode) { setExplode(0); home(); } l.forEach(p => p.to = +on); if (!on) W.pieces.forEach(p => p.to = 0); info(); paint(); };
$('reset').onclick = () => { endTour(); sel = sys = null; only = xray = false; before = 0; W.pieces.forEach(p => p.to = 0); setExplode(0); paint(); draw(); home(); };
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (e.target.id === 'find' && e.target.value) return; if (sel || (sys && tour < 0)) { sel = sys = null; only = false; paint(); draw(); } else up(); });
addEventListener('hashchange', () => { const k = location.hash.slice(1); if (WORLDS[k] && k !== id) { endTour(); enter(k, chain(k)); } });

/* ---------- pointer ---------- */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null, hover = null, moved = null;
function under(e) {
  const r = canvas.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(mouse, camera);
  ray.far = camera.far; const hit = ray.intersectObjects(W.pieces.filter(p => p.vis && p.mesh.material !== ghost).map(p => p.mesh), false)[0]; return hit ? hit.object.userData.p : null;
}
canvas.addEventListener('pointerdown', e => { fly = null; down = { x: e.clientX, y: e.clientY, n: (down?.live ? down.n : 0) + 1, live: 1 }; });
canvas.addEventListener('wheel', () => fly = null, { passive: true });
canvas.addEventListener('pointercancel', () => down = null);
canvas.addEventListener('pointerup', e => {
  const d = down; down = null; if (!d || d.n > 1 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
  const p = under(e); if (tour >= 0 || quiz) { if (!p) return; tour = -1; quiz = null; }
  if (p && p.enter && sel && (p === sel || ((W.def.many) && p.sys === sel.sys))) return soon(p.enter, () => enter(p.enter));
  pick(p);
});
canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) moved = e; else { $('tip').hidden = true; moved = null; } });
canvas.addEventListener('pointerleave', () => { moved = null; hover = null; $('tip').hidden = true; });
function hint() {
  if (!moved) return; const e = moved; moved = null; hover = under(e); const t = $('tip'); t.hidden = !hover; canvas.style.cursor = hover ? 'pointer' : ''; if (!hover) return;
  t.textContent = (W.def.many ? W.def.systems[hover.sys].name + ': ' : '') + hover.name + (hover.enter && sel === hover ? '. Click again to open' : '');
  const r = stage.getBoundingClientRect(); t.style.transform = `translate(${clamp(e.clientX - r.left + 14, 0, r.width - t.offsetWidth - 6)}px,${clamp(e.clientY - r.top + 16, 0, r.height - 34)}px)`;
}

/* ---------- frame ---------- */
function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); const a = camera.aspect; camera.aspect = w / h; camera.updateProjectionMatrix(); if (W && Math.abs(a - camera.aspect) > .02) home(0, here()); }
const ro = new ResizeObserver(resize); ro.observe(stage);
const E = new THREE.Vector3(), PE = new THREE.Vector3(); let shape = '';
function tick(dt) {
  clock += dt; seaU.t.value = calm ? 4 : clock; let moving = false;
  for (const p of W.pieces) {
    const step = dt / p.op.dur; if (p.k !== p.to) p.k = calm && !p.op.spin ? p.to : p.k < p.to ? Math.min(p.to, p.k + step) : Math.max(p.to, p.k - step);
    spread(p, explode, E); if (p.parent) E.sub(spread(p.parent, explode, PE)); const m = p.mesh; 
    if (p.k > 0 || p.live) {
      moving = true; const d = p.d; d.p.set(0, 0, 0); d.r.set(0, 0, 0); d.s.set(1, 1, 1); p.live = p.k > 0;
      if (p.op.spin) { p.a = p.k ? p.a + p.op.spin[1] * p.k * dt * (calm ? .15 : 1) : 0; d.r[p.op.spin[0]] = p.a; } else p.op.pose(p.k, calm ? 1 : clock, d);
      m.rotation.copy(d.r); m.scale.copy(d.s); E.add(d.p);
    }
    m.position.copy(E);
  }
  const s = id + explode + only + xray + (sel?.id ?? '') + sys; if (moving || s !== shape) renderer.shadowMap.needsUpdate = true; shape = s;
  if (fly) { fly.t += dt / fly.dur; const k = smooth(fly.t); camera.position.lerpVectors(fly.a, fly.b, k); controls.target.lerpVectors(fly.c, fly.d, k); if (fly.t >= 1) fly = null; }
  controls.update(); if (sea.visible && camera.position.y < W.size * .004) camera.position.y = W.size * .004;
}
let last = 0;
function frame(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; tick(dt); hint(); renderer.render(scene, camera); if (names) placeLabels(); }
renderer.shadowMap.autoUpdate = false; resize();

function start(s = {}) {
  const k = WORLDS[location.hash.slice(1)] ? location.hash.slice(1) : 'ship'; trail0 = true;
  enter(WORLDS[s.id] ? s.id : k, s.path?.every(x => WORLDS[x]) ? s.path : chain(k)); trail0 = false;
  if (s.tour >= 0 && TOUR[s.tour]) stop(s.tour); else if (s.explode) { setExplode(s.explode); home(0); }
  renderer.setAnimationLoop(frame);
}
start({});
fetch('updates.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(n => { NEWS = n; NEWS.entries.sort((a, b) => new Date(b.at) - new Date(a.at)); info(); label(); }).catch(e => console.warn('No updates loaded', e));
window.explorer = { get state() { return { id, path, sel: sel?.name, sys, explode, tour, quiz, pieces: W.pieces.length, running: W.pieces.filter(p => p.to).length }; }, W: () => W, act, pick, look(mid, dir, r) { fly = null; controls.target.copy(mid); camera.position.copy(mid).addScaledVector(dir, r); controls.update(); }, camera, WORLDS, TEXT, step: tick };
