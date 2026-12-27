// Local units are isotropic. The body axis points right, with y = 0 at
// the centre of the mask. All motion is periodic, including the slow bank.
type Pen = CanvasRenderingContext2D;
type Point = [number, number];
const { sin, cos, max } = Math;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (p: Point, q: Point, t: number): Point => [
  mix(p[0], q[0], t),
  mix(p[1], q[1], t),
];
const offset = (p: Point, x: number, y: number): Point => [p[0] + x, p[1] + y];

// Length of each primary, starting at the leading edge.
const lengths = [192, 197, 180, 151, 118, 83, 52, 31];

// The far and near sides share one beat. Project each spar separately so
// the wrist folds on recovery and the hand continues past the turnaround.
function wing(c: Pen, phase: number, side: number, roll: number) {
  const bank = side * roll;
  const fold = max(0, -sin(phase - 0.08)) ** 2;
  const drive = max(0, sin(phase)) ** 2;
  const projection = side * 0.63 - 0.14;
  const upper = 0.07 + 0.74 * cos(phase) + bank + 0.16 * fold;
  const fore = 0.03 + 0.71 * cos(phase - 0.31) + bank + 0.2 * fold;
  const elbow: Point = [
    576 - 33 * fold + projection * 123 * cos(upper),
    -11 - 123 * sin(upper),
  ];
  const wrist = offset(
    elbow,
    78 + (-8 - 49 * side) * drive + 41 * fold + projection * 135 * cos(fore),
    -135 * sin(fore),
  );
  const lift = sin(fore);
  const trail = offset(wrist, -168 + 32 * fold, 13 * lift + 21 * sin(phase));
  const back = offset(elbow, -170 + 26 * fold, 20 * lift + 19 * sin(phase));
  const wristTop = offset(wrist, -20, -17 * lift);
  const bow = 58 * lift;
  c.beginPath();
  c.moveTo(646, 2);
  c.bezierCurveTo(
    655 + 15 * side,
    -6 - 68 * sin(upper),
    ...between(elbow, wrist, 0.59),
    ...between(elbow, wrist, 0.84),
  );
  c.quadraticCurveTo(...offset(wrist, 9, -5 * lift), ...wristTop);
  c.quadraticCurveTo(
    ...offset(between(wrist, trail, 0.51), -16, -68 * lift),
    ...trail,
  );
  c.bezierCurveTo(
    ...offset(trail, -138, -bow * 0.13),
    ...offset(back, -38, -bow * 0.26),
    ...between(back, [395, 6], 0.38),
  );
  c.quadraticCurveTo(382, 8 - 20 * lift, 452, 5);
  c.closePath();
  c.fill();

  // Overlapping, tapered vanes turn edge-on one after another. Each one
  // bends around its shaft, with less spread as the wrist tucks inward.
  for (let i = 0; i < lengths.length; i++) {
    const t = i / (lengths.length - 1);
    const angle = 0.88 * cos(phase - 0.76 - 0.2 * t) + bank - 0.58 * fold;
    const span = lengths[i] * (1 - 0.12 * fold);
    const x =
      -148 -
      139 * t -
      32 * sin(Math.PI * t) +
      (projection - 0.02) * span * cos(angle) -
      fold * (101 - 69 * t) +
      drive * (37 - 39 * side - 30 * t);
    const y = -span * sin(angle) + t * 26 * sin(phase - 0.39);
    const tip = offset(wrist, x, y);
    const root = offset(between(wrist, trail, t), -23, 4 * lift);
    const dx = tip[0] - root[0],
      dy = tip[1] - root[1];
    const d = Math.hypot(dx, dy) || 1;
    const normal: Point = [-dy / d, dx / d];
    const shaft = (at: number, width: number): Point =>
      offset(root, at * dx + normal[0] * width, at * dy + normal[1] * width);
    const camber = 34 * sin(angle) + 57 * fold;
    const width = 15 + (21 + 6 * fold - 5 * drive) * Math.abs(sin(angle));
    const b = width * 0.59;
    c.beginPath();
    c.moveTo(...shaft(0, b));
    c.bezierCurveTo(
      ...shaft(0.38, width + camber),
      ...shaft(0.78, 0.49 * width + camber * 0.68),
      ...tip,
    );
    c.bezierCurveTo(
      ...shaft(0.82, -0.39 * width + camber * 0.45),
      ...shaft(0.4, -width + camber * 0.75),
      ...shaft(0, -b),
    );
    c.quadraticCurveTo(...shaft(-0.14, 0), ...shaft(0, b));
    c.closePath();
    c.fill();
  }
  if (side < 0) {
    // A tapered break between the near wing and the breast also tracks
    // the wrist when it crosses in front of the body.
    const start: Point = [597, 2];
    const end = offset(wrist, -89, 24 * lift);
    const mid = offset(
      between(start, end, 0.51),
      6,
      -37 * lift - 10 * sin(phase),
    );
    const dx = end[0] - start[0],
      dy = end[1] - start[1];
    const width = (10 + 16 * Math.abs(lift)) / Math.hypot(dx, dy);
    c.save();
    c.globalCompositeOperation = "destination-out";
    c.beginPath();
    c.moveTo(...start);
    c.quadraticCurveTo(...offset(mid, -dy * width, dx * width), ...end);
    c.quadraticCurveTo(...offset(mid, dy * width, -dx * width), ...start);
    c.fill();
    c.restore();
  }
}

