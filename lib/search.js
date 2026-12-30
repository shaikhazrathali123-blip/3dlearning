// Finds topics, shelves, models, single lessons, study plans and their steps. Small typing mistakes are forgiven.
const FILLER = new Set('a an and are can do does for from how i in is it make of on or the to what why with work works'.split(' '));
export const words = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);

/** Letters to add, drop, change or swap to get from a to b. Stops counting above `max`. */
export function slips(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let two = [], one = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    if (Math.min(...row) > max) return max + 1;
    two = one; one = row;
  }
  return one[b.length];
}

/** How well one typed word fits a list of words, from 0 to 1. */
function fit(w, list, loose) {
  let best = 0;
  for (const t of list) {
    if (t === w) return 1;
    if (t.startsWith(w)) best = Math.max(best, 0.8);
    else if (w.length > 3 && t.length > 3 && w.startsWith(t)) best = Math.max(best, 0.6); // "rockets" finds "rocket"
    else if (w.length > 2 && t.includes(w)) best = Math.max(best, 0.5);
    else if (loose && w.length > 3 && best < 0.35) { const max = w.length > 7 ? 2 : 1; if (slips(w, t, max) <= max || (t.length > w.length && slips(w, t.slice(0, w.length), 1) <= 1)) best = 0.35; }
  }
  return best;
}

/** fields: [[words, weight], ...]. Every typed word has to fit somewhere. */
function score(typed, fields, loose) {
  let sum = 0;
  for (const w of typed) {
    let best = 0;
    for (const [list, weight] of fields) best = Math.max(best, fit(w, list, loose) * weight);
    if (!best) return 0;
    sum += best;
  }
  return sum / typed.length;
}

const holds = ({ count, steps = 0 }) => (count || !steps ? `${count} ${count === 1 ? 'model' : 'models'}` : `${steps} study ${steps === 1 ? 'step' : 'steps'}`);

export function search(index, text) {
  const all = words(text), main = all.filter((w) => !FILLER.has(w)), typed = main.length ? main : all;
  if (!typed.length) return [];
  const exact = look(index, typed, false);
  return exact.length ? exact : look(index, typed, true); // typing mistakes count only when nothing else fits
}

function look({ subjects, models, plans = [], steps = [] }, typed, loose) {
  const found = [];
  for (const s of subjects) {
    const n = score(typed, [[words(s.name), 11]], loose), note = `Topic, ${holds(s)}`;
    if (n) found.push({ kind: 'subject', score: n, title: s.name, note, href: `/subjects/${s.slug}`, color: s.color });
    for (const x of s.shelves) { const k = score(typed, [[words(x.name), 9]], loose); if (k) found.push({ kind: 'shelf', score: k, title: x.name, note: `Shelf in ${s.name}, ${holds(x)}`, href: `/subjects/${s.slug}#${x.slug}`, color: s.color }); }
  }
  for (const m of models) {
    const title = words(m.title), place = [...words(m.subject), ...words(m.shelf)], also = m.also.flatMap(words);
    const n = score(typed, [[title, 10], [also, 8], [place, 4], [m.topics.flatMap(words), 3], [words(m.summary), 2]], loose);
    if (n) found.push({ kind: 'model', score: n, title: m.title, note: `${m.subject}, ${m.shelf}`, href: `/models/${m.slug}`, color: m.color, thumb: m.thumb, slug: m.slug });
    for (const t of m.topics) {
      const own = words(t); if (!typed.some((w) => fit(w, own, loose))) continue; // the lesson itself has to match, not only its model
      const k = score(typed, [[own, 9.5], [title, 6], [place, 3]], loose);
      if (k) found.push({ kind: 'lesson', score: k, title: t, note: `Lesson in ${m.title}`, href: `/models/${m.slug}?lesson=${encodeURIComponent(t)}`, color: m.color, thumb: m.thumb });
    }
  }
  for (const p of plans) { const n = score(typed, [[words(p.title), 9.8], [['plan', 'syllabus', 'course', 'study'], 5], [words(p.line), 2]], loose); if (n) found.push({ kind: 'plan', score: n, title: p.title, note: `Study plan, ${p.levels} levels`, href: `/plans/${p.slug}`, color: p.color }); }
  for (const s of steps) {
    const own = words(s.name), more = s.learn.flatMap(words); if (!typed.some((w) => fit(w, own, loose) || fit(w, more, loose))) continue;
    const n = score(typed, [[own, 9.2], [more, 3], [words(s.topic), 2]], loose); if (n) found.push({ kind: 'step', score: n, title: s.name, note: `Study step in ${s.topic}`, href: `/plans/${s.plan}#${s.id}`, color: s.color });
  }
  return found.sort((a, b) => b.score - a.score || a.title.length - b.title.length || a.title.localeCompare(b.title, 'en', { numeric: true }));
}
