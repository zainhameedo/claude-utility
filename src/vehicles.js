// Vehicles you can open from the ship. Nose is +x, ground is y = 0, metres.
// Each builder takes P(group, kind, name, position, draw, options), so the same aircraft
// can stand alone in its own level or in the line-up.
import * as THREE from 'three';
import { C, spin, pose, smooth, person, SIDE, shell, HAWK, PYLON, NACELLE, BOAT, collar, bevel } from './ship.js';

const port = (s, a, b) => s > 0 ? [a, b] : [180 - b, 180 - a]; // same patch, mirrored to either side

const G = '#4c554b', GD = '#343b36', GR = '#8b969e', GRD = '#66727b';
// tapered wing section spanning z, nose toward +x
export const wing = (c0, c1, span, t, sweep) => { const st = []; for (let i = 0; i <= 8; i++) { const u = i / 4 - 1, c = c0 + (c1 - c0) * Math.abs(u); st.push([u * span / 2, 0, c / 2, t / 2 * (c / c0), 2.2, -Math.abs(u) * sweep]); } return shell(st)().rotateY(-Math.PI / 2); };
export const blade = (b, n, r0, r1, chord, color, axis = 'y', twist = .08) => {
  for (let k = 0; k < n; k++) {
    const g = new THREE.BoxGeometry(r1 - r0, .06, chord).rotateX(twist).translate((r0 + r1) / 2, 0, 0).rotateY(k * 2 * Math.PI / n + .4);
    if (axis === 'z') g.rotateX(Math.PI / 2); if (axis === 'x') g.rotateZ(Math.PI / 2);
    b.geo(g, color);
  }
};
export const wheel = (b, r, w, x = 0, y = 0, z = 0) => b.cyl(r, r, w, x, y, z, C.black, 'z', 18).cyl(r * .5, r * .5, w + .03, x, y, z, C.steel, 'z', 12);
export const mirror = f => [-1, 1].forEach(s => f(s));
export const seat = (b, x = 0, y = 0, z = 0, c = '#5a5f52') => b.box(.5, .1, .48, x, y + .42, z, c).box(.1, .72, .48, x - .26, y + .8, z, c).box(.4, .38, .06, x, y + .2, z, C.dark);

