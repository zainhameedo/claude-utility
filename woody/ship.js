// Geometry for the ship. Units are metres. +x is forward, +y is up (0 = waterline), +z is starboard.
// Every piece is one mesh: P(system, name, [x,y,z], builder, options). Rest rotation is always zero,
// so rotations belong in the geometry and only a piece's movement ever turns the mesh.
import * as THREE from 'three';

export const C = {
  haze: '#8d99a3', light: '#b4bdc3', dark: '#5d6972', deck: '#4b5257', red: '#7a3a32', black: '#23282c',
  white: '#eceeec', orange: '#e8541e', glass: '#22323e', bronze: '#b98a45', green: '#5c6650', olive: '#3f4740',
  yellow: '#e0b62f', steel: '#a5adb2', blue: '#3d6f96', water: '#5aa0b8', fuel: '#a8743a', rubber: '#2f3337'
};

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = v => (v = clamp(v), v * v * (3 - 2 * v));
export const lerp = (a, b, t) => a + (b - a) * t;
// A box whose edges are cut back and shaded as if rounded, so it catches light like real plate or molding.
export function softBox(w, h, d) {
  const m = Math.min(w, h, d); if (m < .09) return new THREE.BoxGeometry(w, h, d);
  const r = Math.min(m * .24, .55), H = [w / 2, h / 2, d / 2], P = [], N = [];
  const at = (s, ax) => H.map((q, i) => s[i] * (i === ax ? q : q - r)), nm = (s, ax) => [0, 1, 2].map(i => i === ax ? s[i] : 0);
  const tri = (...v) => { const [a, b, c] = v.map(q => at(...q)), u = b.map((q, i) => q - a[i]), t = c.map((q, i) => q - a[i]);
    const o = (u[1] * t[2] - u[2] * t[1]) * a[0] + (u[2] * t[0] - u[0] * t[2]) * a[1] + (u[0] * t[1] - u[1] * t[0]) * a[2]; for (const q of o < 0 ? [v[0], v[2], v[1]] : v) { P.push(...at(...q)); N.push(...nm(...q)); } };
  const quad = (a, b, c, e) => { tri(a, b, c); tri(a, c, e); }, S = [-1, 1];
  for (let ax = 0; ax < 3; ax++) { const i = (ax + 1) % 3, j = (ax + 2) % 3, mk = (a, b, c) => { const v = [0, 0, 0]; v[ax] = a; v[i] = b; v[j] = c; return v; };
    for (const a of S) quad([mk(a, -1, -1), ax], [mk(a, 1, -1), ax], [mk(a, 1, 1), ax], [mk(a, -1, 1), ax]);
    for (const b of S) for (const c of S) quad([mk(-1, b, c), i], [mk(1, b, c), i], [mk(1, b, c), j], [mk(-1, b, c), j]); }
  for (const a of S) for (const b of S) for (const c of S) tri([[a, b, c], 0], [[a, b, c], 1], [[a, b, c], 2]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
export const bevel = depth => { const b = Math.min(Math.abs(depth) * .2, .22); return { depth: depth - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b * .8, bevelOffset: -b * .8, bevelSegments: 2, curveSegments: 10 }; };
// Curved surface from a grid of points, smoothly shaded.
export function sheet(nu, nv, f) {
  const p = [], ix = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) p.push(...f(i / nu, j / nv));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, b + 1, a, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/* A body drawn through cross-sections [x, centre height, half width, half height, squareness].
   patch() returns any part of its skin: from x0 to x1, and from angle a0 to a1 in degrees
   (0 = starboard, 90 = top, 180 = port, 270 = belly). */
export function shell(st) {
  st = [...st].sort((a, b) => a[0] - b[0]);
  const at = x => { let i = 0; while (i < st.length - 2 && x > st[i + 1][0]) i++; const a = st[i], b = st[i + 1], p = st[i - 1] || a, n = st[i + 2] || b, h = b[0] - a[0], t = clamp((x - a[0]) / h), t2 = t * t, t3 = t2 * t;
    return [1, 2, 3, 4].map(k => { const d0 = i ? (b[k] - p[k]) / (b[0] - p[0]) * h : b[k] - a[k], d1 = i < st.length - 2 ? (n[k] - a[k]) / (n[0] - a[0]) * h : b[k] - a[k]; return Math.max(k > 1 ? .004 : -99, (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * d0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * d1); }); };
  const L = st.at(-1)[0] - st[0][0];
  return (x0 = st[0][0], x1 = st.at(-1)[0], a0 = 0, a1 = 360, grow = 0) => sheet(Math.max(3, Math.ceil((x1 - x0) / L * 44)), Math.max(4, Math.ceil((a1 - a0) / 10)), (u, v) => {
    const x = x0 + (x1 - x0) * u, [y, w, h, n] = at(x), a = (a0 + (a1 - a0) * v) * Math.PI / 180, c = Math.cos(a), q = Math.sin(a), e = 2 / n;
    return [x, y + Math.sign(q) * Math.abs(q) ** e * (h + grow), Math.sign(c) * Math.abs(c) ** e * (w + grow)];
  });
}
export const HAWK = shell([[5.32, 1.22, .04, .04, 2], [5.2, 1.24, .34, .3, 2], [4.8, 1.33, .72, .58, 2.2], [4.2, 1.52, .98, .84, 2.5], [3.5, 1.72, 1.1, 1.04, 3], [1, 1.75, 1.16, 1.04, 3.6], [-1.6, 1.78, 1.12, 1, 3.4], [-2.8, 1.9, .86, .82, 2.8], [-4.2, 2.08, .5, .52, 2.4], [-7, 2.22, .36, .38, 2.2], [-9.8, 2.32, .24, .28, 2]]);
export const PYLON = shell([[2, 2.7, .06, .05, 2], [1.5, 2.85, .5, .3, 2.4], [.4, 3, .62, .6, 2.6], [-1.2, 2.95, .58, .5, 2.6], [-3.4, 2.65, .2, .16, 2]]);
export const NACELLE = shell([[.95, 3.02, .24, .24, 2], [.8, 3.02, .33, .33, 2], [.1, 3.02, .42, .42, 2.3], [-1, 3.02, .4, .4, 2.3], [-1.9, 3, .24, .26, 2]]);
export const BOAT = shell([[5.7, 1.1, .05, .1, 2], [5, .95, .5, .75, 1.7], [3.6, .85, 1.02, 1.05, 1.7], [0, .8, 1.25, 1.15, 1.8], [-5.2, .8, 1.2, 1.05, 1.9]]);
// inflatable collar along one side of a boat, meeting at the bow
export const collar = (s, r, y) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-5.4, 0, 1.38], [-2, 0, 1.42], [1.5, .03, 1.38], [3.6, .14, 1.12], [5, .3, .55], [5.6, .38, 0]].map(q => new THREE.Vector3(q[0], q[1] + y, q[2] * s))), 40, r, 12, false);
// Pipes, doors, lockers and lights for a plain wall. The wall runs along x at the given z, facing s.
export function fittings(b, x0, x1, y0, y1, z, s, seed = 1) {
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, o = z + s * .12, n = Math.round((x1 - x0) / 3.2);
  for (let i = 0; i < n; i++) { const x = x0 + (i + .25 + R() * .5) * (x1 - x0) / n, k = R();
    if (k < .22) { b.box(.95, 1.95, .14, x, y0 + 1.05, o, '#808c96').box(1.3, .1, .5, x, y0 + 2.2, o + s * .2, C.dark).box(.1, .3, .1, x + .3, y0 + 1, o + s * .1, C.black); }
    else if (k < .5) { const h = y0 + (y1 - y0) * (.6 + R() * .4); b.tube([x, y0, o], [x, h, o], .1, C.light, 8).tube([x + .35, y0, o], [x + .35, h - .6, o], .07, C.light, 8); }
    else if (k < .7) b.box(1 + R(), .9 + R() * .6, .5, x, y0 + .7, o + s * .12, R() < .5 ? C.light : '#7a868f');
    else if (k < .85) { b.box(1.3, 1, .12, x, (y0 + y1) / 2 + .3, o, C.dark); for (let j = 0; j < 4; j++) b.box(1.3, .1, .22, x, (y0 + y1) / 2 - .05 + j * .24, o, C.light); }
    else for (const q of [-.24, .24]) { b.tube([x + q, y0, o + s * .1], [x + q, y1, o + s * .1], .04, C.light, 5); if (q > 0) for (let y = y0 + .3; y < y1; y += .4) b.tube([x - .24, y, o + s * .1], [x + .24, y, o + s * .1], .03, C.light, 4); } }
  b.tube([x0 + .4, y1 - .35, o], [x1 - .4, y1 - .35, o], .08, C.light, 8);
  for (let x = x0 + 2; x < x1; x += 7) b.sph(.16, x, y1 - .7, o + s * .1, C.white, 1, 1, 1, 8);
}

