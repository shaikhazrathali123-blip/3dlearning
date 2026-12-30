"""Trains the small language model in this lab, from text that this file writes itself. Nothing is downloaded.
From the model-library folder:  python models/language-model/tools/train.py
Writes public/weights.bin (all checkpoints, 16-bit), src/model-data.json (tokeniser, loss curve, held-out text) and test/reference.json."""
import json, math, random, sys, time
from collections import Counter
from pathlib import Path
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F

HERE = Path(__file__).resolve().parent.parent
D, H, L, CTX, VOCAB, STEPS = 48, 4, 3, 24, 512, int(sys.argv[1]) if len(sys.argv) > 1 else 18000
SAVE = [0, 100, 400, 1500, 6000, STEPS]
random.seed(7); torch.manual_seed(7); torch.set_num_threads(8)

# ---- the small world ---------------------------------------------------------------------------
NAMES = 'Mia Tom Anna Ben Lily Sam Sara Leo Zoe Max'.split()
COLOURS = 'red blue green yellow black white'.split()
THINGS = 'ball cup hat book box kite bike bag'.split()
PLACES = 'park school shop beach farm house'.split()
CAPITAL = dict(France='Paris', Italy='Rome', Spain='Madrid', Germany='Berlin', Japan='Tokyo', India='Delhi', Egypt='Cairo', China='Beijing', Greece='Athens', Norway='Oslo', Russia='Moscow', Kenya='Nairobi')
OPPOSITE = [('hot', 'cold'), ('big', 'small'), ('up', 'down'), ('day', 'night'), ('old', 'new'), ('fast', 'slow'), ('wet', 'dry'), ('happy', 'sad'), ('open', 'closed'), ('full', 'empty')]
SAYS = dict(dog='woof', cat='meow', cow='moo', duck='quack', sheep='baa', lion='roar')
NUM = 'zero one two three four five six seven eight nine ten'.split()
DAYS = 'Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split()
FACTS = ['The sky is blue.', 'Grass is green.', 'Snow is white.', 'Fire is hot.', 'Ice is cold.', 'The sun is yellow.', 'Fish live in water.', 'Birds live in trees.', 'Bees make honey.', 'Cows give milk.', 'Hens lay eggs.', 'The moon is out at night.', 'The sun is out in the day.', 'Rain is wet.', 'Sand is dry.', 'A week has seven days.', 'A hand has five fingers.', 'A cat has four legs.', 'A bird has two legs.']
HELD_SUMS = {(2, 5), (4, 3), (1, 6), (6, 2), (3, 6)}
R = random.Random(1)
pick = lambda x: R.choice(x)

def own():
    n = R.sample(NAMES, 2 if R.random() < .7 else 3); t = R.sample(THINGS, len(n)); c = R.sample(COLOURS, len(n))
    s = [f'{a} has a {k} {b}.' for a, b, k in zip(n, t, c)]; i = R.randrange(len(n))
    if R.random() < .15: s.append(pick([f'{n[i]} has a {c[i]} {t[i]}.', f'The {c[i]} {t[i]} is for {n[i]}.']))
    else: s += [f'The {t[j]} is {c[j]}.' for j in R.sample(range(len(n)), 2)]
    return ' '.join(s)
def drill(): # the same skill with fewer words around it: which colour belongs to which thing?
    n = pick([2, 2, 3]); t = R.sample(THINGS, n); c = R.sample(COLOURS, n); f = pick([lambda k, b: f'A {k} {b}.', lambda k, b: f'{pick(NAMES)} has a {k} {b}.'])
    return ' '.join([f(k, b) for k, b in zip(c, t)] + [f'The {t[j]} is {c[j]}.' for j in R.sample(range(n), n)])
def going():
    a, b = R.sample(NAMES, 2); p = pick(PLACES); t = pick(THINGS)
    return ' '.join([pick([f'{a} went to the {p}.', f'{a} and {b} went to the {p}.', f'It was a sunny day. {a} went to the {p}.', f'It was a cold day. {a} went to the {p}.']), pick([f'At the {p}, {a} saw a {pick(list(SAYS))}.', f'{a} took a {t} to the {p}.', f'{b} was at the {p} too.']), pick([f'{a} was happy.', f'Then {a} went home.', f'{a} and {b} played with the {t}.'])])