export function blackhawk(P) {
  P('body', 'nose', 'Nose and avionics bay', [4.35, 1.35, 0], b => b.geo(HAWK(4.62, 5.32).translate(-4.35, -1.35, 0), G).geo(HAWK(3.5, 4.62, 142, 398).translate(-4.35, -1.35, 0), G).sph(.2, .72, -.5, 0, C.black), { shell: true });
  P('body', 'floor', 'Cabin floor', [.6, .72, 0], b => b.box(6, .12, 1.9, -.1, .1, 0, GD).geo(HAWK(-2.7, 3.5, 242, 298).translate(-.6, -.72, 0), G));
  mirror(s => P('body', 'skin', `Cabin side, ${SIDE(s)}`, [.5, 1.65, s * 1.08], b => { const g = (x0, x1, a, c, k = G, o = 0) => b.geo(HAWK(x0, x1, ...port(s, a, c), o).translate(-.5, -1.65, -s * 1.08), k); g(-2.7, -.5, -32, 48); g(1.5, 2.55, -32, 48); g(-.5, 1.5, -32, -26); g(-.5, 1.5, 42, 48); g(2.55, 3.5, -32, -20); g(-2.7, 3.5, -62, -32); g(-1.6, -.8, 6, 34, C.glass, .02); }, { shell: true }));
  P('body', 'roof', 'Cabin roof', [.4, 2.55, 0], b => b.geo(HAWK(-2.7, 3.5, 48, 132).translate(-.4, -2.55, 0), G), { shell: true });
  P('body', 'tailboom', 'Tail boom', [-6, 2.1, 0], b => b.geo(HAWK(-9.8, -2.7).translate(6, -2.1, 0), G), { shell: true });
  P('body', 'fin', 'Tail fin', [-10.2, 3.2, 0], b => b.side([[.9, -.7], [-.5, -1], [-1.7, 1.7], [-.7, 1.75]], -.15, .15, G));
  P('body', 'stabilator', 'Stabilator', [-9.7, 2.2, 0], b => b.box(1.1, .12, 4.4, 0, 0, 0, G), { op: pose('Tilt', 'Level', 1.5, (k, t, d) => d.r.z = smooth(k) * .6) });
  mirror(s => P('body', 'cabindoor', `Sliding cabin door, ${SIDE(s)}`, [.55, 1.65, s * 1.17], b => { const g = (x0, x1, a, c, o, k) => b.geo(HAWK(x0, x1, ...port(s, a, c), o).translate(-.55, -1.65, -s * 1.17), k); g(-.55, 1.55, -28, 44, .03, '#5a6459'); g(-.38, .4, 6, 34, .045, C.glass); g(.6, 1.38, 6, 34, .045, C.glass); b.box(.2, .05, .05, .8, -.1, s * .06, C.black); }, { op: pose('Slide open', 'Slide shut', 1.5, (k, t, d) => { d.p.x = -1.85 * smooth(k); d.p.z = s * .1 * smooth(k * 5); }) }));
  mirror(s => P('cockpit', 'cockpitdoor', `Cockpit door, ${SIDE(s)}`, [4.1, 1.75, s * 1.04], b => { const g = (x0, x1, a, c, o, k) => b.geo(HAWK(x0, x1, ...port(s, a, c), o).translate(-4.1, -1.75, -s * 1.04), k); g(2.55, 3.5, -20, 48, .01, G); g(2.68, 3.4, 4, 42, .025, C.glass); }, { op: pose('Open', 'Close', 1.5, (k, t, d) => d.r.y = -s * smooth(k) * 1.1) }));
  P('cockpit', 'windshield', 'Windshield', [4.15, 2.2, 0], b => { const g = (x0, x1, a, c, o, k) => b.geo(HAWK(x0, x1, a, c, o).translate(-4.15, -2.2, 0), k); g(3.5, 4.62, 38, 142, 0, C.glass); g(3.5, 4.62, 87, 93, .015, G); g(3.5, 4.62, 36, 41, .015, G); g(3.5, 4.62, 139, 144, .015, G); g(3.42, 3.56, 36, 144, .015, G); }, { shell: true });
  P('cockpit', 'panel', 'Instrument panel', [4.15, 1.5, 0], b => { b.box(.25, .5, 1.7, 0, 0, 0, C.black); for (const z of [-.6, -.22, .22, .6]) b.box(.02, .3, .3, -.14, .04, z, '#4fb0a0'); });
  mirror(s => { P('cockpit', 'pseat', `Pilot seat, ${SIDE(s)}`, [3.2, .85, s * .5], b => seat(b));
    P('people', 'pilot', s > 0 ? 'Pilot in command' : 'Co-pilot', [3.2, .85, s * .5], b => person(b, '#5c6650', '#5c6650', '#d8d8cf', 0, 0, 0, true)); });
  P('cockpit', 'controls', 'Flight controls', [3.65, .95, 0], b => mirror(s => b.tube([0, 0, s * .5], [-.05, .6, s * .5], .03, C.black).box(.08, .14, .06, -.05, .65, s * .5, C.black).tube([-.5, .1, s * .5 - .33], [-.15, .35, s * .5 - .33], .03, C.black)));
  for (let r = 0; r < 3; r++) P('cabin', 'troopseats', `Troop seat row ${r + 1}`, [1.7 - r * 1.3, .85, 0], b => { for (const z of [-.75, -.25, .25, .75]) seat(b, 0, 0, z, '#7a7050'); });
  mirror(s => P('people', 'crewchief', `Crew chief, ${SIDE(s)}`, [2.35, .85, s * .72], b => person(b, '#5c6650', '#5c6650', '#d8d8cf', 0, 0, 0, true)));
  for (let i = 0; i < 8; i++) P('people', 'soldier', `Passenger ${i + 1}`, [i < 4 ? .4 : -.9, .85, -.75 + (i % 4) * .5], b => person(b, '#6b6a4c', '#6b6a4c', '#6b6a4c', 0, 0, 0, true));
  mirror(s => P('power', 'fueltank', `Fuel cell, ${SIDE(s)}`, [-2.1, 1.35, s * .5], b => b.box(.9, 1.2, .9, 0, 0, 0, C.fuel).cyl(.12, .12, .1, 0, .65, 0, C.dark)));
  mirror(s => {
    P('power', 'turbine', `Turboshaft engine, ${SIDE(s)}`, [-.6, 3.05, s * .82], b => b.cyl(.24, .3, 1.2, 0, 0, 0, C.steel, 'x').cyl(.3, .22, .35, .7, 0, 0, C.dark, 'x').cyl(.2, .28, .5, -.8, 0, 0, C.bronze, 'x'), { enter: 'turboshaft', op: pose('Run engine', 'Stop engine', 1.5, (k, t, d) => d.p.y = k * .015 * Math.sin(t * 40)) });
    P('power', 'cowl', `Engine cowling, ${SIDE(s)}`, [-.6, 3.05, s * .9], b => b.geo(NACELLE().translate(.35, -3.02, 0), G).cyl(.21, .21, .08, 1.28, 0, 0, C.black, 'x', 20), { shell: true, op: pose('Lift cowling', 'Close cowling', 2, (k, t, d) => { d.p.y = smooth(k) * 1.1; d.p.z = s * smooth(k) * 1; d.r.x = s * smooth(k) * .8; }) });
  });
  P('power', 'cowl', 'Rotor fairing', [-.6, 2.9, 0], b => b.geo(PYLON().translate(.6, -2.9, 0), G), { shell: true, op: pose('Lift fairing', 'Close fairing', 2, (k, t, d) => { d.p.y = smooth(k) * 2.2; d.p.x = -smooth(k) * 1.6; }) });
  P('power', 'gearbox', 'Main gearbox', [.4, 3, 0], b => b.cyl(.45, .62, .7, 0, 0, 0, C.steel, 'y', 16).box(.9, .3, 1.1, 0, -.35, 0, C.dark));
  P('power', 'tailshaft', 'Tail rotor driveshaft', [-5.4, 2.75, 0], b => { b.cyl(.06, .06, 10, 0, 0, 0, C.steel, 'x', 8); for (const x of [-4, -2, 0, 2, 4]) b.box(.12, .22, .22, x, -.05, 0, C.dark); }, { op: spin('x', 12, 'Turn shaft', 'Stop shaft') });
  P('rotors', 'mast', 'Rotor mast and swashplate', [.4, 3.65, 0], b => b.cyl(.13, .16, .9, 0, 0, 0, C.steel).cyl(.4, .4, .08, 0, .05, 0, C.dark, 'y', 18).cyl(.36, .36, .07, 0, .17, 0, C.bronze, 'y', 18));
  P('rotors', 'hub', 'Main rotor hub', [.4, 4.15, 0], b => { b.cyl(.3, .36, .3, 0, 0, 0, C.dark); blade(b, 4, .2, 1.1, .3, C.steel); }, { op: spin('y', 20, 'Spin rotor', 'Stop rotor') });
  P('rotors', 'mainrotor', 'Main rotor blades', [.4, 4.18, 0], b => { blade(b, 4, 1.1, 7.7, .53, GD); blade(b, 4, 7.7, 8.18, .44, C.yellow, 'y', .02); }, { op: spin('y', 20, 'Spin rotor', 'Stop rotor') });
  P('rotors', 'tailrotor', 'Tail rotor', [-11.1, 4.6, .35], b => { b.cyl(.14, .14, .3, 0, 0, 0, C.steel, 'z'); blade(b, 4, .1, 1.68, .25, GD, 'z'); }, { op: spin('z', 28, 'Spin rotor', 'Stop rotor') });
  mirror(s => { P('gear', 'maingear', `Main wheel and strut, ${SIDE(s)}`, [2.3, .33, s * 1.35], b => { wheel(b, .33, .26); b.tube([0, 0, -s * .16], [-.7, 1, -s * .3], .09, C.steel).tube([0, 0, -s * .16], [.05, 1.4, -s * .3], .07, C.dark); }, { op: pose('Compress strut', 'Release strut', 1, (k, t, d) => d.p.y = k * .16 * Math.abs(Math.sin(t * 2))) }); });
  P('gear', 'tailgear', 'Tail wheel', [-7.3, .22, 0], b => { wheel(b, .22, .2); b.tube([0, 0, 0], [.4, 1.7, 0], .08, C.steel); });
}

