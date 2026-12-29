// Air Force aircraft reported in the December 2026 Cuba operation. Same rules as vehicles.js: nose is +x, ground is y = 0, metres.
import * as THREE from 'three';
import { C, spin, pose, smooth, person, SIDE, shell, bevel } from './ship.js';
import { blade, wheel, mirror, seat } from './vehicles.js';
import { jumpjet } from './aircraft.js';

const GRAY = '#7d8890', DARK = '#59636b', PALE = '#a9b3b9', SUIT = '#5c6650', HELM = '#d8d8cf', SCREEN = '#4fb0a0', BOMB = '#8b949a';
const each = (n, f) => { for (let i = 0; i < n; i++) f(i); };
const plate = (b, pts, t, c, s = 1) => b.geo(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, s * z))), bevel(t)).rotateX(Math.PI / 2), c);
const crew = (P, name, x, y, z, kind = 'pilot') => P('people', kind, name, [x, y, z], b => person(b, SUIT, SUIT, HELM, 0, 0, 0, true));
const shake = () => pose('Run engine', 'Stop engine', 1.5, (k, t, d) => d.p.y = k * .015 * Math.sin(t * 40));
const pitch = () => pose('Pitch', 'Level', 1, (k, t, d) => d.r.z = k * .25 * Math.sin(t * 1.5));
// A piece cut from a body and placed so that it turns about its own middle.
const cut = (P, kind, name, S, x0, x1, y, c, extra) => P('body', kind, name, [(x0 + x1) / 2, y, 0], b => { b.geo(S(x0, x1).translate(-(x0 + x1) / 2, -y, 0), c); extra?.(b, (x0 + x1) / 2); }, { shell: true });
// Half a wing from root to tip: span, chords, thickness, how far the tip sits back and up.
const half = (b, s, span, c0, c1, t, back, rise, c) => { const st = []; each(9, i => { const u = i / 8, w = (c0 + (c1 - c0) * u) / 2; st.push([u * span, u * rise, w, t / 2 * (w * 2 / c0) + .02, 2.2]); });
  const g = shell(st)(), p = g.attributes.position; g.rotateY(-s * Math.PI / 2); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - back * Math.abs(p.getZ(i)) / span); g.computeVertexNormals(); b.geo(g, c); };
const gear = (P, kind, name, x, z, r, h, n = 1) => P('gear', kind, name, [x, r, z], b => { each(n, i => mirror(s => wheel(b, r, r * .55, (i - (n - 1) / 2) * r * 2.3, 0, s * r * .65))); if (n > 1) b.box(r * 2.3 * (n - 1), r * .3, r * .3, 0, 0, 0, C.steel); b.tube([0, 0, 0], [0, h, 0], r * .25, C.white); }, { op: pose('Compress strut', 'Release strut', 1, (k, t, d) => d.p.y = k * r * .3 * Math.abs(Math.sin(t * 2))) });
const missile = (b, y = 0, z = 0, l = 3.2) => { b.cyl(.09, .09, l, 0, y, z, C.white, 'x', 14).cyl(.01, .09, .4, l / 2 + .2, y, z, C.steel, 'x', 14); each(4, i => b.geo(new THREE.BoxGeometry(.3, .24, .02).translate(-l / 2 + .2, .16, 0).rotateX(i * 1.571).translate(0, y, z), DARK)); };
// A small glide bomb with its wings folded along the back, about 1.8 m long.
const smallBomb = b => { b.geo(shell([[.9, 0, .02, .02, 2], [.55, 0, .095, .095, 2], [-.75, 0, .095, .095, 2], [-.9, 0, .06, .06, 2]])(), BOMB).box(1.1, .035, .12, -.05, .11, 0, DARK); each(4, i => b.geo(new THREE.BoxGeometry(.18, .16, .015).translate(-.78, .13, 0).rotateX(i * 1.571 + .785), DARK)); };

