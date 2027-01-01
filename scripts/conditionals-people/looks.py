# Materiales de las piezas nuevas (capa, forro, latón, cristal, cuero, paño, punto, chapa roja) y repintado de la ropa y la
# piel Rocketbox (MIT, Copyright (c) 2020 Microsoft). Colores lineales; las piezas teñibles se devuelven divididas por T.
import numpy as np
A_ = lambda *c: np.array(c, float)
mix = lambda a, b, k: a * (1 - k[:, None]) + b * k[:, None]
def cape(g):
    Q, A, sst, T = g['Q'], g['A'], g['sst'], g['T']; dark, w, h = A[:, 0], A[:, 1], A[:, 2]; hood = g['k'].startswith('hood'); blot = g['fbm'](Q, (8, 8, 6)); fine = g['fbm'](Q, (70, 70, 70), 1); streak = g['nz'](Q, (50, 50, 3), 1); up = np.clip(g['N'][:, 2], 0, 1); c = A_(.150, .034, .040) * (1 + .13 * np.tanh(blot) + .07 * fine)[:, None]; c = c * (1 + .55 * up * np.clip(.7 + .3 * blot, 0, 1))[:, None]  # hombros gastados
    low = np.zeros(len(Q)) if hood else sst(.34, .0, h) * (.65 + .45 * np.tanh(blot + .6 * streak)); c = c * (1 - .50 * np.clip(low, 0, 1))[:, None]
    if not hood: braid = np.maximum(sst(.050, .046, w) * sst(.004, .008, w), .75 * sst(.030, .027, h)); tw = .5 + .5 * np.sin((Q[:, 2] * 2 + w * 1.5) * 520); c = mix(c, A_(.40, .205, .115) * (.72 + .28 * tw + .1 * fine)[:, None], np.clip(braid, 0, 1))
    c = c * (1 - .55 * np.clip(dark, 0, 1))[:, None] * (.45 + .55 * g['ao'])[:, None] * (.55 + .45 * np.clip(g['hf'] * 1.15, 0, 1))[:, None]; ro = np.clip(.86 - .30 * np.clip(low, 0, 1) * np.clip(.5 + streak * .4, 0, 1) - .06 * fine, .4, .95); return c / T, ro, 0 * ro, 0
def lining(g): c = A_(.36, .150, .095) * (1 + .10 * np.tanh(g['fbm'](g['Q'], (10, 10, 5))) + .05 * g['nz'](g['Q'], (200, 200, 200)))[:, None] * (.28 + .72 * g['ao'])[:, None]; ro = np.full(len(c), .58); return c / g['T'], ro, 0 * ro, 0
def brass(g):
    f = g['fbm'](g['loc'], (60, 60, 60)); pat = np.clip(.9 - g['ao'] + .25 * f, 0, 1); c = mix(A_(.56, .36, .13) * (1 + .12 * f)[:, None], A_(.085, .105, .070), pat * .8) * (.45 + .55 * g['ao'])[:, None]; return c, np.clip(.34 + .30 * pat + .06 * f, .2, .9), .92 - .7 * pat, 0
def glass(g):  # llama ámbar: más viva a media altura
    y = g['loc'][:, 1]; k = np.exp(-((y + .228) / .034) ** 2); e = A_(1., .43, .085) * (.42 + .30 * k)[:, None] + A_(.0, .30, .16) * k[:, None]; n = len(y); return np.tile(A_(.55, .30, .10), (n, 1)), np.full(n, .25), np.zeros(n), e
def wood(g): f = g['nz'](g['loc'], (30, 220, 220)); c = A_(.16, .075, .034) * (1 + .3 * np.tanh(f))[:, None]; return c, np.full(len(c), .5), np.zeros(len(c)), 0
def cream(g): f = g['fbm'](g['Q'], (26, 26, 26)); c = A_(.50, .43, .315) * (1 + .07 * np.tanh(f) + .04 * g['nz'](g['Q'], (380, 380, 380)))[:, None] * (1 - .45 * np.clip(g['A'][:, 0], 0, 1))[:, None] * (.40 + .60 * g['ao'])[:, None]; return c, np.full(len(c), .86), np.zeros(len(c)), 0
def leather(g):
    Q, A, sst = g['Q'], g['A'], g['sst']; dark, riv, edge = np.clip(A[:, :3], 0, 1).T; blot = g['fbm'](Q, (11, 11, 9)); fine = g['fbm'](Q, (90, 90, 90), 1); st = np.clip(g['fbm'](Q, (18, 18, 12), 2) - .35, 0, 1); rub = np.clip(.55 * edge + .5 * np.clip(blot, 0, 1) * sst(.4, .9, g['hf']), 0, 1); c = mix(A_(.150, .068, .030) * (1 + .16 * np.tanh(blot) + .10 * fine)[:, None], A_(.33, .175, .085), rub * .55); c = c * (1 - .55 * np.clip(st + .5 * dark, 0, 1))[:, None]
    c = c * (.42 + .58 * g['ao'])[:, None] * (.6 + .4 * np.clip(g['hf'] * 1.15, 0, 1))[:, None]; c = mix(c, A_(.50, .33, .13), riv); ro = np.clip(.60 + .14 * fine - .20 * rub + .10 * st, .3, .9); return c / g['T'], ro * (1 - riv) + .4 * riv, riv * .85, 0
