// Side-view rigs. The body travels over planted feet in a tracking view.
// Angles are in radians and positive y points down toward the ground.
type Pen = CanvasRenderingContext2D;
type Point = [number, number];
type Step = [
  phase: number,
  x: number,
  lift: number,
  pitch: number,
  bend: number,
];
const { cos, sin, hypot, PI, sqrt } = Math;
const tau = 2 * PI;
const add = (p: Point, x: number, y: number): Point => [p[0] + x, p[1] + y];
const mix = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
const turn = (p: Point, a: number, x: number, y: number) =>
  add(p, x * cos(a) - y * sin(a), x * sin(a) + y * cos(a));

// The first interval is stance. Use constant ground speed throughout it,
// then pass through push-off, folding and reach with matching end tangents.
function step(keys: Step[], phase: number) {
  const t = phase - Math.floor(phase);
  const start = keys[0],
    end = keys[1];
  let i = 0;
  while (i + 1 < keys.length && t >= keys[i + 1][0]) i++;
  const wrap: Step = [1, start[1], start[2], start[3], start[4]];
  const a = keys[i],
    b = keys[i + 1] ?? wrap;
  const length = b[0] - a[0],
    u = (t - a[0]) / length;
  function velocity(index: number, k: number) {
    if (index < 2 || index === keys.length)
      return k === 1 ? (end[1] - start[1]) / end[0] : 0;
    const before = keys[index - 1],
      after = keys[index + 1] ?? wrap;
    return (after[k] - before[k]) / (after[0] - before[0]);
  }
  const at = (k: number) =>
    a[k] +
    (b[k] - a[k]) * u * u * (3 - 2 * u) +
    length * u * (1 - u) * ((1 - u) * velocity(i, k) - u * velocity(i + 1, k));
  return { x: at(1), lift: at(2), pitch: at(3), bend: at(4) };
}

// Use the requested bend at the wrist or hock to solve the other joint.
// The soft limit keeps a nearly straight limb from snapping at full reach.
function leg(
  root: Point,
  foot: Point,
  lengths: [upper: number, middle: number, lower: number],
  bend: number,
  front: boolean,
) {
  const [upper, middle, lower] = lengths;
  const dx = foot[0] - root[0],
    dy = foot[1] - root[1],
    d = hypot(dx, dy);
  const spanSquared = middle ** 2 + lower ** 2 + 2 * middle * lower * cos(bend);
  const reach = (d * d + upper * upper - spanSquared) / (2 * d);
  const edge = upper * 0.94;
  const along =
    Math.abs(reach) < edge
      ? reach
      : Math.sign(reach) *
        (upper - (upper - edge) ** 2 / (Math.abs(reach) + upper - 2 * edge));
  const side = (front ? 1 : -1) * sqrt(Math.max(0, upper ** 2 - along ** 2));
  const knee = add(
    root,
    (dx * along - dy * side) / d,
    (dy * along + dx * side) / d,
  );
  const axis = mix(
    knee,
    foot,
    (middle * (middle + lower * cos(bend))) / spanSquared,
  );
  const h = ((front ? 1 : -1) * middle * lower * sin(bend)) / spanSquared;
  const ankle = add(axis, h * (foot[1] - knee[1]), -h * (foot[0] - knee[0]));
  return { knee, ankle };
}

function round(c: Pen, p: Point, r: number) {
  c.beginPath();
  c.arc(...p, r, 0, tau);
  c.fill();
}
// A curved muscle or tendon between two joint centres.
function limb(
  c: Pen,
  a: Point,
  b: Point,
  r: number,
  s: number,
  belly = 0,
  bow = 0,
) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    d = hypot(dx, dy) || 1;
  const at = (t: number, w: number): Point =>
    add(a, t * dx - (w * dy) / d, t * dy + (w * dx) / d);
  c.beginPath();
  c.moveTo(...at(0, r));
  c.bezierCurveTo(
    ...at(0.34, r + belly + bow),
    ...at(0.7, s + 0.4 * belly + bow),
    ...at(1, s),
  );
  c.lineTo(...at(1, -s));
  c.bezierCurveTo(
    ...at(0.7, -s - 0.4 * belly + bow),
    ...at(0.34, -r - belly + bow),
    ...at(0, -r),
  );
  c.fill();
  round(c, a, r);
  round(c, b, s);
}

