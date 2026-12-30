"""Third look: every edge keeps to the photo where the photo is clear, and runs straight on where it is not.
Before this, an edge in open ground followed scraps of bare soil and came out wavy."""
import numpy as np, cv2, pickle, sys
from scipy.linalg import solveh_banded
from scipy.ndimage import gaussian_filter1d
import trace as TR
from runs_cfg import *
from edges import load, NB
def spline(t, w, lam):
    """The line nearest to t, weighted by w, that bends as little as lam asks."""
    n = len(t)
    if n < 5: return t.copy()
    A = np.zeros((3, n)); d = np.zeros((n, 3))        # banded second differences
    k = np.array([1., -2., 1.])
    for i in range(n - 2):
        for a in range(3):
            for b in range(a, 3): A[2 - (b - a), i + b] += lam * k[a] * k[b]
    A[2] += w
    return solveh_banded(A, w * t)
def steady(T, img, lam=10.0, soft=4.0, floor=.02, reach=12, only=None):
    out = {}; info = {}
    for k, v in T.items():
        if k[0] in LOOSE or k[0] in FIXED or (only and k[0] not in only): out[k] = v; continue
        c = v['c']; w = v['w']; n = len(c); nv = TR.normals(TR.smooth(c, 2.0)); M = int(np.ceil(w.max() + reach + 6)); t = np.arange(0, M + 1).astype('float32'); new = []; pins = []
        for s in (1, -1):
            X = c[:, None, 0] + s * nv[:, None, 0] * t; Y = c[:, None, 1] + s * nv[:, None, 1] * t
            mx = ((X - NB[0]) - .5).astype('float32'); my = ((NB[3] - Y) - .5).astype('float32'); F = np.stack([cv2.remap(b, mx, my, cv2.INTER_LINEAR) for b in img], -1).astype('float32')
            ins = t[None] < .55 * w[:, None]; ous = (t[None] > w[:, None] + 3) & (t[None] < w[:, None] + reach + 2); S = np.zeros((n, M + 1)); dp = np.zeros(n)
            for i in range(0, n, 4):
                a, b = max(0, i - 14), min(n, i + 15); I = F[a:b][ins[a:b]]; O = F[a:b][ous[a:b]]
                if len(I) < 30 or len(O) < 30: continue
                mi, mo = I.mean(0), O.mean(0); C = (np.cov(I.T) + np.cov(O.T)) / 2 + np.eye(F.shape[-1]) * 12; d = np.linalg.solve(C, mi - mo); pi, po = I @ d, O @ d; si, so = pi.std() + 1e-3, po.std() + 1e-3; q = (pi.mean() - po.mean()) / np.sqrt((si * si + so * so) / 2)
                for j in range(i, min(n, i + 4)): f = F[j] @ d; S[j] = np.cumsum(np.clip(-((f - pi.mean()) / si) ** 2 / 2 - np.log(si) + ((f - po.mean()) / so) ** 2 / 2 + np.log(so), -3, 3)); dp[j] = q
            S = gaussian_filter1d(S, 1.2, axis=0); e = np.clip(np.round(w).astype(int), 4, M - 5); r = np.arange(n)
            pin = np.minimum(S[r, e] - S[r, e - 4], S[r, e] - S[r, e + 4]); pin = np.clip(pin / 6, 0, 1) * np.clip((dp - .7) / .8, 0, 1); pin = np.maximum(gaussian_filter1d(pin, 1.0), floor)
            z = w.astype('float64'); u = pin.copy()
            for _ in range(4): z = spline(w.astype('float64'), u, lam); u = pin / (1 + ((w - z) / soft) ** 2)       # a bulge into a clearing beside the run counts for less
            new.append(z); pins.append(pin)
        l, r = new; mid = (l - r) / 2; h = (l + r) / 2
        out[k] = dict(v, c=c + nv * mid[:, None], w=np.maximum(3.5, h), pin=np.minimum(*pins), pl=pins[0], pr=pins[1]); info[k] = (np.abs(l - w).mean() + np.abs(r - w).mean()) / 2, np.mean(pins)
    return out, info
def wavy(T):
    R = {}
    for k, v in T.items():
        w = v['w']
        if len(w) > 24: R[k] = float((w - gaussian_filter1d(w, 11, mode='nearest'))[6:-6].std())
    return R
if __name__ == '__main__':
    from score_blind import score
    F = pickle.load(open('/home/claude/data/final.pkl', 'rb')); img = load(); a = wavy(F); print('waviness before', np.percentile(list(a.values()), [25, 50, 75, 95]).round(2))
    for s in 'ABC':
        try: score(F, f'/home/claude/data/blind_key{s}.json', f'/home/claude/data/blind_read{s}.json', show=99)
        except Exception as e: print(s, e)
    for lam in (3., 10., 30., 100.):
        G, info = steady(F, img, lam); b = wavy(G); print('--- lam', lam, 'waviness', np.percentile(list(b.values()), [25, 50, 75, 95]).round(2), 'moved', np.percentile([x[0] for x in info.values()], [50, 90]).round(2))
        for s in 'ABC': score(G, f'/home/claude/data/blind_key{s}.json', f'/home/claude/data/blind_read{s}.json', show=99)
        pickle.dump(G, open(f'/home/claude/data/steady_{int(lam)}.pkl', 'wb'))
