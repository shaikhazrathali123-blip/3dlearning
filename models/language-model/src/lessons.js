// The lessons. Each one returns text with live numbers from the machine, charts, what is assumed, and a problem to solve by hand.
import { math, sig } from './mathml.js';
import { bars, C1, C2, C3 } from './charts.js';
import { D, H, L, V, CTX, HD, FF, run, softmax, table, quantise, sizing, unpack } from './model.js';
import { split, words, encode, data } from './token.js';
import { neighbours, cosine, habit, early, openGates, looks, exam, once, show, index, PLANS } from './lab.js';

const { exp, log, max } = Math, s3 = (v) => sig(v, 3), s4 = (v) => sig(v, 4), pct = (v) => `${s3(v * 100)} %`, n0 = (v) => Math.round(v).toLocaleString('en-US'), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), w = (i) => `<b>${esc(show(i))}</b>`;
const eq = (title, f, now, why) => `<div class="eq"><h4>${title}</h4>${[f].flat().map(math).join('')}${now ? `<div class="now">${[now].flat().map(math).join('')}</div>` : ''}<p>${why}</p></div>`;
const table2 = (head, rows) => `<div class="scroll"><table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</table></div>`;
const part = (h, p) => `<h3>${h}</h3><p>${p}</p>`, big = (v) => (v >= 1e12 ? `${s3(v / 1e12)} trillion` : v >= 1e9 ? `${s3(v / 1e9)} billion` : v >= 1e6 ? `${s3(v / 1e6)} million` : n0(v)), bytes = (v) => (v >= 1e12 ? `${s3(v / 1e12)} TB` : v >= 1e9 ? `${s3(v / 1e9)} GB` : v >= 1e6 ? `${s3(v / 1e6)} MB` : `${s3(v / 1e3)} kB`);
const FLOOR = ['Input', ...Array.from({ length: L }, (_, l) => [`Attention ${l + 1}`, `Feed-forward ${l + 1}`]).flat()];
const last = (r) => r.ids[r.T - 1], top1 = (wts, text) => { const p = softmax(run(wts, encode(text).slice(-CTX)).last); let b = 0; p.forEach((v, i) => { if (v > p[b]) b = i; }); return [b, p[b]]; };
/** Questions with a known answer. `seen` says whether that fact was in the training text. */
export const QUIZ = [['The capital of France is', ' Paris', 1], ['The capital of Japan is', ' Tokyo', 1], ['Two plus three is', ' five', 1], ['The opposite of hot is', ' cold', 1], ['Two plus five is', ' seven', 0], ['Four plus three is', ' seven', 0], ['The capital of Canada is', 'Ottawa', 0], ['The capital of Peru is', 'Lima', 0]];