// Staggered pairs give a gathered and an extended airborne phase.
const frontPaw: Step[] = [
  [0, 817, 0, 0, 0.13],
  [0.2, 517, 0, 0, 0.13],
  [0.3, 407, 68, 1.38, 0.65],
  [0.4, 412, 125, 2.13, 1.18],
  [0.52, 532, 129, 2.36, 2.09],
  [0.63, 694, 109, 1.47, 1.77],
  [0.75, 868, 138, 0.44, 0.64],
  [0.83, 933, 174, -0.04, 0.17],
  [0.92, 914, 86, -0.12, 0.11],
];
const backPaw: Step[] = [
  [0, 516, 0, 0, 0.79],
  [0.2, 216, 0, 0, 0.79],
  [0.3, 94, 71, 1.97, 0.29],
  [0.39, 65, 140, 2.65, 0.3],
  [0.48, 92, 161, 2.71, 0.93],
  [0.6, 218, 122, 1.76, 1.98],
  [0.69, 358, 105, 0.96, 2.2],
  [0.8, 512, 104, 0.13, 1.65],
  [0.91, 589, 60, -0.21, 0.82],
];

// On the near side carve a tapered fold into the motion mask. It follows
// the upper joint so the leg is still readable against the chest or flank.
function fold(c: Pen, root: Point, joint: Point, front: boolean, size: number) {
  const sign = front ? -1 : 1;
  const start = add(root, sign * 21 * size, -54 * size);
  const end = add(
    mix(root, joint, 0.65),
    sign * 30 * size,
    front ? 0 : -10 * size,
  );
  const mid = mix(start, end, 0.48);
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.beginPath();
  c.moveTo(...start);
  c.quadraticCurveTo(...add(mid, sign * 31 * size, -18 * size), ...end);
  c.quadraticCurveTo(...add(mid, sign * 64 * size, -31 * size), ...start);
  c.fill();
  c.restore();
}

function dogLeg(c: Pen, root: Point, t: number, front: boolean, near = false) {
  const { x, lift, bend, pitch } = step(front ? frontPaw : backPaw, t);
  const paw: Point = [x, 505 - lift];
  const { knee, ankle } = leg(
    root,
    paw,
    front ? [104, 112, 61] : [107, 109, 92],
    bend,
    front,
  );
  limb(c, root, knee, front ? 48 : 63, front ? 26 : 30, 10, front ? -6 : 11);
  limb(c, knee, ankle, front ? 23 : 28, front ? 14 : 16, 1, front ? 3 : -7);
  limb(c, ankle, paw, 13, 12, -1, 1);
  if (near) fold(c, root, knee, front, 0.68);
  c.save();
  c.translate(...paw);
  c.rotate(pitch);
  c.beginPath();
  c.moveTo(-11, -4);
  c.quadraticCurveTo(-15, 12, -5, 15);
  c.lineTo(32, 15);
  c.quadraticCurveTo(43, 13, 31, 3);
  c.lineTo(37, 5);
  c.quadraticCurveTo(33, -7, 23, -7);
  c.quadraticCurveTo(5, -9, 1, -14);
  c.fill();
  c.restore();
}

function dogTail(c: Pen, p: Point, t: number, a: number) {
  const roll = sin(t - 0.82),
    wave = sin(t - 1.84),
    tip = sin(t - 2.56) + 0.25 * sin(a);
  c.save();
  c.translate(...p);
  c.beginPath();
  c.moveTo(-27, -63);
  c.bezierCurveTo(
    -118,
    -57 + 48 * roll,
    -166,
    -133 + 61 * wave,
    -253,
    -97 + 51 * tip,
  );
  c.quadraticCurveTo(-204, -94 + 52 * tip, -185, -72 + 57 * wave);
  c.lineTo(-210, -72 + 54 * wave);
  c.quadraticCurveTo(-162, -55 + 53 * wave, -133, -29 + 48 * roll);
  c.lineTo(-147, -34 + 48 * roll);
  c.quadraticCurveTo(-112, 6 + 29 * roll, -32, -3);
  c.fill();
  c.restore();
}