def animal():
    a = pick(list(SAYS)); return pick([f'The {a} says {SAYS[a]}.', f'A {a} says {SAYS[a]}.', f'{pick(NAMES)} saw a {a}. The {a} said {SAYS[a]}.', f'The {a} sat on the mat.' if a == 'cat' else f'The {a} ran to the {pick(PLACES)}.'])
def capital():
    c = pick(list(CAPITAL)); return pick([f'The capital of {c} is {CAPITAL[c]}.', f'{CAPITAL[c]} is the capital of {c}.', f'{pick(NAMES)} lives in {CAPITAL[c]}, the capital of {c}.'])
def opposite():
    a, b = pick(OPPOSITE); a, b = (a, b) if R.random() < .5 else (b, a); return f'The opposite of {a} is {b}.'
def count():
    a = R.randrange(1, 6); b = min(10, a + R.randrange(3, 7)); return ' '.join(NUM[a:b + 1]).capitalize() + '.'
def days():
    i = R.randrange(7); return pick([f'After {DAYS[i]} comes {DAYS[(i + 1) % 7]}.', f'Today is {DAYS[i]}. Tomorrow is {DAYS[(i + 1) % 7]}.'])
def sums():
    while True:
        a, b = R.randrange(0, 11), R.randrange(0, 11)
        if a + b <= 10 and (a, b) not in HELD_SUMS: return f'{NUM[a].capitalize()} plus {NUM[b]} is {NUM[a + b]}.'
KINDS = [(own, 14), (going, 4), (animal, 2), (capital, 3), (opposite, 2), (count, 1), (days, 1.5), (sums, 2), (lambda: pick(FACTS), 2)]
def doc(): # a page: one to four short pieces
    return ' '.join(R.choices([k for k, _ in KINDS], [w for _, w in KINDS])[0]() for _ in range(pick([1, 1, 2, 3])))
texts = [doc() for _ in range(60000)]; train = texts[:58000]; seen = set(train); held = [t for t in texts[58000:] if t not in seen]

# ---- byte-pair tokeniser ------------------------------------------------------------------------
def words(t): # a space belongs to the word after it
    out, w = [], ''
    for i, c in enumerate(t):
        if w and (c == ' ' or not c.isalpha() or (not w[-1].isalpha() and w[-1] != ' ')): out.append(w); w = ''
        w += c
    return out + ([w] if w else [])
freq = Counter(w for t in train for w in words(t)); pieces = {w: list(w) for w in freq}; merges = []
CHARS = [chr(i) for i in range(32, 127)]
while len(merges) < VOCAB - 1 - len(CHARS):
    pairs = Counter()
    for w, n in freq.items():
        for a, b in zip(pieces[w], pieces[w][1:]): pairs[a, b] += n
    if not pairs: break
    (a, b), _ = max(pairs.items(), key=lambda x: (x[1], x[0])); merges.append((a, b))
    for w, p in pieces.items():
        i, q = 0, []
        while i < len(p):
            if i + 1 < len(p) and p[i] == a and p[i + 1] == b: q.append(a + b); i += 2
            else: q.append(p[i]); i += 1
        pieces[w] = q
vocab = ['<start>'] + CHARS + [a + b for a, b in merges]; V = len(vocab); idx = {t: i for i, t in enumerate(vocab)}; assert len(idx) == V
rank = {m: i for i, m in enumerate(merges)}; memo = {}
def enc_word(w):
    if w not in memo:
        p = list(w)
        while len(p) > 1:
            r, i = min((rank.get((p[i], p[i + 1]), 1e9), i) for i in range(len(p) - 1))
            if r == 1e9: break
            p[i:i + 2] = [p[i] + p[i + 1]]
        memo[w] = [idx[x] for x in p]
    return memo[w]
encode = lambda t: [0] + [i for w in words(t) for i in enc_word(w)]
print('vocab', V, 'merges', len(merges), 'words', len(freq), 'tokens per page', np.mean([len(encode(t)) for t in held]))