export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; }
  geo(g, color) {
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position.array, n = g.attributes.normal.array, k = new THREE.Color(color);
    for (let i = 0; i < p.length; i++) { this.p.push(p[i]); this.n.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) this.c.push(k.r, k.g, k.b);
    return this;
  }
  box(w, h, d, x = 0, y = 0, z = 0, color = C.haze, r) {
    const g = softBox(w, h, d);
    if (r) g.rotateX(r[0]).rotateY(r[1]).rotateZ(r[2]);
    return this.geo(g.translate(x, y, z), color);
  }
  // cylinder along an axis; r1 is the radius at the positive end
  cyl(r1, r2, h, x = 0, y = 0, z = 0, color = C.haze, axis = 'y', seg = 14) {
    const g = new THREE.CylinderGeometry(r1, r2, h, seg);
    if (axis === 'x') g.rotateZ(-Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    return this.geo(g.translate(x, y, z), color);
  }
  tube(a, b, r, color = C.haze, seg = 6) {
    const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r, r, D.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize()));
    A.addScaledVector(D, .5);
    return this.geo(g.translate(A.x, A.y, A.z), color);
  }
  sph(r, x = 0, y = 0, z = 0, color = C.white, sx = 1, sy = 1, sz = 1, seg = 18) {
    return this.geo(new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7)).scale(sx, sy, sz).translate(x, y, z), color);
  }
  torus(R, r, x, y, z, color, axis = 'z', arc = Math.PI * 2) {
    const g = new THREE.TorusGeometry(R, r, 6, 20, arc);
    if (axis === 'y') g.rotateX(Math.PI / 2);
    if (axis === 'x') g.rotateY(Math.PI / 2);
    return this.geo(g.translate(x, y, z), color);
  }
  // side profile in (x, y), given thickness from z0 to z1
  side(pts, z0, z1, color = C.haze) {
    const s = new THREE.Shape(pts.map(q => new THREE.Vector2(...q)));
    return this.geo(new THREE.ExtrudeGeometry(s, bevel(z1 - z0)).translate(0, 0, z0), color);
  }
  // front profile in (z, y), extruded from x0 to x1
  front(pts, x0, x1, color = C.haze) {
    const s = new THREE.Shape(pts.map(q => new THREE.Vector2(-q[0], q[1])));
    return this.geo(new THREE.ExtrudeGeometry(s, bevel(x1 - x0)).rotateY(Math.PI / 2).translate(x0, 0, 0), color);
  }
  quad(a, b, c, d, color) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    return this.geo(g, color);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}


/* ---------- hull form ---------- */
const HB = 25, DR = 11, MD = 5.4, FD = 18.5, BD = 24, AD = 18.3;
const stem = y => y > 0 ? 117.6 + 1.9 * (y / BD) ** 2 : 117.6 + y * .25;
function half(x, y) {
  let h = HB;
  if (x > 76) {
    const t = clamp((x - 76) / (stem(y) - 76)), p = lerp(2.1, 3, clamp((y + DR) / 34));
    h *= Math.sqrt(Math.max(0, 1 - t ** p));
  }
  if (x < -60) {
    const s = clamp((-60 - x) / 59.5);
    h -= 2.6 * s ** 2;
    if (y < -1) h *= 1 - smooth((s - .25) / .75) * smooth((-1 - y) / 8.5) * .97;
  }
  const d = y + DR;
  if (d < 3) h -= Math.min(h, 3 - Math.sqrt(Math.max(0, 9 - (3 - d) ** 2)));
  return Math.max(0, h);
}
// A length of hull between two stations: both sides, a top, a bottom and the end bulkheads.
function loft(b, x0, x1, y0, y1, o = {}) {
  const nx = o.nx || 12, ys = [], f = typeof x1 === 'function' ? x1 : () => x1, end = y => f(y);
  for (let i = 0; i <= 14; i++) ys.push(lerp(y0, y1, i / 14));
  if (y0 < 0 && y1 > .6) ys.push(.6);
  if (y0 < 0) ys.push(y0 + .4, y0 + 1.6);
  ys.sort((a, c) => a - c);
  const X = (i, y) => { let t = i / nx; if (o.bow) t = 1 - (1 - t) ** 2.2; return lerp(x0, end(y), t); };
  const pt = (i, y, s) => { const x = X(i, y); return [x, y, s * half(Math.min(x, stem(y)), y)]; };
  const paint = y => y < .6 ? (y > -.6 ? C.black : C.red) : C.haze, bands = [];
  for (let j = 0; j < ys.length - 1; j++) { const c = paint((ys[j] + ys[j + 1]) / 2), l = bands.at(-1); if (l && l.c === c) l.y.push(ys[j + 1]); else bands.push({ c, y: [ys[j], ys[j + 1]] }); }
  for (const { c, y } of bands) for (const s of [-1, 1]) b.geo(sheet(nx, y.length - 1, (u, v) => pt(Math.round(u * nx), y[Math.round(v * (y.length - 1))], s)), c);
  for (let j = 0; j < ys.length - 1; j++) {
    const a = ys[j], c = ys[j + 1], col = paint((a + c) / 2);
    b.quad(pt(0, a, -1), pt(0, a, 1), pt(0, c, 1), pt(0, c, -1), col);
    if (!o.bow) b.quad(pt(nx, a, 1), pt(nx, a, -1), pt(nx, c, -1), pt(nx, c, 1), o.lit || col);
  }
  for (let i = 0; i < nx; i++) {
    b.quad(pt(i, y1, 1), pt(i + 1, y1, 1), pt(i + 1, y1, -1), pt(i, y1, -1), C.deck);
    b.quad(pt(i, y0, -1), pt(i + 1, y0, -1), pt(i + 1, y0, 1), pt(i, y0, 1), y0 < 0 ? C.red : C.dark);
  }
}
export const rail = (b, pts, color = C.light) => {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], c = pts[i + 1];
    for (const h of [.55, 1.1]) b.tube([a[0], a[1] + h, a[2]], [c[0], c[1] + h, c[2]], .05, color, 4);
    const n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[2] - a[2]) / 3));
    for (let k = 0; k <= n; k++) { const t = k / n, x = lerp(a[0], c[0], t), z = lerp(a[2], c[2], t); b.tube([x, a[1], z], [x, a[1] + 1.1, z], .05, color, 4); }
  }
};
const lattice = (b, h, w0, w1, n, color = C.dark) => {
  const at = (i, k) => { const t = i / n, w = lerp(w0, w1, t); return [[w, w], [w, -w], [-w, -w], [-w, w]].map(q => [q[0], t * h, q[1]])[k % 4]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
    b.tube(at(i, k), at(i + 1, k), .13, color, 5); b.tube(at(i, k), at(i + 1, k + 1), .07, color, 4); b.tube(at(i + 1, k), at(i + 1, k + 1), .07, color, 4);
  }
};
export const SIDE = s => s < 0 ? 'port' : 'starboard';

export const spin = (axis, speed, on, off) => ({ on, off, spin: [axis, speed], dur: 2.5 });
export const pose = (on, off, dur, fn) => ({ on, off, dur, pose: fn });
// Collects pieces for one level of the explorer.
export function maker() {
  const pieces = [];
  const P = (sys, kind, name, pos, fn, o = {}) => {
    const b = new Builder(); fn(b);
    const piece = { id: pieces.length, sys, kind, name, home: new THREE.Vector3(...pos), geometry: b.build(), op: o.op || null, parent: o.parent || null, shell: !!o.shell, enter: o.enter || null };
    pieces.push(piece); return piece;
  };
  return { P, pieces };
}
// A 1.8 m person standing at the origin, facing +x.
export function person(b, shirt, legs = '#2c3a4d', hat = shirt, x = 0, y = 0, z = 0, sit = false) {
  const skin = '#b98d6c', limb = (p, q, r, c) => b.tube(p, q, r, c, 8).sph(r, ...q, c, 1, 1, 1, 8);
  const k = sit ? -.28 : 0;
  for (const q of [-.1, .1]) if (sit) { limb([x, y + .5, z + q], [x + .42, y + .5, z + q], .085, legs); limb([x + .42, y + .5, z + q], [x + .44, y + .08, z + q], .07, legs); }
  else { limb([x, y + .86, z + q], [x + .02, y + .08, z + q], .085, legs); b.sph(.09, x + .05, y + .05, z + q, C.black, 1.5, .6, .9, 8); }
  b.sph(.2, x, y + 1.2 + k, z, shirt, .78, 1.65, 1.05, 12); b.sph(.17, x, y + .92 + k, z, legs, .85, .8, 1.05, 10);
  for (const q of [-1, 1]) { limb([x, y + 1.38 + k, z + q * .2], [x + .04, y + 1.1 + k, z + q * .27], .06, shirt); limb([x + .04, y + 1.1 + k, z + q * .27], [x + .2, y + .95 + k, z + q * .22], .05, shirt); b.sph(.05, x + .23, y + .94 + k, z + q * .22, skin, 1, 1, 1, 6); }
  b.sph(.12, x, y + 1.56 + k, z, skin, 1, 1.15, 1, 10).sph(.14, x - .01, y + 1.64 + k, z, hat, 1, .8, 1, 10);
}