def strap(g): c = A_(.100, .046, .022) * (1 + .2 * np.tanh(g['fbm'](g['Q'], (30, 30, 30))))[:, None] * (.5 + .5 * g['ao'])[:, None]; return c / g['T'], np.full(len(c), .6), np.zeros(len(c)), 0
def tweed(g):
    q = g['Q']; an = np.arctan2(q[:, 0], q[:, 1]); w = .5 + .5 * np.sin((q[:, 0] + np.abs(((q[:, 1] * 60) % 1) - .5) * .012) * 900); s = g['nz'](q, (330, 330, 330)); c = A_(.150, .118, .078) * (.78 + .30 * w + .16 * np.tanh(s) + .10 * np.tanh(g['fbm'](q, (20, 20, 20))))[:, None] * (1 - .5 * np.clip(g['A'][:, 0], 0, 1))[:, None] * (.5 + .5 * g['ao'])[:, None] * (.6 + .4 * g['hf'])[:, None]; return c / g['T'], np.full(len(c), .92), np.zeros(len(c)), 0
def knit(g): c = A_(.060, .085, .092) * (1 - .62 * np.clip(g['A'][:, 0], 0, 1) + .10 * g['nz'](g['Q'], (260, 260, 260)))[:, None] * (.5 + .5 * g['ao'])[:, None]; return c / g['T'], np.full(len(c), .95), np.zeros(len(c)), 0
def can(g):  # rojo de taller con cantos pelados y polvo en los huecos
    p, sst = g['loc'], g['sst']; dark, edge = np.clip(g['A'][:, 0], 0, 1), g['A'][:, 1]; f = g['fbm'](p, (16, 16, 16)); fine = g['fbm'](p, (75, 75, 75), 1); st = g['nz'](p, (70, 4, 70), 2); edge = edge if g['k'] == 'can' else np.full(len(p), .45); chip = np.clip((edge * .9 + .55 * fine + .25 * f - 1.12) * 5, 0, 1); c = A_(.56, .017, .012) * (1 + .10 * np.tanh(f) + .04 * fine)[:, None]; c = c * (1 - .16 * np.clip(st, 0, 1))[:, None]; dirt = np.clip(dark * .8 + (1 - g['hf']) * .9 + .55 * sst(-.38, -.455, p[:, 1]) * (.6 + .5 * f), 0, 1); c = mix(c, A_(.050, .022, .014), dirt * .62); c = mix(c, A_(.13, .085, .060), chip) * (.45 + .55 * g['ao'])[:, None]
    return c, np.clip(.40 + .12 * fine + .30 * dirt + .1 * chip, .2, .9), .55 * chip, 0