/* ---------- fighters and attack ---------- */
export function f35a(P) {
  // The jump-jet model without its hover gear. The A model has a second fuel or weapons space there instead.
  jumpjet((g, k, n, p, draw, o) => ['liftfan', 'liftdoor', 'fandrive', 'rollpost', 'nozzle'].includes(k) ? null : P(g, k, n, p, draw, o));
  P('power', 'nozzle', 'Exhaust nozzle', [-5.6, 1.95, 0], b => b.cyl(.6, .58, .7, .1, 0, 0, C.steel, 'x', 28).cyl(.58, .44, .9, -.7, 0, 0, C.dark, 'x', 15), { op: pose('Narrow nozzle', 'Open nozzle', 1.5, (k, t, d) => d.s.set(1, 1 - smooth(k) * .2, 1 - smooth(k) * .2)) });
  P('power', 'fueltank', 'Forward fuel cell', [2.5, 2.1, 0], b => b.box(1.7, .8, 1.3, 0, 0, 0, C.fuel));
  P('mission', 'airgun', '25 mm gun', [2.2, 2.62, -.75], b => { each(4, i => b.cyl(.03, .03, 2, .4, Math.cos(i * 1.571) * .06, Math.sin(i * 1.571) * .06, C.black, 'x', 8)); b.cyl(.14, .14, .7, -.7, 0, 0, C.dark, 'x', 16); });
  mirror(s => each(4, i => P('mission', 'sdb', `Small Diameter Bomb ${(s > 0 ? 4 : 0) + i + 1}`, [i < 2 ? 1.15 : -.85, 1.5, s * (.3 + (i % 2) * .24 + .1)], smallBomb, { op: pose('Release bomb', 'Reload bomb', 1.8, (k, t, d) => { d.p.y = -smooth(k) * 1.2; }) })));
}
export function f15e(P) {
  const S = shell([[9.7, 2.35, .03, .03, 2], [9, 2.38, .34, .34, 2], [7.4, 2.5, .62, .68, 2.2], [5, 2.65, .72, .86, 2.4], [2.6, 2.6, .85, .85, 3], [-1, 2.45, 1.3, .72, 3.6], [-6.4, 2.4, 1.25, .6, 3.4], [-7.6, 2.4, .5, .25, 2.4]]);
  cut(P, 'nose', 'Radar nose', S, 7.4, 9.7, 2.4, '#4b535a'); cut(P, 'skin', 'Forward fuselage', S, 2.6, 7.4, 2.5, DARK); cut(P, 'skin', 'Center fuselage', S, -2.6, 2.6, 2.45, DARK); cut(P, 'skin', 'Rear fuselage', S, -7.6, -2.6, 2.4, DARK);
  P('cockpit', 'canopy', 'Two-seat canopy', [5.2, 3.3, 0], b => b.sph(.6, 0, 0, 0, C.glass, 3, 1, .85, 28).torus(.52, .03, .1, .02, 0, DARK, 'x'), { op: pose('Open canopy', 'Close canopy', 2, (k, t, d) => { d.r.z = smooth(k) * .5; d.p.y = smooth(k) * .8; }) });
  [[5.9, 'Pilot', 'pilot'], [4.3, 'Weapons officer', 'wso']].forEach(([x, n, k]) => { P('cockpit', 'pseat', `Ejection seat, ${n.toLowerCase()}`, [x, 2.1, 0], b => seat(b, 0, 0, 0, C.black)); crew(P, n, x, 2.15, 0, k); });
  mirror(s => {
    P('body', 'wing', `Wing, ${SIDE(s)}`, [-1.2, 2.85, s * 1.2], b => plate(b, [[3.8, 0], [-.6, 4.6], [-1.5, 5.3], [-2.8, 5.3], [-2.9, 0]], .22, DARK, s));
    P('body', 'fin', `Tail fin, ${SIDE(s)}`, [-6.6, 2.7, s * 1.45], b => b.side([[1.8, 0], [-.7, 2.9], [-1.9, 2.9], [-2.1, 0]], -.07, .07, DARK).cyl(.07, .07, .8, -1.2, 2.95, 0, C.dark, 'x', 12));
    P('body', 'stabilator', `Tailplane, ${SIDE(s)}`, [-7.6, 2.3, s * 1.5], b => plate(b, [[1.5, 0], [-.7, 2.8], [-2, 2.8], [-1.7, 0]], .14, DARK, s), { op: pitch() });
    P('power', 'duct', `Air intake, ${SIDE(s)}`, [2.8, 2.35, s * 1.2], b => b.side([[1.4, .75], [.6, -.8], [-2.4, -.8], [-2.4, .75]], -.42, .42, DARK).box(.06, 1.2, .7, .95, 0, 0, C.black, [0, 0, .48]));
    P('power', 'conformal', `Fitted fuel tank, ${SIDE(s)}`, [-.7, 2.15, s * 1.55], b => b.geo(shell([[4.2, 0, .05, .1, 2], [3, 0, .34, .48, 2.6], [-3, 0, .34, .48, 2.6], [-4.3, 0, .06, .12, 2]])(), '#646e76'));
    P('power', 'jet', `Jet engine, ${SIDE(s)}`, [-4.6, 2.4, s * .66], b => { b.cyl(.52, .55, 4.6, 0, 0, 0, C.steel, 'x', 26); blade(b, 14, .1, .5, .12, C.dark, 'x', .5); }, { op: shake() });
    P('power', 'nozzle', `Exhaust nozzle, ${SIDE(s)}`, [-7.6, 2.4, s * .66], b => b.cyl(.58, .42, 1.3, -.2, 0, 0, C.dark, 'x', 18), { op: pose('Narrow nozzle', 'Open nozzle', 1.5, (k, t, d) => d.s.set(1, 1 - smooth(k) * .22, 1 - smooth(k) * .22)) });
    P('mission', 'missile', `Air-to-air missiles, ${SIDE(s)}`, [-.6, 2.2, s * 3.6], b => { b.box(2, .5, .12, 0, .32, 0, DARK); mirror(q => missile(b, .1, q * .32, 3)); }); gear(P, 'maingear', `Main gear, ${SIDE(s)}`, -1.8, s * 1.4, .45, 1.6);
  });
  P('mission', 'pod', 'Targeting pod', [2.4, 1.35, .7], b => b.cyl(.2, .2, 1.8, 0, 0, 0, PALE, 'x', 18).sph(.2, .95, 0, 0, C.glass).box(.7, .3, .1, 0, .3, 0, DARK)); gear(P, 'nosegear', 'Nose gear', 4.9, 0, .3, 1.5);
}
export function a10(P) {
  const S = shell([[7.6, 2.15, .1, .14, 2], [7, 2.2, .46, .5, 2.2], [5.4, 2.4, .62, .78, 2.6], [2, 2.4, .66, .78, 3], [-2, 2.45, .62, .7, 3], [-6, 2.7, .42, .46, 2.6], [-8.2, 2.85, .12, .16, 2]]);
  cut(P, 'nose', 'Nose', S, 6.2, 7.6, 2.2, GRAY); cut(P, 'skin', 'Fuselage', S, -3, 6.2, 2.4, GRAY); cut(P, 'tailboom', 'Tail', S, -8.2, -3, 2.7, GRAY);
  P('mission', 'biggun', '30 mm gun', [5.4, 1.75, -.12], b => { each(7, i => b.cyl(.035, .035, 4.6, .9, Math.cos(i * .898) * .13, Math.sin(i * .898) * .13, C.black, 'x', 8)); b.torus(.14, .035, 3, 0, 0, C.steel, 'x').torus(.14, .035, 1.4, 0, 0, C.steel, 'x').cyl(.2, .24, 1, -1.7, 0, 0, C.dark, 'x', 20); }, { op: spin('x', 20, 'Spin barrels', 'Stop barrels') });
  P('mission', 'ammo', 'Ammunition drum', [2.5, 2.25, 0], b => { b.cyl(.44, .44, 1.8, 0, 0, 0, C.bronze, 'x', 26); each(3, i => b.torus(.45, .025, -.7 + i * .7, 0, 0, C.dark, 'x')); });
  P('cockpit', 'armortub', 'Titanium armor tub', [4.7, 1.95, 0], b => b.box(1.9, .1, 1, 0, -.1, 0, C.steel).box(1.9, .8, .07, 0, .3, .5, C.steel).box(1.9, .8, .07, 0, .3, -.5, C.steel).box(.07, .8, 1, .95, .3, 0, C.steel).box(.07, .8, 1, -.95, .3, 0, C.steel));
  P('cockpit', 'pseat', 'Ejection seat', [4.6, 1.95, 0], b => seat(b, 0, 0, 0, C.black)); crew(P, 'Pilot', 4.6, 2, 0);
  P('cockpit', 'canopy', 'Canopy', [4.7, 3.15, 0], b => b.sph(.58, 0, 0, 0, C.glass, 2.1, 1.05, .82, 26).torus(.5, .03, .6, 0, 0, GRAY, 'x'), { op: pose('Open canopy', 'Close canopy', 2, (k, t, d) => { d.r.z = smooth(k) * .6; d.p.y = smooth(k) * .75; }) });
  P('body', 'wing', 'Center wing', [.4, 1.95, 0], b => b.geo(shell([[-2.9, 0, 1.5, .24, 2.2], [2.9, 0, 1.5, .24, 2.2]])().rotateY(-Math.PI / 2), GRAY));
  P('body', 'stabilator', 'Tailplane', [-7.3, 2.95, 0], b => b.geo(shell([[-2.9, 0, .8, .11, 2.2], [2.9, 0, .8, .11, 2.2]])().rotateY(-Math.PI / 2), GRAY));
  mirror(s => {
    P('body', 'wing', `Outer wing, ${SIDE(s)}`, [.4, 1.95, s * 2.9], b => half(b, s, 5.85, 3, 2, .46, .1, .7, GRAY)); P('body', 'fin', `Tail fin, ${SIDE(s)}`, [-7.4, 2.95, s * 2.95], b => b.side([[1.1, -.7], [.7, 1.6], [-.7, 1.6], [-1.1, -.7]], -.07, .07, GRAY));
    P('power', 'cowl', `Engine housing, ${SIDE(s)}`, [-3.4, 3.75, s * 1.35], b => b.geo(shell([[1.7, 0, .62, .62, 2], [1.2, 0, .74, .74, 2], [-.6, 0, .7, .7, 2], [-1.8, .06, .42, .42, 2]])(), GRAY).box(1.7, .5, .6, 0, -.62, -s * .55, GRAY), { shell: true });
    P('power', 'jet', `Turbofan engine, ${SIDE(s)}`, [-3.4, 3.75, s * 1.35], b => { b.cyl(.36, .3, 2.6, -.2, 0, 0, C.steel, 'x', 24).sph(.16, 1.45, 0, 0, C.dark, 1.6); blade(b, 20, .14, .6, .14, C.dark, 'x', .5); }, { op: shake() });
    P('gear', 'gearpod', `Wheel housing, ${SIDE(s)}`, [1, 1.62, s * 2.75], b => b.geo(shell([[2.1, 0, .06, .06, 2], [1.2, 0, .3, .32, 2.2], [-1, 0, .3, .32, 2.2], [-1.8, 0, .08, .08, 2]])(), GRAY)); gear(P, 'maingear', `Main gear, ${SIDE(s)}`, 1.1, s * 2.75, .46, .9);
    P('mission', 'missile', `Guided missiles, ${SIDE(s)}`, [.6, 1.4, s * 4.3], b => { b.box(1.4, .34, .1, 0, .34, 0, DARK); mirror(q => missile(b, 0, q * .22, 2.2)); }); P('mission', 'rockets', `Rocket pod, ${SIDE(s)}`, [.6, 1.5, s * 5.6], b => { b.cyl(.2, .2, 1.6, 0, 0, 0, SUIT, 'x', 20).box(.8, .5, .08, 0, .35, 0, DARK); each(7, i => b.cyl(.036, .036, .04, .8, i ? Math.sin(i * 1.047) * .12 : 0, i ? Math.cos(i * 1.047) * .12 : 0, C.black, 'x', 10)); });
  });
  P('power', 'fueltank', 'Fuel cells', [-.2, 2.5, 0], b => b.box(2.2, .7, .9, 0, 0, 0, C.fuel)); gear(P, 'nosegear', 'Nose gear', 5, .3, .32, 1.1);
}

