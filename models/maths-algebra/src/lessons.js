import { lesson, sig, co, plus } from '../../../shared/maths/lesson.js';
import { V, C, clamp } from '../../../shared/maths/draw.js';

const meet = (v) => { const d = v.m1 - v.m2; if (Math.abs(d) < 1e-9) return null; const x = (v.c2 - v.c1) / d; return [x, v.m1 * x + v.c1]; };
export const LESSONS = [
  lesson('Letters for numbers', {
    dir: [-0.3, 0.3, 1], ctl: [['a', 'Length a', 0.5, 3, 0.1, 2], ['b', 'Length b', 0.5, 2, 0.1, 1]],
    draw(g, v) {
      const row = (list, y, name) => { let x = -4.5; for (const k of list) { const w = v[k]; g.block(V(x + w / 2, y, 0), V(w - 0.05, 0.6, 0.6), k === 'a' ? C.blue : C.orange); g.label(V(x + w / 2, y, 0.35), k, 'big'); x += w; } if (name) g.label(V(-4.5, y + 0.55, 0), name, 'big start'); };
      row(['a', 'b', 'a', 'b', 'b'], 3.4, 'a + b + a + b + b'); if (g.on(1)) row(['a', 'a', 'b', 'b', 'b'], 1.95, '2a + 3b');
      if (g.on(2)) { const n = 2 * v.a + 3 * v.b; g.rod(V(-4.5, 1, 0), V(-4.5 + n, 1, 0), 0.03, C.gold); for (let i = 0; i <= Math.floor(n + 1e-9); i++) { g.rod(V(-4.5 + i, 0.88, 0), V(-4.5 + i, 1.12, 0), 0.02, C.gold); g.label(V(-4.5 + i, 0.62, 0), i, 'tick'); } g.label(V(-4.25 + n, 1, 0), sig(n), 'big start'); }
    },
    steps: ['Lay five rods in a row. We do not say how long they are. We only call them a and b.', 'Sort them. Two rods of length a and three of length b: a + b + a + b + b = 2a + 3b.', (v) => `Now put numbers in: a = ${sig(v.a)} and b = ${sig(v.b)}. The row is ${sig(2 * v.a + 3 * v.b)} long. Change a and b, and the rule still works.`],
    out: (v) => [['a', sig(v.a)], ['b', sig(v.b)], ['2a + 3b', sig(2 * v.a + 3 * v.b)]],
    lead: 'A letter holds the place of a number. With letters, one line says something about all numbers at once.',
    eq: (v) => [['Collect what is alike', 'a + b + a + b + b = 2a + 3b', `2 × ${sig(v.a)} + 3 × ${sig(v.b)} = ${sig(2 * v.a + 3 * v.b)}`, '2a means 2 × a. The sign for times is left out. You can add a to a, but a and b stay apart.'], ['Multiply out', '2 (a + b) = 2a + 2b', `2 × ${sig(v.a + v.b)} = ${sig(2 * (v.a + v.b))}`, 'Two bags with an a and a b in each hold two of both.']],
    use: 'Every formula is a sentence about all cases. F = m·a works for a ball, a car and a rocket, so an engineer writes one program and changes the numbers.',
    ask: (r) => { const p = r(2, 6), q = r(2, 6), a = r(2, 9), b = r(2, 9); return { q: `What is ${p}a + ${q}b if a = ${a} and b = ${b}?`, unit: '', a: p * a + q * b, how: [`${p} × ${a} + ${q} × ${b} = ${p * a} + ${q * b} = ${p * a + q * b}`] }; },
    note: 'a² and 2a are not the same. For a = 5, a² = 25, but 2a = 10.',
    easy: { lead: 'A letter in maths is like a box with a number inside. You can work with the box before you open it.', bits: [['Why use letters?', 'Say each ticket costs t. Then 4 tickets cost 4t. When the price changes, the rule stays the same.'], ['Can I add a and b?', 'Only if you know the numbers. It is like 2 apples and 3 pears: you cannot call them 5 apples.'], ['What does 3b mean?', 'Three times b. People were tired of writing the × each time, and it looks like the letter x.']], go: 'Think of a number. Add 3, double it, take away 6, and halve it. You are back at your number! Use a letter to find out why.', words: [['Variable', 'A letter that stands for a number.'], ['Term', 'One piece of a sum, such as 3b.']] },
  }),
  lesson('Turning a formula round', {
    dir: [-0.2, 0.25, 1], ctl: [['v', 'Speed v', 1, 10, 0.5, 6, 'm/s'], ['t', 'Time t', 1, 9, 0.5, 5, 's']],
    draw(g, v) {
      const k = 0.5, x0 = -3.2, w = v.t * k * 1.1, h = v.v * k; g.rod(V(x0, 0, 0), V(x0 + w, 0, 0), 0.05, C.orange); g.rod(V(x0, 0, 0), V(x0, h, 0), 0.05, C.blue); g.label(V(x0 + w / 2, -0.32, 0), `t = ${sig(v.t)} s`, 'big'); g.label(V(x0 - 0.2, h / 2, 0), `v = ${sig(v.v)} m/s`, 'big end');
      if (g.on(1)) { for (let i = 0; i < Math.ceil(v.t - 1e-9); i++) for (let j = 0; j < Math.ceil(v.v - 1e-9); j++) { const a = Math.min(1, v.t - i), b = Math.min(1, v.v - j); g.block(V(x0 + (i + a / 2) * k * 1.1, (j + b / 2) * k, -0.1), V(a * k * 1.1 - 0.03, b * k - 0.03, 0.16), C.green, 0.8); } g.label(V(x0 + w / 2, h + 0.35, 0), `d = ${sig(v.v * v.t)} m`, 'big'); }
      if (g.on(2)) { g.label(V(2.7, 4.1, 0), 'd = v × t', 'big'); g.label(V(2.7, 3.3, 0), 'v = d / t', 'big'); g.label(V(2.7, 2.5, 0), 't = d / v', 'big'); g.block(V(2.7, 3.3, -0.15), V(1.9, 2.4, 0.08), '#1a2132', 0.9); }
      g.handle(V(x0 + w, h, 0.05), (p) => ({ t: (p.x - x0) / (k * 1.1), v: p.y / k }));
    },
    steps: ['Draw the time to the right and the speed upwards.', (v) => `The rectangle between them is the distance. ${sig(v.v)} × ${sig(v.t)} gives ${sig(v.v * v.t)} m. Each tile is one metre.`, 'Know any two of the three, and you can find the last one. The same rectangle gives all three rules.'],
    out: (v) => [['Distance d', `${sig(v.v * v.t)} m`], ['d / t', `${sig(v.v)} m/s`], ['d / v', `${sig(v.t)} s`]],
    lead: 'One formula can answer several questions. You turn it round by doing the same thing to both sides.',
    eq: (v) => { const d = v.v * v.t; return [['Start', 'v = \\frac{d}{t}', `${sig(v.v)} = \\frac{${sig(d)}}{${sig(v.t)}}`, 'Speed is distance divided by time.'], ['Multiply both sides by t', 'v t = d', `${sig(v.v)} × ${sig(v.t)} = ${sig(d)}`, 'On the right, dividing by t and multiplying by t cancel out.'], ['Divide both sides by v', 't = \\frac{d}{v}', `\\frac{${sig(d)}}{${sig(v.v)}} = ${sig(v.t)}`, 'Now the time stands alone.']]; },
    use: 'Ohm\'s law U = R·I works in the same way. An electrician turns it into I = U/R to choose a fuse, and into R = U/I to find a broken wire.',
    ask: (r) => { const s = r(2, 9) * 10, t = r(2, 8); return { q: `A car covers ${s * t} km at ${s} km/h. How many hours does it take?`, unit: 'h', a: t, how: [`t = \\frac{d}{v} = \\frac{${s * t}}{${s}} = ${t}`] }; },
    note: 'Check with the units. Metres divided by metres per second gives seconds, so t = d/v can be right. Metres times metres per second gives nothing useful.',
    easy: { lead: 'If 3 bags hold 12 sweets, each bag has 4. You turned "bags × sweets" round without noticing.', bits: [['What does "turn round" mean?', 'You want a different letter to stand alone. So you undo what is being done to it.'], ['How do I undo things?', 'Plus is undone by minus. Times is undone by divide. It is like taking off a shoe that you put on.'], ['What is the golden rule?', 'What you do to one side, you must do to the other. Then both sides stay equal.']], go: 'How far is it to your school? Guess your speed, and work out how long the trip should take. Then time it.', words: [['Formula', 'A rule written with letters.'], ['Rearrange', 'Write the same rule with another letter alone.']] },
  }),
  lesson('One unknown', {
    dir: [-0.15, 0.22, 1], ctl: [['x', 'Marbles in each bag (hidden)', 1, 6, 1, 3], ['a', 'Bags', 1, 3, 1, 2], ['b', 'Loose marbles', 0, 5, 1, 4]],
    draw(g, v, s) {
      const st = Math.min(s, 3), bags = st >= 2 ? 1 : v.a, loose = st >= 1 ? 0 : v.b, right = st >= 2 ? v.x : st >= 1 ? v.a * v.x : v.a * v.x + v.b, open = st >= 3;
      g.block(V(0, -0.08, 0), V(3, 0.16, 1.6), '#26324c'); g.rod(V(0, 0, 0), V(0, 2.6, 0), 0.09, '#8f9db5'); g.rod(V(-3.4, 2.6, 0), V(3.4, 2.6, 0), 0.07, '#c4cede'); g.ball(V(0, 2.6, 0), 0.17, C.gold);
      for (const e of [-1, 1]) { const x = e * 3.1; for (const q of [-1, 1]) g.rod(V(x, 2.6, 0), V(x + q * 1.25, 1.02, 0), 0.02, '#8f9db5'); g.disc(V(x, 0.94, 0), V(x, 1.02, 0), 1.35, '#33405c'); }
      const balls = (n, cx, c) => { for (let i = 0; i < n; i++) g.ball(V(cx + (i % 6) * 0.36 - 0.9, 1.19 + Math.floor(i / 6) * 0.34, 0.35 - (Math.floor(i / 6) % 2) * 0.2), 0.165, c); };
      for (let i = 0; i < bags; i++) { const p = V(-3.1 + (i - (bags - 1) / 2) * 0.82, 1.5, -0.35); g.ball(p, 0.44, C.orange, open ? 0.3 : 1); g.rod(V(p.x, 1.86, -0.35), V(p.x, 2.1, -0.35), 0.13, C.orange); if (open) for (let j = 0; j < v.x; j++) g.ball(V(p.x + ((j % 3) - 1) * 0.22, 1.36 + Math.floor(j / 3) * 0.24, -0.3), 0.1, C.blue); else g.label(V(p.x, 1.52, 0.15), 'x', 'big'); }
      balls(loose, -3.1, C.blue); balls(right, 3.1, C.blue); g.label(V(-3.1, 0.5, 0), `${bags > 1 ? bags : ''}x${loose ? ` + ${loose}` : ''}`, 'big'); g.label(V(0, 0.5, 0.9), '=', 'big'); g.label(V(3.1, 0.5, 0), right, 'big');
    },
    steps: [(v) => `The scales balance. On the left are ${v.a} bag${v.a > 1 ? 's' : ''} and ${v.b} loose marbles. On the right are ${v.a * v.x + v.b} marbles. How many are in a bag?`, (v) => `Take ${v.b} marbles from both sides. It still balances: ${v.a > 1 ? v.a : ''}x = ${v.a * v.x}.`, (v) => `Divide both sides by ${v.a}. One bag weighs as much as ${v.x} marbles.`, (v) => `Open the bag: x = ${v.x}. That was the hidden number.`],
    out: (v) => [['The puzzle', `${v.a > 1 ? v.a : ''}x + ${v.b} = ${v.a * v.x + v.b}`], ['Take away', v.b], ['Then divide by', v.a], ['Answer', `x = ${v.x}`]],
    lead: 'An equation is a balance. As long as you do the same to both sides, it stays level, and you can lay the unknown bare.',
    eq: (v) => { const c = v.a * v.x + v.b, ax = v.a > 1 ? `${v.a} x` : 'x'; return [['The equation', 'a x + b = c', `${ax} + ${v.b} = ${c}`, 'The bags weigh nothing themselves.'], ['Take b from both sides', 'a x = c - b', `${ax} = ${c} - ${v.b} = ${c - v.b}`, ''], ['Divide both sides by a', 'x = \\frac{c - b}{a}', `x = \\frac{${c - v.b}}{${v.a}} = ${v.x}`, 'Check it: put the answer back into the first line.']]; },
    use: 'Finding a mixture, a gear ratio or a break-even price often leads to one equation with one unknown.',
    ask: (r) => { const a = r(2, 9), x = r(2, 12), b = r(1, 20); return { q: `Solve ${a}x + ${b} = ${a * x + b}.`, unit: '', a: x, how: [`${a} x = ${a * x + b} - ${b} = ${a * x}`, `x = \\frac{${a * x}}{${a}} = ${x}`] }; },
    note: 'Undo the steps in the opposite order. The unknown was multiplied first and the marbles were added last, so the marbles go first.',
    easy: { lead: 'You have two closed bags and some loose marbles on one side of a balance. Can you find what is inside without opening them?', bits: [['What may I do?', 'Anything, if you do it on both sides. Take 4 marbles from the left and 4 from the right, and the scales stay level.'], ['What is the goal?', 'One bag alone on one side. Then the other side shows you the answer.'], ['How do I know that I am right?', 'Put your number into the first line. If both sides are equal, you have solved it.']], go: 'Hide the same number of coins in two envelopes. Lay some loose coins beside them. Tell a friend the total and let them find the number.', words: [['Equation', 'Two sides that are equal.'], ['Unknown', 'The number that you are looking for.'], ['Solve', 'Find the number that makes both sides equal.']] },
  }),
  lesson('Two equations together', {
    dir: [-0.12, 0.12, 1], ctl: [['m1', 'Blue: slope', -3, 3, 0.25, 1], ['c1', 'Blue: start', -4, 8, 0.5, 1], ['m2', 'Orange: slope', -3, 3, 0.25, -0.5], ['c2', 'Orange: start', -4, 8, 0.5, 7]],
    draw(g, v) {
      const P = g.axes({ x: [0, 10], y: [-4, 10], h: 5.2 }), q = meet(v); g.curve(P, (x) => v.m1 * x + v.c1, 0, 10, C.blue); g.handle(P(0, v.c1, 0.1), (p) => ({ c1: P.back(p)[1] }), C.blue, 0.13);
      if (g.on(1)) { g.curve(P, (x) => v.m2 * x + v.c2, 0, 10, C.orange); g.handle(P(0, v.c2, 0.1), (p) => ({ c2: P.back(p)[1] }), C.orange, 0.13); }
      if (g.on(2) && q && q[0] >= 0 && q[0] <= 10 && q[1] >= -4 && q[1] <= 10) { g.ball(P(...q, 0.1), 0.16, C.gold); g.dash(P(q[0], -4), P(...q), C.gold); g.dash(P(0, q[1]), P(...q), C.gold); g.label(P(...q).add(V(0, 0.4, 0)), `(${sig(q[0])}, ${sig(q[1])})`, 'big'); }
    },
    steps: [(v) => `The blue line shows every pair of numbers that fits the first equation: y = ${co(v.m1)}x ${plus(v.c1)}.`, (v) => `The orange line shows every pair that fits the second one: y = ${co(v.m2)}x ${plus(v.c2)}.`, (v) => { const q = meet(v); return q ? `Only the crossing point fits both: x = ${sig(q[0])} and y = ${sig(q[1])}.` : v.c1 === v.c2 ? 'Both lines are the same, so every point on them fits.' : 'These lines run side by side and never meet. No pair of numbers fits both.'; }],
    out: (v) => { const q = meet(v); return q ? [['x', sig(q[0], 4)], ['y', sig(q[1], 4)], ['Check blue', sig(v.m1 * q[0] + v.c1, 4)], ['Check orange', sig(v.m2 * q[0] + v.c2, 4)]] : [['x', v.c1 === v.c2 ? 'any number' : 'none'], ['y', v.c1 === v.c2 ? 'on the line' : 'none']]; },
    lead: 'With two unknowns, one equation is not enough. Two equations pin the answer down to a single point.',
    eq: (v) => { const q = meet(v); return [['Two equations', 'y = m_1 x + c_1, y = m_2 x + c_2', `y = ${co(v.m1)} x ${plus(v.c1)}, y = ${co(v.m2)} x ${plus(v.c2)}`, ''], ['At the crossing, both y are equal', 'm_1 x + c_1 = m_2 x + c_2', null, 'Now there is only one unknown left.'], ['Solve for x', 'x = \\frac{c_2 - c_1}{m_1 - m_2}', q ? `x = \\frac{${sig(v.c2 - v.c1)}}{${sig(v.m1 - v.m2)}} = ${sig(q[0], 4)}` : null, q ? 'Put x into one of the equations to get y.' : 'Here the slopes are equal, so we would divide by zero. That is how the sum tells us that the lines do not cross.']]; },
    use: 'When does the cheaper phone plan become the dearer one? When does a chasing car catch up? Both are crossing lines.',
    ask: (r) => { const x = r(2, 9), y = r(1, 9); return { q: `Two numbers add up to ${x + y + 9}. The first is ${x + 9 - y} larger than the second. What is the first number?`, unit: '', a: x + 9, how: ['a + b = s, a - b = d', `2 a = ${x + y + 9} + ${x + 9 - y} = ${2 * (x + 9)}`, `a = ${x + 9}`] }; },
    note: 'Three unknowns need three equations, and so on. Computers solve millions at once when they work out the strength of a bridge. The lab "Matrices" shows how.',
    easy: { lead: 'Two friends each give you a clue. Many answers fit the first clue. Only one fits both.', bits: [['What is a line made of?', 'All the points that fit one clue. That is why it goes on and on.'], ['Why look at the crossing?', 'It is the only point that lies on both lines. So it is the answer to both clues.'], ['Can it go wrong?', 'If the lines run side by side, they never meet. Then the clues do not fit together.']], go: 'Taxi A costs 5 to start and 1 for each kilometre. Taxi B costs 2 to start and 2 for each kilometre. Draw both lines. From where on is taxi A cheaper?', words: [['Slope', 'How steep a line is.'], ['Crossing point', 'Where two lines meet.']] },
  }),
];