const DRAGON = shell([[11, 2.2, .06, .06, 2], [10.8, 2.25, .5, .42, 2], [10, 2.45, 1.1, 1, 2.3], [8.6, 2.6, 1.42, 1.32, 3], [6, 2.62, 1.5, 1.38, 4], [-3, 2.62, 1.5, 1.38, 4], [-5.6, 2.9, 1.42, 1.15, 3.6], [-9, 3.5, .85, .6, 2.6], [-13.2, 3.85, .4, .35, 2.2], [-14, 3.9, .2, .2, 2]]);
export function seadragon(P) {
  P('body', 'nose', 'Cockpit nose', [9.2, 2.6, 0], b => b.geo(DRAGON(8.4, 11).translate(-9.2, -2.6, 0), GR).geo(DRAGON(8.9, 10.15, 28, 86, .02).translate(-9.2, -2.6, 0), C.glass).geo(DRAGON(8.9, 10.15, 94, 152, .02).translate(-9.2, -2.6, 0), C.glass).tube([.5, -.8, 1], [5.4, -.8, 1], .09, C.steel), { shell: true });
  P('body', 'skin', 'Cargo cabin', [1.4, 2.6, 0], b => { b.geo(DRAGON(-4.2, 8.4).translate(-1.4, -2.6, 0), GR).geo(shell([[4.6, 4.1, .1, .1, 2], [3.6, 4.2, 1.2, .5, 2.6], [0, 4.4, 1.3, .8, 2.8], [-3, 4.2, .9, .5, 2.6], [-6, 3.8, .2, .2, 2]])().translate(-1.4, -2.6, 0), GRD); for (let k = -3; k < 4; k++) mirror(s => b.cyl(.24, .24, .05, k * 1.7, .35, s * 1.49, C.glass, 'z')); }, { shell: true });
  P('body', 'floor', 'Cargo floor with roller tracks', [1.4, 1.25, 0], b => { b.box(14, .15, 2.6, 0, 0, 0, C.dark); for (const z of [-.8, 0, .8]) b.box(14, .06, .15, 0, .1, z, C.steel); });
  P('body', 'ramp', 'Rear loading ramp', [-5.8, 1.3, 0], b => b.box(3.4, .16, 2.4, -1.6, .55, 0, GRD, [0, 0, -.34]), { op: pose('Lower ramp', 'Raise ramp', 2, (k, t, d) => d.r.z = smooth(k) * .72) });
  mirror(s => P('body', 'pod', `Fuel sponson, ${SIDE(s)}`, [.6, 1.7, s * 2.5], b => b.sph(1.05, 0, 0, 0, GRD, 4, .85, .95), { shell: true }));
  P('body', 'tailboom', 'Folding tail', [-9.6, 3.6, 0], b => b.geo(DRAGON(-14, -4.2).translate(9.6, -3.6, 0), GR).side([[-2.6, .3], [-4.2, .3], [-5.6, 4], [-4.4, 4.2]], -.2, .2, GR).box(1.4, .14, 4.2, -4.4, 3.2, -2, GR), { op: pose('Fold tail', 'Unfold tail', 4, (k, t, d) => { d.r.y = smooth(k) * 1.35; d.p.z = -smooth(k) * 3; }) });
  [['port', -1.5, .5], ['center', .55, .9], ['starboard', 1.5, .5]].forEach(([n, z, y]) => P('power', 'turbine', `Turboshaft engine, ${n}`, [2, 4.3 + y * .5, z], b => b.cyl(.45, .5, 2.6, 0, 0, 0, C.steel, 'x').cyl(.55, .45, .4, 1.5, 0, 0, C.dark, 'x').cyl(.35, .45, .6, -1.5, 0, 0, C.bronze, 'x'), { enter: 'turboshaft', op: pose('Run engine', 'Stop engine', 1.5, (k, t, d) => d.p.y = k * .02 * Math.sin(t * 40 + z)) }));
  P('power', 'gearbox', 'Main gearbox', [0, 4.6, 0], b => b.cyl(.7, 1, 1.2, 0, 0, 0, C.dark));
  P('rotors', 'mainrotor', 'Seven-blade main rotor', [0, 6, 0], b => { b.cyl(.6, .7, .7, 0, -.1, 0, C.dark); blade(b, 7, .5, 12.04, .74, GD); }, { op: spin('y', 14, 'Spin rotor', 'Stop rotor') });
  P('rotors', 'tailrotor', 'Tail rotor', [-15, 7.4, .5], b => { b.cyl(.2, .2, .4, 0, 0, 0, C.steel, 'z'); blade(b, 4, .1, 3.05, .39, GD, 'z'); }, { op: spin('z', 20, 'Spin rotor', 'Stop rotor') });
  mirror(s => P('gear', 'maingear', `Main landing gear, ${SIDE(s)}`, [-2.4, .45, s * 2.2], b => { wheel(b, .45, .3, 0, 0, -.25); wheel(b, .45, .3, 0, 0, .25); b.tube([0, 0, 0], [0, 1.2, 0], .13, C.steel); }));
  P('gear', 'nosegear', 'Nose gear', [8, .4, 0], b => { mirror(s => wheel(b, .4, .22, 0, 0, s * .22)); b.tube([0, 0, 0], [0, 1.2, 0], .11, C.steel); });
  P('mission', 'sled', 'Towed minesweeping sled', [-20, .1, 0], b => { mirror(s => b.sph(.55, 0, .7, s * 1.5, C.yellow, 5.5, 1, 1)); b.box(3.6, .16, 3, 0, 1.2, 0, C.yellow).box(1.4, .9, 1.2, -.6, 1.7, 0, C.dark); mirror(s => b.tube([1.6, .6, s * 1.5], [1.9, .05, s * 2], .1, C.steel)); }, { op: pose('Tow', 'Stop towing', 3, (k, t, d) => { d.p.x = -smooth(k) * 5; d.p.y = k * .25 * Math.sin(t * 2); }) });
  P('people', 'pilot', 'Two pilots', [8.6, 1.35, 0], b => mirror(s => person(b, '#5c6650', '#5c6650', '#d8d8cf', 0, 0, s * .6, true)));
  P('people', 'crewchief', 'Aircrew', [4, 1.35, 0], b => mirror(s => person(b, '#5c6650', '#5c6650', '#d8d8cf', s, 0, s * .8)));
}

