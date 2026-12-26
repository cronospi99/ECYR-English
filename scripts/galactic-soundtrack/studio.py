"""Mixes a Band: levels, side-chain pump, sends, bus glue. Same treatment for every piece."""
from music import *
PUMP = {'pad': .75, 'sequencer': .4, 'bass': .35, 'sub': .4, 'choir': .3, 'epiano': .35, 'funk guitar': .3, 'violins': .15}
def bounce(b, beats, passes=1, tail=2.5, report=None, tilt=None):
    n = int(beats * SPB * passes + tail * SR); dry = np.zeros((n, 2)); plate = np.zeros((n, 2)); room = np.zeros((n, 2)); ech = np.zeros((n, 2)); ps = [p for p in b.parts() if p.ev or p.audio]
    ks = [k + q * beats for q in range(passes) for k in b.kicks]; pu = {d: pump(n, ks, d) for d in set(PUMP.values())} if b.kicks else {}
    for p in ps:
        x = p.render(beats, passes, tail).astype(np.float64); x = x[:n]; a = active(x[int(SPB * beats * (passes - 1)):] if passes > 1 else x)
        if a <= -65: print('silent', p.name, a); continue
        x = filt(x, sos('high', p.lo), sos('low', min(p.hi, 20000))); x *= 10 ** ((p.lvl - 20 - a) / 20)
        if p.drive: x = tape(x * 2.2, p.drive) / 2.2
        if p.name in PUMP and pu: x *= pu[PUMP[p.name]][:, None]
        x = place(x, p.pan, p.wide); dry += x; plate += x * p.plate; room += x * p.room; ech += x * p.echo
        if report is not None: report.append((p.name, round(a, 1), p.lvl, len(p.ev) + len(p.audio)))
    e = echo(ech); dry += e; plate += e * .25; y = dry + conv(plate, 'plate') * .8 + conv(room, 'room') * .8
    y = filt(y, sos('high', 32)); 
    if tilt: y = tilt(y)
    y = comp(y, -15, 2.0, .015, .18); return tape(y * 1.1, .12) / 1.04
def talk(y): return peakeq(peakeq(y, 1900, -5, .7), 3600, -2.5, .9)      # room for the teacher's voice
