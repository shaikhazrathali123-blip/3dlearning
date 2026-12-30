import { lesson, sig } from '../../../shared/maths/lesson.js';
import { V, C, TAU, clamp, ticks } from '../../../shared/maths/draw.js';

const parts = (v) => Math.min(v.n, v.d);
export const LESSONS = [
  lesson('Fractions and percentages', {
    dir: [-0.25, 0.25, 1], ctl: [['n', 'Slices taken', 0, 12, 1, 3], ['d', 'Slices in the cake', 1, 12, 1, 8]],
    draw(g, v) {
      const n = parts(v), c = V(-2.4, 2.2, 0); for (let i = 0; i < v.d; i++) { const a = TAU / 4 - ((i + 1) / v.d) * TAU, b = TAU / 4 - (i / v.d) * TAU, m = (a + b) / 2, on = i < n && g.on(1), out = v.d > 1 ? 0.05 + (on ? 0.14 : 0) : 0; g.slice(V(c.x + out * Math.cos(m), c.y + out * Math.sin(m), 0), 1.9, a, b, on ? C.orange : '#31405f', 1, on ? 0.55 : 0.4); }
      g.label(V(c.x, 4.75, 0), g.on(1) ? `${n} of ${v.d} slices` : `${v.d} equal slices`, 'big');
      if (g.on(2)) { const full = (n / v.d) * 100; for (let i = 0; i < 100; i++) { const x = 0.7 + (i % 10) * 0.4, y = 0.42 + Math.floor(i / 10) * 0.4, k = clamp(full - i, 0, 1); g.block(V(x, y, 0), V(0.35, 0.35, 0.2), '#26324c'); if (k > 0) g.block(V(x - 0.175 + 0.175 * k, y, 0.14), V(0.35 * k, 0.35, 0.12), C.orange); } g.label(V(2.5, 4.75, 0), `${sig(full)} of 100 tiles`, 'big'); }
    },
    steps: [(v) => `Cut one cake into ${v.d} equal slices. This is the lower number of the fraction.`, (v) => `Take ${parts(v)} of them. This is the upper number: ${parts(v)}/${v.d}.`, (v) => `Now share the same amount over 100 tiles. ${sig((parts(v) / v.d) * 100)} tiles are lit, so it is ${sig((parts(v) / v.d) * 100)} %.`],
    out: (v) => [['Fraction', `${parts(v)}/${v.d}`], ['Decimal', sig(parts(v) / v.d, 4)], ['Percentage', `${sig((parts(v) / v.d) * 100, 4)} %`]],
    lead: 'A fraction, a decimal and a percentage are three ways to write the same amount.',
    eq: (v) => [['From fraction to decimal', '"decimal" = \\frac{"part"}{"whole"}', `\\frac{${parts(v)}}{${v.d}} = ${sig(parts(v) / v.d, 4)}`, 'The line in a fraction means "divided by".'], ['From decimal to percentage', '"percent" = "decimal" × 100', `${sig(parts(v) / v.d, 4)} × 100 = ${sig((parts(v) / v.d) * 100, 4)} %`, 'Per cent means "out of a hundred".']],
    use: 'Battery charge, engine efficiency and discounts are percentages. An engine with an efficiency of 40 % turns 40 of every 100 joules of fuel energy into useful work.',
    ask: (r) => { const p = r(2, 9) * 5, w = r(2, 12) * 20; return { q: `What is ${p} % of ${w}?`, unit: '', a: (p / 100) * w, how: [`\\frac{${p}}{100} × ${w} = ${sig((p / 100) * w, 5)}`] }; },
    note: 'Going up by 10 % and then down by 10 % does not bring you back. 100 becomes 110, and then 99, because the second 10 % is taken from a larger number.',
    easy: { lead: 'Think of a pizza. If you eat 1 of 4 equal slices, you have eaten one quarter, or 25 %.', bits: [['What do the two numbers mean?', 'The lower number says how many slices there are. The upper number says how many you take.'], ['What is a percentage?', 'Imagine that every pizza had 100 tiny slices. The percentage tells you how many of those you ate.'], ['Why use percentages?', 'They are easy to compare. 45 % is more than 40 %. With 9/20 and 2/5, you have to think first.']], go: 'Break a bar of chocolate into its squares. Eat some. What fraction is left, and what percentage is that?', words: [['Fraction', 'A part of a whole, written with two numbers.'], ['Per cent', 'Out of a hundred.'], ['Decimal', 'A number with a point, such as 0.25.']] },
  }),
  lesson('Metres, kilograms and seconds', {
    dir: [-0.6, 0.38, 1], ctl: [['a', 'Side of the cube', 0.1, 2, 0.1, 1, 'm']],
    draw(g, v) {
      const k = 2, a = v.a * k, p = V(1.2, a / 2, 0); g.block(V(0.4, -0.04, 0), V(7.4, 0.06, 5.6), '#121a2b');
      const x = -2.3; g.ball(V(x, 1.58 * k, 0), 0.13 * k, C.violet); g.block(V(x, 1.12 * k, 0), V(0.4 * k, 0.62 * k, 0.2 * k), C.violet); g.block(V(x - 0.1 * k, 0.41 * k, 0), V(0.16 * k, 0.82 * k, 0.18 * k), C.violet); g.block(V(x + 0.1 * k, 0.41 * k, 0), V(0.16 * k, 0.82 * k, 0.18 * k), C.violet); g.label(V(x, 1.9 * k, 0), 'a person, 1.7 m');
      g.arrow(V(1.2 - a / 2, -0.02, a / 2 + 0.25), V(1.2 + a / 2, -0.02, a / 2 + 0.25), C.gold, 0.025); g.label(V(1.2, 0.05, a / 2 + 0.6), `${sig(v.a)} m`, 'big');
      if (g.on(1)) { const f = a / 2 + 0.012, n = Math.round(v.a * 10); g.block(V(1.2, a / 2, a / 2), V(a, a, 0.02), C.blue, 0.55); for (let i = 0; i <= n; i++) { const t = -a / 2 + (i / n) * a; g.rod(V(1.2 + t, 0, f), V(1.2 + t, a, f), 0.006, '#bfe0ff'); g.rod(V(1.2 - a / 2, t + a / 2, f), V(1.2 + a / 2, t + a / 2, f), 0.006, '#bfe0ff'); } if (!g.on(2)) g.label(V(1.2, a + 0.35, a / 2), `${sig(v.a * v.a)} m²`, 'big'); }
      if (g.on(2)) { g.block(p, V(a, a, a), C.blue, 0.4); g.label(V(1.2, a + 0.35, 0), `${sig(v.a ** 3)} m³`, 'big'); } g.frame(p, V(a, a, a), '#bfe0ff', 0.018);
      if (g.on(3)) g.label(V(1.2, a / 2, a / 2 + 0.05), `${sig(v.a ** 3 * 1000)} kg of water`, 'big');
    },
    steps: [(v) => `Length is measured in metres. Each side of this cube is ${sig(v.a)} m long.`, (v) => `Area counts squares. One face covers ${sig(v.a)} × ${sig(v.a)} = ${sig(v.a ** 2)} square metres. The small squares are 10 cm wide.`, (v) => `Volume counts cubes: ${sig(v.a ** 3)} cubic metres, or ${sig(v.a ** 3 * 1000)} litres.`, (v) => `Mass is measured in kilograms. Filled with water, the cube would hold ${sig(v.a ** 3 * 1000)} kg.`],
    out: (v) => [['Length', `${sig(v.a)} m`], ['One face', `${sig(v.a ** 2)} m²`], ['Volume', `${sig(v.a ** 3)} m³`], ['Water in it', `${sig(v.a ** 3 * 1000)} kg`]],
    lead: 'Science measures length in metres, mass in kilograms and time in seconds. Most other units are built from these.',
    eq: (v) => [['Area', 'A = a × a = a^2', `${sig(v.a)}^2 = ${sig(v.a ** 2)} " m"^2`, 'Double the side, and the area becomes 4 times as large.'], ['Volume', 'V = a^3', `${sig(v.a)}^3 = ${sig(v.a ** 3)} " m"^3`, 'Double the side, and the volume becomes 8 times as large.'], ['Mass of water', 'm = ρ V', `1000 × ${sig(v.a ** 3)} = ${sig(v.a ** 3 * 1000)} " kg"`, 'One cubic metre of water has a mass of about 1000 kg. This is called its density, ρ.']],
    use: 'Tanks, engine cylinders and batteries are compared by volume and mass. If a part is made twice as long, twice as wide and twice as high, it becomes 8 times as heavy.',
    ask: (r) => { const a = r(2, 9), b = r(2, 9), c = r(2, 6); return { q: `A tank is ${a} m long, ${b} m wide and ${c} m high. How many tonnes of water does it hold? One cubic metre of water is one tonne.`, unit: 't', a: a * b * c, how: [`V = ${a} × ${b} × ${c} = ${a * b * c} " m"^3`, `m = ${a * b * c} " t"`] }; },
    note: 'Speed is metres per second, m/s. Force is kg·m/s², which is called a newton. If the units on both sides of a sum do not match, the sum is wrong.',
    easy: { lead: 'A number alone says little. "I am 2 away" could be 2 steps or 2 days. The unit tells you which.', bits: [['How big is a metre?', 'About one large step, or a bit more than half the height of an adult.'], ['How heavy is a kilogram?', 'As heavy as one litre of water. Pick up a one-litre bottle to feel it.'], ['Why does a bigger box get so heavy?', 'It grows in three directions at once: long, wide and high. Twice the side gives 2 × 2 × 2 = 8 times the water.']], go: 'Build a cube from sugar cubes, 2 on each side. Count them. Now guess how many you need for 3 on each side.', words: [['Area', 'How much surface there is.'], ['Volume', 'How much space something fills.'], ['Density', 'How heavy a certain volume of a material is.']] },
  }),
  lesson('Changing units', {
    dir: [-0.35, 0.3, 1], play: 't', secs: 3, ctl: [['kmh', 'Speed', 9, 360, 9, 90, 'km/h'], ['t', 'Time', 0, 1, 0.01, 1, 's']],
    draw(g, v) {
      const k = 0.09, s = v.kmh / 3.6, d = s * v.t, X = (m) => -4.5 + m * k; g.block(V(0.1, -0.05, 0), V(9.9, 0.08, 1.9), '#1b2231'); for (let m = 0; m <= 100; m += 10) { g.rod(V(X(m), 0, -0.95), V(X(m), 0.7, -0.95), 0.025, '#8f9db5'); g.label(V(X(m), 0.95, -0.95), `${m} m`, 'tick'); }
      if (g.on(1)) { g.block(V(X(d / 2), 0.02, 0.75), V(Math.max(d * k, 0.001), 0.05, 0.22), C.orange); g.label(V(X(d / 2), 0.05, 1.3), `${sig(d)} m`, 'big'); }
      const x = X(d), car = (dx, y, w, h, z, c) => g.block(V(x + dx, y, 0), V(w, h, z), c); car(-0.22, 0.2, 0.44, 0.16, 0.34, C.blue); car(-0.25, 0.33, 0.22, 0.14, 0.28, '#bfe0ff'); for (const dx of [-0.36, -0.08]) for (const z of [-0.18, 0.18]) g.disc(V(x + dx, 0.12, z - 0.03), V(x + dx, 0.12, z + 0.03), 0.09, '#0c0f16');
      if (g.on(2)) for (let i = 1; i <= Math.floor(s + 1e-9); i++) g.block(V(X(i - 0.5), 0.02, 0.45), V(k * 0.8, 0.05, 0.14), C.gold);
    },
    steps: [(v) => `The car drives at ${v.kmh} km/h. That is ${v.kmh} kilometres in one hour. How far is it in one second?`, (v) => `After ${sig(v.t)} s it has gone ${sig((v.kmh / 3.6) * v.t)} m. Press Play to watch it.`, (v) => `Each gold piece is one metre. In a full second there are ${sig(v.kmh / 3.6)} of them, so the speed is ${sig(v.kmh / 3.6)} m/s.`],
    out: (v) => [['Speed', `${v.kmh} km/h`], ['The same speed', `${sig(v.kmh / 3.6)} m/s`], ['Gone so far', `${sig((v.kmh / 3.6) * v.t)} m`]],
    lead: 'The same speed can be written in different units. To change the unit, multiply by a fraction that is worth exactly 1.',
    eq: (v) => [['Write each unit as another one', '1 " km" = 1000 " m", 1 " h" = 3600 " s"', null, 'These are the only facts that you need.'], ['Put them in', '\\frac{"km"}{"h"} = \\frac{1000 " m"}{3600 " s"} = \\frac{1}{3.6} " m/s"', `\\frac{${v.kmh}}{3.6} = ${sig(v.kmh / 3.6, 4)} " m/s"`, 'So divide by 3.6 to get m/s, and multiply by 3.6 to get km/h.']],
    use: 'A racing car at 300 km/h goes 83.3 m in each second. If the driver needs 0.2 s to react, the car has already moved by almost 17 m.',
    ask: (r) => { const s = r(4, 30); return { q: `A train moves at ${s} m/s. What is that in km/h?`, unit: 'km/h', a: s * 3.6, how: [`${s} × 3.6 = ${sig(s * 3.6, 5)}`] }; },
    note: 'In 1999 the Mars Climate Orbiter was lost because one team used pound-force seconds and the other expected newton seconds. Always write the unit.',
    easy: { lead: '90 km/h and 25 m/s are the same speed. It is like saying "hello" in two languages.', bits: [['Why have two units?', 'For a long trip, kilometres and hours are handy. For braking, metres and seconds are better.'], ['How do I change them?', 'Going from km/h to m/s, divide by 3.6. Going back, multiply by 3.6.'], ['How can I check it?', 'Walking is about 5 km/h, or 1.4 m/s. If your answer says that you walk at 18 m/s, you went the wrong way.']], go: 'Walk 20 metres and measure the time. Divide 20 by the seconds. Then multiply by 3.6 to get your speed in km/h.', words: [['Unit', 'What a number counts, such as metres or hours.'], ['Speed', 'How far something goes in a certain time.']] },
  }),
  lesson('Rounding', {
    dir: [0, 0.1, 1], ctl: [['x', 'Exact number', 0, 10, 0.001, 7.386], ['d', 'Digits after the point', 0, 2, 1, 1]],
    draw(g, v) {
      const st = 10 ** -v.d, r = Math.round(v.x / st + 1e-9) * st, lo = Math.floor(v.x / st + 1e-9) * st, a = lo - st, b = lo + 2 * st, X = (q) => -4.2 + ((q - a) / (b - a)) * 8.4;
      const line = (y, l, h, F) => { g.rod(V(-4.5, y, 0), V(4.5, y, 0), 0.03, '#93a3c4'); for (const t of ticks(l, h, 10)) { g.rod(V(F(t), y - 0.12, 0), V(F(t), y + 0.12, 0), 0.02, '#93a3c4'); g.label(V(F(t), y - 0.35, 0), sig(t, 4), 'tick'); } };
      const X0 = (q) => -4.2 + (q / 10) * 8.4; line(3.4, 0, 10, X0); g.handle(V(X0(v.x), 3.4, 0.05), (p) => ({ x: ((p.x + 4.2) / 8.4) * 10 })); g.label(V(X0(v.x), 3.95, 0), sig(v.x, 5), 'big');
      if (g.on(1)) { g.poly([V(X0(clamp(a, 0, 10)), 3.2, -0.05), V(X0(clamp(b, 0, 10)), 3.2, -0.05), V(4.2, 1.1, -0.05), V(-4.2, 1.1, -0.05)], C.blue, 0.13); g.rod(V(-4.5, 0.8, 0), V(4.5, 0.8, 0), 0.03, '#93a3c4'); for (let i = 0; i <= 3; i++) { const t = a + i * st; g.rod(V(X(t), 0.5, 0), V(X(t), 1.1, 0), 0.03, C.blue); g.label(V(X(t), 0.2, 0), t.toFixed(v.d), 'big'); } g.ball(V(X(v.x), 0.8, 0.05), 0.14, C.gold); }
      if (g.on(2)) { const m = lo + st / 2; g.dash(V(X(m), 0.55, 0), V(X(m), 1.6, 0), '#93a3c4'); g.label(V(X(m), 1.8, 0), 'half-way'); if (Math.abs(r - v.x) > 1e-9) g.arrow(V(X(v.x), 1.2, 0.05), V(X(r), 1.2, 0.05), C.orange, 0.03); g.ball(V(X(r), 0.8, 0.02), 0.2, C.orange, 0.6); }
    },
    steps: [(v) => `The exact number is ${sig(v.x, 5)}. Drag the ringed point to change it.`, (v) => `Zoom in. The marks are ${sig(10 ** -v.d)} apart, because we keep ${v.d} digit${v.d === 1 ? '' : 's'} after the point.`, (v) => `Go to the nearest mark. Below half-way we go down, from half-way on we go up: ${(Math.round(v.x * 10 ** v.d + 1e-9) / 10 ** v.d).toFixed(v.d)}.`],
    out: (v) => { const r = Math.round(v.x * 10 ** v.d + 1e-9) / 10 ** v.d; return [['Exact', sig(v.x, 5)], ['Rounded', r.toFixed(v.d)], ['Error', sig(Math.abs(r - v.x), 2)], ['Largest error possible', sig(0.5 * 10 ** -v.d, 2)]]; },
    lead: 'Rounding swaps a long number for a short one close by. A good answer has only as many digits as you can trust.',
    eq: (v) => { const r = Math.round(v.x * 10 ** v.d + 1e-9) / 10 ** v.d; return [['Error', '"error" = |"rounded" - "exact"|', `|${r.toFixed(v.d)} - ${sig(v.x, 5)}| = ${sig(Math.abs(r - v.x), 2)}`, 'The error is never more than half of one step.'], ['Significant digits', '0.00482 → 0.0048', null, 'Count from the first digit that is not zero. Here, two significant digits are kept.']]; },
    use: 'A ruler shows millimetres, so writing 12.3847 cm makes no sense. In a long calculation, keep all digits until the end and round only the result.',
    ask: (r) => { const x = r(1000, 9998) / 1000; return { q: `Round ${x} to one digit after the point.`, unit: '', a: Math.round(x * 10 + 1e-9) / 10, how: [`${x} ≈ ${(Math.round(x * 10 + 1e-9) / 10).toFixed(1)}`] }; },
    note: 'Quick check with rounded numbers: 48.7 × 21.2 must be near 50 × 20 = 1000. The exact result is 1032.44. This catches slips with the decimal point.',
    easy: { lead: 'If a trip takes 58 minutes, you say "about an hour". That is rounding.', bits: [['How do I round?', 'Look at the first digit that you throw away. If it is 5 or more, go up. If it is less, stay.'], ['Is a rounded number wrong?', 'It is a little off, but you know by how much at most: half a step.'], ['When should I not round?', 'In the middle of a long sum. Small errors can add up. Round only at the end.']], go: 'Next time you shop, round each price to the nearest whole number and add up in your head. How close are you to the bill?', words: [['Error', 'The gap between your number and the true one.'], ['Digit', 'One of the signs 0 to 9.'], ['Estimate', 'A quick answer that is close enough.']] },
  }),
];