const TILT = shell([[8.5, 1.65, .05, .05, 2], [8.2, 1.7, .5, .42, 2], [7.4, 1.85, .95, .85, 2.3], [6, 2.02, 1.18, 1.1, 3], [-2.6, 2.05, 1.2, 1.1, 3.4], [-4.4, 2.35, 1.05, .85, 3], [-7.4, 3, .6, .42, 2.4], [-8.8, 3.25, .3, .2, 2]]);
export function osprey(P) {
  P('body', 'nose', 'Cockpit', [6.6, 2, 0], b => b.geo(TILT(6, 8.5).translate(-6.6, -2, 0), GR).geo(TILT(6.3, 7.65, 30, 87, .02).translate(-6.6, -2, 0), C.glass).geo(TILT(6.3, 7.65, 93, 150, .02).translate(-6.6, -2, 0), C.glass).tube([1.4, .2, .6], [3.4, .2, .6], .06, C.steel), { shell: true });
  P('body', 'skin', 'Cabin', [1.4, 2, 0], b => { b.geo(TILT(-3.2, 6).translate(-1.4, -2, 0), GR); for (const x of [-3, -1, 1, 3]) mirror(s => b.cyl(.2, .2, .05, x, .35, s * 1.17, C.glass, 'z')); }, { shell: true });
  P('cabin', 'troopseats', 'Side-facing seats', [1.4, 1.1, 0], b => { for (let k = -5; k < 6; k++) mirror(s => seat(b, k * .75, 0, s * .7, '#7a7050')); });
  P('body', 'ramp', 'Rear ramp', [-3.7, 1, 0], b => b.box(2.6, .14, 1.9, -1.2, .5, 0, GRD, [0, 0, -.4]), { op: pose('Lower ramp', 'Raise ramp', 2, (k, t, d) => d.r.z = smooth(k) * .72) });
  P('body', 'tailboom', 'Tail', [-7, 2.9, 0], b => { b.geo(TILT(-8.8, -3.2).translate(7, -2.9, 0), GR).box(1.4, .14, 5.4, -1.3, .5, 0, GR); mirror(s => b.side([[-.4, -.2], [-1.8, -.2], [-2.2, 2.3], [-1.2, 2.3]], s * 2.7 - .08, s * 2.7 + .08, GR)); });
  P('body', 'wing', 'Wing', [1, 3.35, 0], b => b.geo(wing(2.6, 2.5, 13.8, .42, 0), GR).sph(1, 0, 0, 0, GR, 1.9, .42, 1.2, 18), { op: pose('Rotate wing for storage', 'Unstow wing', 5, (k, t, d) => { d.r.y = smooth(k) * 1.5; }) });
  mirror(s => {
    const n = P('power', 'nacelle', `Tilting engine pod, ${SIDE(s)}`, [1, 3.4, s * 7], b => b.geo(shell([[2.4, 0, .4, .4, 2], [1.4, 0, .6, .62, 2.2], [0, .1, .72, .85, 2.6], [-1.2, .1, .6, .68, 2.4], [-1.9, 0, .42, .45, 2]])().rotateZ(Math.PI / 2), GRD).cyl(.4, .44, .3, 0, -1.95, 0, C.dark), { op: pose('Tilt forward for flight', 'Tilt up for landing', 4, (k, t, d) => d.r.z = -smooth(k) * 1.5) });
    P('rotors', 'proprotor', `Proprotor, ${SIDE(s)}`, [1, 5.9, s * 7], b => { b.sph(.45, 0, .1, 0, C.dark, 1, 1.3, 1); blade(b, 3, .3, 5.8, .75, GD, 'y', .25); }, { parent: n, op: spin('y', s * 16, 'Spin rotor', 'Stop rotor') });
    P('gear', 'maingear', `Main gear, ${SIDE(s)}`, [-1.2, .4, s * 1.7], b => { wheel(b, .4, .24, -.3, 0, 0); wheel(b, .4, .24, .3, 0, 0); b.tube([0, 0, 0], [0, 1, -s * .4], .1, C.steel).box(3, .8, .8, 0, 1.2, -s * .3, GRD); });
  });
  P('power', 'crossshaft', 'Cross-wing driveshaft', [1, 3.36, 0], b => b.cyl(.09, .09, 13.4, 0, 0, 0, C.bronze, 'z', 8), { op: spin('z', 12, 'Turn shaft', 'Stop shaft') });
  P('gear', 'nosegear', 'Nose gear', [6.2, .32, 0], b => { mirror(s => wheel(b, .32, .18, 0, 0, s * .2)); b.tube([0, 0, 0], [0, .9, 0], .09, C.steel); });
  P('people', 'pilot', 'Two pilots', [6.2, 1.1, 0], b => mirror(s => person(b, '#5c6650', '#5c6650', '#d8d8cf', 0, 0, s * .5, true)));
}