/* ---------- airliner-sized ---------- */
// Shared body, wings, tail and engines. o: length ahead and behind, radius, belly height, wing and engines.
function liner(P, o) {
  const { f, a, r, y, c } = o, S = shell([[f, y - r * .35, .06, .06, 2], [f - r * .5, y - r * .28, r * .52, r * .5, 2], [f - r * 1.6, y - r * .08, r * .88, r * .86, 2.1], [f - r * 3, y, r, r * 1.05, 2.1], [-a + r * 7, y, r, r * 1.05, 2.1], [-a + r * 3, y + r * .4, r * .66, r * .66, 2], [-a, y + r * .75, r * .16, r * .2, 2]]);
  const glass = b => { const x0 = f - r * 1.75, x1 = f - r * 1.05; for (const [q, w] of [[38, 62], [66, 88], [92, 114], [118, 142]]) b.geo(S(x0, x1, q, w, .025), C.glass); };
  const cuts = [f, f - r * 3, f * .3, -a * .35, -a + r * 6.6, -a];
  ['Nose and flight deck', 'Forward fuselage', 'Center fuselage', 'Rear fuselage', 'Tail'].forEach((n, i) => cut(P, i ? i === 4 ? 'tailboom' : 'skin' : 'nose', n, S, cuts[i + 1], cuts[i], y, c, (b, mid) => { if (!i) { const g = { geo: (q, k) => b.geo(q.translate(-mid, -y, 0), k) }; glass(g); } }));
  P('body', 'floor', 'Main deck floor', [0, y - r * .25, 0], b => b.box(f + a - r * 10, .14, r * 1.8, (f - a) / 2 + r * 2, 0, 0, C.dark));
  P('body', 'fin', 'Tail fin', [-a + r * 2.4, y + r * .9, 0], b => b.side([[r * 2, 0], [-r * 1.5, o.fin], [-r * 2.7, o.fin], [-r * 2.2, 0]], -.16, .16, c));
  mirror(s => {
    P('body', 'wing', `Wing, ${SIDE(s)}`, [o.wx, y - r * .55, s * r * .7], b => half(b, s, o.span / 2 - r * .7, o.c0, o.c1, o.c0 * .13, o.back, o.span * .045, c)); P('body', 'stabilator', `Tailplane, ${SIDE(s)}`, [-a + r * 1.9, y + r * .55, s * r * .3], b => half(b, s, o.tail / 2, r * 2.1, r * .9, r * .25, r * 2.1, r * .35, c), { op: pitch() });
    P('power', 'fueltank', `Wing fuel, ${SIDE(s)}`, [o.wx - o.back * .16, y - r * .5, s * r * 2], b => b.box(o.c0 * .4, o.c0 * .06, r * 2, 0, 0, 0, C.fuel)); gear(P, 'maingear', `Main gear, ${SIDE(s)}`, o.wx - o.c0 * .3, s * r * 1.45, o.wheel, y - r * .6 - o.wheel, 2);
    o.eng.forEach(([x, z, n]) => { const h = y - r * .55 + o.span * .045 * (z / (o.span / 2)) - o.er * 1.25;
      P('power', 'cowl', `Engine housing, ${SIDE(s)}${n}`, [x, h, s * z], b => b.geo(shell([[o.er * 2, 0, o.er * .88, o.er * .88, 2], [o.er * 1.4, 0, o.er, o.er, 2], [-o.er * .6, 0, o.er * .94, o.er * .94, 2], [-o.er * 2, .05, o.er * .5, o.er * .5, 2]])(), PALE).box(o.er * 2.6, o.er * .9, .22, -o.er * .5, o.er * 1.2, 0, c), { shell: true });
      P('power', 'jet', `Turbofan engine, ${SIDE(s)}${n}`, [x, h, s * z], b => { b.cyl(o.er * .52, o.er * .4, o.er * 3.2, -o.er * .2, 0, 0, C.steel, 'x', 24).sph(o.er * .2, o.er * 1.5, 0, 0, C.dark, 1.5); blade(b, 20, o.er * .2, o.er * .84, o.er * .26, C.dark, 'x', .5); }, { op: shake() }); });
  });
  gear(P, 'nosegear', 'Nose gear', f - r * 3, 0, o.wheel * .85, y - r * .8 - o.wheel); const cx = f - r * 2.1, cy = y - r * .22;
  mirror(s => { P('cockpit', 'pseat', `${s < 0 ? 'Pilot' : 'Co-pilot'}'s seat`, [cx, cy, s * r * .38], b => seat(b, 0, 0, 0, C.black)); crew(P, s < 0 ? 'Pilot' : 'Co-pilot', cx, cy, s * r * .38); });
  P('cockpit', 'panel', 'Instrument panel', [cx + 1, cy + .75, 0], b => { b.box(.2, .5, r * 1.2, 0, 0, 0, C.black); each(4, i => b.box(.02, .3, .3, -.12, 0, (i - 1.5) * r * .28, SCREEN)); });
}
const boom = (P, x, y, l, c) => P('mission', 'boom', 'Refueling boom', [x, y, 0], b => { b.cyl(.2, .16, l * .62, -l * .31, 0, 0, c, 'x', 16).cyl(.09, .09, l * .42, -l * .8, 0, 0, C.white, 'x', 14).cyl(.13, .05, .3, -l * 1.02, 0, 0, C.dark, 'x', 14); mirror(s => b.geo(new THREE.BoxGeometry(.7, .05, 1.5).translate(-l * .5, 0, s * .8).rotateX(-s * .55), c)); }, { op: pose('Lower boom', 'Raise boom', 2.5, (k, t, d) => d.r.z = smooth(k) * .5) });
const cargo = (P, n, x0, dx, y, w) => each(n, i => P('cabin', 'pallet', `Cargo pallet ${i + 1}`, [x0 - i * dx, y, 0], b => b.box(2, .1, w, 0, .05, 0, C.steel).box(1.8, 1.2, w * .9, 0, .75, 0, i % 2 ? '#8d8468' : '#77806f')));
const lines = (P, kind, x, y, l, w, h) => P('mission', kind, 'Fuel tanks under the floor', [x, y, 0], b => each(4, i => b.box(l / 4.4, h, w, (i - 1.5) * l / 4, 0, 0, C.fuel)));

