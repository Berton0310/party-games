# 小機器人：同一副身體，換顏色和配件。用法：python robot.py 輸出資料夾 [只做某幾個]
# 靈感來自 Kenney 的 CC0 素材小機器人（方頭、螢幕臉、天線），模型是重新做的
import sys, math, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cast as k
from cast import Body, grid, ell, tube, limbs, ear, Vector, sin, cos, pi, sm
HEAD = {'chest': 1}; TOP = {'straw': 1}; GLOW = .11
sq = lambda n: (lambda th, y: (abs(sin(th))**n+abs(cos(th))**n)**(-1/n))
N = 4.6
H = Body(1.24, .50, .60, 3.6, .02, .86, sq(N)); T = Body(.63, .29, .37, 3.2, -.06, .84, sq(3.4))
def front(S, x, y, off, n=N):
    w = S.w(y); return (x, y, S.dp*w*max(0, 1-min(1, abs(x/w))**n)**(1/n)+off)
def fp(S, x0, y0, a, b, dome, col, wt=HEAD, off=0, p=2, rot=0, rad=None, nu=36, nv=6, g=.5, shape=None, back=False):
    """貼在正面（或背面）的一片，用正投影，方頭也不會變形"""
    def f(u, v):
        t = u*2*pi; c, s = cos(t), sin(t); q = (abs(c)**p+abs(s)**p)**(-1/p)*(rad(t) if rad else 1); x, y = a*q*c*v, b*q*s*v
        if shape: x, y = shape(x, y)
        r = front(S, x0+x*cos(rot)-y*sin(rot), y0+x*sin(rot)+y*cos(rot), off+dome*math.sqrt(max(0, 1-v**2.6))-.03*(v > .99)); return (r[0], r[1], -r[2]) if back else r
    grid(f, nu, nv, col, wt, g, center=(x0, y0, 0))
star = lambda t: (lambda q: .52/(cos(q)*.52+sin(q)*(1-.52*cos(pi/5))/sin(pi/5)))(abs(((t-pi/2+pi/5) % (2*pi/5))-pi/5))
heart = lambda x, y: (x, y+.55*abs(x)-.2*abs(x)**2/.1*.3)
def line(S, pts, r, col, wt, off=.0, n=14, g=GLOW): tube(lambda t: front(S, *pts(t), off), r, col, wt, 10, n, g, flat=1)
def robot(shell='#ffffff', acc='#8a4dff', screen='#ffe25c', ink='#2a1c4a', eye='oval', bezel=None, body=None, hand=None, sole='#ffffff', ears=True, antenna=True, badge='dot', cheek='#ff7d86', mouth=True, limb=None, extra=None):
    def go():
        k.ACC = (0, 1.72, 0); dark = screen < '#555555'
        H.draw(shell, 64, 34, .28); T.draw(body or shell, 48, 22, .32); ell((0, .80, 0), (.26, .1, .22), acc, HEAD, 24, 10, .4)
        H.band(.80, .875, .012, acc, .35, 64, HEAD)
        ell((0, 1.722, 0), (.16, .024, .12), shell, HEAD, 24, 8, .28)   # 蓋住頭頂收口
        fp(H, 0, 1.25, .485, .365, .02, bezel or acc, HEAD, .004, 4.2, nu=64, g=.3); fp(H, 0, 1.25, .425, .31, .03, screen, HEAD, .026, 4, nu=64, g=.16 if dark else .22)
        o = .062; G = GLOW if dark else .25; E = {1: {'eyeL': 1}, -1: {'eyeR': 1}}
        for s in (1, -1):
            x = s*.175
            if eye == 'oval':
                fp(H, x, 1.285, .062, .105, .012, ink, E[s], o, g=G)
                if not dark: fp(H, x+.02, 1.33, .022, .03, .008, '#ffffff', E[s], o+.012, nu=16, nv=3, g=.2)
            elif eye == 'happy': line(H, lambda t: (x-.075+.15*t, 1.25+.085*sin(t*pi)), .023, ink, E[s], o, g=G)
            elif eye == 'cool': fp(H, x, 1.285, .11, .055, .012, ink, E[s], o, 2.6, s*.28, g=G)
            elif eye == 'heart': fp(H, x, 1.27, .085, .08, .012, ink, E[s], o, shape=lambda a, b: (a, b+.62*abs(a)-(.03 if b > 0 else .0)), g=G, nu=48)
            elif eye == 'star': fp(H, x, 1.28, .115, .115, .012, ink, E[s], o, rad=star, nu=60, g=G)
            elif eye == 'box': fp(H, x, 1.285, .07, .085, .012, ink, E[s], o, 6, g=G)
            if cheek: fp(H, s*.30, 1.135, .045, .028, .004, cheek, HEAD, o-.006, nu=18, nv=3, g=GLOW if dark else .5)
        if eye == 'visor': fp(H, 0, 1.285, .32, .06, .012, ink, {'eyeL': 1}, o, 4, g=G)
        if mouth:
            line(H, lambda t: (-.065+.13*t, 1.118-.042*sin(t*pi)), .016, ink, {'mouthA': 1}, o, g=G); fp(H, 0, 1.105, .038, .045, .01, ink, {'mouthB': 1}, o, nu=20, nv=3, g=G)
        fp(H, -.30, 1.47, .075, .026, .002, '#ffffff', HEAD, .056, rot=.25, nu=18, nv=3, g=.05)   # 螢幕反光
        if ears:
            for s in (-1, 1): ell((s*.60, 1.25, 0), (.075, .17, .17), acc, HEAD, 24, 12, .3); ell((s*.655, 1.25, 0), (.045, .09, .09), shell, HEAD, 18, 10, .3)
        if antenna: tube(lambda t: (0, 1.72+.24*t, 0), .026, '#b9b6d6', TOP, 10, 8, .25); ell((0, 2.0, 0), (.088, .088, .088), acc, TOP, 20, 12, .12); ell((0, 1.735, 0), (.1, .035, .1), acc, HEAD, 20, 8, .3)
        b = k.wb
        if badge == 'dot':
            for i, c in enumerate((acc, screen if not dark else ink)): fp(T, -.085+.17*i, .64, .05, .05, .02, c, b, .004, nu=20, nv=4, g=.25)
        elif badge == 'star': fp(T, 0, .645, .15, .15, .02, '#ffd52e', b, .004, rad=star, nu=60, g=.3)
        elif badge == 'heart': fp(T, 0, .62, .11, .105, .02, '#ff3f78', b, .004, shape=lambda a, c: (a, c+.62*abs(a)-(.04 if c > 0 else 0)), nu=48, g=.3)
        elif badge == 'bolt': fp(T, 0, .645, .12, .12, .02, '#ffd52e', b, .004, 1, rot=.5, g=.3)
        L = limb or acc; limbs(T, .74, L, hand or shell, L, L, shell, sole, hx=.185, LA=.30, ar=.085)
        for s in (-1, 1):
            for y in (.27, .34): ell((s*.185, y, 0), (.118, .02, .118), shell, {'leg'+('L' if s > 0 else 'R'): 1}, 18, 6, .3)
        if extra: extra()
        return H
    return go