function dogHead(c: Pen, p: Point, t: number) {
  c.save();
  c.translate(...p);
  c.rotate(0.08 * sin(t - 0.48) + 0.05 * sin(2 * t + 0.8));
  c.beginPath();
  c.moveTo(-63, 20);
  c.bezierCurveTo(-64, -24, -56, -70, -7, -73);
  c.quadraticCurveTo(38, -79, 57, -42);
  c.quadraticCurveTo(61, -33, 72, -33);
  c.lineTo(108, -29);
  c.quadraticCurveTo(124, -36, 130, -27);
  c.quadraticCurveTo(134, -27, 128, -10);
  c.quadraticCurveTo(123, 5, 103, 7);
  c.quadraticCurveTo(83, 10, 40, 4);
  c.quadraticCurveTo(64, 23, 103, 19);
  c.quadraticCurveTo(99, 43, 52, 41);
  c.quadraticCurveTo(-5, 36, -33, 58);
  c.closePath();
  c.fill();
  const flap = sin(t - 0.53) + 0.38 * sin(2 * t);
  c.beginPath();
  c.moveTo(89, 28);
  c.bezierCurveTo(
    98,
    59,
    73 + 13 * flap,
    80 + 6 * flap,
    68 + 14 * flap,
    61 + 9 * flap,
  );
  c.quadraticCurveTo(68, 45, 62, 30);
  c.fill();
  // The ear catches up to the skull after each landing.
  c.save();
  c.translate(-29, -49);
  c.rotate(0.28 * sin(2 * t - 0.51) + 0.36 * sin(t - 1.3));
  c.beginPath();
  c.moveTo(25, -7);
  c.bezierCurveTo(-30, -40, -74, 10, -133, 0);
  c.quadraticCurveTo(-104, 41, -46, 41);
  c.lineTo(-60, 46);
  c.quadraticCurveTo(-17, 57, 15, 25);
  c.fill();
  c.globalCompositeOperation = "destination-out";
  c.beginPath();
  c.moveTo(24, -5);
  c.quadraticCurveTo(9, 60, -69, 33);
  c.quadraticCurveTo(-7, 44, 24, -5);
  c.fill();
  c.restore();
  c.globalCompositeOperation = "destination-out";
  round(c, [29, -30], 9.5);
  c.restore();
}

export function dog(c: Pen, a: number, beats: number) {
  const t = a * beats - 0.53;
  const reach = cos(t),
    rise = -15 * cos(2 * t + 0.14),
    pitch = 12 * sin(t);
  const hip: Point = [353 - 28 * reach, 241 + rise - pitch];
  const chest: Point = [660 + 26 * reach, 241 + rise + pitch];
  const head = add(
    chest,
    143 + 4 * reach,
    -88 + 17 * reach - 11 * sin(t - 0.4),
  );
  const stride = t / tau;
  dogTail(c, hip, t, a);
  dogLeg(c, hip, stride - 0.5, false);
  dogLeg(c, chest, stride - 0.09, true);
  c.beginPath();
  c.moveTo(...add(hip, -74, 16));
  c.bezierCurveTo(
    ...add(hip, -80, -91),
    ...add(hip, 40, -102 + 24 * reach),
    ...add(chest, -127, -87 + 24 * reach),
  );
  c.bezierCurveTo(
    ...add(chest, -66, -84 + 24 * reach),
    ...add(chest, 19, -74),
    ...add(head, -46, -42),
  );
  c.lineTo(...add(head, 20, 32));
  c.bezierCurveTo(
    ...add(head, -53, 55),
    ...add(chest, 70, 108),
    ...add(chest, -21, 95),
  );
  c.bezierCurveTo(
    ...add(chest, -115, 95),
    ...add(hip, 107, -41),
    ...add(hip, 17, 57),
  );
  c.quadraticCurveTo(...add(hip, -74, 81), ...add(hip, -74, 16));
  c.fill();
  dogLeg(c, hip, stride - 0.58, false, true);
  dogLeg(c, chest, stride - 0.005, true, true);
  dogHead(c, head, t);
}