function tailFan(c: Pen, a: number, beat: number) {
  const fan = 0.5 + 0.27 * cos(beat - 1.06) + 0.22 * sin(a + 0.62);
  const spread = 46 + 70 * fan;
  c.save();
  c.translate(329, 2);
  c.rotate(0.075 * sin(beat - 1.28) - 0.09 * cos(a - 0.48) - 0.04);
  c.beginPath();
  c.moveTo(42, -24);
  c.bezierCurveTo(-64, -16, -180, -34, -293, -spread);
  c.quadraticCurveTo(-260, -spread * 0.52, -218, -spread * 0.35);
  c.lineTo(-257, -spread * 0.42);
  c.quadraticCurveTo(-207, -11, -137 + 16 * fan, 0);
  c.quadraticCurveTo(-193, 13, -262, spread * 0.5);
  c.lineTo(-224, spread * 0.43);
  c.quadraticCurveTo(-263, spread * 0.63, -300, spread);
  c.bezierCurveTo(-176, 26, -79, 17, 40, 21);
  c.fill();
  c.restore();
}

export function flight(c: Pen, a: number, beats: number) {
  // Spend longer near full extension, then accelerate into the power stroke.
  const raw = a * beats + 0.61 + 0.26 * sin(a) + 0.13 * sin(2 * a);
  const coast = (0.5 - 0.5 * cos(a - 0.8)) ** 3;
  const beat = raw - (0.14 + 0.25 * coast) * sin(raw);
  const roll = 0.137 + 0.064 * sin(a - 0.6) - 0.03 * coast;
  const heave = (15 - 4 * coast) * cos(beat - 0.46) + 5 * sin(a);
  const pitch = 0.038 * cos(beat + 0.18) - 0.042 * cos(a);
  c.translate(540 + 6 * sin(beat - 0.92), heave + 6);
  c.rotate(pitch);
  c.translate(-540, 0);
  wing(c, beat, 1, roll);
  tailFan(c, a, beat);
  // Keep the eye steadier than the shoulder by absorbing pitch in the neck.
  const head = -0.72 * heave - 231 * pitch;
  c.beginPath();
  c.moveTo(282, -16);
  c.bezierCurveTo(390, -25, 464, -70, 614, -54);
  c.bezierCurveTo(718, -40, 703, -93 + head, 797, -93 + head);
  c.quadraticCurveTo(852, -93 + head, 876, -58 + head);
  c.quadraticCurveTo(940, -44 + head, 974, -26 + head);
  c.quadraticCurveTo(929, -24 + head, 868, -23 + head);
  c.bezierCurveTo(820, 8 + head, 786, 1 + head, 715, 43);
  c.bezierCurveTo(590, 116, 459, 57, 347, 27);
  c.lineTo(282, 18);
  c.closePath();
  c.fill();
  wing(c, beat, -1, roll);
  c.globalCompositeOperation = "destination-out";
  c.beginPath();
  c.arc(816, -52 + head, 12, 0, Math.PI * 2);
  c.fill();
}