def cape(c1, c2):
    k.ACC = (0, .86, -.30)
    def f(u, v):
        t = u*2*pi; q = math.copysign(abs(cos(t))**.5, cos(t)); w = .33+.30*v**.8; x = q*w; z = -.33-.06*sin(pi*min(1, v*1.5))-.34*v**1.5-.05*v*cos(x*11); return (x, .875-.70*v+.03*abs(q)*v, z+.018*sin(t)+.10*(abs(q)**3)*(1-v))
    grid(f, 44, 16, c1, lambda p: {'straw': sm((.86-p[1])/.25), 'chest': 1-sm((.86-p[1])/.25)}, .55, center=(0, .5, -.5), cf=lambda u, v: c2 if .5 < u < 1 and False else c1)
    tube(lambda t: (.34*cos(pi*2*t), .865, .30*sin(pi*2*t)-.01), .05, c2, HEAD, 12, 40, .5, ref=(0, 1, 0))
def cat():
    for s in (-1, 1): ear((s*.36, 1.64, 0), (s*.28, 1, 0), .19, .36, '#ff8a3c', HEAD); ear((s*.362, 1.645, .05), (s*.28, 1, 0), .115, .25, '#ffd9b8', HEAD)
    k.ACC = (0, .55, -.32); tube(lambda t: (.30*sin(t*2.4), .52+.75*t*t, -.30-.42*sin(t*2.0)), lambda t: .07, '#ff8a3c', TOP, 14, 26, .4, cf=lambda u, v: '#ffffff' if int(v*7) % 2 else '#ff8a3c')
    for s in (-1, 1):
        for d in (0, 1): tube(lambda t, s=s, d=d: (s*(.50+.26*t), 1.13-d*.07+(.04-.07*d)*t, .50-.12*t), .009, '#4a2a50', HEAD, 6, 6)