// The trot alternates diagonal pairs, with a short suspension between them.
// Both planted hooves move at 900 local units per stride.
const frontHoof: Step[] = [
  [0, 829, 0, 0, 0.1],
  [0.36, 505, 0, 0, 0.1],
  [0.45, 465, 56, 1.04, 0.8],
  [0.55, 490, 93, 1.55, 1.66],
  [0.66, 601, 112, 1.39, 2.17],
  [0.76, 748, 119, 0.81, 1.61],
  [0.86, 867, 93, 0.24, 0.71],
  [0.932, 876, 39, -0.08, 0.15],
];
const backHoof: Step[] = [
  [0, 437, 0, 0, 0.63],
  [0.36, 113, 0, 0, 0.63],
  [0.45, 77, 55, 1.18, 0.7],
  [0.56, 122, 95, 1.44, 1.32],
  [0.67, 225, 105, 1.04, 1.66],
  [0.79, 379, 95, 0.39, 1.34],
  [0.92, 469, 48, -0.11, 0.9],
];
function horseLeg(
  c: Pen,
  root: Point,
  t: number,
  front: boolean,
  near = false,
) {
  const { x, lift, bend, pitch } = step(front ? frontHoof : backHoof, t);
  const hoof: Point = [x, 681 - lift];
  const fetlock = turn(hoof, pitch, -19, -42);
  const { knee, ankle } = leg(
    root,
    fetlock,
    front ? [124, 136, 121] : [142, 140, 130],
    bend,
    front,
  );
  limb(
    c,
    root,
    knee,
    front ? 55 : 75,
    front ? 34 : 40,
    front ? 6 : 16,
    front ? -4 : 8,
  );
  limb(c, knee, ankle, front ? 30 : 35, front ? 19 : 22, 3, front ? -1 : -6);
  limb(c, ankle, fetlock, 15, 14, -5);
  round(c, fetlock, 18);
  limb(c, fetlock, hoof, 14, 17);
  if (near) fold(c, root, knee, front, 1);
  c.save();
  c.translate(...hoof);
  c.rotate(pitch);
  c.beginPath();
  c.moveTo(-24, -8);
  c.lineTo(12, -17);
  c.lineTo(32, 12);
  c.quadraticCurveTo(36, 19, 25, 19);
  c.lineTo(-26, 19);
  c.quadraticCurveTo(-32, 17, -24, -8);
  c.fill();
  c.restore();
}

function horseTail(c: Pen, hip: Point, t: number, a: number) {
  const lift = 23 * sin(t * 2 - 0.94),
    wave = 34 * sin(t * 2 - 1.85);
  const sweep = 18 * sin(a) + 14 * sin(t - 2.1);
  c.save();
  c.translate(...hip);
  c.beginPath();
  c.moveTo(-51, -55);
  c.bezierCurveTo(-146, -90, -204, -10 + lift, -235, 69 + wave);
  c.quadraticCurveTo(-190, 3 + lift, -162, 13 + lift);
  c.bezierCurveTo(-219, 49 + wave, -183, 111 + wave, -259 + sweep, 157 + wave);
  c.quadraticCurveTo(-222 + sweep, 154 + wave, -194, 124 + wave);
  c.quadraticCurveTo(-219, 173 + wave, -259 + sweep, 196 + wave);
  c.bezierCurveTo(-154 + sweep, 177 + wave, -161, 49 + lift, -98, 28);
  c.quadraticCurveTo(-132, 53 + lift, -126, 96 + wave);
  c.quadraticCurveTo(-92, 8, -59, 12);
  c.fill();
  c.restore();
}

function mane(c: Pen, poll: Point, withers: Point, t: number) {
  const w = (x: number, y: number, lag: number) =>
    add(poll, x + 6 * cos(2 * t - lag), y + 13 * sin(2 * t - lag));
  c.beginPath();
  c.moveTo(...add(poll, 15, -39));
  c.bezierCurveTo(
    ...add(poll, -69, -92),
    ...w(-130, -16, 0.6),
    ...w(-195, -42, 1.4),
  );
  c.quadraticCurveTo(...w(-168, -13, 1.4), ...w(-119, -17, 1.1));
  c.bezierCurveTo(
    ...w(-166, -10, 1.6),
    ...w(-179, 14, 1.85),
    ...w(-244, -9, 2.1),
  );
  c.quadraticCurveTo(...w(-210, 23, 2.1), ...w(-155, 15, 1.6));
  c.bezierCurveTo(
    ...w(-214, 18, 2.25),
    ...w(-250, 62, 2.75),
    ...w(-295, 29, 2.86),
  );
  c.quadraticCurveTo(...w(-271, 56, 2.6), ...w(-229, 52, 2.25));
  c.quadraticCurveTo(...w(-252, 70, 2.8), ...w(-301, 68, 3.1));
  c.quadraticCurveTo(...add(withers, -38, 9), ...add(withers, 36, 7));
  c.lineTo(...poll);
  c.fill();
}