CLOTH = dict(cape=cape, hood=cape, lining=lining, brass=brass, glass=glass, wood=wood, blouse=cream, shirt=cream, apron=leather, strap=strap, tweed=tweed, knit=knit, can=can, canh=can)
def skin(g):
    c, lu, P, sst, k, ID = g['c'], g['lu'], g['P'], g['sst'], g['k'], g['ID']; x, y, z = P.T; blot = g['fbm'](P, (14, 14, 14)); ro = np.full(len(P), .85); N = g['N']; r, gg, b = c.T
    if k in ('head', 'beard'):
        base = c * A_(.98, .97, .97); hair = lu < .07; ro = np.clip(.60 - .30 * g['sp'], .36, .72); ro = np.where(hair & (z > 1.5), .55, ro); mouth = lu < .012
        if ID == 'lantern-x':
            band = (y > .10) & (gg > .16) & (b < .5 * gg); base = np.where(band[:, None], A_(.17, .035, .040) * (.5 + lu / .4)[:, None], base); ch = sst(1.452, 1.440, z); base = mix(base, A_(.46, .40, .30) * (1 + .05 * blot)[:, None], ch); ro = ro * (1 - ch) + .86 * ch; N = np.where((ch > .5)[:, None], g['Ns'], N); base = np.where((hair & (z > 1.5))[:, None], base * 1.25 + .004, base)
        if ID == 'fuel-z': nk = (z < 1.565) & (lu < .10); base = np.where(nk[:, None], A_(.36, .20, .135), base); N = np.where(nk[:, None], g['Ns'], N)
        base = base * (.42 + .58 * g['ao'])[:, None]
        if k == 'beard':  # pelo castaño entrecano que se funde con la piel en el borde
            from kit_beard import mask; m = mask(g['uv']) + .010 * g['nz'](P, (260, 260, 60), 1); a = sst(-.006, .016, m); st = g['nz'](P, (420, 420, 34), 0) + .5 * g['nz'](P, (800, 800, 60), 2); gray = np.clip(.10 + .20 * g['nz'](P, (40, 40, 12), 3) + .35 * np.exp(-(x / .018) ** 2) * sst(1.60, 1.55, z), 0, .6); h = mix(np.tile(A_(.060, .034, .020), (len(P), 1)), A_(.30, .27, .235), gray) * (1 + .42 * np.tanh(st))[:, None] * (.45 + .55 * g['ao'])[:, None]; base = mix(base, h, a); ro = ro * (1 - a) + .78 * a; return base, ro, 0 * ro, N
        return np.where((mouth & (k == 'head'))[:, None], base * .6, base), ro, 0 * ro, N
    if ID == 'lantern-x':
        hand = (np.abs(x) > .19) & (lu > .10) & (z < 1.0) & (z > .55); leg = (z < .62) & (lu > .045) & (r > 1.35 * gg) & ~(z < .10); chest = (z > 1.318) & (y < .03) & (np.abs(x) < .010 + .44 * (z - 1.318)); boot = (z < .455) & ~leg; belt = (z > .972) & (z < 1.10) & (np.abs(x) < .24) & (lu < .02) & (np.abs(x) < .19); dress = ~(hand | leg | chest | boot | belt); med = lambda m: max(np.median(lu[m]), 1e-3) if m.any() else 1
        d = np.clip(lu / med(dress), .3, 2.2); c = np.where(dress[:, None], A_(.105, .098, .088) * (.35 + .65 * d)[:, None] * (1 + .06 * blot)[:, None], c); c = np.where(leg[:, None], A_(.050, .036, .030) * (1 + .1 * blot)[:, None], c); c = np.where(chest[:, None], A_(.46, .40, .30), c); N = np.where((leg | chest)[:, None], g['Ns'], N); mud = np.clip(sst(.10, .0, z) * (.5 + .5 * blot), 0, 1); c = np.where(boot[:, None], mix(c * 1.35 + .003, A_(.05, .037, .024), mud * .6), c); c = np.where(belt[:, None], c * 1.2 + .004, c); ro = np.where(boot, .42 + .3 * mud, np.where(belt, .45, np.where(hand, .58, np.where(leg, .62, .9))))
    if ID == 'fuel-z':
        red = (r > 2.6 * gg) & (r > 2.6 * b) & (z > .80); shoe = z < .105; tr = ~red & (z < 1.02) & (np.abs(x) < .30) & ~shoe; band = ~red & ~tr & ~shoe & (r < 2.2 * b) & (lu < .06); md = max(np.median(lu[red]), 1e-3) if red.any() else 1; d = np.clip(lu / md, .35, 1.35); c = np.where(red[:, None], A_(.50, .43, .315) * (d ** .85)[:, None] * (1 + .06 * blot)[:, None], c)
        mt = max(np.median(lu[tr]), 1e-3) if tr.any() else 1; d = np.clip(lu / mt, .3, 1.8); c = np.where(tr[:, None], A_(.072, .058, .044) * (.45 + .55 * d)[:, None] * (1 + .08 * blot + .06 * g['nz'](P, (240, 240, 240)))[:, None], c); mud = np.clip(sst(.09, .0, z) * (.6 + .5 * blot), 0, 1); s = np.clip((lu / .06), .4, 1.5); c = np.where(shoe[:, None], mix(A_(.055, .028, .015) * s[:, None], A_(.060, .044, .028), mud * .6) * np.where(z < .030, .45, 1)[:, None], c); c = np.where(band[:, None], A_(.075, .036, .018) * (.8 + .2 * blot)[:, None], c); ro = np.where(shoe, .46 + .3 * mud, np.where(red | tr, .88, np.where(band, .55, .58)))
        c = np.where((shoe & (lu > .3))[:, None], A_(.030, .020, .014), c)
    return c * (.40 + .60 * g['ao'])[:, None], ro, 0 * ro, N