export const LESSONS = [
  { id: 'tokens', name: 'Tokens', view: 'whole', focus: 'input', build: (r) => {
    const long = words(r.d.text).filter((x) => split(x).length).sort((a, b) => b.length - a.length)[0] ?? ' ball', st = []; split(long, st);
    const pick = st.length > 7 ? [...st.slice(0, 3), ...st.slice(-3)] : st;
    return { lead: 'A computer cannot do sums with letters. So the text is cut into pieces called tokens, and every token has a number.',
      text: `${table2(['Token', ...r.ids.slice(0, 8).map((i) => esc(show(i)))], [['Number', ...r.ids.slice(0, 8)]])}
        ${part('How the cuts are found', `The method is called byte-pair encoding. Start with single letters. Find the pair of neighbours that is most common in the training text, and join it into one new token. Do that again and again. Here it was done ${V - 96} times.`)}
        ${table2(['Step', `The word "${esc(long.trim())}"`], pick.map((p) => [st.indexOf(p) ? `Join ${st.indexOf(p)}` : 'Letters', p.map((i) => esc(show(i))).join(' | ')]))}
        ${part('Why not whole words?', 'There are too many words, and new ones appear every day. With pieces, any word can be written. Common words stay whole, and rare words break up. Type a name that the machine cannot know, and look at the tiles.')}
        ${eq('Size of the vocabulary', 'V = 1 + n_{letters} + n_{joins}', `V = 1 + 95 + ${V - 96} = ${V}`, 'One token marks the start of a text. Large models have 50,000 to 200,000 tokens.')}
        ${part('A space belongs to the next word', '"ball" at the start of a text and " ball" inside a sentence are different tokens. It looks odd, but it lets the machine put the spaces back exactly.')}`,
      charts: [], ask: { q: 'A book has 90,000 words. In a large model, a word takes about 1.3 tokens. How many tokens is the book?', unit: 'tokens', a: 117000, how: ['n = 90000 × 1.3 = 117000'] },
      note: 'The rule of 1.3 tokens per word is a usual value for English text. Other languages often need more tokens for the same meaning.' }; } },

  { id: 'vectors', name: 'Word vectors', view: 'whole', focus: 'input', build: (r) => {
    const id = last(r) || 1, nb = neighbours(r.w, id), pair = (a, b) => [`${a.trim()} and ${b.trim()}`, s3(cosine(r.w, index.get(a), index.get(b)))];
    return { lead: `Every token gets a list of ${D} numbers. Such a list is called a vector. Tokens that are used in the same way end up with similar lists.`,
      text: `${eq('Look-up', 'e = E_{token}', `E_{${id}} = [${[0, 1, 2, 3].map((i) => s3(table(r.w, 'tok.weight')[id * D + i])).join(', ')}, …]`, `The first four numbers for ${w(id)}. No single number has a clear meaning. The meaning is in all ${D} together.`)}
        ${part('Which tokens are close?', `These lists point most nearly the same way as the one for ${w(id)}.`)}${bars('Similarity', '', nb.map(([i, v]) => [esc(show(i)), max(0, v)]))}
        ${eq('How alike are two lists?', '"cos"(a, b) = \\frac{a · b}{|a| |b|}', null, '1 means the same direction, 0 means nothing in common, and below 0 means opposite. It is the cosine of the angle between the two arrows.')}
        ${table2(['Pair', 'Similarity'], [pair(' red', ' blue'), pair(' Paris', ' Rome'), pair(' Mia', ' Tom'), pair(' red', ' Paris')])}
        ${part('Nobody wrote these numbers', 'They began as random noise. Move "Training so far" to 0 steps, and the groups are gone. The groups grew because similar words are followed by similar words.')}`,
      charts: [], ask: { q: 'Take two short lists, a = (3, 4) and b = (4, 3). What is their similarity?', unit: 'cos', a: 0.96, how: ['a · b = 3 × 4 + 4 × 3 = 24', '|a| = |b| = \\sqrt{3^2 + 4^2} = 5', '"cos" = \\frac{24}{5 × 5} = 0.96'] },
      note: 'Single letters are left out of the comparison. The similarity is measured in the token table only, before the text around the word has had any influence.' }; } },

  { id: 'position', name: 'Position', view: 'whole', focus: 'input', build: (r) => {
    const P = table(r.w, 'pos.weight'), mid = Math.min(CTX - 1, max(1, r.T - 1)), dot = (a, b) => { let s = 0; for (let i = 0; i < D; i++) s += P[a * D + i] * P[b * D + i]; return s; }, x = Array.from({ length: CTX }, (_, i) => i + 1);
    return { lead: 'Attention looks at all earlier tokens at once, so by itself it hardly knows their order. The position table tells it.',
      text: `${eq('Start of the rail', 'x_t = E_{token} + P_t', null, `Each place in the tray has its own ${D} learned numbers. They are added to the numbers of the token that stands there.`)}
        ${part('Does adding not mix them up?', `With ${D} numbers there is plenty of room. The model learns to keep word and place apart, like two voices that you can hear at the same time because they are different.`)}
        ${part('What the chart shows', `It compares place ${mid + 1} with every other place. ${data.steps[r.d.stage] ? 'Places that are treated alike have a high value.' : 'The table still holds the simple waves that it started with. Nothing has been learned.'}`)}
        ${part('What newer models do', 'Many newer models have no position table. They turn the queries and keys by an angle that depends on the place. This is called rotary position. It works better for long texts.')}`,
      charts: [{ title: `Likeness to place ${mid + 1}`, unit: 'cos', x, xName: 'Place in the tray', xUnit: 'number', mark: mid + 1, series: [{ name: 'Likeness', color: C1, y: x.map((_, i) => dot(i, mid) / Math.sqrt(dot(i, i) * dot(mid, mid))) }] }],
      ask: { q: 'GPT-2 small reads 1024 tokens at once and uses 768 numbers for each. How many numbers are in its position table?', unit: 'numbers', a: 786432, how: ['n = 1024 × 768 = 786432'] },
      note: `This machine reads at most ${CTX} tokens. When a text is longer, the tray slides along, and every token gets a new place.` }; } },

  { id: 'attention', name: 'Attention', view: 'look', focus: 'att', build: (r) => {
    const rows = Array.from({ length: L }, (_, l) => Array.from({ length: H }, (_, h) => { const [u, a] = looks(r, l, h)[0]; return [`Layer ${l + 1}, head ${h + 1}`, esc(show(r.ids[u])), pct(a)]; })).flat();
    return { lead: `To guess the next word, the machine looks back at the words before it. Attention decides which of them matter.`,
      text: `${part('Three roles', 'Every token makes three short lists. The query asks: what am I looking for? The key says: this is what I am. The value is the message that is handed over. Think of a library: your question, the label on each book, and what is inside.')}
        ${eq('Match', "s' = \\frac{q · k}{\\sqrt{d_k}}", null, `A question is compared with every label. Here q and k have ${HD} numbers each.`)}
        ${eq('Shares', "a_u = \\frac{e^{s'_u}}{Σ e^{s'}}", null, 'Softmax turns the matches into shares that add up to 100 %. Later tokens are masked and get 0 %.')}
        ${eq('Message', 'z = Σ_u a_u v_u', null, 'Each value is weighted by its share. The sum goes to the mixing plate, and then to the rail.')}
        ${part('Where the last token looks now', `This is ${w(last(r))}, at place ${r.T}. The chance that comes out at the top is ${pct(r.p[r.order[0][0]])} for ${w(r.order[0][0])}.`)}${table2(['Head', 'Looks most at', 'Share'], rows)}
        ${part('Try this', 'Change "red" to "green" in your text and watch the guess. The answer was never stored in the weights. The machine finds it in your text.')}`,
      charts: [], ask: { q: 'Three tokens have the scaled scores 2, 1 and 0. What share does the first one get?', unit: '%', a: (exp(2) / (exp(2) + exp(1) + 1)) * 100, how: ['e^2 = 7.39,  e^1 = 2.72,  e^0 = 1', 'a = \\frac{7.39}{7.39 + 2.72 + 1} = 0.665'] },
      note: 'A large share shows where a head looks, but not what it does with it. Attention pictures are a hint about how a model works, not a proof.' }; } },

  { id: 'heads', name: 'Many heads', view: 'look', focus: 'att', build: (r) => {
    const hb = habit(r.w), best = r.order[0][0], base = r.p[best], rows = hb.map((q, i) => { const k = `${Math.floor(i / H)}.${i % H}`, off = new Set(r.off); off.add(k); const p = softmax(run(r.w, r.ids, off).last)[best]; return [`Layer ${Math.floor(i / H) + 1}, head ${(i % H) + 1}`, pct(q.prev), pct(q.self), pct(q.start), pct(p)]; });
    return { lead: `Each layer has ${H} heads. They work side by side, and each one learns its own way of looking.`,
      text: `${eq('Side by side', 'd_k = \\frac{d}{h}', `d_k = \\frac{${D}}{${H}} = ${HD}`, `Each head gets ${HD} of the ${D} numbers. So ${H} small heads cost as much as one big one, but they can look at ${H} places at once.`)}
        ${part('What each head does', `The first three columns are measured on 16 pages that the model never saw. The last column is the chance of ${w(best)} for your text when only that head is switched off. With all heads as set now, it is ${pct(base)}.`)}
        ${table2(['Head', 'to the token before', 'to itself', 'to the start', 'chance without it'], rows)}
        ${part('What heads work out together', 'Often one head only passes on a note: "the word before me was red". A head in a later layer then finds the right note. Such teams of parts are called circuits, and people study them to understand what a model really does.')}
        ${part('Try this', 'Switch heads off in the panel on the left. Some make no difference to your text. One or two may break the answer.')}`,
      charts: [], ask: { q: `A layer has four attention plates of ${D} × ${D} numbers: query, key, value and mixing. How many numbers is that?`, unit: 'numbers', a: 4 * D * D, how: [`n = 4 × ${D}^2 = ${4 * D * D}`] },
      note: 'Which head learns which job is chance. If the model is trained again from other random numbers, the jobs move to other heads.' }; } },

  { id: 'ff', name: 'Feed-forward', view: 'whole', focus: 'ff', build: (r) => {
    const rows = [0, L - 1].flatMap((l) => openGates(r, l, 3).map((g) => [`Layer ${l + 1}, gate ${g.i + 1}`, s3(g.open), g.to.map((t) => esc(show(t))).join(', ')])), xs = Array.from({ length: 61 }, (_, i) => -3 + i / 10);
    return { lead: 'Attention moves information between tokens. The feed-forward part then works on each token alone. Much of what the model knows is stored here.',
      text: `${eq('Widen, gate, narrow', 'f = W_2 "GELU"(W_1 y + b_1) + b_2', null, `${D} numbers become ${FF}, pass the gates, and become ${D} again.`)}
        ${part('One gate, one small rule', 'A gate opens when its question fits the token. Then it adds its own list of numbers to the rail. That list makes some next words more likely.')}
        ${part('Open widest right now', `For ${w(last(r))}, the last token of your text.`)}${table2(['Gate', 'Opening', 'Makes more likely'], rows)}
        ${part('Why the gate must be curved', 'Two plates in a row without a gate do the same as one plate. The bend in the curve is what lets many floors do more than one.')}`,
      charts: [{ title: 'The gate', unit: 'out', x: xs, xName: 'Number going in', xUnit: 'u', zero: false, series: [{ name: 'GELU', color: C1, y: xs.map((x) => 0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x ** 3)))) }] }],
      ask: { q: `The two plates have ${D} × ${FF} numbers each. How many multiplications does one token need in one feed-forward part?`, unit: 'multiplications', a: 2 * D * FF, how: [`n = 2 × ${D} × ${FF} = ${2 * D * FF}`] },
      note: '"Makes more likely" multiplies the list of a gate with the token table. For gates in the first layer this is only a rough hint, because the later floors still change the numbers.' }; } },

  { id: 'add', name: 'Rails and levelling', view: 'whole', focus: 'rails', build: (r) => {
    const e = early(r, 1);
    return { lead: 'Every floor adds to the rail and never replaces it. This simple idea is what makes it possible to train models with a hundred layers.',
      text: `${eq('Add', 'x ← x + f(x)', null, 'If a floor has nothing useful to say, it adds nearly zero, and the numbers pass through unharmed.')}
        ${part('The guess grows on the way up', 'Suppose the machine stopped early. This would be its best guess for the next token after each floor.')}${table2(['After floor', 'Best guess', 'Chance'], e.map((q, i) => [FLOOR[i], esc(show(q.best[0][0])), pct(q.best[0][1])]))}
        ${eq('Level', "y = γ \\frac{x - μ}{σ} + β", null, `Before each floor reads the rail, the ${D} numbers of a lane are shifted to average 0 and scaled to spread 1. The learned γ and β then stretch and shift them.`)}
        ${part('Why learning needs the rails', 'When the machine learns, a signal travels back down from the top. Through an adder it passes at full strength. Without adders it would be changed on every floor, and in a tall stack little would be left at the bottom.')}`,
      charts: [{ title: 'Length of the last lane', unit: '|x|', x: e.map((_, i) => i), xName: 'Floors passed', xUnit: 'number', series: [{ name: 'Length', color: C1, y: e.map((q) => q.len) }] }],
      ask: { q: 'Suppose there were no adders and each floor passed on half of the learning signal. What part is left after 6 floors?', unit: '%', a: 1.5625, how: ['0.5^6 = 0.0156', '0.0156 × 100 = 1.56'] },
      note: 'The early guesses use the top leveller and the token table on a rail that is not finished. This is known as the logit lens. It is a useful view, but the machine itself never does this.' }; } },

  { id: 'next', name: 'Next word', view: 'run', focus: 'out', build: (r) => {
    const xs = Array.from({ length: 41 }, (_, i) => 0.2 + i * 0.07), t3 = r.order.slice(0, 3).map(([i]) => i), P = xs.map((t) => softmax(r.m.last, t)), [a, b] = [r.order[0][0], r.order[1][0]], cols = [C1, C2, C3];
    return { lead: `At the top, the machine gives a score to each of its ${V} tokens. It does not pick a word. It gives a chance to every word, and then one is drawn.`,
      text: `${eq('Scores to chances', 'p_i = \\frac{e^{s_i / T}}{Σ_j e^{s_j / T}}', `p = ${s4(r.order[0][1])}`, `For ${w(a)}, at your temperature T = ${s3(r.d.heat)}.`)}
        ${eq('How much more likely?', '\\frac{p_1}{p_2} = e^{(s_1 - s_2) / T}', `e^{(${s3(r.m.last[a])} - (${s3(r.m.last[b])})) / ${s3(r.d.heat)}} = ${s3(exp((r.m.last[a] - r.m.last[b]) / r.d.heat))}`, `So ${w(a)} is that many times as likely as ${w(b)}.`)}
        ${eq('How open is the choice?', '"bits" = -Σ p "log"_2 p,  "choices" = 2^{"bits"}', `2^{${s3(r.bits)}} = ${s3(r.guesses)}`, `At temperature 1, your text leaves the machine about as unsure as a fair draw between ${s3(r.guesses)} token${r.guesses < 1.05 ? '' : 's'}.`)}
        ${part('Writing is a loop', 'The drawn token goes down the return tube and is added to the text. Then the whole machine runs again. A long answer is written one token at a time, and the machine cannot go back to fix one.')}
        ${part('Try this', 'Type "Mia went to the". Many places are possible, so press "Add next word" several times from the same start and compare.')}`,
      charts: [{ title: 'Chance against temperature', unit: '%', x: xs, xName: 'Temperature', xUnit: 'T', mark: r.d.heat, series: t3.map((i, k) => ({ name: esc(show(i)), color: cols[k], y: P.map((p) => p[i] * 100) })) }],
      ask: { q: 'Two tokens have the scores 5 and 3. At temperature 1, how many times as likely is the first one?', unit: 'times', a: exp(2), how: ['\\frac{p_1}{p_2} = e^{5 - 3} = e^2 = 7.39'] },
      note: 'Computers use pseudo-random numbers for the draw. With the same seed, text and settings, a model gives the same answer.' }; } },

  { id: 'train', name: 'Training', view: 'train', focus: null, build: (r) => {
    const c = data.curve.filter(([s]) => s >= 10), rows = data.steps.map((s, i) => { const [b, p] = top1(once(`raw${i}`, () => unpack(r.file, i)), r.d.text || ' '); return [n0(s), esc(show(b)), pct(p), s3(once(`curve${s}`, () => data.curve.find(([q]) => q === s)[2]))]; });
    return { lead: 'The learned numbers begin as noise that means nothing. Training changes them a tiny bit at a time, so that the true next word becomes less of a surprise.',
      text: `${eq('Surprise', '"loss" = -"ln" p_{"true"}', null, 'A chance of 1 gives a loss of 0. The smaller the chance for the word that really came, the larger the loss.')}
        ${eq('One step', 'W ← W - η \\frac{∂"loss"}{∂W}', null, `Backpropagation finds the slope for each of the ${n0(r.here.params)} numbers in one trip down. Then every number moves a little downhill. η is the learning rate.`)}
        ${part('Your text, during training', 'The same text was given to the machine as it was at each of these moments.')}${table2(['Steps', 'Best guess', 'Chance', 'Loss on unseen pages'], rows)}
        ${part('What it was trained on', `${n0(data.pages)} short pages about a small world: names, colours, animals, capitals and small sums. A program wrote them for this lab. It also wrote extra exercises on one skill: which colour belongs to which thing. A sample of a page: "${esc(data.samples.sort((a, b) => a.length - b.length)[2])}"`)}
        ${part('Why the loss does not reach zero', '"Mia went to the" has six good endings. Nobody can know which one comes. The part of the loss that is left is mostly real chance, not a mistake.')}
        ${part('Try this', 'Open the Train view, type a sentence that is new to the machine, and press "Teach one step". The page does real backpropagation. Then press "Teach 10 steps" three or four times and watch the loss on unseen pages. It hardly moves at first, and then it goes up: learning one thing can damage another.')}`,
      charts: [{ title: 'Loss during training', unit: 'nats', x: c.map(([s]) => s), xName: 'Steps', xUnit: 'number', mark: max(10, r.steps), series: [{ name: 'Training text', color: C1, y: c.map((q) => q[1]) }, { name: 'Unseen pages', color: C2, y: c.map((q) => q[2]) }] }],
      ask: { q: 'The model gives the true next word a chance of 25 %. What is the loss for this word?', unit: 'nats', a: log(4), how: ['"loss" = -"ln" 0.25 = "ln" 4 = 1.386'] },
      note: 'Trained once with AdamW and a falling learning rate. Each step used 64 pieces of the pages and 48 short exercises. Chat models get two more stages after this: they practise on good example answers, and then learn from ratings.' }; } },

  { id: 'size', name: 'Size and memory', view: 'whole', focus: null, build: (r) => {
    const row = (name, p) => { const q = sizing(p); return [name, big(q.params), bytes(q.bytes), big(q.flops), big(q.train)]; }, bitsList = [2, 3, 4, 5, 6, 8, 16], ls = bitsList.map((b) => once(`bits${b}.${r.d.stage}`, () => exam(quantise(once(`raw${r.d.stage}`, () => unpack(r.file, r.d.stage)), b), null, 10)));
    return { lead: 'Large models have the same parts as this machine. They are wider, taller, and read much more text.',
      text: `${eq('Learned numbers', 'n ≈ 12 l d^2 + V d', `12 × ${L} × ${D}^2 + ${V} × ${D} = ${n0(12 * L * D * D + V * D)}`, `l is the number of layers and d the width. The small rest, up to ${n0(r.here.params)}, is places, levellers and offsets.`)}
        ${table2(['Model', 'Learned numbers', 'Memory', 'Sums per token', 'Sums to train'], [row('This one', { ...PLANS.this[1], bits: r.d.bits }), row('GPT-2 small', PLANS.gpt2[1]), row('GPT-3', PLANS.gpt3[1]), row('Your plan', r.d.big)])}
        ${part('Plan your own', 'Open "Plan a bigger one" on the left and change the sizes. Double the width, and the model has nearly four times as many numbers.')}
        ${eq('Memory', 'B = \\frac{n × b}{8}', `\\frac{${n0(r.here.params)} × ${r.d.bits}}{8} = ${n0(r.here.bytes)}`, 'b is the bits for each number. Fewer bits save memory and time, but each number is rounded.')}
        ${eq('Work to train', 'C ≈ 6 n × "tokens"', null, 'About two sums for each number on the way up, and four on the way down, for every token of the training text.')}
        ${part('What rounding costs', 'The chart shows this machine with fewer bits. Down to a certain point almost nothing changes. Then it falls apart.')}`,
      charts: [{ title: 'Loss on unseen pages', unit: 'nats', x: bitsList, xName: 'Bits for each number', xUnit: 'bits', mark: r.d.bits, series: [{ name: 'Loss', color: C1, y: ls }] }],
      ask: { q: 'A model has 7 billion learned numbers. How much memory does it need at 4 bits each?', unit: 'GB', a: 3.5, how: ['B = \\frac{7 × 10^9 × 4}{8} = 3.5 × 10^9', '3.5 × 10^9 " bytes" = 3.5" GB"'] },
      note: 'GPT-2 and GPT-3 sizes are from their papers. This layout has no offsets in the attention plates, so the totals are about 0.1 % below the published ones. The GPT-2 training text is an estimate, because the paper does not give the number of tokens seen.' }; } },

  { id: 'limits', name: 'Limits', view: 'run', focus: 'out', build: (r) => {
    const rows = QUIZ.map(([q, a, seen]) => { const [b, p] = top1(r.w, q), ok = show(b) === a.trim(); return [`${q} …`, seen ? 'yes' : 'no', esc(show(b)), pct(p), ok ? '✓ right' : '✗ wrong']; });
    return { lead: 'A language model is trained to write text that looks likely. Likely is not the same as true.',
      text: `${part('It can be sure and wrong', 'The machine always gives an answer, even when it never learned the fact. Nothing inside it rings a bell. Made-up answers of this kind are called hallucinations.')}
        ${table2(['Question', 'In its training?', 'Its answer', 'Chance', ''], rows)}
        ${part('Learned by heart, or understood?', 'It knows the sums that it has read. Some sums were kept out of the training on purpose. Look at the table to see how it does on those. Getting sums right that it never saw would show that it had learned how to add.')}
        ${part('It knows only its text', `Its world is ${n0(data.pages)} small pages. A large model has read a big part of the internet, with its mistakes and its unfair ideas about people. These can come out again in its answers.`)}
        ${part('It does not remember you', `It has only the text in the tray, here ${CTX} tokens. What falls off the end is gone. Teaching it something new means changing its numbers.`)}
        ${part('How to use one well', 'Check facts, numbers and names in another place. Give it the text that it should use, because it is good at finding things there. Do not type in secrets. Let a person decide when it matters, for example about health or money.')}`,
      charts: [], ask: { q: 'A model gets each step of a problem right 95 times in 100. The problem has 10 steps. What is the chance that all of them are right?', unit: '%', a: 0.95 ** 10 * 100, how: ['0.95^{10} = 0.599', '0.599 × 100 = 59.9'] },
      note: 'This machine is far smaller than a chat model, so it fails more easily. Large models know much more and can also use tools to check things, but they still make this kind of mistake.' }; } },
];
