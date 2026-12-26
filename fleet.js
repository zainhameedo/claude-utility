// Simplified ships for the size comparison. True length and beam; shapes are recognisable, not exact.
import * as THREE from 'three';
import { C, spin, pose, smooth, SIDE, sheet, shell, bevel, fittings, rail } from './ship.js';
const mirror = f => [-1, 1].forEach(s => f(s));
// plan outline in (x, z), from y0 up to y1
const plan = (b, pts, y0, y1, color) => b.geo(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(q => new THREE.Vector2(q[0], -q[1]))), bevel(y1 - y0)).rotateX(-Math.PI / 2).translate(0, y0, 0), color);
function hull(b, L, B, top, draft, o = {}) {
  const H = L / 2, f = o.fine || .3, color = o.color || C.haze, tr = o.transom ?? .8;
  const w = (x, y) => { const u = (x + H) / L, bow = u > 1 - f ? 1 - ((u - 1 + f) / f) ** (o.full || 1.7) : 1, st = u < .2 ? tr + (1 - tr) * Math.sin(u / .2 * 1.571) : 1, fl = y < 0 ? 1 + y / draft * (.25 + .5 * (u > 1 - f ? 1 : 0)) : 1 - (u > 1 - f ? .22 * (1 - y / top) : 0); return Math.max(0, B / 2 * bow * st * fl); };
  const M = 56, pt = (u, y, s) => { const e = 1 - (1 - u) ** 1.35; return [-H + L * e, y, s * w(-H + L * e, y)]; };
  const rise = (p, v) => { const q = Math.max(0, (p[0] / H - .55) / .45); p[1] += (o.sheer || 0) * q * q * v; p[0] += (o.rake || 0) * q * q * v; return p; };
  for (const s of [-1, 1]) { b.geo(sheet(M, 8, (u, v) => pt(u, -draft + (draft + .5) * v, s)), '#7a3a32'); b.geo(sheet(M, 8, (u, v) => rise(pt(u, .5 + (top - .5) * v, s), v)), color); }
  b.geo(sheet(M, 1, (u, v) => rise(pt(u, top, v * 2 - 1), 1)), C.deck); b.geo(sheet(1, 1, (u, v) => pt(0, .5 + (top - .5) * u, v * 2 - 1)), color); b.geo(sheet(1, 1, (u, v) => pt(0, -draft + (draft + .5) * u, v * 2 - 1)), '#7a3a32');
}
const jet = (b, x, y, z, a = 0) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape([[9, 0], [4, .9], [-1, 6.5], [-3.5, 6.5], [-4, 1.6], [-7, 3.4], [-8.5, 3.4], [-8.5, -3.4], [-7, -3.4], [-4, -1.6], [-3.5, -6.5], [-1, -6.5], [4, -.9]].map(q => new THREE.Vector2(...q))), bevel(1.2)).rotateX(-Math.PI / 2).rotateY(a).translate(x, y + .8, z); b.geo(g, '#a9b3b9'); };
const CHOP = shell([[5.3, 1.3, .05, .05, 2], [4.6, 1.5, .85, .75, 2.2], [3.2, 1.8, 1.15, 1.2, 3], [-1.6, 1.9, 1.15, 1.25, 3], [-4, 2.2, .5, .5, 2.4], [-10, 2.6, .25, .3, 2]]);
const helo = (b, x, y, z, c = '#5e6a72') => b.geo(CHOP().translate(x, y, z), c).geo(CHOP(3.4, 4.7, 35, 145, .04).translate(x, y, z), C.glass).box(16, .1, .5, x, y + 4, z, C.dark).box(.5, .1, 16, x, y + 4, z, C.dark);