const JET = shell([[9.1, 1.9, .03, .03, 2], [8.4, 1.93, .2, .2, 2], [6.6, 2.02, .5, .52, 2.1], [4.8, 2.12, .62, .68, 2.3], [3, 2.12, .8, .72, 2.6], [1, 2.08, 1.2, .72, 3.2], [-3, 2.02, 1.28, .66, 3.4], [-6, 1.98, 1.15, .56, 3], [-7.6, 1.96, .95, .42, 2.8]]);
export function hornet(P) {
  P('body', 'nose', 'Radar nose', [7.4, 2, 0], b => b.geo(JET(6.4, 9.1).translate(-7.4, -2, 0), GRD), { shell: true });
  P('body', 'skin', 'Fuselage', [0, 2, 0], b => { b.geo(JET(-7.6, 6.4).translate(0, -2, 0), GR); mirror(s => b.geo(new THREE.ExtrudeGeometry(new THREE.Shape([[5.4, .4], [3, 1.3], [1.6, 1.5], [1.6, .4]].map(q => new THREE.Vector2(q[0], s * q[1]))), bevel(.1)).rotateX(Math.PI / 2).translate(0, .22, 0), GR).box(.5, .8, .6, 1.9, -.3, s * 1.1, C.black, [0, 0, .3])); }, { shell: true });
  P('cockpit', 'canopy', 'Canopy', [4.2, 2.75, 0], b => b.sph(.62, 0, 0, 0, C.glass, 2.4, .95, .78, 26), { op: pose('Open canopy', 'Close canopy', 2, (k, t, d) => { d.r.z = smooth(k) * .55; d.p.y = smooth(k) * .8; }) });
  P('people', 'pilot', 'Pilot', [4, 1.7, 0], b => person(b, '#5c6650', '#5c6650', '#d8d8cf', 0, 0, 0, true));
  mirror(s => {
    P('body', 'wing', `Wing, ${SIDE(s)}`, [-1.2, 2.2, s * 1.2], b => b.geo(new THREE.ExtrudeGeometry(new THREE.Shape([[3.4, 0], [.4, 3.6], [-1.9, 3.6], [-2.4, 0]].map(q => new THREE.Vector2(q[0], s * q[1]))), { depth: .14, bevelEnabled: true, bevelThickness: .04, bevelSize: .05, bevelOffset: -.05, bevelSegments: 2 }).rotateX(Math.PI / 2), GR));
    P('body', 'foldwing', `Folding wing tip, ${SIDE(s)}`, [-1.2, 2.2, s * 4.8], b => b.geo(new THREE.ExtrudeGeometry(new THREE.Shape([[.4, 0], [-.7, 2], [-2, 2], [-1.9, 0]].map(q => new THREE.Vector2(q[0], s * q[1]))), { depth: .14, bevelEnabled: true, bevelThickness: .04, bevelSize: .05, bevelOffset: -.05, bevelSegments: 2 }).rotateX(Math.PI / 2), GRD), { op: pose('Fold wing', 'Spread wing', 2, (k, t, d) => d.r.x = -s * smooth(k) * 1.7) });
    P('body', 'fin', `Tail fin, ${SIDE(s)}`, [-6, 2.4, s * 1.1], b => b.geo(new THREE.ExtrudeGeometry(new THREE.Shape([[1.3, 0], [-.6, 2.5], [-1.7, 2.5], [-1.4, 0]].map(q => new THREE.Vector2(...q))), { depth: .1, bevelEnabled: true, bevelThickness: .04, bevelSize: .05, bevelOffset: -.05, bevelSegments: 2 }).rotateX(s * .35), GR));
    P('body', 'stabilator', `Tailplane, ${SIDE(s)}`, [-7.4, 1.9, s * 1.2], b => b.geo(new THREE.ExtrudeGeometry(new THREE.Shape([[1.3, 0], [-.6, 2.3], [-1.6, 2.3], [-1.3, 0]].map(q => new THREE.Vector2(q[0], s * q[1]))), { depth: .1, bevelEnabled: true, bevelThickness: .04, bevelSize: .05, bevelOffset: -.05, bevelSegments: 2 }).rotateX(Math.PI / 2), GR), { op: pose('Pitch', 'Level', 1, (k, t, d) => d.r.z = k * .3 * Math.sin(t * 1.5)) });
    P('power', 'jet', `Jet engine, ${SIDE(s)}`, [-5.4, 1.95, s * .6], b => b.cyl(.48, .5, 4.4, .4, 0, 0, C.steel, 'x').cyl(.52, .36, .9, -2.2, 0, 0, C.dark, 'x'));
    P('gear', 'maingear', `Main gear, ${SIDE(s)}`, [-2.4, .38, s * 1.55], b => { wheel(b, .38, .28); b.tube([0, 0, -s * .15], [.2, 1.2, -s * .5], .1, C.white); });
  });
  P('gear', 'nosegear', 'Nose gear with catapult bar', [4.6, .28, 0], b => { mirror(s => wheel(b, .28, .16, 0, 0, s * .2)); b.tube([0, 0, 0], [0, 1.3, 0], .1, C.white).tube([.1, .4, 0], [.9, .1, 0], .05, C.yellow); });
  P('gear', 'tailhook', 'Tailhook', [-5.2, 1.4, 0], b => { b.tube([0, 0, 0], [-2.8, -.1, 0], .06, C.white).box(.25, .2, .16, -2.8, -.15, 0, C.black); }, { op: pose('Drop hook', 'Raise hook', 1.5, (k, t, d) => d.r.z = smooth(k) * .42) });
}