def bunny():
    k.ACC = (0, 1.70, 0)
    for s in (-1, 1):
        P = (lambda t, s=s: (s*(.2+.10*t+(.30*max(0, t-.5)**1.2 if s > 0 else 0)), 1.68+.62*t-(.62*max(0, t-.55)**1.3 if s > 0 else 0), 0)); R = lambda t: .115*(sin(pi*min(1, t*.82+.12)))**.6
        tube(P, R, '#ffffff', TOP, 18, 22, .4, flat=.5); tube(lambda t, P=P: (P(.08+.8*t)[0], P(.08+.8*t)[1], .04), lambda t, R=R: R(.08+.8*t)*.62, '#ff9ec0', TOP, 14, 18, .5, flat=.5)
    ell((0, .58, -.34), (.12, .12, .12), '#ffffff', k.wb, 18, 12, .8)
def dj():
    for s in (-1, 1): ell((s*.63, 1.24, 0), (.13, .25, .25), '#17172b', HEAD, 28, 14, .3); ell((s*.73, 1.24, 0), (.05, .17, .17), '#19e3ff', HEAD, 24, 10, GLOW); ell((s*.765, 1.24, 0), (.03, .09, .09), '#17172b', HEAD, 18, 8, .3)
    tube(lambda t: (.67*cos(pi*t), 1.28+.57*sin(pi*t)**.7, 0), .075, '#17172b', HEAD, 16, 48, .3); tube(lambda t: (.67*cos(pi*(.25+.5*t)), 1.32+.57*sin(pi*(.25+.5*t))**.7, 0), .055, '#ff2e86', HEAD, 14, 24, .4)
def hero():
    cape('#ff2338', '#ffc21a'); fp(H, 0, 1.60, .09, .11, .02, '#ffd52e', HEAD, .01, 1, rot=.0, g=.3)
    for s in (-1, 1): tube(lambda t, s=s: (s*(.60+.10*t), 1.34+.42*t, -.06*t), lambda t: .09*(1-t)+.015, '#ffc21a', HEAD, 12, 10, .3, flat=.5)
def ninja():
    H.band(1.50, 1.62, .03, '#ff2338', .6, 64, HEAD); fp(H, 0, 1.56, .15, .055, .015, '#d5dbe8', HEAD, .035, 6, g=.2); k.ACC = (0, 1.56, -.5)
    for a, l in ((.25, .62), (-.12, .5)): tube(lambda t, a=a, l=l: (.06+a*t+.05*sin(t*7), 1.56-.10*t+.05*sin(t*6), -.50-l*t), lambda t: .065+.03*t, '#ff2338', TOP, 12, 18, .6, flat=.25, ref=(1, 0, 0))
    ell((.0, 1.56, -.53), (.08, .07, .06), '#d41428', HEAD, 14, 9)
    A, D = Vector((-.42, .46, -.47)), Vector((.80, .60, 0)).normalized(); tube(lambda t: tuple(A+D*t*1.0), .045, '#2b2f45', k.wb, 12, 12, .3); ell(tuple(A+D*1.0), (.1, .1, .1), '#ffc21a', k.wb, 16, 8, .3); tube(lambda t: tuple(A+D*(1.03+.34*t)), .04, '#ff2338', k.wb, 12, 10, .6)
def king():
    cape('#d4163c', '#ffffff'); R = .33
    def f(u, v):
        j = round(v*5); th = u*2*pi; tip = 1.90+.17*abs(((u*6) % 1)*2-1)**1.1; r, y = [(R, 1.70), (R+.02, 1.76), (R+.035, tip), (R+.005, tip), (R-.02, 1.76), (R-.03, 1.70)][j]; return (r*cos(th), y, r*sin(th))
    grid(f, 72, 5, '#ffc21a', HEAD, .18, center=(0, 1.8, 0))
    for i in range(6): a = 2*pi*i/6; ell((.37*cos(a), 2.09, .37*sin(a)), (.05, .05, .05), '#ff2e5f' if i % 2 else '#25c8ff', HEAD, 12, 8, .1); a += pi/6; ell((.355*cos(a), 1.80, .355*sin(a)), (.045, .05, .045), '#25c8ff' if i % 2 else '#ff2e5f', HEAD, 12, 8, .1)