function horseHead(
  c: Pen,
  poll: Point,
  shoulder: Point,
  withers: Point,
  t: number,
  a: number,
) {
  const angle = 0.079 * sin(2 * t - 0.49) + 0.039 * sin(a + 0.28);
  const face = (x: number, y: number) => turn(poll, angle, x, y);
  const flick = 8 * cos(t - 0.96) + 8 * sin(a);
  mane(c, poll, withers, t);
  c.beginPath();
  c.moveTo(...add(withers, -23, 20));
  c.bezierCurveTo(
    ...add(withers, 68, -31),
    ...face(-124, -76),
    ...face(4, -43),
  );
  // Ears, forelock, bridge of the nose and lips.
  c.quadraticCurveTo(...face(-3, -54), ...face(-5 + flick, -85));
  c.quadraticCurveTo(...face(19, -76), ...face(23, -45));
  c.lineTo(...face(49 + flick, -76));
  c.quadraticCurveTo(...face(50, -52), ...face(44, -32));
  c.quadraticCurveTo(...face(93, -29), ...face(110, 17));
  c.lineTo(...face(82, 2));
  c.bezierCurveTo(...face(104, 41), ...face(133, 75), ...face(153, 97));
  c.quadraticCurveTo(...face(177, 114), ...face(152, 137));
  c.lineTo(...face(138, 146));
  c.lineTo(...face(105, 121));
  c.lineTo(...face(128, 149));
  c.quadraticCurveTo(...face(121, 162), ...face(103, 149));
  c.quadraticCurveTo(...face(83, 108), ...face(24, 86));
  c.quadraticCurveTo(...face(-23, 79), ...face(-43, 51));
  c.bezierCurveTo(
    ...face(-106, 128),
    ...add(shoulder, 64, -58),
    ...add(shoulder, 52, 25),
  );
  c.lineTo(...add(shoulder, -85, 14));
  c.fill();
  c.save();
  c.globalCompositeOperation = "destination-out";
  round(c, face(56, 16), 10);
  round(c, face(133, 109), 7);
  c.beginPath();
  c.moveTo(...face(-16, -5));
  c.quadraticCurveTo(...face(-20, 56), ...face(28, 64));
  c.quadraticCurveTo(...face(-35, 75), ...face(-16, -5));
  c.fill();
  c.restore();
}

export function horse(c: Pen, a: number, beats: number) {
  const t = a * beats - 1.18;
  const stride = t / tau,
    bob = 14 * cos(2 * t - 2.26);
  const hip: Point = [308 + 6 * sin(2 * t), 277 + bob];
  const shoulder: Point = [
    657 + 4 * sin(2 * t - 0.4),
    304 + bob + 5 * sin(2 * t - 0.62),
  ];
  const withers = add(shoulder, -74, -105);
  const poll: Point = [
    789 + 12 * sin(2 * t - 0.44),
    121 + 11 * cos(2 * t - 2.96) + 4 * sin(a),
  ];
  horseTail(c, hip, t, a);
  horseLeg(c, hip, stride + 0.032, false);
  horseLeg(c, shoulder, stride + 0.5, true);
  c.beginPath();
  c.moveTo(...add(hip, -76, 53));
  c.bezierCurveTo(
    ...add(hip, -133, -96),
    ...add(hip, -25, -111),
    ...add(hip, 69, -86),
  );
  c.bezierCurveTo(...add(hip, 193, -55), ...add(withers, -74, -8), ...withers);
  c.bezierCurveTo(
    ...add(shoulder, -10, -95),
    ...add(shoulder, 78, -61),
    ...add(shoulder, 55, 33),
  );
  c.bezierCurveTo(
    ...add(shoulder, 41, 118),
    ...add(shoulder, -70, 143),
    ...add(shoulder, -188, 108),
  );
  c.bezierCurveTo(
    ...add(hip, 66, 82),
    ...add(hip, -27, 144),
    ...add(hip, -76, 53),
  );
  c.fill();
  horseHead(c, poll, shoulder, withers, t, a);
  horseLeg(c, hip, stride + 0.532, false, true);
  horseLeg(c, shoulder, stride, true, true);
}