export function rhib(P) {
  P('hull', 'keel', 'Rigid hull', [0, 0, 0], b => b.geo(BOAT(undefined, undefined, 180, 360).translate(0, -.12, 0), C.dark).box(.14, .8, 2.2, -5.15, .35, 0, C.dark));
  mirror(s => P('hull', 'tube', `Inflatable tube, ${SIDE(s)}`, [0, .85, s * 1.4], b => { b.geo(collar(s, .36, 0).translate(0, 0, -s * 1.4), C.rubber).sph(.36, -5.4, 0, -s * .02, C.rubber).sph(.37, 5.58, .38, -s * 1.4, C.rubber); for (let k = 0; k < 5; k++) b.cyl(.38, .38, .08, -4.4 + k * 1.4, 0, -s * 0, C.dark, 'x', 16); }));
  P('hull', 'deck', 'Deck', [-1, .76, 0], b => b.box(8, .08, 2.1, 0, 0, 0, C.haze));
  P('helm', 'console', 'Steering console', [-.4, .8, 0], b => b.box(.7, 1.15, 1.2, 0, .58, 0, C.haze).box(.05, .5, 1.1, .3, 1.4, 0, C.glass, [0, 0, .3]).torus(.2, .025, -.42, 1, .3, C.black, 'x').box(.02, .24, .34, -.36, 1, -.25, '#4fb0a0'));
  for (let r = 0; r < 4; r++) P('helm', 'shockseat', `Shock-absorbing seats, row ${r + 1}`, [-1.3 - r * .85, .8, 0], b => mirror(s => b.cyl(.06, .06, .5, 0, .25, s * .45, C.steel).box(.45, .14, .4, 0, .55, s * .45, C.black).box(.08, .55, .4, -.22, .85, s * .45, C.black)), { op: pose('Bounce seats', 'Stop', 1, (k, t, d) => d.p.y = k * .09 * Math.abs(Math.sin(t * 5 + r))) });
  P('people', 'coxswain', 'Coxswain', [-1.05, .8, .45], b => person(b, '#2c3a4d', '#2c3a4d', C.black));
  P('people', 'boatcrew', 'Boat crew', [0, .8, 0], b => { person(b, C.orange, '#2c3a4d', C.black, -1.05, 0, -.45); person(b, C.orange, '#2c3a4d', C.black, 2, 0, .2); });
  mirror(s => P('power', 'diesel', `Diesel engine, ${SIDE(s)}`, [-4.3, 1.05, s * .5], b => { b.box(1.3, .6, .6, 0, 0, 0, C.green); for (let k = 0; k < 4; k++) b.cyl(.09, .09, .2, -.45 + k * .3, .38, 0, C.steel); }, { enter: 'diesel', op: pose('Run engine', 'Stop engine', 1, (k, t, d) => d.p.y = k * .015 * Math.sin(t * 40)) }));
  P('power', 'enginecover', 'Engine cover', [-5, .82, 0], b => b.box(1.7, .85, 1.95, .75, .42, 0, C.haze), { shell: true, op: pose('Lift cover', 'Close cover', 2, (k, t, d) => d.r.z = smooth(k) * 1.2) });
  mirror(s => P('power', 'drive', `Water jet, ${SIDE(s)}`, [-5.45, .15, s * .5], b => b.cyl(.26, .2, .7, 0, 0, 0, C.steel, 'x').cyl(.2, .24, .2, -.4, 0, 0, C.dark, 'x'), { op: pose('Steer', 'Center', 1.5, (k, t, d) => d.r.y = k * .45 * Math.sin(t * 1.4)) }));
  P('helm', 'arch', 'Radar arch', [-3.6, .8, 0], b => { mirror(s => b.tube([0, 0, s * .98], [-.4, 2.3, s * .75], .06, C.light)); b.tube([-.4, 2.3, -.75], [-.4, 2.3, .75], .06, C.light).tube([-.4, 2.3, .6], [-.6, 4, .6], .02, C.white); });
  P('helm', 'smallradar', 'Small radar', [-4, 3.25, 0], b => b.cyl(.3, .3, .2, 0, 0, 0, C.white, 'y', 20), { op: spin('y', 3, 'Rotate radar', 'Stop radar') });
  P('hull', 'liftsling', 'Lifting sling', [-.6, 1, 0], b => { for (const x of [-3, 3]) mirror(s => b.tube([x, 0, s * .9], [0, 3.6, 0], .025, C.yellow)); b.torus(.16, .04, 0, 3.75, 0, C.steel); }, { op: pose('Take the weight', 'Slacken', 1, (k, t, d) => d.p.y = smooth(k) * .35) });
}

export function lifeboat(P) {
  P('hull', 'keel', 'Lower hull', [0, 0, 0], b => b.sph(1.6, 0, .5, 0, C.orange, 2.7, .8, .95, 24).box(6.4, .3, .2, 0, -.7, 0, C.black));
  P('hull', 'canopy', 'Enclosed canopy', [0, 1.1, 0], b => { b.geo(new THREE.SphereGeometry(1.6, 26, 10, 0, 6.2832, 0, 1.5708).scale(2.62, .85, .94), C.orange); for (const x of [-1.6, 0, 1.6]) mirror(s => b.box(.6, .3, .1, x, .62, s * 1.22, C.glass)); }, { shell: true, op: pose('Lift canopy', 'Close canopy', 2.5, (k, t, d) => d.p.y = smooth(k) * 2.8) });
  P('hull', 'hatch', 'Side hatch', [.8, 1.55, -1.48], b => b.box(1, .8, .1, 0, 0, 0, C.white), { op: pose('Open hatch', 'Close hatch', 1.5, (k, t, d) => { d.p.x = smooth(k) * 1.1; d.p.z = -.12 * smooth(k * 4); }) });
  P('hull', 'fender', 'Rubbing strake', [0, .95, 0], b => mirror(s => b.box(5.6, .2, .16, 0, 0, s * 1.46, C.black)));
  P('inside', 'bench', 'Bench seating', [0, .3, 0], b => { mirror(s => b.box(5.4, .4, .5, 0, .2, s * .95, C.white)); b.box(4.6, .4, .5, .2, .2, 0, C.white); });
  P('people', 'survivor', 'Seated evacuees', [0, .25, 0], b => { for (let k = -3; k < 4; k++) mirror(s => person(b, C.orange, '#2c3a4d', '#5b4636', k * .72, 0, s * .9, true)); });
  P('inside', 'conning', 'Steering position', [-2.4, 1.95, 0], b => b.box(1.2, .8, 1.1, 0, .2, 0, C.orange).box(1.24, .32, 1.14, 0, .3, 0, C.glass), { shell: true });
  P('power', 'diesel', 'Diesel engine', [-2.2, .15, 0], b => { b.box(1, .6, .6, 0, 0, 0, C.green); for (let k = 0; k < 3; k++) b.cyl(.09, .09, .2, -.3 + k * .3, .38, 0, C.steel); }, { enter: 'diesel', op: pose('Run engine', 'Stop engine', 1, (k, t, d) => d.p.y = k * .015 * Math.sin(t * 40)) });
  P('power', 'prop', 'Propeller', [-4.1, -.25, 0], b => { b.cyl(.09, .11, .25, 0, 0, 0, C.bronze, 'x'); blade(b, 3, .05, .36, .2, C.bronze, 'x', .5); }, { op: spin('x', 12, 'Turn propeller', 'Stop propeller') });
  P('inside', 'supplies', 'Survival supplies', [2.6, .3, 0], b => { b.box(.7, .5, 1, 0, .2, 0, C.yellow).box(.4, .3, .4, 0, .6, .2, C.white); });
  for (const x of [-3, 3]) P('hull', 'liftsling', `Release hook, ${x > 0 ? 'bow' : 'stern'}`, [x, 1.7, 0], b => b.box(.2, .7, .2, 0, 0, 0, C.steel).torus(.17, .05, 0, .5, 0, C.steel), { op: pose('Release hook', 'Reset hook', 1, (k, t, d) => d.r.z = smooth(k) * 1.1) });
}