export const SHIPS = {
  ford(P) {
    P('hull', 'fhull', 'Hull', [0, 0, 0], b => hull(b, 320, 41, 17, 12, { fine: .4, rake: 5 }));
    P('hull', 'sponson', 'Deck supports', [0, 11.5, 0], b => { plan(b, [[128, -14], [128, 14], [66, 30], [-112, 31], [-154, 19], [-154, -18], [-106, -25], [-60, -32], [24, -32], [64, -18]], 2.8, 5.7, C.haze); plan(b, [[108, -14], [108, 14], [58, 25], [-104, 26], [-146, 17], [-146, -16], [-100, -22], [18, -26]], 0, 3.2, C.dark); });
    P('deck', 'fdeck', 'Flight deck', [0, 17, 0], b => plan(b, [[166, -7], [167.5, 1], [166, 9], [140, 15], [110, 20], [70, 38], [-120, 38], [-166, 24], [-166, -22], [-110, -30], [-60, -40], [30, -40], [70, -22]], 0, 2.5, C.deck));
    P('deck', 'runway', 'Angled landing area', [0, 19.6, 0], b => { b.box(230, .1, 26, -48, 0, -9, '#3e454a', [0, .14, 0]); for (const z of [-13, 13]) b.box(230, .12, .7, -48, .05, -9 + z, C.white, [0, .14, 0]); });
    for (let i = 0; i < 4; i++) P('deck', 'catapult', `Electromagnetic catapult ${i + 1}`, [i < 2 ? 105 : 25, 19.75, i < 2 ? (i ? 11 : -5) : -24 - (i - 2) * 9], b => b.box(92, .15, 1, 0, 0, 0, C.white, [0, i < 2 ? .03 : .09, 0]).box(5, 1, 2, -44, .5, 0, C.yellow), { op: pose('Fire catapult', 'Reset', 1.4, (k, t, d) => d.p.x = smooth(k) * 6) });
    P('deck', 'wires', 'Arresting wires', [-118, 19.8, -1], b => { for (let k = 0; k < 3; k++) b.box(.4, .25, 26, k * 11, 0, k * -1.5, C.yellow, [0, .14, 0]); });
    P('tower', 'island', 'Island', [-62, 19.5, 29], b => b.box(24, 13, 9, 0, 6.5, 0, C.light).box(3, 3.4, .4, 8, 17, 3.7, C.dark).box(3, 3.4, .4, 8, 17, -3.7, C.dark).box(.4, 3.4, 3.4, 8.2, 18, 0, C.dark).sph(1.2, -8, 22, 2, C.white).sph(1, 6, 22, -2, C.white).box(16, 8, 7, 0, 17, 0, C.light).box(20, .4, 11, 0, 13.4, 0, C.haze).box(12, 5, 5, -2, 23, 0, C.haze).box(24.4, 1.4, 9.4, 0, 10, 0, C.glass).cyl(.5, 1, 18, 0, 29, 0, C.dark));
    for (let i = 0; i < 3; i++) P('deck', 'elevator', `Aircraft elevator ${i + 1}`, [[45, -5, -110][i], 18.4, i < 2 ? 38 : -34], b => b.box(24, 2.4, 14, 0, 0, 0, '#6c767d'), { op: pose('Lower elevator', 'Raise elevator', 3, (k, t, d) => d.p.y = -smooth(k) * 9) });
    for (let i = 0; i < 9; i++) P('air', 'jets', `Parked jet ${i + 1}`, [[60, 44, 28, 12, -20, -90, -104, -136, -150][i], 19.5, [27, 27, 27, 27, 27, 27, 27, 12, 4][i]], b => jet(b, 0, 0, 0, -1.1));
    P('power', 'reactor', 'Two nuclear reactors', [-10, -5, 0], b => mirror(s => b.cyl(5, 5, 9, s * 16, 0, 0, C.yellow).sph(5, s * 16, 4.5, 0, C.yellow)));
  },
  america(P) {
    P('hull', 'fhull', 'Hull', [0, 0, 0], b => hull(b, 250, 32, 16, 8, { fine: .28 }));
    P('deck', 'fdeck', 'Straight flight deck', [0, 16, 0], b => { plan(b, [[128, -9], [128, 9], [112, 16], [-128, 18], [-128, -18], [112, -16]], 0, 2.2, C.deck); b.box(236, .1, .6, 0, 2.3, -6, C.white); });
    P('tower', 'island', 'Island', [-6, 18.2, 12], b => b.box(48, 10, 7, 0, 5, 0, C.light).box(28, 6, 6, 4, 13, 0, C.light).box(28.3, 1.3, 6.3, 4, 13.5, 0, C.glass).box(8, 8, 5, -14, 13, 0, C.haze).cyl(.5, .9, 14, 6, 22, 0, C.dark));
    for (let i = 0; i < 2; i++) P('deck', 'elevator', `Aircraft elevator ${i + 1}`, [i ? -86 : 10, 17, i ? 21 : -21], b => b.box(15, 2, 13, 0, 0, 0, '#6c767d'), { op: pose('Lower elevator', 'Raise elevator', 3, (k, t, d) => d.p.y = -smooth(k) * 8) });
    for (let i = 0; i < 6; i++) P('air', i < 3 ? 'stovl' : 'jets', i < 3 ? `F-35B jump jet ${i + 1}` : `Helicopter ${i - 2}`, [90 - i * 34, 18.3, i < 3 ? 2 : -6], b => i < 3 ? jet(b, 0, 0, 0, -.5) : helo(b, 0, 0, 0), i < 3 ? { op: pose('Lift straight up', 'Land', 4, (k, t, d) => d.p.y = smooth(k) * 22) } : {});
  },
  sanantonio(P) {
    P('hull', 'fhull', 'Hull', [0, 0, 0], b => hull(b, 204, 32, 13, 7, { fine: .34, transom: .95, sheer: 3, rake: 4 }));
    P('tower', 'house', 'Superstructure', [10, 13, 0], b => { for (const [x0, x1, w, y] of [[-44, 40, 15.4, 0], [-40, 35, 14, 4.3], [-26, 30, 12.6, 8.6]]) { plan(b, [[x1, -w * .5], [x1, w * .5], [x1 - 6, w], [x0 + 3, w], [x0, w * .7], [x0, -w * .7], [x0 + 3, -w], [x1 - 6, -w]], y, y + 4.5, C.light); for (const s of [-1, 1]) fittings(b, x0 + 5, x1 - 8, y, y + 4.3, s * w, s, 9 + y + s); } b.box(.4, 1.5, 12, 30.1, 11.2, 0, C.glass); });
    for (const x of [38, -14]) P('tower', 'emast', `Enclosed mast, ${x > 0 ? 'forward' : 'aft'}`, [x, 26, 0], b => b.cyl(2.2, 5.4, 15, 0, 7.5, 0, C.haze, 'y', 8));
    P('deck', 'pad', 'Helicopter deck', [-70, 13.1, 0], b => { b.box(66, .4, 30, 0, 0, 0, C.deck); b.torus(7, .3, -12, .3, 0, C.white, 'y').torus(7, .3, 14, .3, 0, C.white, 'y'); });
    P('air', 'jets', 'Helicopter', [-80, 13.3, 0], b => helo(b, 0, 0, 0));
    P('deck', 'welldeck', 'Well deck stern gate', [-103, 6, 0], b => b.box(1, 12, 20, 0, 0, 0, C.dark), { op: pose('Lower stern gate', 'Raise stern gate', 3, (k, t, d) => { d.r.z = smooth(k) * 1.5; d.p.y = -smooth(k) * 5; d.p.x = -smooth(k) * 6; }) });
    P('deck', 'lcac', 'Hovercraft landing craft', [-86, 4, 0], b => b.box(26, 2, 14, 0, 0, 0, C.black).box(24, 1.4, 11, 0, 1.6, 0, C.haze), { op: pose('Launch', 'Recover', 5, (k, t, d) => { d.p.x = -smooth(k) * 62; d.p.y = -smooth(k) * 2; }) });
  },
  burke(P) {
    P('hull', 'fhull', 'Hull', [0, 0, 0], b => hull(b, 149, 20, 8.5, 7, { fine: .5, transom: .85, sheer: 4, rake: 6 }));
    P('weapons', 'gun5', 'Five-inch gun', [54, 9.5, 0], b => b.geo(shell([[-2.6, 1.5, 1.6, 1.4, 4], [1, 1.5, 1.7, 1.5, 4], [2.8, 1, .9, .9, 3], [3, 1, .1, .1, 2]])(), C.light).cyl(2, 2.1, .4, 0, 0, 0, C.haze, 'y', 24).cyl(.18, .25, 9, 6, 2.2, 0, C.dark, 'x'), { op: pose('Train gun', 'Secure gun', 2, (k, t, d) => d.r.y = k * .9 * Math.sin(t * .8)) });
    for (const [x, n, w] of [[43, 'forward', 7], [-29, 'aft', 10]]) P('weapons', 'vls', `Missile launch cells, ${n}`, [x, n === 'aft' ? 14.6 : 9, 0], b => { b.box(w, .7, 7.6, 0, 0, 0, C.dark); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) b.box(w / 7.5, .2, .9, (i - 2.5) * w / 6.3, .4, (j - 2.5) * 1.2, C.light); });
    P('tower', 'house', 'Bridge and radar house', [22, 8.5, 0], b => {
      const o = [[13, -4], [13, 4], [8.5, 8.6], [-9, 8.6], [-12, 5], [-12, -5], [-9, -8.6], [8.5, -8.6]], k = q => o.map(([x, z]) => [x * q, z * q]);
      plan(b, k(1), 0, 4.2, C.light); plan(b, k(.93), 4, 8.4, C.light); plan(b, k(.84), 8.2, 11.4, C.light); plan(b, k(.865), 9.5, 10.6, C.glass); plan(b, k(.9), 11.2, 11.6, C.haze);
      for (const s of [-1, 1]) { b.box(4, .4, 3.4, 6, 8.3, s * 8.2, C.haze).cyl(.7, .7, 1.4, -6, 12.2, s * 4, C.white).sph(.7, -6, 13, s * 4, C.white); fittings(b, -8, 8, 0, 4, s * 8.5, s, 5 + s); rail(b, [[7, 11.6, s * 6.6], [-7, 11.6, s * 6.6]]); }
      b.cyl(.5, .9, 2, 3, 12.4, 0, C.haze).sph(1.1, 3, 14, 0, C.light);
    });
    for (const [x, s] of [[34.6, -1], [34.6, 1], [10, -1], [10, 1]]) P('sensors', 'aegis', `Radar panel, ${x > 20 ? 'forward' : 'aft'} ${SIDE(s)}`, [x > 20 ? 32.4 : 11.6, 15, s * 6.2], b => b.geo(new THREE.CylinderGeometry(1.75, 1.75, .35, 8).rotateZ(Math.PI / 2).rotateY((x > 20 ? -s : s) * .8 + (x > 20 ? 0 : Math.PI)), C.dark));
    P('sensors', 'mastb', 'Mast', [15, 19.5, 0], b => b.tube([0, 0, 0], [-7, 19, 0], .45, C.haze, 12).tube([-6, 0, 3.4], [-3.4, 9, 0], .25, C.haze, 8).tube([-6, 0, -3.4], [-3.4, 9, 0], .25, C.haze, 8).sph(.7, -4, 12, 3.6, C.white).sph(.7, -4, 12, -3.6, C.white).box(.3, .5, 4.4, -2.2, 7.6, 0, C.light).box(.4, .4, 9, -4, 11, 0, C.haze).box(.4, .4, 6, -5.5, 15, 0, C.haze));
    for (const x of [-2, -20]) P('power', 'stackb', `Funnel, ${x > -10 ? 'forward' : 'aft'}`, [x, 8.5, 0], b => { plan(b, [[6, -4.5], [6, 4.5], [3.5, 6.4], [-4, 6.4], [-6, 4.5], [-6, -4.5], [-4, -6.4], [3.5, -6.4]], 0, 4.5, C.haze); b.geo(shell([[0, 0, 5, 5.4, 4], [4.5, 0, 4.5, 4.8, 4], [8.5, 0, 3.4, 3.7, 3.6]])().rotateZ(Math.PI / 2).translate(0, 4, 0), C.haze); for (const q of [-1.7, 1.7]) b.cyl(1.1, 1.3, 2.4, q, 13, 0, C.dark, 'y', 20); });
    P('air', 'hangarb', 'Helicopter hangar', [-36, 8.5, 0], b => b.box(16, 5.8, 15, 0, 2.9, 0, C.light));
    P('air', 'jets', 'Helicopter', [-55, 8.6, 0], b => helo(b, 0, 0, 0), { op: pose('Lift off', 'Land', 4, (k, t, d) => d.p.y = smooth(k) * 22) });
  },
  lcs(P) {
    P('hull', 'fhull', 'Centre hull', [0, 0, 0], b => hull(b, 121, 12, 8, 4.3, { fine: .6, transom: .8, rake: 6, sheer: 1 }));
    mirror(s => P('hull', 'outrigger', `Outrigger, ${SIDE(s)}`, [-34, -1, s * 13.6], b => b.sph(1, 0, 0, 0, C.haze, 27, 2.6, 1.3).box(40, 5, 2.4, -4, 3.5, 0, C.haze)));
    P('hull', 'mbay', 'Mission bay', [-30, 5, 0], b => b.box(62, 5.5, 30, 0, 0, 0, C.haze));
    P('tower', 'house', 'Superstructure', [6, 8, 0], b => b.front([[-13, 0], [13, 0], [8, 10], [-8, 10]], -22, 14, C.light).box(.4, 1.4, 13, 14.2, 7.6, 0, C.glass).cyl(.3, .8, 14, -4, 17, 0, C.dark));
    P('air', 'pad', 'Flight deck', [-39, 8, 0], b => { b.box(44, .5, 29, 0, 0, 0, C.deck).torus(6, .3, 0, .4, 0, C.white, 'y'); });
    P('air', 'jets', 'Helicopter', [-39, 8.3, 0], b => helo(b, 0, 0, 0), { op: pose('Lift off', 'Land', 4, (k, t, d) => d.p.y = smooth(k) * 20) });
    P('weapons', 'gun5', '57 mm gun', [32, 8, 0], b => b.box(3, 2.4, 2.6, 0, 1.2, 0, C.light).cyl(.12, .16, 4.5, 3.4, 1.6, 0, C.dark, 'x'), { op: pose('Train gun', 'Secure gun', 2, (k, t, d) => d.r.y = k * .9 * Math.sin(t * .8)) });
  },
  virginia(P) {
    const k = '#2a3036', y = -3.4;
    P('hull', 'sonar', 'Sonar bow', [52, y, 0], b => b.sph(5, 0, 0, 0, k, 1.25, 1, 1, 24), { shell: true });
    P('hull', 'fhull', 'Pressure hull', [6, y, 0], b => b.cyl(5, 5, 92, 0, 0, 0, k, 'x', 28), { shell: true });
    P('hull', 'subtail', 'Tapered stern', [-48, y, 0], b => b.cyl(5, 1.4, 17, 0, 0, 0, k, 'x', 28));
    P('tower', 'sail', 'Sail', [22, y + 4.5, 0], b => b.sph(1, 0, 2.6, 0, k, 6, 3.4, 1.2, 20).box(9, 4, 2, 0, 1, 0, k));
    for (let i = 0; i < 3; i++) P('tower', 'photonics', `Mast ${i + 1}`, [24 - i * 2, y + 6.6, 0], b => b.cyl(.2, .25, 4.5, 0, 0, 0, C.haze), { op: pose('Raise mast', 'Lower mast', 2, (q, t, d) => d.p.y = smooth(q) * 4.6) });
    P('weapons', 'vls', 'Cruise missile tubes', [39, y + 4.95, 0], b => { for (let i = 0; i < 6; i++) mirror(s => b.cyl(.6, .6, .3, i * 1.7 - 4, 0, s * .8, C.dark)); });
    P('power', 'reactor', 'Nuclear reactor', [-10, y, 0], b => b.cyl(2.6, 2.6, 5, 0, 0, 0, C.yellow));
    P('power', 'planes', 'Stern planes and rudder', [-52, y, 0], b => b.box(4, .4, 13, 0, 0, 0, k).box(4, 13, .4, 0, 0, 0, k));
    P('power', 'propulsor', 'Pump-jet', [-57.4, y, 0], b => { const g = new THREE.CylinderGeometry(2.2, 1.8, 3, 24, 1, true).rotateZ(Math.PI / 2); b.geo(g, C.bronze).cyl(.7, .3, 3, 0, 0, 0, C.dark, 'x'); for (let i = 0; i < 9; i++) b.geo(new THREE.BoxGeometry(.6, 1.7, .1).translate(0, 1, 0).rotateX(i * .698), C.bronze); }, { op: spin('x', 4, 'Turn propulsor', 'Stop propulsor') });
  },
  lewis(P) {
    P('hull', 'fhull', 'Hull', [0, 0, 0], b => hull(b, 224, 32.4, 13, 10, { fine: .26, sheer: 3, rake: 3 }));
    P('tower', 'house', 'Aft superstructure', [-72, 13, 0], b => b.box(32, 12, 28, 0, 6, 0, C.light).box(12, 6, 30, 11, 15, 0, C.light).box(.4, 1.8, 28, 17.2, 16, 0, C.glass).box(9, 10, 8, -9, 17, 0, C.haze));
    P('tower', 'house2', 'Forward deckhouse', [78, 13, 0], b => b.box(12, 6, 22, 0, 3, 0, C.light).cyl(.4, .8, 13, 0, 12, 0, C.dark));
    for (let i = 0; i < 5; i++) { const g = P('refuel', 'ras', `Refuelling station ${i + 1}`, [56 - i * 24, 13, 0], b => { mirror(s => b.box(1.6, 17, 1.6, 0, 8.5, s * 11, C.light).tube([0, 15, s * 11], [0, 11, s * 17], .4, C.light)); b.box(1.4, 1.4, 22, 0, 16, 0, C.light); });
      mirror(s => P('refuel', 'fuelhose', `Fuel hose ${i + 1}, ${SIDE(s)}`, [56 - i * 24, 24, s * 17], b => b.torus(3, .35, 0, -3, 0, C.black, 'x'), { parent: g, op: pose('Stream hose', 'Recover hose', 3, (k, t, d) => { d.p.z = s * smooth(k) * 14; d.p.y = -smooth(k) * 3; }) })); }
    for (let i = 0; i < 4; i++) P('refuel', 'cargotank', `Cargo fuel tank ${i + 1}`, [50 - i * 28, 1, 0], b => b.box(26, 17, 27, 0, 0, 0, C.fuel));
    P('air', 'pad', 'Helicopter deck', [-101, 13, 0], b => b.box(22, .6, 26, 0, .2, 0, C.deck).torus(6, .3, 0, .6, 0, C.white, 'y'));
  },
  volendam(P) {
    P('hull', 'fhull', 'Hull', [0, 0, 0], b => hull(b, 231, 32.3, 14, 8, { fine: .32, color: '#1e2d4a', sheer: 5, rake: 7 }));
    for (let i = 0; i < 6; i++) P('tower', 'cabins', `Passenger deck ${i + 1}`, [-6 + (i > 3 ? -4 : 0), 14 + i * 2.9, 0], b => { const l = 190 - i * 9; b.box(l, 2.85, 31 - i * .7, 0, 1.4, 0, C.white); mirror(s => b.box(l - 5, 1.2, .2, 0, 1.6, s * (15.5 - i * .35), C.glass)); }, { shell: true });
    P('tower', 'bridgev', 'Bridge', [88, 23, 0], b => b.box(6, 3, 34, 0, 1.5, 0, C.white).box(.3, 1.3, 33, 3.1, 1.9, 0, C.glass));
    P('power', 'stackb', 'Funnel', [-46, 31.4, 0], b => mirror(s => b.side([[5, 0], [-6, 0], [-9, 13], [-1, 13]], s * 6 - 2, s * 6 + 2, '#1e2d4a')));
    P('deck', 'pool', 'Swimming pool', [18, 31.6, 0], b => b.box(24, .5, 15, 0, 0, 0, '#c9a678').box(11, .3, 7, 0, .3, 0, '#4fb6d0'));
    mirror(s => { for (let i = 0; i < 6; i++) P('boats', 'vlifeboat', `Lifeboat ${i + 1}, ${SIDE(s)}`, [58 - i * 18, 16.5, s * 17], b => b.sph(1.7, 0, 0, 0, C.orange, 3, 1, 1, 14), { op: pose('Lower', 'Hoist', 5, (k, t, d) => { d.p.z = s * smooth(k * 3) * 2.5; d.p.y = -smooth(k) * 16; }) }); });
  },
  woody(P) {
    P('hull', 'whull', 'Low tanker hull', [0, 0, 0], b => hull(b, 239, 50, 5.4, 11, { fine: .2, transom: .9 }));
    P('hull', 'wbow', 'High bow', [101.5, 5.4, 0], b => plan(b, Array.from({ length: 25 }, (_, i) => { const a = (i / 24 - .5) * Math.PI; return [-18 + 36 * Math.cos(a) ** .7, 25 * Math.sin(a)]; }), 0, 18.6, C.haze));
    P('hull', 'wstern', 'High stern', [-92, 5.4, 0], b => b.box(55, 12.9, 47, 0, 6.45, 0, C.haze));
    P('deck', 'fdeck', 'Raised flight deck', [10, 17.4, 0], b => { b.box(146, 1.2, 50, 0, 0, 0, C.deck); for (let i = 0; i < 4; i++) b.torus(6, .3, 18 - i * 25, .7, -9, C.white, 'y'); });
    P('deck', 'wpillars', 'Pillars and open mission deck', [-8, 11, 0], b => { for (let i = 0; i < 8; i++) for (const z of [-22, -7, 7, 22]) b.box(1.7, 11.4, 1.4, 45 - i * 13, 0, z, C.haze); });
    P('tower', 'whouse', 'Forward house and hangar', [63, 18, 0], b => b.box(46, 8, 38, 0, 4, 0, C.light).box(40, 6.4, 37, 3, 11, 0, C.light).box(6, 3.4, 10, -15, 13.4, -15.5, C.haze).cyl(.4, 1.5, 15, 14, 21, -6, C.dark));
    P('tower', 'waft', 'Aft house and bridge', [-79, 18.3, 0], b => b.box(13, 17, 34, 0, 8.5, 0, C.light).box(9, 2, 50, 1, 14.5, 0, C.light).box(.4, 1.4, 26, 6.8, 16, 0, C.glass).box(20, 12, 30, -17, 6, 0, C.haze).sph(2, 0, 22, 0, C.white));
    P('power', 'stackb', 'Twin funnels', [-96, 30, 0], b => mirror(s => b.box(7, 10, 5.6, 0, 5, s * 9.5, C.light)));
    for (let i = 0; i < 4; i++) P('air', 'jets', `Helicopter ${i + 1}`, [24 - i * 23, 18.1, -9], b => helo(b, 0, 0, 0, C.olive));
  }
};