// Follow the backbone in equal-length steps. The bend grows as it
// travels from the gills to the tail. Integrating its tangent keeps the
// fish from stretching and lets the fins travel with their attachment points.
const segments = 64;
const tailLength = 0.32;
function spine(a: number, beat: number) {
  const sway = 0.028 * sin(a - 0.2);
  const power = 0.92 + 0.08 * cos(a + 0.19);
  function angle(s: number) {
    if (s > 1) return sway + 0.606 * power * sin(beat - 4.36 - 7.38 * (s - 1));
    return (
      sway +
      0.045 * sin(beat + 0.75) * (1 - s) +
      power * (0.046 + 0.56 * s ** 2.2) * sin(beat - 4.36 * s)
    );
  }
  const bones: Point[] = [
    [970 + 5 * sin(2 * beat), 9 * sin(a + 0.4) - 14 * cos(beat - 0.45)],
  ];
  const last = Math.ceil(segments * (1 + tailLength));
  for (let i = 1; i <= last; i++) {
    const turn = angle((i - 0.5) / segments);
    bones.push(
      offset(
        bones[i - 1],
        (-708 / segments) * cos(turn),
        (708 / segments) * sin(turn),
      ),
    );
  }
  return (s: number, h: number): Point => {
    const i = s * segments;
    const base = between(bones[Math.floor(i)], bones[Math.floor(i) + 1], i % 1);
    const turn = angle(s);
    return offset(base, h * sin(turn), h * cos(turn));
  };
}
type Spine = ReturnType<typeof spine>;

function caudalFin(c: Pen, p: Spine, beat: number) {
  const fold = 0.9 + 0.1 * cos(2 * beat - 2.58);
  // The soft trailing edge lags the narrow base. The two lobes open and
  // cup by different amounts on opposite halves of the stroke.
  function ray(t: number, h: number): Point {
    const n = p(1 + tailLength * t, 0);
    const lag = sin(beat - 5.1 - 1.77 * t);
    const web = h * fold * (1 + 0.085 * Math.sign(h) * lag * t);
    return offset(n, web * 0.26 * lag, web);
  }
  c.bezierCurveTo(...p(1.042, -28), ...ray(0.53, -150), ...ray(1, -163));
  c.quadraticCurveTo(...ray(0.87, -120), ...ray(0.84, -98));
  c.lineTo(...ray(0.88, -102));
  c.quadraticCurveTo(...ray(0.72, -64), ...ray(0.71, -53));
  c.lineTo(...ray(0.75, -57));
  c.quadraticCurveTo(...ray(0.61, -23), ...ray(0.61, 0));
  c.quadraticCurveTo(...ray(0.64, 27), ...ray(0.75, 57));
  c.lineTo(...ray(0.71, 54));
  c.quadraticCurveTo(...ray(0.76, 80), ...ray(0.86, 98));
  c.lineTo(...ray(0.82, 95));
  c.quadraticCurveTo(...ray(0.89, 125), ...ray(0.97, 154));
  c.bezierCurveTo(...ray(0.48, 137), ...p(1.042, 28), ...p(1, 28));
}