export function forklift(P) {
  P('body', 'chassis', 'Chassis', [0, .35, 0], b => b.box(2, .4, 1.05, 0, .1, 0, C.yellow));
  P('body', 'counterweight', 'Counterweight', [-1.1, .4, 0], b => b.box(.6, 1, 1.15, 0, .35, 0, C.dark));
  P('body', 'hood', 'Engine hood', [-.4, .95, 0], b => b.box(1, .4, .95, 0, .1, 0, C.yellow), { shell: true, op: pose('Lift hood', 'Close hood', 1.5, (k, t, d) => { d.r.z = smooth(k) * 1.1; d.p.y = smooth(k) * .55; d.p.x = -.4 * smooth(k); }) });
  P('power', 'diesel', 'Engine', [-.4, .85, 0], b => { b.box(.7, .35, .5, 0, 0, 0, C.green); for (let k = 0; k < 3; k++) b.cyl(.06, .06, .12, -.2 + k * .2, .2, 0, C.steel); }, { enter: 'diesel', op: pose('Run engine', 'Stop engine', 1, (k, t, d) => d.p.y = k * .01 * Math.sin(t * 40)) });
  P('body', 'fseat', 'Driver seat', [-.35, 1.2, 0], b => b.box(.5, .1, .5, 0, .08, 0, C.black).box(.1, .5, .5, -.24, .35, 0, C.black));
  P('people', 'driver', 'Driver', [-.3, .82, 0], b => person(b, '#4d6f8f', '#3b4148', C.yellow, 0, 0, 0, true));
  P('body', 'cage', 'Overhead guard', [-.2, .8, 0], b => { for (const x of [-.8, .75]) for (const z of [-.48, .48]) b.tube([x, 0, z], [x * .85, 1.5, z], .035, C.black); for (let k = 0; k < 7; k++) b.box(.05, .04, .98, -.68 + k * .22, 1.5, 0, C.black); });
  P('lift', 'mast', 'Lift mast', [1.12, .1, 0], b => { mirror(s => b.box(.12, 2.1, .1, 0, 1.05, s * .38, C.dark)); b.box(.1, .1, .8, 0, 2.05, 0, C.dark); });
  P('lift', 'cylinder', 'Hydraulic cylinder', [1.1, .2, 0], b => b.cyl(.06, .06, 1.7, 0, .85, 0, C.steel));
  const c = P('lift', 'carriage', 'Carriage', [1.25, .15, 0], b => { b.box(.08, .5, .95, 0, .3, 0, C.black); }, { op: pose('Raise', 'Lower', 2.5, (k, t, d) => d.p.y = smooth(k) * 1.5) });
  mirror(s => P('lift', 'fork', `Fork, ${SIDE(s)}`, [1.35, .1, s * .28], b => b.box(1.15, .05, .12, .55, 0, 0, C.steel).box(.06, .6, .12, 0, .3, 0, C.steel), { parent: c }));
  P('lift', 'pallet', 'Pallet of stores', [1.95, .16, 0], b => { b.box(1.1, .1, 1.1, 0, .02, 0, '#a98353').box(1, .7, 1, 0, .45, 0, '#c4a574').box(1.02, .08, .1, 0, .5, 0, C.dark); }, { parent: c });
  for (const [x, r] of [[.85, .36], [-.9, .28]]) mirror(s => P('body', 'fwheel', `${x > 0 ? 'Drive' : 'Steering'} wheel, ${SIDE(s)}`, [x, r, s * .58], b => wheel(b, r, .24), { op: spin('z', -4, 'Turn wheel', 'Stop wheel') }));
}