def pilot():
    H.shell(lambda th: 1.52-.42*sm((abs((th+pi) % (2*pi)-pi)-.80)/.35), .045, '#a4582a', .65, 72, 16, HEAD)
    ell((0, 1.766, 0), (.17, .026, .13), '#a4582a', HEAD, 24, 8, .65)
    for s in (-1, 1):
        ell((s*.19, 1.66, .46), (.165, .125, .09), '#e9c27a', HEAD, 26, 14, .25, rx=-.45); ell((s*.19, 1.672, .495), (.125, .09, .08), '#5fd8ff', HEAD, 24, 12, .05, rx=-.45)
    k.ACC = (.2, .86, -.28); tube(lambda t: (.37*cos(2*pi*t), .85+.02*sin(4*pi*t), .33*sin(2*pi*t)), .085, '#ff3b4e', HEAD, 14, 44, .7, ref=(0, 1, 0))
    tube(lambda t: (.2+.16*t, .84-.05*t+.06*sin(t*6), -.30-.62*t), lambda t: .09, '#ff3b4e', TOP, 14, 20, .7, flat=.3, ref=(1, 0, 0), cf=lambda u, v: '#ffffff' if int(v*8) % 3 == 2 else '#ff3b4e')
def boba():
    k.ACC = (.2, 1.72, -.05); dr = [(-.95, .15, .16), (-.35, .04, .16), (.25, .07, .18), (.95, .18, .15), (1.6, .1, .2), (2.3, .2, .18), (3.1, .1, .2), (3.9, .2, .18), (4.6, .1, .18)]
    H.shell(lambda th: 1.60-max(d*math.exp(-(((th-a+pi) % (2*pi)-pi)/w)**2) for a, d, w in dr), .055, '#fff8ea', .5, 88, 18, HEAD); ell((-.08, 1.80, .05), (.2, .06, .18), '#fff8ea', HEAD, 20, 8)
    tube(lambda t: (.2+.15*t, 1.70+.58*t, -.05), .07, '#ff2d55', TOP, 18, 24, .3, cf=lambda u, v: '#ffffff' if int(v*24) % 6 < 3 else '#ff2d55')
    for i in range(9):
        a = 2*pi*i/9+.35; q = T.at(a, .50+.05*(i % 2), -.01); ell(q, (.058, .058, .058), '#2b1410', k.wb, 14, 9, .1)

V = dict(
 c1=robot(), c2=robot(acc='#1f8bff', screen='#101a44', ink='#4df3ff', cheek='#2f8dff'), c3=robot(acc='#ff4f93', screen='#ffd3e4', ink='#a3124f', cheek='#ff6f9f', eye='oval', badge='heart'),
 c4=robot(acc='#14c08a', screen='#d8ffe9', ink='#0b4a3a', cheek='#ff9a7a'), c5=robot(shell='#ff3b36', acc='#ffc21a', screen='#2a0d18', ink='#ffe14d', hand='#ffffff', eye='box', cheek=None), c6=robot(shell='#23243a', acc='#12e0b8', screen='#0a0b18', ink='#35ffd0', hand='#12e0b8', eye='cool', cheek=None, sole='#12e0b8'),
 s_cat=robot(acc='#ff8a3c', screen='#fff0dc', ink='#4a2a50', ears=False, antenna=False, extra=cat), s_bunny=robot(acc='#ff8fb8', screen='#ffe3ee', ink='#8a2050', eye='happy', ears=False, antenna=False, badge='heart', extra=bunny),
 s_dj=robot(shell='#3a2a6e', acc='#ff2e86', screen='#0d0b20', ink='#19e3ff', eye='visor', ears=False, antenna=False, hand='#ffffff', cheek=None, extra=dj), s_hero=robot(shell='#2468f2', acc='#ffc21a', screen='#0e1638', ink='#ffffff', eye='cool', ears=False, antenna=False, badge='star', hand='#ffffff', limb='#ff2338', cheek=None, extra=hero),
 s_ninja=robot(shell='#2b2f45', acc='#4b5273', screen='#12131f', ink='#ff4a4a', eye='cool', ears=False, antenna=False, hand='#4b5273', mouth=False, cheek=None, badge='', extra=ninja), s_king=robot(acc='#7a3cf0', screen='#ffe9a8', ink='#4a2070', antenna=False, badge='star', extra=king),
 s_pilot=robot(shell='#f4ead6', acc='#c9783a', screen='#143a4a', ink='#8ff5ff', antenna=False, ears=False, cheek='#ff8f7a', extra=pilot), s_boba=robot(shell='#f0963e', acc='#ff2d55', screen='#fff0dc', ink='#3a1a12', antenna=False, badge='', limb='#f0963e', hand='#fff8ea', extra=boba))
if __name__ == '__main__':
    for n, f in V.items():
        if len(sys.argv) < 3 or n in sys.argv[2:]: k.export(n, f, sys.argv[1])