function fins(c: Pen, p: Spine, beat: number) {
  const lift = sin(beat - 1.44);
  const flutter = sin(beat - 2.38);
  // Dorsal fin flexes back toward the body as the spine curves under it.
  c.beginPath();
  c.moveTo(...p(0.3, -96));
  c.bezierCurveTo(
    ...p(0.39, -136),
    ...p(0.43, -200 + 18 * lift),
    ...p(0.61 + 0.039 * lift, -219 + 16 * lift),
  );
  c.quadraticCurveTo(
    ...p(0.566 + 0.02 * lift, -192),
    ...p(0.57 + 0.023 * lift, -175),
  );
  c.lineTo(...p(0.59 + 0.022 * lift, -183));
  c.bezierCurveTo(
    ...p(0.55 + 0.02 * flutter, -116),
    ...p(0.65, -97),
    ...p(0.73, -36),
  );
  c.lineTo(...p(0.5, -45));
  c.fill();

  c.beginPath();
  c.moveTo(...p(0.62, 53));
  c.quadraticCurveTo(
    ...p(0.7, 117),
    ...p(0.821 + 0.026 * flutter, 124 + 16 * flutter),
  );
  c.quadraticCurveTo(...p(0.776, 102), ...p(0.773, 80));
  c.lineTo(...p(0.79, 88));
  c.quadraticCurveTo(...p(0.78, 65), ...p(0.84, 23));
  c.lineTo(...p(0.68, 31));
  c.fill();

  c.beginPath();
  c.moveTo(...p(0.48, 97));
  c.quadraticCurveTo(
    ...p(0.5, 149),
    ...p(0.622 + 0.033 * lift, 160 - 17 * lift),
  );
  c.quadraticCurveTo(...p(0.573, 125), ...p(0.549, 85));
  c.fill();
}

export function swim(c: Pen, a: number, beats: number) {
  const beat = a * beats + 0.24 * sin(a - 0.38) + 0.09 * sin(2 * a + 0.1);
  const p = spine(a, beat);
  c.translate(0, 21);
  fins(c, p, beat);
  // Measure the changing cross-section normal to the spine. Sharing the
  // final two vertices with the tail keeps the peduncle continuous.
  const profile = (i: number, side: number) => {
    const s = i / segments;
    const h = 28 + 50 * (1 + cos(((s - 0.36) * Math.PI) / 0.64));
    return p(s, side * h);
  };
  c.beginPath();
  c.moveTo(...p(0, -7));
  c.bezierCurveTo(...p(0.051, -57), ...p(0.096, -83), ...profile(12, -1));
  for (let i = 13; i <= segments; i++) c.lineTo(...profile(i, -1));
  caudalFin(c, p, beat);
  for (let i = segments - 1; i >= 12; i--) c.lineTo(...profile(i, 1));
  c.bezierCurveTo(...p(0.092, 87), ...p(0.052, 57), ...p(0.007, 13));
  c.quadraticCurveTo(...p(0.051, 16), ...p(0.093, 1));
  c.quadraticCurveTo(...p(0.034, 6), ...p(0.001, 1));
  c.closePath();
  c.fill();

  // Articulate the near fin at the shoulder. A narrow cut along its
  // leading edge keeps it legible against the flank in the grain field.
  const row = sin(beat - 0.69);
  const sweep = cos(beat - 1.13);
  const finTip = p(0.49 + 0.051 * row, 117 + 64 * sweep);
  const finRoot = p(0.259, 24);
  const ridge = p(0.413 + 0.03 * row, 24 + 24 * sweep);
  c.globalCompositeOperation = "destination-out";
  c.beginPath();
  c.arc(...p(0.127, -33), 18, 0, 2 * Math.PI);
  c.fill();
  c.beginPath();
  c.moveTo(...p(0.222, -83));
  c.bezierCurveTo(...p(0.294, -42), ...p(0.25, 56), ...p(0.177, 77));
  c.bezierCurveTo(...p(0.228, 39), ...p(0.251, -36), ...p(0.222, -83));
  c.fill();
  c.beginPath();
  c.moveTo(...finRoot);
  c.quadraticCurveTo(...p(0.426 + 0.03 * row, -14 + 22 * sweep), ...finTip);
  c.quadraticCurveTo(...ridge, ...finRoot);
  c.fill();
  c.globalCompositeOperation = "source-over";
  c.beginPath();
  c.moveTo(...finRoot);
  c.quadraticCurveTo(...ridge, ...finTip);
  c.bezierCurveTo(
    ...p(0.4 + 0.041 * row, 122 + 58 * sweep),
    ...p(0.301, 111 + 37 * sweep),
    ...finRoot,
  );
  c.fill();
}