export function turboshaft(P) {
  P('air', 'intake', 'Air intake', [1.05, 0, 0], b => b.cyl(.3, .22, .3, 0, 0, 0, C.light, 'x', 26).cyl(.06, .1, .4, .1, 0, 0, C.dark, 'x'), { shell: true });
  for (let i = 0; i < 5; i++) P('air', 'compressor', `Compressor stage ${i + 1}`, [.8 - i * .12, 0, 0], b => { b.cyl(.1, .1, .06, 0, 0, 0, C.steel, 'x'); for (let k = 0; k < 18; k++) b.geo(new THREE.BoxGeometry(.035, .13 - i * .012, .015).rotateY(.6).translate(0, .155 - i * .006, 0).rotateX(k * Math.PI / 9), C.steel); }, { op: spin('x', 16, 'Spin stage', 'Stop stage') });
  P('air', 'impeller', 'Centrifugal impeller', [.17, 0, 0], b => { b.cyl(.08, .2, .14, 0, 0, 0, C.steel, 'x', 24); for (let k = 0; k < 12; k++) b.geo(new THREE.BoxGeometry(.12, .1, .01).translate(-.01, .14, 0).rotateX(k * Math.PI / 6), C.light); }, { op: spin('x', 16, 'Spin impeller', 'Stop impeller') });
  P('heat', 'combustor', 'Combustion chamber', [-.1, 0, 0], b => { b.torus(.2, .075, 0, 0, 0, C.orange, 'x'); for (let k = 0; k < 12; k++) b.geo(new THREE.CylinderGeometry(.012, .012, .1, 6).translate(0, .31, 0).rotateX(k * Math.PI / 6), C.bronze); }, { op: pose('Light burner', 'Shut off fuel', 1, (k, t, d) => { const v = 1 + k * .06 * Math.sin(t * 24); d.s.set(v, v, v); }) });
  for (let i = 0; i < 2; i++) P('heat', 'hpturbine', `Gas generator turbine ${i + 1}`, [-.32 - i * .11, 0, 0], b => { b.cyl(.11, .11, .06, 0, 0, 0, C.bronze, 'x'); for (let k = 0; k < 22; k++) b.geo(new THREE.BoxGeometry(.04, .09, .016).rotateY(-.6).translate(0, .15, 0).rotateX(k * Math.PI / 11), C.bronze); }, { op: spin('x', 16, 'Spin turbine', 'Stop turbine') });
  for (let i = 0; i < 2; i++) P('drive', 'pturbine', `Power turbine ${i + 1}`, [-.6 - i * .12, 0, 0], b => { b.cyl(.11, .11, .06, 0, 0, 0, C.blue, 'x'); for (let k = 0; k < 24; k++) b.geo(new THREE.BoxGeometry(.04, .13, .016).rotateY(-.6).translate(0, .17, 0).rotateX(k * Math.PI / 12), C.blue); }, { op: spin('x', 9, 'Spin turbine', 'Stop turbine') });
  P('drive', 'outshaft', 'Output shaft', [.28, 0, 0], b => b.cyl(.035, .035, 2.3, 0, 0, 0, C.yellow, 'x', 10), { op: spin('x', 9, 'Turn shaft', 'Stop shaft') });
  P('drive', 'exhaust', 'Exhaust', [-1, 0, 0], b => { const g = new THREE.CylinderGeometry(.24, .29, .5, 26, 1, true).rotateZ(-Math.PI / 2); b.geo(g, C.dark).geo(g.clone().scale(.96, .94, .94), C.black); }, { shell: true });
  P('case', 'casing', 'Outer casing', [-.05, 0, 0], b => { b.cyl(.3, .3, 1.2, .1, 0, 0, C.haze, 'x', 26).cyl(.33, .33, .05, .4, 0, 0, C.dark, 'x', 26).cyl(.33, .33, .05, -.3, 0, 0, C.dark, 'x', 26); }, { shell: true, op: pose('Lift casing', 'Refit casing', 2, (k, t, d) => d.p.y = smooth(k) * .95) });
  P('case', 'control', 'Fuel and control unit', [.45, .42, 0], b => b.box(.5, .14, .3, 0, 0, 0, C.green).tube([-.2, 0, .1], [-.55, -.12, .12], .02, C.steel));
}

export function diesel(P) {
  P('block', 'block', 'Engine block', [0, 0, 0], b => { b.box(3.6, 1, 1.3, 0, .1, 0, C.green).box(3.6, .5, 1, 0, -.6, 0, '#4a5442'); }, { shell: true });
  P('block', 'sump', 'Oil sump', [0, -1, 0], b => b.box(3.4, .34, .9, 0, 0, 0, C.dark));
  P('motion', 'crank', 'Crankshaft', [0, -.35, 0], b => { b.cyl(.09, .09, 4, 0, 0, 0, C.steel, 'x'); for (let i = 0; i < 6; i++) { const a = i * 2.094; b.geo(new THREE.BoxGeometry(.24, .5, .22).translate(0, .1, 0).rotateX(a).translate(-1.45 + i * .58, 0, 0), C.dark); } }, { op: spin('x', 5, 'Turn crankshaft', 'Stop crankshaft') });
  for (let i = 0; i < 6; i++) {
    const x = -1.45 + i * .58;
    P('motion', 'piston', `Piston ${i + 1}`, [x, .75, 0], b => { b.cyl(.21, .21, .3, 0, 0, 0, C.light, 'y', 18).box(.08, .72, .1, 0, -.48, 0, C.steel); for (const y of [.05, .1]) b.cyl(.215, .215, .02, 0, y, 0, C.black, 'y', 18); }, { op: pose('Move piston', 'Stop piston', 1.5, (k, t, d) => d.p.y = k * .16 * Math.sin(t * 5 + i * 2.094)) });
    P('top', 'cylhead', `Cylinder head ${i + 1}`, [x, 1.25, 0], b => b.box(.5, .34, .95, 0, 0, 0, C.haze).cyl(.05, .05, .3, 0, .3, 0, C.bronze), { shell: true, op: pose('Lift head', 'Refit head', 1.5, (k, t, d) => d.p.y = smooth(k) * .8) });
    P('top', 'injector', `Fuel injector ${i + 1}`, [x, 1.5, .3], b => b.cyl(.04, .02, .36, 0, 0, 0, C.yellow));
  }
  P('top', 'manifold', 'Exhaust manifold', [0, 1.05, -.82], b => { b.cyl(.14, .14, 3.5, 0, 0, 0, C.bronze, 'x'); for (let i = 0; i < 6; i++) b.tube([-1.45 + i * .58, 0, 0], [-1.45 + i * .58, .1, .34], .08, C.bronze); });
  P('top', 'turbo', 'Turbocharger', [2.05, 1.1, -.7], b => b.torus(.26, .13, 0, 0, 0, C.steel, 'x').cyl(.15, .22, .4, .22, 0, 0, C.dark, 'x'), { op: spin('x', 14, 'Spin turbo', 'Stop turbo') });
  P('motion', 'flywheel', 'Flywheel', [-2.05, -.35, 0], b => { b.cyl(.6, .6, .16, 0, 0, 0, C.dark, 'x', 30); for (let k = 0; k < 6; k++) b.cyl(.05, .05, .2, 0, Math.cos(k * 1.047) * .42, Math.sin(k * 1.047) * .42, C.steel, 'x', 8); }, { op: spin('x', 5, 'Turn flywheel', 'Stop flywheel') });
}