/* ---------- the ship ---------- */
export function buildShip() {
  const { P, pieces } = maker();

  /* Hull */
  [[-60, -26], [-26, 8], [8, 42], [42, 76]].forEach(([a, c], i) =>
    P('hull', 'mid', `Midbody section ${i + 1}`, [0, 0, 0], b => {
      loft(b, a, c, -DR, MD, { nx: 4 });
      for (const s of [-1, 1]) b.box(c - a - 3, .5, .7, (a + c) / 2, -8.9, s * 24.5, C.red, [s * .7, 0, 0]);
    }, { shell: true }));
  P('hull', 'bowlow', 'Lower bow', [0, 0, 0], b => loft(b, 76, stem, -DR, MD, { nx: 40, bow: true }), { shell: true });
  P('hull', 'bulb', 'Bulbous bow', [115, -6.2, 0], b => b.sph(3.6, 0, 0, 0, C.red, 1.9, 1.05, .95, 24), { shell: true });
  P('hull', 'bowup', 'Forecastle block', [0, 0, 0], b => {
    loft(b, 83, stem, MD, BD, { nx: 40, bow: true });
    const pts = []; for (let i = 0; i <= 16; i++) { const x = lerp(84, 119, 1 - (1 - i / 16) ** 2); pts.push([x, BD, half(x, BD) - .25]); }
    rail(b, pts); rail(b, pts.map(q => [q[0], q[1], -q[2]]));
  }, { shell: true });
  P('hull', 'sternlow', 'Lower stern', [0, 0, 0], b => {
    loft(b, -119.5, -60, -DR, MD, { nx: 34 });
    for (const s of [-1, 1]) b.side([[-94, -10.8], [-94, -3], [-111, -3], [-109, -7.6]], s * 8 - .6, s * 8 + .6, C.red);
  }, { shell: true });
  P('hull', 'sternup', 'Stern block', [0, 0, 0], b => {
    loft(b, -119.5, y => -72 + 9 * (y - MD) / (AD - MD), MD, AD, { nx: 26, lit: C.light });
    for (const s of [-1, 1]) rail(b, [[-119, AD, s * 22], [-90, AD, s * 24.3], [-65, AD, s * 24.7]]);
    rail(b, [[-119, AD, -22], [-119, AD, 22]]);
  }, { shell: true });
  for (const s of [-1, 1]) {
    P('hull', 'number', `Hull number 4, ${SIDE(s)}`, [106.5, 17, s * (half(106.5, 17) + .16)], b => {
      const a = -s * Math.atan2(half(105, 17) - half(108, 17), 3) * -1;
      const n = new Builder(), m = s; // drawn flat, then laid against the bow
      n.box(.62, 4.6, .16, .7 * m, 0, 0, C.white).box(3, .62, .16, 0, -.6, 0, C.white).tube([-1.3 * m, -.6, 0], [.6 * m, 2.2, 0], .3, C.white);
      const g = n.build().rotateY(a); b.p.push(...g.attributes.position.array); b.n.push(...g.attributes.normal.array); b.c.push(...g.attributes.color.array);
    });
    P('hull', 'rudder', `Rudder, ${SIDE(s)}`, [-116.5, -5.6, s * 8], b => {
      b.side([[1.3, 4], [-2.6, 4], [-2.2, -4.4], [1.1, -4.4]], -.42, .42, C.red); b.cyl(.35, .35, 3, 0, 4.6, 0, C.steel);
    }, { op: pose('Swing rudder', 'Center rudder', 2, (k, t, d) => d.r.y = k * .55 * Math.sin(t * .8)) });
    P('hull', 'draft', `Draft marks, ${SIDE(s)}`, [88, -2.5, s * (half(88, -2.5) + .1)], b => { for (let i = 0; i < 9; i++) b.box(i % 2 ? .6 : 1.1, .22, .12, 0, i - 3.6, 0, C.white); });
  }

  /* Tanks (illustrative) */
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++)
    P('tanks', 'ballast', `Ballast tank ${i + 1}, ${SIDE(s)}`, [64 - i * 22, -2.6, s * 20], b => { b.box(20.5, 13, 6.5, 0, 0, 0, C.water); for (let k = -4; k < 5; k++) b.box(.25, 13.3, 6.8, k * 2.3, 0, 0, C.blue); });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++)
    P('tanks', 'jp5', `JP-5 tank ${i + 1}, ${SIDE(s)}`, [30 - i * 18, -4, s * 6], b => { b.box(16, 9, 10, 0, 0, 0, C.fuel); for (const x of [-8, 0, 8]) b.box(.3, 9.3, 10.3, x, 0, 0, C.dark); });
  P('tanks', 'potable', 'Potable water tank', [52, -4, 0], b => { b.box(12, 8, 14, 0, 0, 0, '#9fc6d2'); b.box(12.3, .3, 14.3, 0, 0, 0, C.steel); });
  for (const s of [-1, 1]) P('tanks', 'pump', `Fuel transfer pump, ${SIDE(s)}`, [-32, -7, s * 5], b => { b.box(4, .5, 2.4, 0, -1.2, 0, C.dark).cyl(.9, .9, 2, -.8, 0, 0, C.blue, 'x').cyl(1.1, 1.1, .7, 1.1, 0, 0, C.steel, 'x').tube([1.1, 0, 0], [1.1, 3, 0], .3, C.steel); });

  /* Propulsion */
  for (let i = 0; i < 4; i++) {
    const x = -73 - (i % 2) * 14, z = i < 2 ? -8 : 8;
    P('power', 'engine', `Main diesel ${i + 1}`, [x, -4.6, z], b => {
      b.box(8.6, 2.4, 3, 0, -1.6, 0, C.green).box(8, 1.6, 2.2, 0, .3, 0, '#75806a').box(9.6, .5, 3.8, 0, -3, 0, C.dark);
      for (let k = 0; k < 8; k++) b.cyl(.42, .42, 1, -3.4 + k * .97, 1.5, 0, C.steel, 'y', 10);
      b.cyl(.55, .55, 8, 0, 1.5, 1.3, C.dark, 'x').cyl(1, .8, 1.4, 4.6, 1.2, .5, C.steel, 'x');
    }, { op: pose('Run engine', 'Stop engine', 1.5, (k, t, d) => { d.p.y = k * .07 * Math.sin(t * 38 + i); d.p.z = k * .05 * Math.sin(t * 31 + i * 2); }) });
    P('power', 'generator', `Generator ${i + 1}`, [x - 6.8, -5, z], b => { b.cyl(1.7, 1.7, 3.6, 0, 0, 0, C.blue, 'x', 20).box(3.6, .5, 3.6, 0, -2.5, 0, C.dark).box(2, 1, 1.6, 0, 1.9, 0, C.steel); for (let k = -2; k < 3; k++) b.cyl(1.8, 1.8, .15, k * .7, 0, 0, C.dark, 'x', 20); },
      { op: pose('Spin up', 'Spin down', 1.5, (k, t, d) => d.p.y = k * .05 * Math.sin(t * 50 + i)) });
  }
  for (const s of [-1, 1]) {
    P('power', 'switchboard', `Switchboard, ${SIDE(s)}`, [-80, 1.4, s * 13], b => { for (let k = 0; k < 7; k++) { b.box(1.3, 3, 1.4, -4.2 + k * 1.4, 0, 0, C.light); b.box(.9, 1, .1, -4.2 + k * 1.4, .6, -s * .74, C.glass); } });
    P('power', 'motor', `Propulsion motor, ${SIDE(s)}`, [-98.5, -5.6, s * 8], b => { b.cyl(2, 2, 4.4, 0, 0, 0, C.blue, 'x', 22).box(4.6, .5, 4, 0, -2.2, 0, C.dark).box(2.4, .9, 2, 0, 2.3, 0, C.steel); for (let k = -3; k < 4; k++) b.cyl(2.12, 2.12, .15, k * .6, 0, 0, C.dark, 'x', 22); },
      { op: pose('Power up', 'Shut down', 1.5, (k, t, d) => d.p.y = k * .05 * Math.sin(t * 44)) });
    P('power', 'shaft', `Propeller shaft, ${SIDE(s)}`, [-106.6, -5.6, s * 8], b => { b.cyl(.34, .34, 11.6, 0, 0, 0, C.steel, 'x'); for (const x of [-3, 2]) b.cyl(.62, .62, .4, x, 0, 0, C.dark, 'x').box(.42, .3, 1.36, x, 0, 0, C.yellow); }, { op: spin('x', s * 5, 'Turn shaft', 'Stop shaft') });
    P('power', 'prop', `Propeller, ${SIDE(s)}`, [-113, -5.6, s * 8], b => {
      b.cyl(.55, .75, 1.7, 0, 0, 0, C.bronze, 'x').sph(.55, -.9, 0, 0, C.bronze);
      for (let k = 0; k < 5; k++) { const g = new THREE.SphereGeometry(1, 14, 10).scale(.13, 1.55, .85).rotateY(s * .6).translate(0, 1.95, 0).rotateX(k * Math.PI * .4); b.geo(g, C.bronze); }
    }, { op: spin('x', s * 5, 'Turn propeller', 'Stop propeller') });
  }
  const thr = P('power', 'thruster', 'Azimuth bow thruster', [99, -9.4, 0], b => { b.cyl(1, 1, 4, 0, 1.6, 0, C.steel).cyl(.8, .5, 3, 0, -1, 0, C.dark, 'x').torus(1.5, .24, 1.2, -1, 0, C.yellow, 'x'); },
    { op: pose('Lower and steer', 'Retract', 3, (k, t, d) => { d.p.y = -3.6 * smooth(k * 1.4); d.r.y = smooth(k * 2 - 1) * t * .5; }) });
  P('power', 'thrusterprop', 'Bow thruster propeller', [100.4, -10.4, 0], b => { b.cyl(.3, .3, .5, 0, 0, 0, C.bronze, 'x'); for (let k = 0; k < 4; k++) b.geo(new THREE.BoxGeometry(.1, 1, .55).rotateY(.6).translate(0, .75, 0).rotateX(k * Math.PI / 2), C.bronze); }, { parent: thr, op: spin('x', 9, 'Turn propeller', 'Stop propeller') });

  /* Mission deck */
  for (let i = 0; i < 5; i++) P('mission', 'mdeck', `Mission deck panel ${i + 1}`, [32.5 - i * 21, MD + .12, 0], b => { b.box(20.8, .24, 48, 0, 0, 0, C.deck); for (const z of [-14, 0, 14]) for (let k = -4; k < 5; k++) b.box(.5, .08, .5, k * 2.2, .15, z, C.steel); });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) P('mission', 'sidepanel', `Side enclosure ${i + 1}, ${SIDE(s)}`, [78 - i * 9.8, MD, s * 24.6], b => {
      const h = i === 3 ? 7 : 7.6; b.box(9.6, h, .4, 0, h / 2, 0, C.haze); for (const x of [-4.8, 0, 4.8]) b.box(.18, h, .6, x, h / 2, 0, C.dark); if (i < 3) b.box(9.6, 5.2, .3, 0, h + 2.6, -s * 1.6, C.dark);
    });
    P('mission', 'mrail', `Deck-edge rail, ${SIDE(s)}`, [0, 0, 0], b => rail(b, [[43, MD, s * 24.5], [-68, MD, s * 24.5]]));
  }
  // Crane under the flight deck, with its own moving boom and hook
  const mc = P('mission', 'mcrane', 'Mission deck crane', [-22, MD, -14], b => { b.cyl(1.4, 1.7, 5, 0, 2.5, 0, C.light).box(3.4, 1.8, 3, 0, 5.6, 0, C.light).box(1.4, 1.5, 1.2, 1.4, 5.6, -2, C.glass); },
    { op: pose('Slew crane', 'Stow crane', 5, (k, t, d) => d.r.y = smooth(k) * 1.5) });
  const mb = P('mission', 'boom', 'Mission crane boom', [-22, MD + 6.2, -14], b => { b.box(13, .9, .9, 6.5, 0, 0, C.light).box(6, .6, .6, 10, 0, 0, C.dark).tube([1, -.8, 0], [6, 0, 0], .25, C.steel); },
    { parent: mc, op: pose('Raise boom', 'Lower boom', 3, (k, t, d) => d.r.z = smooth(k) * .32) });
  P('mission', 'hook', 'Mission crane hook', [-9.4, MD + 6.2, -14], b => { b.tube([0, 0, 0], [0, -2, 0], .06, C.black).box(.5, .7, .4, 0, -2.2, 0, C.yellow).torus(.3, .08, 0, -2.8, 0, C.steel); },
    { parent: mb, op: pose('Lower hook', 'Raise hook', 3, (k, t, d) => { d.s.y = 1 + smooth(k) * .8; }) });
  [[14, 14, 1], [-2, 14, 1], [-40, 14, 1], [18, -14, -1]].forEach(([x, z, s], i) => {
    P('mission', 'cradle', `Boat cradle ${i + 1}`, [x, MD + .25, z], b => { for (const k of [-3, 0, 3]) b.box(.35, 1.1, 2.6, k, .55, 0, C.yellow); for (const q of [-1, 1]) b.box(8, .25, .3, 0, .12, q, C.dark); });
    P('mission', 'rhib', `11 m rigid inflatable boat ${i + 1}`, [x, MD + 1.7, z], b => {
      b.geo(BOAT(undefined, undefined, 180, 360), C.dark).box(8, .1, 2, -1, .95, 0, C.haze); for (const q of [-1, 1]) b.geo(collar(q, .36, 1.05), C.rubber); b.sph(.37, 5.58, 1.43, 0, C.rubber);
      b.box(1.6, 1.3, 1.2, -.4, 1.7, 0, C.haze).box(.1, .7, 1.2, .5, 2.5, 0, C.glass); for (const k of [-1.9, -2.9]) for (const q of [-.5, .5]) b.box(.7, .8, .5, k, 1.4, q, C.black);
      for (const q of [-.9, .9]) b.tube([-3.9, 1, q], [-3.9, 3.4, q * .8], .07, C.light); b.tube([-3.9, 3.4, -.72], [-3.9, 3.4, .72], .07, C.light);
    }, { op: pose('Launch boat', 'Recover boat', 8, (k, t, d) => {
      const up = smooth(k / .2), out = smooth((k - .15) / .4), dn = smooth((k - .55) / .3), go = smooth((k - .8) / .2);
      d.p.set(go * 26, up * 2 - dn * (MD + 4) + (k > .85 ? .15 * Math.sin(t * 2) : 0), out * s * (35 - Math.abs(z)));
    }) });
  });
  const boxes = [[34, 15, C.olive], [34, 10, C.haze], [34, -11, '#8a7a5c'], [27, 0, C.haze], [-54, 6, '#8a7a5c'], [-54, 12, C.olive], [-54, -8, C.haze], [-47, -2, C.olive]];
  boxes.forEach(([x, z, col], i) => P('mission', 'container', `Mission container ${i + 1}`, [x, MD + 1.55, z], b => { b.box(6.06, 2.6, 2.44, 0, 0, 0, col); for (let k = -9; k < 10; k++) for (const q of [-1, 1]) b.box(.12, 2.3, .06, k * .31, 0, q * 1.24, C.dark); for (const q of [-.5, .5]) b.box(.06, 2.2, .06, -3.06, 0, q, C.steel); }));
  [[4, 0], [-30, 2]].forEach(([x, z], i) => P('mission', 'forklift', `Forklift ${i + 1}`, [x, MD + .3, z], b => {
    b.box(2.6, 1, 1.4, 0, .9, 0, C.yellow).box(.1, 2.6, .1, 1.4, 1.5, .5, C.black).box(.1, 2.6, .1, 1.4, 1.5, -.5, C.black).box(1.4, .1, 1.3, -.2, 2.6, 0, C.black);
    for (const q of [-.4, .4]) b.box(1.3, .08, .16, 2.1, .3, q, C.steel); for (const u of [-.9, .9]) for (const q of [-.7, .7]) b.cyl(.38, .38, .3, u, .38, q, C.black, 'z');
  }, { op: pose('Drive', 'Park', 3, (k, t, d) => { d.p.x = k * 7 * Math.sin(t * .5); }) }));

  /* Flight deck */
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) P('flight', 'fdeck', `Flight deck panel ${i + 1}, ${SIDE(s)}`, [30.7 - i * 20.6, FD - .6, s * 12.5], b => {
    b.box(20.55, 1.2, 24.9, 0, 0, 0, C.dark).box(20.55, .06, 24.9, 0, .62, 0, C.deck);
    b.box(20.55, .04, .3, 0, .68, s * 11.9, C.white); for (const x of [-6, 0, 6]) b.box(.4, .7, 24, x, -.9, 0, C.dark);
  });
  [28, 3, -22, -47].forEach((x, i) => P('flight', 'spot', `Landing spot ${i + 1}`, [x, FD + .1, -9], b => {
    b.torus(5.4, .16, 0, 0, 0, C.white, 'y'); b.box(9, .05, .3, 0, 0, 0, C.white).box(.3, .05, 5, 0, 0, 0, C.white);
    const n = i + 1; for (let k = 0; k < n; k++) b.box(1.5, .05, .28, 7.6, 0, (k - (n - 1) / 2) * .8, C.yellow);
  }));
  const PX = [37, 24, 11, -2, -15, -28, -41, -54];
  PX.forEach((x, i) => {
    for (const z of [-22, -7.5, 7.5, 22]) P('flight', 'pillar', `Pillar ${i + 1}, ${Math.abs(z) > 10 ? 'outer' : 'inner'} ${SIDE(z)}`, [x, (MD + FD - 1.2) / 2 + .1, z], b => { const h = FD - 1.2 - MD - .2; b.box(Math.abs(z) > 10 ? 1.7 : 1.3, h, 1.3, 0, 0, 0, C.haze).box(2.6, .4, 2.2, 0, -h / 2 + .2, 0, C.dark).box(2.6, .5, 2.2, 0, h / 2 - .25, 0, C.dark); });
    for (const s of [-1, 1]) P('flight', 'brace', `Deck brace ${i + 1}, ${SIDE(s)}`, [x, FD - 1.4, s * 22], b => { for (const q of [-1, 1]) b.tube([q * .7, -4.6, 0], [q * 4.6, -.1, 0], .22, C.haze); b.tube([0, -3.5, 0], [0, -.2, -s * 5], .22, C.haze).tube([-6.4, -.6, 0], [6.4, -.6, 0], .16, C.haze); });
  });
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) P('flight', 'net', `Safety net ${i + 1}, ${SIDE(s)}`, [34.5 - i * 12.9, FD - .1, s * 25], b => {
    for (let k = -6; k <= 6; k++) b.tube([k, 0, 0], [k, .35, s * 1.7], .04, C.light, 4); for (let j = 0; j < 4; j++) b.tube([-6.2, j * .117, s * j * .567], [6.2, j * .117, s * j * .567], .05, C.light, 4);
  }, { op: pose('Raise net', 'Lower net', 1.5, (k, t, d) => d.r.x = -s * smooth(k) * 1.25) });

  /* Forward house and hangar */
  P('fwd', 'fblock', 'Hangar level, port wall', [62, 22.4, -17.5], b => { b.box(42, 7.8, 3, 0, 0, 0, C.haze); for (let k = -3; k < 4; k++) b.box(1.6, 2.6, .2, k * 5.6, -1, -1.55, k % 2 ? C.dark : C.light); fittings(b, -20, 20, -3.6, 3.6, -1.5, -1, 11); }, { shell: true });
  P('fwd', 'fblock', 'Hangar level, starboard wall', [62, 22.4, 17.5], b => { b.box(42, 7.8, 3, 0, 0, 0, C.haze); for (let k = -3; k < 4; k++) b.box(1.6, 2.6, .2, k * 5.6, -1, 1.55, k % 2 ? C.dark : C.light); fittings(b, -20, 20, -3.6, 3.6, 1.5, 1, 23); }, { shell: true });
  P('fwd', 'hfloor', 'Hangar floor', [62, FD - .2, 0], b => { b.box(42, .5, 50, 0, 0, 0, C.deck); for (const s of [-1, 1]) b.box(48, 3.6, .3, -3, 1.6, s * 24.8, C.haze); });
  P('fwd', 'fblock', 'Hangar forward bulkhead', [84.5, 23, 0], b => b.box(3, 9, 38, 0, 0, 0, C.haze), { shell: true });
  P('fwd', 'froof', 'Hangar roof', [44.2, 28.3, 0], b => { b.box(6.4, 4, 38, 0, 0, 0, C.haze); rail(b, [[-3, 2, -18.6], [-3, 2, 18.6]]); }, { shell: true });
  P('fwd', 'accom', 'Forward accommodation block', [67.5, 29.4, 0], b => { b.box(39.5, 6.2, 38, 0, 0, 0, C.haze); for (const s of [-1, 1]) for (let k = 0; k < 9; k++) b.cyl(.32, .32, .1, -14 + k * 2.6, -1, s * 19.04, C.glass, 'z', 12); for (let k = -6; k < 7; k++) b.cyl(.32, .32, .1, 19.8, .5, k * 2.6, C.glass, 'x', 12); for (const s of [-1, 1]) fittings(b, -19, 19, -3, 2.9, s * 19, s, 40 + s); }, { shell: true });
  P('fwd', 'fwdroof', 'Forward house weather deck', [67.5, 32.6, 0], b => { b.box(39.8, .25, 38.3, 0, 0, 0, C.deck); rail(b, [[-19.8, 0, -19], [19.8, 0, -19], [19.8, 0, 19], [-19.8, 0, 19], [-19.8, 0, -19]]); });
  P('fwd', 'primary', 'Flight control cabin', [48.6, 31.6, -15.5], b => { b.front([[-5.2, 1.6], [4, 1.6], [4, -1.8], [-3.4, -1.8]], -3, 3, C.light); b.box(.15, 1.4, 7.6, -3.05, .4, -.5, C.glass).box(5.4, 1.3, .15, 0, .6, -4.75, C.glass, [-.48, 0, 0]).box(6.6, .25, 9.8, 0, 1.7, -.6, C.haze); });
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    const z = s * (4 + i * 8);
    P('fwd', 'hdoor', `Hangar door ${i ? 'outer' : 'inner'} leaf, ${SIDE(s)}`, [40.8, 22.4, z], b => { b.box(.4, 7.5, 7.9, 0, 0, 0, C.light); for (let k = -3; k < 4; k++) b.box(.55, .14, 7.9, 0, k * 1.05, 0, C.dark); }, { op: pose('Open door', 'Close door', 3, (k, t, d) => { d.p.y = smooth(k) * 6.6; d.p.x = -.35 * smooth(k * 4); d.s.y = 1 - smooth(k) * .55; }) });
    P('fwd', 'vent', `Ventilation unit ${i + 1}, ${SIDE(s)}`, [60 + i * 12, 33.6, s * 9], b => { b.box(3, 1.8, 2.4, 0, 0, 0, C.light); for (let k = -2; k < 3; k++) b.box(3.1, .12, 2.5, 0, k * .32, 0, C.dark); });
    P('fwd', 'fan', `Ventilation fan ${i + 1}, ${SIDE(s)}`, [60 + i * 12, 34.7, s * 9], b => { b.torus(.9, .1, 0, 0, 0, C.dark, 'y').cyl(.2, .2, .3, 0, 0, 0, C.black); for (let k = 0; k < 5; k++) b.geo(new THREE.BoxGeometry(.75, .05, .3).rotateX(.4).translate(.48, 0, 0).rotateY(k * Math.PI * .4), C.steel); }, { op: spin('y', 9, 'Start fan', 'Stop fan') });
  }

  /* Aft house */
  for (let i = 0; i < 5; i++) P('aft', 'tier', `Accommodation deck ${i + 1}`, [-79, AD + 1.4 + i * 2.8, 0], b => {
    b.box(13, 2.75, 34, 0, 0, 0, C.light); for (let k = -6; k < 7; k++) b.box(.1, .75, .75, 6.52, .2, k * 2.5, C.glass); for (const s of [-1, 1]) for (let k = -2; k < 3; k++) b.box(.75, .75, .1, k * 2.4, .2, s * 17.02, C.glass); for (const s of [-1, 1]) b.box(13.5, .14, .5, 0, 1.35, s * 17.1, C.haze); b.box(.5, .14, 34.6, 6.6, 1.35, 0, C.haze);
  }, { shell: true });
  P('aft', 'wings', 'Bridge deck and wings', [-78, 32.3, 0], b => { b.front([[-25, 1], [25, 1], [25, .1], [17, -2.4], [-17, -2.4], [-25, .1]], -3.5, 7, C.light); rail(b, [[-3.4, 1, -24.8], [6.8, 1, -24.8], [6.8, 1, 24.8], [-3.4, 1, 24.8]]); });
  P('aft', 'bridge', 'Navigation bridge', [-77.5, 34.9, 0], b => { b.box(8, 3.1, 27, 0, 0, 0, C.light).box(8.8, .3, 28, 0, 1.6, 0, C.haze); }, { shell: true });
  P('aft', 'windows', 'Bridge windows', [-73.45, 35.2, 0], b => { b.box(.12, 1.3, 26, 0, 0, 0, C.glass); for (let k = -8; k < 9; k++) b.box(.2, 1.35, .16, 0, 0, k * 1.6, C.light); });
  P('aft', 'casing', 'Machinery casing', [-96, 24.2, 0], b => { b.box(20, 11.8, 30, 0, 0, 0, C.haze).box(8, 3, 26, -5, 7, 0, C.haze); for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) b.box(2.6, 3, .2, -6.6 + k * 4.4, 1.5, s * 15.05, C.dark); rail(b, [[-10, 5.9, s * 14.8], [10, 5.9, s * 14.8]]); fittings(b, -9.6, 9.6, -5.8, 5.6, s * 15, s, 71 + s); } }, { shell: true });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) P('aft', 'ladder', `Exterior stair ${i + 1}, ${SIDE(s)}`, [-80, AD + .2 + i * 2.8, s * 17.8], b => { const d = i % 2 ? -1 : 1; for (const q of [-.45, .45]) b.tube([-2 * d, 0, q], [2 * d, 2.8, q], .08, C.dark); for (let k = 0; k < 9; k++) b.box(.35, .05, .9, (-2 + k * .5) * d, k * .35, 0, C.steel); });

  /* Stacks */
  for (const s of [-1, 1]) {
    P('stacks', 'funnel', `Funnel, ${SIDE(s)}`, [-96, 34.7, s * 9.5], b => { b.box(7, 9.2, 5.6, 0, 0, 0, C.light).box(7.3, 1.2, 5.9, 0, 4.4, 0, C.dark); for (let k = -2; k < 3; k++) b.box(4.4, .16, 5.8, 0, -2.6 + k * .5, 0, C.dark); }, { shell: true });
    for (let i = 0; i < 3; i++) P('stacks', 'uptake', `Exhaust uptake ${i + 1}, ${SIDE(s)}`, [-98 + i * 2, 41.6, s * 9.5], b => { b.cyl(.55, .55, 4.4, 0, 0, 0, C.black).torus(.6, .1, 0, .6, 0, C.dark, 'y').torus(.6, .1, 0, 1.5, 0, C.dark, 'y'); });
  }

  /* Aircraft */
  [[24, -9], [-2, -9], [-22, -9], [-45, -9]].forEach(([x, z], i) => {
    const y = FD + .1, n = i + 1, G = C.olive, D = '#343b36';
    const f = P('air', 'fuselage', `Helicopter ${n} airframe`, [x, y, z], b => {
      b.geo(HAWK(), G).geo(PYLON(), D).geo(HAWK(3.55, 4.62, 38, 142, .02), C.glass);
      for (const q of [[-18, 34], [146, 198]]) b.geo(HAWK(2.7, 3.45, q[0] + 14, q[1], .02), C.glass).geo(HAWK(-1.5, -.8, q[0] + 12, q[1], .02), C.glass);
      b.side([[-8.8, 2.2], [-9.9, 2.1], [-11.2, 4.95], [-10.2, 4.95]], -.16, .16, G);
    }, { op: pose('Lift off', 'Land', 7, (k, t, d) => { const u = smooth((k - .25) / .75); d.p.set(u * 5, u * 17 + u * .4 * Math.sin(t * 1.4 + i), -u * 16); d.r.z = -Math.sin(u * Math.PI) * .12; d.r.x = u * .04 * Math.sin(t + i); }) });
    f.op.link = p => p.parent === f && (p.kind === 'mainrotor' || p.kind === 'tailrotor');
    const Q = (kind, name, p, fn, op) => P('air', kind, `Helicopter ${n} ${name}`, [x + p[0], y + p[1], z + p[2]], fn, { parent: f, op });
    Q('mainrotor', 'main rotor', [.2, 3.95, 0], b => { b.cyl(.28, .4, .9, 0, -.15, 0, D); for (let k = 0; k < 4; k++) b.geo(new THREE.BoxGeometry(7.5, .07, .53).translate(4.4, .12, 0).rotateY(k * Math.PI / 2 + .5), D); }, spin('y', 22, 'Start rotor', 'Stop rotor'));
    Q('tailrotor', 'tail rotor', [-10.6, 4.6, .3], b => { b.cyl(.14, .14, .4, 0, 0, 0, C.steel, 'z'); for (let k = 0; k < 4; k++) b.geo(new THREE.BoxGeometry(.24, 1.6, .06).translate(0, .85, 0).rotateZ(k * Math.PI / 2), D); }, spin('z', 30, 'Start rotor', 'Stop rotor'));
    Q('stabilator', 'stabilator', [-9.7, 2.3, 0], b => b.box(1.1, .12, 4.3, 0, 0, 0, G), pose('Tilt', 'Level', 1.5, (k, t, d) => d.r.z = smooth(k) * .6));
    for (const s of [-1, 1]) {
      Q('engine', `engine, ${SIDE(s)}`, [-.7, 3, s * .82], b => b.geo(NACELLE().translate(.35, -3.02, 0), D).cyl(.2, .24, .25, -1.5, 0, 0, C.black, 'x').cyl(.2, .2, .1, 1.28, 0, 0, C.black, 'x'));
      Q('cabindoor', `cabin door, ${SIDE(s)}`, [.2, 1.85, s * 1.14], b => { const q = s > 0 ? [-26, 40] : [140, 206], g = a => a.translate(-.2, -1.85, -s * 1.14); b.geo(g(HAWK(-.7, 1.1, ...q, .035)), '#4a534b').geo(g(HAWK(-.5, .15, s > 0 ? 6 : 146, s > 0 ? 34 : 174, .05)), C.glass).geo(g(HAWK(.3, .95, s > 0 ? 6 : 146, s > 0 ? 34 : 174, .05)), C.glass); }, pose('Slide open', 'Slide shut', 1.5, (k, t, d) => { d.p.x = -1.75 * smooth(k); d.p.z = s * .1 * smooth(k * 5); }));
      Q('gear', `main wheel, ${SIDE(s)}`, [1.9, .33, s * 1.4], b => { b.cyl(.33, .33, .26, 0, 0, 0, C.black, 'z').tube([0, 0, -s * .15], [-.3, 1.1, -s * .45], .09, C.steel); });
    }
    Q('gear', 'tail wheel', [-7.4, .22, 0], b => { b.cyl(.22, .22, .2, 0, 0, 0, C.black, 'z').tube([0, 0, 0], [.3, 1.9, 0], .08, C.steel); });
  });

  /* Sensors and masts */
  P('sensors', 'lattice', 'Forward lattice mast', [80, 32.7, -6], b => { lattice(b, 14, 1.6, .5, 7); b.tube([0, 14, 0], [0, 17.5, 0], .1, C.dark).box(.2, .2, 5, 0, 11, 0, C.dark).box(.2, .2, 3.4, 0, 13.4, 0, C.dark); });
  P('sensors', 'giraffe', 'Sea Giraffe AMB radar', [80, 47.2, -6], b => { b.box(.7, 1.6, 2.8, .3, .7, 0, C.light).box(.1, 1.4, 2.5, .7, .7, 0, C.dark).cyl(.4, .5, .5, 0, -.3, 0, C.dark); }, { op: spin('y', 6, 'Rotate radar', 'Stop radar') });
  P('sensors', 'foremast', 'Foremast', [105, BD, 0], b => { b.cyl(.2, .35, 9, 0, 4.5, 0, C.dark).box(.2, .2, 4.4, 0, 6, 0, C.dark).box(.2, .2, 2.6, 0, 7.6, 0, C.dark).tube([-2.6, 0, 1.6], [0, 5.2, 0], .1, C.dark).tube([-2.6, 0, -1.6], [0, 5.2, 0], .1, C.dark).sph(.24, 0, 9.1, 0, C.white); });
  P('sensors', 'mainmast', 'Bridge mast', [-79, 36.6, 0], b => { b.cyl(.4, .7, 5, 0, 2.5, 0, C.light).box(2.4, .2, 5.4, 0, 3, 0, C.haze).tube([2.6, 0, -4], [2.6, 7, -4], .12, C.dark).box(.12, .12, 2.6, 2.6, 5, -4, C.dark); });
  const dome = (name, x, y, z, r, stand = 1) => {
    P('sensors', 'dish', `${name} antenna`, [x, y + stand + r * .8, z], b => { b.geo(new THREE.SphereGeometry(r * .72, 16, 8, 0, 6.2832, 0, 1.05).rotateZ(1).translate(r * .3, r * .1, 0), C.steel).tube([0, -r * .7, 0], [0, 0, 0], .1, C.dark).tube([0, 0, 0], [-r * .5, r * .3, 0], .06, C.dark); }, { op: pose('Track satellite', 'Park antenna', 2, (k, t, d) => d.r.y = smooth(k) * (.9 * Math.sin(t * .6) + .5)) });
    P('sensors', 'radome', `${name} radome`, [x, y + stand + r * .8, z], b => { b.sph(r, 0, 0, 0, C.white, 1, 1, 1, 24).cyl(r * .55, r * .65, stand + r * .25, 0, -r * .85 - stand / 2, 0, C.light); }, { op: pose('Lift cover', 'Lower cover', 2, (k, t, d) => d.p.y = smooth(k) * r * 2.6) });
  };
  dome('Large satcom', -79, 40.6, 0, 1.9, 1); dome('Bridge satcom', -80, 36.6, -6, 1.25, 1.2); dome('Starboard satcom', -76, 36.6, 8, .9, .5);
  dome('Forward port satcom', 53, 32.7, -14, .95, .9); dome('Forward starboard satcom', 53, 32.7, 14, .95, .9); dome('Forward centre satcom', 72, 32.7, 9, .8, .5);
  [[-75.5, 37.2, -9, 'X-band'], [-75.5, 37.2, 4, 'S-band']].forEach(([x, y, z, n]) => {
    P('sensors', 'navbase', `${n} radar pedestal`, [x, y, z], b => b.cyl(.3, .45, 1.4, 0, .1, 0, C.light).box(.8, .6, .8, 0, .9, 0, C.white));
    P('sensors', 'navradar', `${n} navigation radar`, [x, y + 1.4, z], b => b.box(.35, .3, n === 'S-band' ? 3.7 : 2.4, 0, 0, 0, C.white).box(.05, .16, 2, .19, 0, 0, C.dark), { op: spin('y', 3, 'Rotate radar', 'Stop radar') });
  });
  [[86, 6], [86, -12], [58, 17], [62, -17], [49, 17], [50, -5]].forEach(([x, z], i) => P('sensors', 'whip', `Whip antenna ${i + 1}`, [x, 32.6, z], b => b.cyl(.035, .1, 7, 0, 3.5, 0, C.white, 'y', 6).cyl(.2, .25, .7, 0, .3, 0, C.dark), { op: pose('Fold down', 'Stand up', 2, (k, t, d) => d.r.z = smooth(k) * 1.45) }));
  P('sensors', 'aftdish', 'Stern dish antenna', [-108, 32.6, -8], b => { b.geo(new THREE.SphereGeometry(1.2, 16, 8, 0, 6.2832, 0, 1).rotateZ(-1).translate(-.6, .3, 0), C.steel).tube([0, -2.4, 0], [0, .6, 0], .14, C.dark); }, { op: pose('Track', 'Park', 2, (k, t, d) => d.r.y = smooth(k) * Math.sin(t * .5) * 1.2) });

  /* Lifeboats and stern crane */
  for (const s of [-1, 1]) {
    P('boats', 'davit', `Lifeboat davit, ${SIDE(s)}`, [-89, AD, s * 20.4], b => { for (const x of [-3, 3]) b.box(.5, 6.4, .5, x, 3.2, 0, C.light).tube([x, 6.2, 0], [x, 6.6, s * 3.4], .24, C.light); b.box(7, .3, .3, 0, 5.4, 0, C.light); }, { op: null });
    P('boats', 'lifeboat', `Lifeboat, ${SIDE(s)}`, [-89, AD + 3.6, s * 22.6], b => {
      b.sph(1.6, 0, .3, 0, C.orange, 2.7, .95, .95, 22).box(6, .22, 3.2, 0, 0, 0, C.white).box(1.5, .9, 1.6, -2.1, 1.7, 0, C.orange).box(1.1, .4, 1.64, -2.1, 1.85, 0, C.glass);
    }, { op: pose('Lower lifeboat', 'Hoist lifeboat', 8, (k, t, d) => { const o = smooth(k / .25), l = smooth((k - .2) / .7); d.p.set(0, -l * (AD + 3.2) + (k > .95 ? .15 * Math.sin(t * 2) : 0), o * s * 4.6); }) });
    P('boats', 'falls', `Lifeboat falls, ${SIDE(s)}`, [-89, AD + 6.6, s * 23.4], b => { for (const x of [-2.9, 2.9]) b.tube([x, 0, 0], [x, -1.7, 0], .07, C.black).box(.4, .4, .4, x, 0, 0, C.yellow); }, { op: pose('Pay out wire', 'Take in wire', 8, (k, t, d) => { d.s.y = 1 + smooth((k - .2) / .7) * 12.6; d.p.z = s * 3.8 * smooth(k / .25); }) });
    for (let i = 0; i < 6; i++) P('boats', 'raft', `Life raft canister ${i + 1}, ${SIDE(s)}`, [-99 - i * 2.6, AD + 1.2, s * 21.6], b => { b.cyl(.55, .55, 1.7, 0, 0, 0, C.white, 'x'); for (const x of [-.5, .5]) b.cyl(.58, .58, .1, x, 0, 0, C.black, 'x').box(.14, 1.1, 1, x, -.6, 0, C.dark); }, { op: pose('Release', 'Re-stow', 3, (k, t, d) => { d.p.set(0, 1.5 * Math.sin(clamp(k * 2) * Math.PI / 2) - smooth((k - .3) / .7) * (AD + 2.2), s * smooth(k * 1.4) * 6); d.r.x = s * k * 4; }) });
  }
  const sc = P('boats', 'scrane', 'Stern stores crane', [-68, AD, -20.5], b => { b.cyl(1, 1.3, 7, 0, 3.5, 0, C.dark).box(2.8, 2, 2.4, 0, 8, 0, C.dark).box(1.2, 1.4, 1, .8, 8, -1.6, C.glass); }, { op: pose('Slew crane', 'Stow crane', 5, (k, t, d) => d.r.y = smooth(k) * 1.9) });
  const sb = P('boats', 'boom', 'Stores crane boom', [-68, AD + 8.8, -20.5], b => { b.tube([0, 0, -.5], [-15, 1.6, -.15], .22, C.dark).tube([0, 0, .5], [-15, 1.6, .15], .22, C.dark).tube([0, 1.8, 0], [-15, 1.7, 0], .1, C.dark); for (let k = 1; k < 8; k++) b.tube([-k * 2, .2 * k, -.4], [-k * 2, .2 * k, .4], .1, C.dark); }, { parent: sc, op: pose('Raise boom', 'Lower boom', 3, (k, t, d) => d.r.z = -smooth(k) * .7) });
  P('boats', 'hook', 'Stores crane hook', [-83, AD + 10.4, -20.5], b => b.tube([0, 0, 0], [0, -3, 0], .06, C.black).box(.5, .7, .4, 0, -3.2, 0, C.yellow).torus(.3, .08, 0, -3.8, 0, C.steel), { parent: sb, op: pose('Lower hook', 'Raise hook', 3, (k, t, d) => d.s.y = 1 + smooth(k) * 1.3) });

  /* Anchors and mooring */
  for (const s of [-1, 1]) {
    const x = 109, y = 13.6, z = s * (half(109, 13.6) + .5);
    P('mooring', 'chain', `Anchor chain, ${SIDE(s)}`, [x, y + 2.6, z], b => { for (let k = 0; k < 7; k++) b.torus(.26, .08, 0, -.3 - k * .4, 0, C.black, k % 2 ? 'x' : 'z'); }, { op: pose('Pay out chain', 'Heave in chain', 5, (k, t, d) => d.s.y = 1 + smooth(k) * 8.6) });
    P('mooring', 'anchor', `Anchor, ${SIDE(s)}`, [x, y, z], b => { b.box(.45, 3, .4, 0, .2, 0, C.black).box(2.6, .7, .7, 0, -1.4, 0, C.black); for (const q of [-1, 1]) b.side([[q * .8, -1.5], [q * 1.5, -1.4], [q * 1.25, .5]], -.22, .22, C.black); b.torus(.35, .1, 0, 1.9, 0, C.black); }, { op: pose('Drop anchor', 'Weigh anchor', 5, (k, t, d) => d.p.set(0, -smooth(k) * 24, s * smooth(k * 3) * .8)) });
    P('mooring', 'windlass', `Windlass, ${SIDE(s)}`, [101, BD + 1.2, s * 5], b => { b.cyl(.9, .9, 1.8, 0, 0, 0, C.dark, 'z', 16).cyl(1.15, 1.15, .2, 0, 0, .9, C.haze, 'z', 16).cyl(1.15, 1.15, .2, 0, 0, -.9, C.haze, 'z', 16); for (let k = 0; k < 6; k++) b.box(.25, .25, 2, Math.cos(k * 1.047) * .92, Math.sin(k * 1.047) * .92, 0, C.steel); }, { op: spin('z', s * 2, 'Turn windlass', 'Stop windlass') });
    [[92, BD, 17], [-110, AD, 16], [-116, AD, 9]].forEach(([cx, cy, cz], i) => P('mooring', 'capstan', `Capstan ${i + 1}, ${SIDE(s)}`, [cx, cy, s * cz], b => { b.cyl(.75, .85, .25, 0, 1.35, 0, C.steel).cyl(.45, .7, 1.2, 0, .65, 0, C.dark); for (let k = 0; k < 6; k++) b.box(.12, 1, .12, Math.cos(k * 1.047) * .62, .7, Math.sin(k * 1.047) * .62, C.steel); }, { op: spin('y', 2.4, 'Turn capstan', 'Stop capstan') }));
    [[88, BD], [97, BD], [108, BD], [-104, AD], [-113, AD], [-70, AD]].forEach(([bx, by], i) => P('mooring', 'bollard', `Bollard ${i + 1}, ${SIDE(s)}`, [bx, by, s * (half(bx, by) - 1.7)], b => { b.box(2.2, .2, .9, 0, .1, 0, C.dark); for (const q of [-.6, .6]) b.cyl(.27, .27, .9, q, .6, 0, C.black).cyl(.36, .36, .12, q, 1.05, 0, C.black); }));
  }

  /* Gun mounts */
  const gun = [[94, BD], [86, BD], [40, 32.8, 18], [-64.5, AD], [-104, AD, 23.4], [-117, AD, 21]];
  for (const s of [-1, 1]) gun.forEach(([x, y, z0], i) => {
    const z = s * (z0 || half(x, y) - 1), n = `${i + 1}, ${SIDE(s)}`, py = i === 2 ? 30.3 : y;
    P('guns', 'shield', `Gun station ${n}`, [i === 2 ? 43 : x, py, z], b => { b.cyl(.18, .3, 1.1, 0, .55, 0, C.dark); for (const a of [-.6, 0, .6]) b.geo(new THREE.BoxGeometry(.9, 1.2, .07).translate(0, .6, s * .95).rotateY(a), C.haze); });
    P('guns', 'gun', `.50 caliber machine gun ${n}`, [i === 2 ? 43 : x, py + 1.3, z], b => { b.box(.2, .24, .8, 0, 0, 0, C.black).cyl(.045, .045, 1.2, 0, .03, s * .95, C.black, 'z', 8).box(.3, .25, .3, .26, -.02, 0, C.olive); }, { op: pose('Train mount', 'Secure mount', 1.5, (k, t, d) => { d.r.y = k * .8 * Math.sin(t * .8 + i); d.r.x = -s * k * (.18 + .15 * Math.sin(t * .6)); }) });
  });

  /* Replenishment and safety gear */
  for (const s of [-1, 1]) {
    P('service', 'kingpost', `Replenishment post, ${SIDE(s)}`, [-66.5, AD, s * 13], b => { b.box(.9, 9, .9, 0, 4.5, 0, C.light).box(.6, .6, 4.4, 0, 8.6, s * 1.6, C.light).tube([0, 5.4, 0], [0, 8.4, s * 3], .16, C.light); });
    P('service', 'hose', `Fuel hose saddle, ${SIDE(s)}`, [-66.5, AD + 8.2, s * 16.4], b => { b.torus(1.3, .16, 0, -1.3, 0, C.black, 'x').torus(1.3, .16, .4, -1.3, 0, C.black, 'x').box(1, .3, .3, .2, .1, 0, C.yellow); }, { op: pose('Swing out', 'Swing in', 3, (k, t, d) => { d.p.z = s * smooth(k) * 10; d.p.y = -smooth(k) * 3.4; }) });
    [[36, 5.8, 21], [-58, 5.8, 21], [38.7, 18.7, 20.5], [-60, 18.7, 20.5]].forEach(([x, y, z], i) => P('service', 'monitor', `Fire monitor ${i + 1}, ${SIDE(s)}`, [x, y, s * z], b => b.cyl(.2, .3, 1.2, 0, .6, 0, C.orange).cyl(.1, .18, 1.5, .5, 1.45, 0, C.orange, 'x').torus(.25, .05, -.3, 1.2, 0, C.black, 'x'), { op: pose('Sweep nozzle', 'Secure nozzle', 1.5, (k, t, d) => d.r.y = k * Math.sin(t) * 1.1) }));
    P('service', 'gangway', `Accommodation ladder, ${SIDE(s)}`, [-100, AD - .4, s * 24.6], b => { b.box(11, .2, .9, -5.5, 0, 0, C.steel); for (const q of [-.45, .45]) b.tube([0, 1, q], [-11, 1, q], .05, C.light); for (let k = 0; k < 12; k++) for (const q of [-.45, .45]) b.tube([-k, 0, q], [-k, 1, q], .04, C.light, 4); }, { op: pose('Lower ladder', 'Raise ladder', 4, (k, t, d) => { d.r.z = smooth(k) * .95; d.p.z = s * smooth(k * 3) * .9; d.s.x = 1 + smooth(k) * .75; }) });
  }
  P('service', 'elevator', 'Ordnance lift platform', [34, MD + .4, 0], b => { b.box(5.4, .4, 5.4, 0, 0, 0, C.yellow).box(5, .1, 5, 0, .25, 0, C.dark); }, { op: pose('Raise lift', 'Lower lift', 5, (k, t, d) => d.p.y = smooth(k) * 9.5) });

  /* People */
  const navy = '#2c3a4d', civ = '#4d6f8f', cam = '#5c6650', F = FD + .15, M = MD + .25;
  [['co', 'Commanding officer', [-75.5, 33.4, -2], navy], ['mate', 'Civilian mate on watch', [-75.5, 33.4, 2], civ], ['helm', 'Civilian helmsman', [-76.6, 33.4, 0], civ],
    ['engineer', 'Civilian engineer 1', [-80, -7.4, 0], civ, '#f1f1ee'], ['engineer', 'Civilian engineer 2', [-94, -7.4, 1], civ, '#f1f1ee'],
    ['deckhand', 'Civilian deckhand 1', [-108, AD, 4], civ, C.orange], ['deckhand', 'Civilian deckhand 2', [98, BD, -2], civ, C.orange], ['deckhand', 'Civilian deckhand 3', [-10, M, 5], civ, C.orange],
    ['craneop', 'Crane operator', [-19, M, -8], civ, C.yellow],
    ['tower', 'Air controller 1', [47, 29.9, -16], navy], ['tower', 'Air controller 2', [47, 29.9, -14], navy],
    ['yellow', 'Aircraft director, yellow shirt 1', [32, F, -4], C.yellow], ['yellow', 'Aircraft director, yellow shirt 2', [-34, F, -3], C.yellow],
    ['blue', 'Aircraft handler, blue shirt 1', [22, F, -13], '#2f62b5'], ['blue', 'Aircraft handler, blue shirt 2', [-4, F, -13], '#2f62b5'],
    ['green', 'Aircraft mechanic, green shirt 1', [19, F, -5], '#2e8a57'], ['green', 'Aircraft mechanic, green shirt 2', [-26, F, -5], '#2e8a57'],
    ['purple', 'Fuel crew, purple shirt 1', [-6, F, -3], '#76439a'], ['purple', 'Fuel crew, purple shirt 2', [-8, F, 2], '#76439a'],
    ['red', 'Crash and ordnance crew, red shirt 1', [37, F, 8], '#c03228'], ['red', 'Crash and ordnance crew, red shirt 2', [-57, F, 8], '#c03228'],
    ['brown', 'Plane captain, brown shirt', [-18, F, -5], '#77502f'], ['white', 'Safety observer, white shirt', [6, F, 0], '#f1f1ee'],
    ['pilot', 'Pilot 1', [30, F, -7], cam, '#d8d8cf'], ['pilot', 'Pilot 2', [30, F, -8.4], cam, '#d8d8cf'], ['mechanic', 'Hangar mechanic', [52, F, 3], '#2e8a57'],
    ['coxswain', 'Boat coxswain', [8, M, 11], navy, C.black], ['coxswain', 'Boat crew member', [8, M, 12], navy, C.black],
    ['lookout', 'Security watch 1', [93, BD, -13], navy, C.dark], ['lookout', 'Security watch 2', [-104, AD, 21.5], navy, C.dark],
    ['medic', 'Hospital corpsman', [60, 26.6, 4], navy, C.white], ['cook', 'Cook', [66, 26.6, 0], '#f1f1ee', C.white]
  ].forEach(([k, n, p, shirt, hat]) => P('crew', k, n, p, b => person(b, shirt, ['co', 'tower', 'medic'].includes(k) ? navy : '#3b4148', hat || shirt)));
  for (let i = 0; i < 10; i++) P('crew', 'troop', `Embarked service member ${i + 1}`, [-34 - (i % 5) * 1.6, M, 6 + (i > 4 ? 2 : 0)], b => { person(b, cam, cam, cam); b.box(.28, .5, .36, -.26, 1.15, 0, C.dark); });
  return pieces;
}