# ---- the model: GPT-2 layout ---------------------------------------------------------------------
class Block(nn.Module):
    def __init__(s):
        super().__init__(); s.n1 = nn.LayerNorm(D); s.n2 = nn.LayerNorm(D); s.q, s.k, s.v, s.o = [nn.Linear(D, D, bias=False) for _ in range(4)]; s.up = nn.Linear(D, 4 * D); s.down = nn.Linear(4 * D, D)
    def forward(s, x):
        B, T, _ = x.shape; h = s.n1(x); q, k, v = [m(h).view(B, T, H, D // H).transpose(1, 2) for m in (s.q, s.k, s.v)]
        a = (q @ k.transpose(-1, -2)) / math.sqrt(D // H); a = a.masked_fill(torch.triu(torch.ones(T, T, dtype=torch.bool), 1), -torch.inf).softmax(-1)
        x = x + s.o((a @ v).transpose(1, 2).reshape(B, T, D)); return x + s.down(F.gelu(s.up(s.n2(x)), approximate='tanh'))
class GPT(nn.Module):
    def __init__(s):
        super().__init__(); s.tok = nn.Embedding(V, D); s.pos = nn.Embedding(CTX, D); s.blocks = nn.ModuleList(Block() for _ in range(L)); s.nf = nn.LayerNorm(D)
        for n, p in s.named_parameters(): # noise, a little louder than GPT-2's because this model is so narrow
            if p.dim() == 2: nn.init.normal_(p, 0, .08 if n == 'tok.weight' else .1 if n.endswith(('q.weight', 'k.weight', 'v.weight')) else .03 if n.endswith('o.weight') else .02)
        at, f = torch.arange(CTX)[:, None], 1.5 / 40 ** (torch.arange(D // 2) / (D // 2)) # places start as waves, as in the first transformer, and are then trained like the rest
        with torch.no_grad(): s.pos.weight[:] = .1 * torch.cat([torch.sin(at * f), torch.cos(at * f)], 1)
    def forward(s, i):
        x = s.tok(i) + s.pos.weight[:i.shape[1]]
        for b in s.blocks: x = b(x)
        return s.nf(x) @ s.tok.weight.T
m = GPT(); names = [n for n, _ in m.named_parameters()]; count_p = sum(p.numel() for p in m.parameters()); print('parameters', count_p)

# windows: most start a page, some start in the middle, because the lab also slides along a long text
pages = [encode(t) for t in train]; stream = np.array([i for p in pages for i in p]); g = np.random.default_rng(3)
starts = np.flatnonzero(stream == 0); starts = starts[starts < len(stream) - CTX - 1]
def batch(n=96):
    at = np.where(g.random(n) < .7, g.choice(starts, n), g.integers(0, len(stream) - CTX - 1, n)); w = torch.from_numpy(stream[at[:, None] + np.arange(CTX + 1)]).long(); return w[:, :-1], w[:, 1:]
drills = [encode(drill()) for _ in range(40000)]; short = np.zeros((len(drills), CTX + 1), int) - 100
for i, q in enumerate(drills): short[i, :len(q[:CTX + 1])] = q[:CTX + 1]
def half(n=48): w = torch.from_numpy(short[g.integers(0, len(short), n)]); return w[:, :-1].clamp(min=0), w[:, 1:]
ask = []
for _ in range(200):
    n, t, c, i = R.sample(NAMES, 2), R.sample(THINGS, 2), R.sample(COLOURS, 2), R.randrange(2); ask.append((encode(f'{n[0]} has a {c[0]} {t[0]}. {n[1]} has a {c[1]} {t[1]}. The {t[i]} is')[-CTX:], idx[' ' + c[i]]))
def found():
    with torch.no_grad(): return sum(int(m(torch.tensor([q]))[0, -1].argmax()) == a for q, a in ask) / len(ask)
hp = [encode(t)[:CTX + 1] for t in held[:400]]
def held_loss(n=400):
    with torch.no_grad(): tot = [F.cross_entropy(m(torch.tensor([p[:-1]]))[0], torch.tensor(p[1:]), reduction='sum').item() for p in hp[:n]]
    return sum(tot) / sum(len(p) - 1 for p in hp[:n])
opt = torch.optim.AdamW(m.parameters(), lr=1e-3, betas=(.9, .98), weight_decay=.02); LR = lambda s: 1.5e-3 * min(1, (s + 1) / 200) * (.05 + .95 * .5 * (1 + math.cos(math.pi * s / STEPS)))
curve, blobs, t0, recent = [], [], time.time(), []
snap = lambda: np.concatenate([p.detach().numpy().ravel() for p in m.parameters()]).astype(np.float16)
for s in range(STEPS + 1):
    if s in SAVE: blobs.append(snap())
    if s in SAVE or s % max(1, STEPS // 50) == 0 or s in (10, 25, 50, 75, 150, 200): curve.append([s, round(float(np.mean(recent[-50:])) if recent else math.log(V), 4), round(held_loss(120), 4)])
    if s == STEPS: break
    if s % 500 == 0: print(s, 'finds the colour', found(), flush=True)
    x, y = batch(64); u, v = half(48); z = m(torch.cat([x, u])); page = F.cross_entropy(z[:64].reshape(-1, V), y.reshape(-1)); loss = page + .5 * F.cross_entropy(z[64:].reshape(-1, V), v.reshape(-1), ignore_index=-100); opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(m.parameters(), 1.)
    for q in opt.param_groups: q['lr'] = LR(s)
    opt.step(); recent.append(page.item())
print('seconds', round(time.time() - t0), 'held-out', round(held_loss(), 4), 'train', curve[-1][1])

# ---- see what it learned ----------------------------------------------------------------------------
state = [p.copy() for p in blobs]
def load(b):
    i = 0
    with torch.no_grad():
        for p in m.parameters(): p.copy_(torch.from_numpy(b[i:i + p.numel()].astype(np.float32)).view_as(p)); i += p.numel()
load(state[-1])
for q in ['Mia has a red ball. Tom has a blue cup. The ball is', 'Mia has a red ball. Tom has a blue cup. The cup is', 'Ben has a green hat. Zoe has a black kite. The kite is', 'The capital of France is', 'The capital of Canada is', 'The opposite of hot is', 'After Monday comes', 'Two plus three is', 'Two plus five is', 'Four plus three is', 'One plus six is', 'The cat says', 'The cat sat on the', 'The sky is', 'Mia went to the', 'The sky is not', 'One two three four']:
    p = m(torch.tensor([encode(q)[-CTX:]]))[0, -1].softmax(-1); v, i = p.topk(4); print(f'{q!r}:', ', '.join(f'{vocab[a]!r} {b:.2f}' for a, b in zip(i.tolist(), v.tolist())))

# ---- save ----------------------------------------------------------------------------------------------
np.concatenate(state).tofile(HERE / 'public' / 'weights.bin')
json.dump(dict(d=D, h=H, L=L, ctx=CTX, vocab=vocab, merges=[[idx[a], idx[b]] for a, b in merges], steps=SAVE, curve=curve, pages=len(train), stream=len(stream), batch=96, params=[[n, list(p.shape)] for n, p in m.named_parameters()], held=held[:60], samples=train[:6]), open(HERE / 'src' / 'model-data.json', 'w'), separators=(',', ':'))
ref = []
for q in ['Mia has a red ball. Tom has a blue cup. The ball is red.', 'The capital of France is Paris.', 'Xylophones, 42!']:
    t = encode(q)[:CTX]; m.zero_grad(); z = m(torch.tensor([t]))[0]; ls = F.cross_entropy(z[:-1], torch.tensor(t[1:])); ls.backward()
    ref.append(dict(text=q, ids=t, loss=ls.item(), last=[round(v, 5) for v in z[-1].tolist()], grads=[[n, p.grad.norm().item(), [round(v, 7) for v in p.grad.flatten()[:: max(1, p.numel() // 5)][:5].tolist()]] for n, p in m.named_parameters()]))
json.dump(ref, open(HERE / 'test' / 'reference.json', 'w'), separators=(',', ':'))
