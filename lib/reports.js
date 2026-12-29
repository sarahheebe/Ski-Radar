// Skier reports: how they are checked, how much they count, and how they grade the estimates.
export const KINDS = ['icy', 'firm', 'soft', 'powder', 'slush'];
const H = 3600e3;

/** Adds one report. Returns {ok} or {error}. `seen` is what this person has sent today. */
export function addReport(book, { run, kind, now, p = null, seen = {} }) {
  if (!KINDS.includes(kind)) return { error: 'kind' };
  if (seen[run] && now - seen[run] < 20 * 60e3) return { error: 'again' };
  if (Object.keys(seen).length >= 40) return { error: 'many' };
  seen[run] = now; book.list ??= []; book.score ??= { hit: 0, miss: 0, wrong: 0, clear: 0 };
  book.list.push([run, kind, now, p == null ? null : Math.round(p * 100)]);
  if (p != null) { const said = p >= 0.5, was = kind === 'icy'; book.score[was ? (said ? 'hit' : 'miss') : said ? 'wrong' : 'clear']++; }
  book.list = book.list.filter((r) => now - r[2] < 24 * H).slice(-600);
  return { ok: true };
}

const PULL = { icy: 1.5, firm: 0.2, soft: -1.2, powder: -1.6, slush: -1.6 };
/** Shifts a chance of ice by what skiers said in the last hours. One voice nudges; several agreeing decide. */
export function withReports(p, reports, at) {
  let s = 0; for (const [, k, t] of reports) { const h = Math.abs(at - t) / H; if (h < 9 && at > t - 0.5 * H) s += PULL[k] * Math.exp(-h / 2.5); }
  if (!s) return p; const q = Math.max(0.01, Math.min(0.99, p)); return 1 / (1 + Math.exp(-(Math.log(q / (1 - q)) + Math.max(-4, Math.min(4, s)))));
}

/** Both sides of accuracy: icy runs caught, and ice warnings that were right. Quiet until there is enough to judge. */
export function grade(score) { const { hit = 0, miss = 0, wrong = 0, clear = 0 } = score ?? {}, n = hit + miss + wrong + clear; return { n, caught: hit + miss >= 10 ? hit / (hit + miss) : null, right: hit + wrong >= 10 ? hit / (hit + wrong) : null }; }