export function kc135(P) {
  liner(P, { f: 19, a: 20.3, r: 1.85, y: 3.9, c: GRAY, span: 39.9, wx: 2.6, c0: 8.6, c1: 2.7, back: 11, fin: 7.2, tail: 12.2, wheel: .6, er: 1.05, eng: [[1.6, 8.3, ', inner'], [-3.2, 14.3, ', outer']] });
  boom(P, -13.4, 2.9, 8.6, GRAY); P('mission', 'boomwindow', 'Boom operator\'s window', [-11.6, 2.25, 0], b => b.box(1.3, .5, 1.1, 0, 0, 0, GRAY).box(.06, .3, .8, -.66, -.02, 0, C.glass)); P('people', 'boomer', 'Boom operator', [-10.6, 2.6, 0], b => person(b, SUIT, SUIT, HELM, 0, 0, 0, true));
  lines(P, 'bodyfuel', 1, 2.75, 15, 2.2, 1); cargo(P, 4, 9, 3.2, 3.6, 2.4);
}
export function kc46(P) {
  liner(P, { f: 24, a: 24.5, r: 2.52, y: 5, c: GRAY, span: 48.1, wx: 3.2, c0: 10.6, c1: 2.8, back: 12, fin: 8.6, tail: 18.6, wheel: .68, er: 1.45, eng: [[4.6, 7.9, '']] });
  boom(P, -14.6, 3.2, 10.4, GRAY); P('mission', 'hosereel', 'Hose for Navy aircraft', [-12.4, 2.75, .7], b => { b.cyl(.5, .5, .7, 0, .5, 0, C.dark, 'z', 22).tube([-.2, .1, 0], [-3.4, -.55, 0], .06, C.black, 8).cyl(.36, .12, .4, -3.6, -.6, 0, C.white, 'x', 18); }, { op: pose('Trail hose', 'Reel in hose', 2.5, (k, t, d) => { d.p.x = -smooth(k) * 3.5; d.p.y = -smooth(k) * .8; }) });
  [-.8, .8].forEach((z, i) => { P('mission', 'boomscreen', `Boom operator station ${i + 1}`, [18.9, 4.6, z], b => b.box(.2, .8, 1, 0, 1, 0, C.black).box(.03, .6, .85, -.12, 1, 0, SCREEN).box(.7, .1, 1, -.35, .62, 0, C.dark)); }); P('people', 'boomer', 'Boom operator', [17.7, 4.5, .8], b => person(b, SUIT, SUIT, HELM, 0, 0, 0, true));
  lines(P, 'bodyfuel', 2, 3.35, 18, 3, 1.3); cargo(P, 6, 13, 3.4, 4.45, 3.4);
}
export function sentry(P) {
  liner(P, { f: 21.5, a: 22.4, r: 1.85, y: 3.95, c: PALE, span: 44.4, wx: 3, c0: 9, c1: 2.8, back: 12, fin: 7.6, tail: 13.9, wheel: .6, er: .85, eng: [[2.4, 8.9, ', inner'], [-2.6, 15.2, ', outer']] });
  P('mission', 'rotodome', 'Radar disc', [-8.6, 9.7, 0], b => b.sph(4.57, 0, 0, 0, C.black, 1, .19, 1, 44).box(9.16, .5, 1.5, 0, 0, 0, C.white), { op: spin('y', .7, 'Turn radar', 'Stop radar') }); mirror(s => P('mission', 'discpylon', `Disc support, ${SIDE(s)}`, [-8.6, 5.4, s * 1.05], b => b.side([[1.4, 0], [.7, 3.6], [-.7, 3.6], [-1.4, 0]], -.12, .12, PALE)));
  each(6, i => { const x = 11 - i * 2.6; P('mission', 'console', `Radar console ${i + 1}`, [x, 3.5, -.95], b => b.box(1.3, 1.35, .6, 0, .67, 0, C.haze).box(1, .6, .04, 0, 1, .32, SCREEN)); P('people', 'radarops', `Mission crew ${i + 1}`, [x, 3.45, .1], b => person(b, SUIT, SUIT, HELM, 0, 0, 0, true)); });
}
export function rescue130(P) {
  const S = shell([[14.6, 2.7, .08, .08, 2], [13.9, 2.75, .9, .8, 2], [12.4, 3.1, 1.6, 1.55, 2.2], [10, 3.2, 2.1, 1.95, 2.6], [-3, 3.2, 2.15, 2, 2.8], [-8, 3.9, 1.6, 1.35, 2.4], [-14, 4.7, .35, .4, 2]]);
  cut(P, 'nose', 'Nose and flight deck', S, 10, 14.6, 3, DARK, (b, m) => { for (const [q, w] of [[30, 58], [62, 88], [92, 118], [122, 150]]) b.geo(S(11.7, 12.9, q, w, .025).translate(-m, -3, 0), C.glass); }); cut(P, 'skin', 'Forward fuselage', S, 3, 10, 3.2, DARK); cut(P, 'skin', 'Center fuselage', S, -4, 3, 3.2, DARK); cut(P, 'tailboom', 'Tail', S, -14, -4, 4, DARK);
  P('body', 'floor', 'Cargo floor', [2.5, 1.55, 0], b => b.box(14, .14, 3, 0, 0, 0, C.dark)); P('body', 'ramp', 'Rear ramp', [-4.6, 1.6, 0], b => b.box(3.6, .16, 2.8, -1.8, .1, 0, DARK), { op: pose('Lower ramp', 'Raise ramp', 2.5, (k, t, d) => d.r.z = smooth(k) * .32) });
  P('body', 'fin', 'Tail fin', [-11.6, 5, 0], b => b.side([[3, 0], [-.2, 6.6], [-2.4, 6.6], [-2.6, 0]], -.15, .15, DARK));
  mirror(s => {
    P('body', 'wing', `Wing, ${SIDE(s)}`, [2, 5.35, s * .4], b => half(b, s, 19.8, 4.9, 2.4, .62, .5, .5, DARK)); P('body', 'stabilator', `Tailplane, ${SIDE(s)}`, [-11.8, 5.05, s * .2], b => half(b, s, 7.8, 3.6, 1.8, .4, .5, .1, DARK), { op: pitch() });
    [[5, ', inner'], [10.2, ', outer']].forEach(([z, n]) => { P('power', 'cowl', `Engine housing, ${SIDE(s)}${n}`, [3.6, 5.25, s * z], b => b.geo(shell([[2.5, 0, .4, .42, 2], [1.6, 0, .54, .62, 2.2], [-1.4, -.05, .52, .56, 2.4], [-3, .1, .15, .2, 2]])(), DARK), { shell: true }); P('power', 'turbine', `Turboprop engine, ${SIDE(s)}${n}`, [4, 5.25, s * z], b => b.cyl(.32, .38, 2.2, 0, 0, 0, C.steel, 'x', 22).cyl(.42, .34, .3, -1, 0, 0, C.bronze, 'x', 22), { enter: 'turboshaft', op: shake() });
      P('rotors', 'turboprop', `Six-blade propeller, ${SIDE(s)}${n}`, [6.35, 5.25, s * z], b => { b.sph(.3, 0, 0, 0, C.dark, 1.7, 1, 1, 16); blade(b, 6, .2, 2.05, .36, '#343b36', 'x', .5); }, { op: spin('x', 18, 'Start propeller', 'Stop propeller') }); });
    P('mission', 'hosereel', `Helicopter refueling pod, ${SIDE(s)}`, [1.6, 4.55, s * 13.4], b => { b.geo(shell([[2, 0, .06, .06, 2], [1.2, 0, .36, .36, 2], [-1.2, 0, .36, .36, 2], [-1.9, 0, .2, .2, 2]])(), DARK).box(1, .7, .14, 0, .5, 0, DARK).tube([-1.8, 0, 0], [-2.8, -.1, 0], .05, C.black).cyl(.34, .1, .4, -3, -.1, 0, C.white, 'x', 18); }); P('gear', 'gearpod', `Wheel housing, ${SIDE(s)}`, [.8, 1.6, s * 2.1], b => b.geo(shell([[3, 0, .1, .2, 2], [2, 0, .5, .75, 2.6], [-2, 0, .5, .75, 2.6], [-3.2, 0, .1, .2, 2]])(), DARK)); gear(P, 'maingear', `Main gear, ${SIDE(s)}`, .8, s * 2, .62, .8, 2);
    P('power', 'fueltank', `Wing fuel, ${SIDE(s)}`, [2, 5.4, s * 7.5], b => b.box(1.8, .28, 3, 0, 0, 0, C.fuel)); P('cockpit', 'pseat', `${s < 0 ? 'Pilot' : 'Co-pilot'}'s seat`, [11.2, 2.7, s * .7], b => seat(b, 0, 0, 0, C.black)); crew(P, s < 0 ? 'Pilot' : 'Co-pilot', 11.2, 2.7, s * .7);
  });
  P('cockpit', 'panel', 'Instrument panel', [12.2, 3.4, 0], b => { b.box(.2, .5, 2.2, 0, 0, 0, C.black); each(4, i => b.box(.02, .3, .4, -.12, 0, (i - 1.5) * .52, SCREEN)); }); P('mission', 'turret', 'Search camera', [13.2, 1.95, 0], b => b.sph(.34, 0, 0, 0, C.dark, 1, 1, 1, 22).cyl(.15, .15, .06, .31, 0, 0, C.glass, 'x', 18), { op: pose('Look around', 'Park camera', 1.5, (k, t, d) => d.r.y = k * Math.sin(t) * 1.4) });
  each(3, i => P('people', 'rescuer', `Rescue specialist ${i + 1}`, [6 - i * 1.4, 1.65, -1.1], b => person(b, SUIT, SUIT, HELM, 0, 0, 0, true))); P('cabin', 'raftkit', 'Rescue boat bundle', [1, 1.7, .3], b => b.box(3, .8, 1.5, 0, .4, 0, C.black).box(3.05, .08, 1.55, 0, .4, 0, C.yellow)); gear(P, 'nosegear', 'Nose gear', 10.6, 0, .48, 1.2);
}
