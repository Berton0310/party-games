# 角色候選草模：共用珍奶杯的骨架和動作，只換造型。用法：python cast.py 輸出資料夾 [只做某幾個]
# 座標：x 右、y 上、z 前（角色面向 +z）
import bpy, sys, math
from mathutils import Vector
from math import sin, cos, pi
B = lambda p: Vector((p[0], -p[2], p[1]))
def sm(t): t = min(1, max(0, t)); return t*t*(3-2*t)
V, F, FM, W, MATS = [], [], [], [], []
def mi(c, r=.5):
    if (c, r) not in MATS: MATS.append((c, r))
    return MATS.index((c, r))
def wb(p): t = sm((p[1]-.38)/.38); return {'hips': 1-t, 'chest': t}
def grid(fn, nu, nv, col, wt=wb, r=.5, wrap=True, center=None, cf=None):
    base = len(V); cols = nu if wrap else nu+1
    for j in range(nv+1):
        for i in range(cols): p = fn(i/nu, j/nv); V.append(p); W.append(wt(p) if callable(wt) else wt)
    fs = [[base+b*cols+(a % cols if wrap else a) for a, b in ((i, j), (i+1, j), (i+1, j+1), (i, j+1))] for j in range(nv) for i in range(nu)]
    ms = [mi(cf(i/nu, j/nv), r) if cf else mi(col, r) for j in range(nv) for i in range(nu)]
    c = Vector(center) if center else sum((Vector(p) for p in V[base:]), Vector())/(len(V)-base); s = 0
    for f in fs: a, b, e, d = (Vector(V[k]) for k in f); s += (e-a).cross(d-b).dot((a+b+e+d)/4-c)
    F.extend(f[::-1] if s < 0 else f for f in fs); FM.extend(ms)
def ell(c, r, col, wt=wb, nu=20, nv=12, g=.5, fn=lambda p: p, rx=0, rz=0):
    from mathutils import Matrix
    M = Matrix.Rotation(rz, 3, 'Z') @ Matrix.Rotation(rx, 3, 'X')
    def f(u, v): t = u*2*pi; a = v*pi; q = M @ Vector((r[0]*sin(a)*cos(t), r[1]*cos(a), r[2]*sin(a)*sin(t))); return fn((c[0]+q.x, c[1]+q.y, c[2]+q.z))
    grid(f, nu, nv, col, wt, g, center=c)
def tube(path, rad, col, wt=wb, nu=14, nv=12, g=.5, flat=1, cf=None, ref=(0, 0, 1)):
    def f(u, v):
        d = 1e-3; a, b = Vector(path(max(0, v-d))), Vector(path(min(1, v+d))); T = (b-a).normalized()
        X = T.cross(Vector(ref)); X = X.normalized() if X.length > .05 else Vector((1, 0, 0)); Y = T.cross(X); R = rad(v) if callable(rad) else rad
        e = sin(pi/2*min(1, min(v, 1-v)*8+.02))
        return tuple(Vector(path(v))+(X*cos(u*2*pi)+Y*sin(u*2*pi)*flat)*R*e)
    grid(f, nu, nv, col, wt, g, center=path(.5), cf=cf)

class Body:
    """超橢圓旋轉體：ym 中心高、h 半高、R 半寬、p 越大越方、tp 上寬下窄（負值相反）、dp 前後厚度比例"""
    def __init__(s, ym, h, R, p=2.6, tp=0, dp=.93, mod=None): s.ym, s.h, s.R, s.p, s.tp, s.dp, s.mod = ym, h, R, p, tp, dp, mod
    def w(s, y): t = min(1, max(-1, (y-s.ym)/s.h)); return s.R*max(0, 1-abs(t)**s.p)**(1/s.p)*(1+s.tp*t)
    def at(s, th, y, off=0):
        k = s.mod(th, y) if s.mod else 1; r = s.w(y)*k+off; return (r*sin(th), y, r*cos(th)*s.dp)
    def ya(s, a): c = cos(a); return s.ym+s.h*math.copysign(abs(c)**(2/s.p), c)
    def draw(s, col, nu=40, nv=24, g=.45, cf=None): grid(lambda u, v: s.at(u*2*pi, s.ya(pi*(.004+.992*v))), nu, nv, col, wb, g, center=(0, s.ym, 0), cf=(lambda u, v: cf(u*2*pi, s.ya(pi*v))) if cf else None)
    def shell(s, lo, off, col, g=.5, nu=48, nv=14, wt={'chest': 1}):
        """從頭頂往下包到 lo(th) 的一層：頭髮、帽子、帽兜"""
        lf = lo if callable(lo) else (lambda th: lo)
        def f(u, v):
            th = u*2*pi; c = (lf(th)-s.ym)/s.h; A = math.acos(max(-1, min(1, math.copysign(abs(c)**(s.p/2), c))))
            k = min(1, v/.9); a = .004+(A-.004)*k; y = s.ya(a); o = off if v <= .92 else -.02; q = s.at(th, y, o); return (q[0], y+off*max(0, cos(a)), q[2])
        grid(f, nu, nv, col, wt, g, center=(0, s.ym, 0))
    def band(s, a, b, off, col, g=.5, nu=40, wt=wb, cf=None):
        P = [(a, -.03), (a, off*.8), (a+(b-a)*.12, off), (b-(b-a)*.12, off), (b, off*.8), (b, -.03)]
        grid(lambda u, v: s.at(u*2*pi, *P[round(v*5)]), nu, 5, col, wt, g, center=(0, (a+b)/2, 0), cf=cf)
    def patch(s, th0, y0, a, b, dome, col, wt=wb, off=0, p=2.0, nu=28, nv=5, shape=None, g=.5, rot=0):
        def f(u, v):
            t = u*2*pi; c, q_ = cos(t), sin(t); q = (abs(c)**p+abs(q_)**p)**(-1/p); x, y = a*q*c*v, b*q*q_*v
            if shape: x, y = shape(x, y)
            x, y = x*cos(rot)-y*sin(rot), x*sin(rot)+y*cos(rot)
            return s.at(th0+x/max(.15, s.w(y0)), y0+y, off+dome*math.sqrt(max(0, 1-v**2.6))-.014*(v > .99))
        grid(f, nu, nv, col, wt, g, center=s.at(th0, y0, -.4))

INK = '#1d1220'
def face(S, y=.98, sp=.265, ew=.078, eh=.125, cheek='#ff7d86', mouth=True, my=None, ring=None, lid=None, off=.008, ink=INK, chy=-.15, chx=1.9):
    for s, n in ((1, 'eyeL'), (-1, 'eyeR')):
        th = s*sp; w = {n: 1}
        if ring: S.patch(th, y, ew*1.42, eh*1.28, .03, ring, w, off, g=.25); o = off+.026
        else: o = off
        S.patch(th, y, ew, eh, .035, ink, w, o, g=.08, nv=6); S.patch(th+.16*ew/.078*.28, y+eh*.42, ew*.38, eh*.3, .016, '#ffffff', w, o+.028, g=.2); S.patch(th-.05, y-eh*.48, ew*.2, eh*.15, .01, '#ffffff', w, o+.026, g=.2)
        if lid: S.patch(th, y+eh*.72, ew*1.25, eh*.55, .03, lid, w, o+.03, p=3)
        if cheek: S.patch(s*sp*chx, y+chy, .062, .038, .008, cheek, wb, off+.004)
    if mouth:
        m = my or y-.13
        S.patch(0, m, .085, .085, .012, '#7c1f2e', {'mouthA': 1}, off+.004, shape=lambda x, q: (x, (q if q < 0 else q*.18)+.9*x*x)); S.patch(0, m-.046, .048, .028, .01, '#ff7f86', {'mouthA': 1}, off+.011)
        S.patch(0, m-.02, .052, .064, .012, '#7c1f2e', {'mouthB': 1}, off+.004)
POS = {}
def limbs(S, ys=.9, arm='#fff', hand='#fff', leg='#fff', shoe='#f00', cuff='#ffffff', sole='#ffffff', hx=.215, thumb=True, LA=.36, ar=.108, wing=None, bare=False):
    for s, c in ((1, 'L'), (-1, 'R')):
        S0 = Vector((s*(S.w(ys)-.05), ys, 0)); D = Vector((s*.74, -.67, 0)).normalized(); POS['arm'+c] = tuple(S0); POS['fore'+c] = tuple(S0+D*.18)
        def wa(p, S0=S0, D=D, c=c): k = sm(((Vector(p)-S0).dot(D)/LA-.3)/.4); return {'arm'+c: 1-k, 'fore'+c: k}
        if wing:
            tube(lambda t: tuple(S0+D*(t*.62)+Vector((0, -.06*sin(t*pi), 0))), lambda t: .19*(1-.55*t), wing[0], wa, 16, 12, flat=.38, cf=lambda u, v: wing[1] if v > .7 else wing[0])
        else:
            tube(lambda t: tuple(S0+D*(LA*t)), lambda t: ar-.012*t, arm, wa); ell(tuple(S0), (ar*1.06,)*3, arm, {'arm'+c: 1}, 14, 8)
            if cuff: ell(tuple(S0+D*(LA-.02)), (.132, .07, .132), cuff, {'fore'+c: 1}, 16, 7)
            H = S0+D*(LA+.05); ell(tuple(H), (.135, .135, .125), hand, {'fore'+c: 1}, 18, 11)
            if thumb: ell(tuple(H+Vector((-s*.03, .03, .115))), (.055, .06, .07), hand, {'fore'+c: 1}, 10, 7)
        x = s*hx; POS['leg'+c] = (x, .44, 0); POS['shin'+c] = (x, .29, 0); POS['foot'+c] = (x, .13, 0); f = {'foot'+c: 1}
        def wl(p, c=c): k = sm((.31-p[1])/.1+.5); return {'leg'+c: 1-k, 'shin'+c: k}
        tube(lambda t, x=x: (x, .5-.4*t, 0), .12 if not wing else .05, leg, wl)
        def sh(p, x=x): return (x+(p[0]-x)*(1+.18*sm((p[2]-.02)/.2)), max(p[1], .045 if not bare else .0), p[2])
        if wing:
            for a in (-.5, 0, .5): tube(lambda t, a=a: (x+sin(a)*.24*t, .05, .0+cos(a)*.24*t), .045, shoe, f, 10, 8)
            ell((x, .06, -.02), (.07, .06, .08), shoe, f, 12, 8); continue
        ell((x, .115, .055), (.145, .118, .215), shoe, f, 24, 13, .35, sh)
        if not bare:
            ell((x, .185, 0), (.132, .05, .132), cuff or sole, {'shin'+c: 1}, 16, 6)
            def so(u, v, x=x): t = u*2*pi; z = .235*sin(t); q = .152*cos(t)*(1+.18*sm((z+.035)/.2)); k = [(0, 0), (.95, 0), (1, .012), (1, .055), (.95, .068), (0, .068)][round(v*5)]; return (x+q*k[0], k[1], .055+z*k[0])
            grid(so, 26, 5, sole, f, .5, center=(x, .034, .055))
            for zz, yy in ((.1, .213), (.155, .188)): ell((x, yy, zz), (.07, .016, .017), sole, f, 10, 5)
def ear(base, d, r, L, col, wt={'chest': 1}, flat=.45, e=1.5):
    b = Vector(base); D = Vector(d).normalized(); tube(lambda t: tuple(b+D*L*t), lambda t: r*(1-t**e)+.018, col, wt, 16, 12, flat=flat)
def nose_mouth(y, z, w=.075, col=INK):
    for s in (-1, 1): tube(lambda t, s=s: (s*w*t, y-.03*sin(t*pi)+.012*t, z-.05*t*t), .012, col, {'mouthA': 1}, 8, 8)
    ell((0, y-.03, z-.01), (.045, .055, .02), '#7c1f2e', {'mouthB': 1}, 14, 8)
ACC = (0, 1.6, 0)

def onigiri():
    global ACC; S = Body(.98, .66, .66, 2.7, -.40, .66); S.draw('#fffdf6', 48, 28, .6)
    import random; R = random.Random(3)
    for _ in range(150):       # 米粒
        th = R.uniform(0, 2*pi); y = R.uniform(.5, 1.55); q = S.at(th, y, -.008)
        if abs((th+pi) % (2*pi)-pi) < .75 and y < 1.3: continue
        ell(q, (.045, .026, .026), '#ffffff', wb, 8, 5, .4, rz=R.uniform(0, 3))
    for th in (0, pi): S.patch(th, .62, .27, .19, .014, '#17382c', wb, .02, 5, 56, 6, g=.55)
    face(S, 1.06, .2, my=.9); ell((0, 1.62, 0), (.15, .13, .14), '#ff2d3f', {'straw': 1}, 18, 12, .2); ACC = (0, 1.55, 0)
    limbs(S, .88, '#fffdf6', '#fffdf6', '#fffdf6', '#ff2d3f', '#17382c', hx=.23)
def bao():
    global ACC; pl = lambda th, y: 1+.075*sm((y-1.0)/.3)*cos(14*th+(y-1.1)*5)
    S = Body(.92, .6, .68, 2.3, -.13, .95, pl); S.draw('#fff0d8', 112, 30, .42)
    for i in range(7): a = i*.9; ell((.07*cos(a), 1.53+.012*i, .07*sin(a)), (.085, .07, .085), '#fff0d8', {'straw': 1}, 12, 8, .42)
    T = Body(.92, .6, .68, 2.3, -.13, .95); T.band(.40, .66, .075, '#d99a4e', .6, 48, cf=lambda u, v: '#c07c34' if int(u*48) % 2 else '#e6ad62'); T.band(.64, .70, .10, '#a8642a'); T.band(.37, .43, .10, '#a8642a')
    face(S, 1.02, .235, my=.885); ACC = (0, 1.5, 0); limbs(S, .88, '#fff0d8', '#fff0d8', '#fff0d8', '#00b8a9', '#ffb400', hx=.22)
def pineapple():
    global ACC; S = Body(.98, .66, .56, 2.7, -.04); S.draw('#ffb01f', 40, 24)
    for j in range(8):
        for i in range(13):
            th = 2*pi*(i+.5*(j % 2))/13; y = .46+j*.145
            if abs((th+pi) % (2*pi)-pi) < .78 and .72 < y < 1.25: continue
            q = S.at(th, y, -.02); ell(S.at(th, y, -.045), (.108, .088, .108), '#ffc63a' if (i+j) % 3 else '#ffa51f', wb, 12, 8, .4)
    S.patch(0, .98, .37, .29, .02, '#fff3c4', wb, .03, 3, 48)
    for k, (n, L, t, r) in enumerate(((7, .42, .95, .1), (6, .52, .55, .1), (4, .62, .2, .09))):
        for i in range(n):
            a = 2*pi*i/n+k*.5; b = Vector((.1*cos(a)*(1.3-k*.4), 1.58, .1*sin(a)*(1.3-k*.4))); d = Vector((cos(a)*t, 1, sin(a)*t)).normalized()
            tube(lambda u, b=b, d=d, a=a, L=L: tuple(b+d*L*u+Vector((cos(a), -.35, sin(a)))*.13*u*u), lambda u, r=r: r*(1-u**1.7)+.008, ['#1e9e3a', '#35c04a', '#62d84e'][k], {'straw': 1}, 10, 10, flat=.35, ref=(-sin(a), 0, cos(a)))
    face(S, 1.02, .25, off=.05); ACC = (0, 1.58, 0); limbs(S, .88, '#ffb01f', '#fff3c4', '#ffb01f', '#35c04a')
def bear():
    global ACC; K = '#2b2a3d'; S = Body(1.02, .69, .60, 2.5, -.06); S.draw(K, 44, 26, .55)
    for s in (-1, 1): ell((s*.40, 1.60, 0), (.17, .17, .10), K, {'chest': 1}); ell((s*.405, 1.60, .065), (.105, .105, .06), '#c98f62', {'chest': 1})
    for s in (-1, 1): tube(lambda t, s=s: S.at(s*.72*(1-t)+s*.0, .80-.27*t+.03*sin(t*pi), .008), .062, '#fff6e0', wb, 12, 18, flat=1)
    z = S.at(0, 1.0)[2]; ell((0, 1.0, z-.01), (.2, .15, .13), '#e9b98a', {'chest': 1}); ell((0, 1.075, z+.105), (.07, .05, .045), INK, {'chest': 1}, g=.1); nose_mouth(.985, z+.125)
    face(S, 1.24, .3, .062, .092, '#ff8f8a', False, ring='#ffffff', chy=-.17, chx=1.85); ACC = (0, 1.6, 0); limbs(S, .92, K, K, K, '#ff2d55', '#ffffff', hx=.23, thumb=False)
def cat():
    global ACC; C, D = '#d9a05a', '#5b3518'; S = Body(1.0, .67, .57, 2.5, -.05); S.draw(C, 44, 26)
    for s in (-1, 1):
        ear((s*.33, 1.50, 0), (s*.35, 1, 0), .20, .36, C); ear((s*.335, 1.50, .055), (s*.35, 1, 0), .125, .26, '#ffc9b0')
        S.patch(s*.15, 1.47, .035, .15, .012, '#fff4de', {'chest': 1}, .006, rot=-s*.1); S.patch(s*.33, 1.42, .04, .15, .012, D, {'chest': 1}, .006, rot=-s*.25)
        for dy in (.02, -.05): tube(lambda t, s=s, dy=dy: (s*(.33+.3*t), .93+dy+dy*1.2*t, .47-.2*t), .008, '#ffffff', {'chest': 1}, 6, 6)
    S.patch(0, .70, .29, .27, .012, '#fff4de', wb, .004)
    for i, (th, y) in enumerate([(1.0, 1.25), (1.35, 1.05), (1.0, .72), (1.45, .78), (1.75, 1.3), (1.9, .98), (2.2, .72), (2.3, 1.22), (2.65, .98), (2.8, .68), (2.75, 1.42), (1.25, 1.44)]):
        for s in (-1, 1): S.patch(s*th, y, .062, .047, .01, D, wb, .004, rot=i)
    z = S.at(0, .98)[2]
    for s in (-1, 1): ell((s*.065, .955, z), (.095, .07, .06), '#fff4de', {'chest': 1})
    ell((0, 1.0, z+.05), (.04, .028, .03), '#ff7f8a', {'chest': 1}, g=.2); nose_mouth(.955, z+.062, .06)
    tube(lambda t: (.12+.42*sin(t*2.2), .55+.85*t*t, -.48-.38*sin(t*2.4)), lambda t: .1-.02*t, C, {'straw': 1}, 14, 24, cf=lambda u, v: D if int(v*9) % 2 else C); ACC = (.12, .55, -.48)
    face(S, 1.15, .27, .074, .115, '#ff8f7a', False, ink='#2a1a10', ring='#ffe27a'); limbs(S, .9, C, '#fff4de', C, '#00a8e8', D, thumb=False)
def magpie():
    global ACC; S = Body(1.0, .67, .55, 2.4, -.05)
    S.draw('#1f63e0', 44, 28, cf=lambda th, y: '#1b1a2c' if y > .98 else '#1f63e0'); S.patch(0, .66, .27, .25, .014, '#dfeaff', wb, .004)
    S.patch(0, 1.56, .16, .09, .01, '#dfeaff', {'chest': 1}, .004)
    z = S.at(0, 1.05)[2]; b = Vector((0, 1.06, z-.03))
    tube(lambda t: (0, 1.07-.05*t*t, z-.04+.34*t), lambda t: .105*(1-t**1.8)+.012, '#ff3b2a', {'chest': 1}, 16, 12, .25, ref=(0, 1, 0)); tube(lambda t: (0, 1.0-.03*t, z-.03+.22*t), lambda t: .07*(1-t**1.6)+.01, '#d81f1a', {'mouthA': 1}, 14, 10, .25, ref=(0, 1, 0))
    for s, L in ((0, 1.0), (-1, .78), (1, .78)):
        tube(lambda t, s=s, L=L: (s*(.07+.13*t), .55+.22*t*L+.1*t*t, -.42-.85*L*t), .085, '#1f63e0', {'straw': 1}, 12, 20, flat=.3, ref=(0, 1, 0), cf=lambda u, v: '#ffffff' if v > .86 else '#1b1a2c' if v > .7 else '#1f63e0')
    face(S, 1.24, .34, .062, .088, '#ff7d86', False, ring='#ffd52e', chy=-.16, chx=1.6); ACC = (0, .55, -.42); limbs(S, .92, leg='#ff3b2a', shoe='#ff3b2a', wing=('#1f63e0', '#0d2f8c'), hx=.17)
def capy():
    global ACC; C = '#b9783f'; S = Body(1.0, .66, .60, 3.3, -.03, 1.0); S.draw(C, 44, 26, .6)
    for s in (-1, 1): ell((s*.40, 1.60, -.05), (.1, .11, .07), C, {'chest': 1}); ell((s*.405, 1.60, 0), (.06, .07, .04), '#7b4722', {'chest': 1})
    z = S.at(0, 1.0)[2]; ell((0, 1.0, z+.02), (.30, .22, .22), '#a5652f', {'chest': 1}, 24, 14, .6)
    for s in (-1, 1): ell((s*.075, 1.09, z+.205), (.026, .034, .02), INK, {'chest': 1}, 10, 7)
    nose_mouth(.955, z+.235, .07); S.patch(0, .6, .3, .18, .012, '#d9a066', wb, .004)
    face(S, 1.24, .46, .066, .07, '#ff8d6b', False, lid=C, chy=-.16, chx=1.35)
    ell((0, 1.79, 0), (.2, .165, .2), '#ff8a00', {'straw': 1}, 22, 14, .45); ell((0, 1.95, 0), (.03, .03, .03), '#3a7d1e', {'straw': 1}, 8, 6); tube(lambda t: (.02+.17*t, 1.95+.05*sin(t*pi), 0), lambda t: .05*sin(pi*(.08+.9*t)), '#4fb52a', {'straw': 1}, 10, 10, flat=.3)
    ACC = (0, 1.64, 0); limbs(S, .88, C, '#a5652f', C, '#ffc21a', '#ffffff', hx=.24, thumb=False)
SKIN = '#ffc79a'
def kid(hood, trim, shoe, style):
    global ACC; T = Body(.68, .37, .43, 2.8, -.10, .88); T.draw(hood, 36, 16, .7); T.band(.36, .46, .02, trim, .7); H = Body(1.33, .50, .56, 2.35, .0, .93); H.draw(SKIN, 44, 24, .55)
    H.band(.90, .99, .0, hood, .7); ell((0, .97, -.05), (.37, .1, .34), hood, {'chest': 1}, 24, 10, .7)
    for s in (-1, 1): ell((s*.55, 1.27, 0), (.07, .1, .07), SKIN, {'chest': 1}, 12, 8); tube(lambda t, s=s: (s*.09, .9-.2*t, .36+.02*t), .014, '#ffffff', wb, 8, 8)
    T.patch(0, .58, .2, .09, .02, trim, wb, .01, 4, g=.7); ell((0, 1.25, H.at(0, 1.25)[2]+.005), (.04, .034, .035), '#ffad80', {'chest': 1}, 12, 8)
    fr = lambda th: abs((th+pi) % (2*pi)-pi)
    if style == 'cap':
        H.shell(lambda th: 1.49-.40*sm((fr(th)-.75)/.5)+.03*sin(th*9), .035, '#4a2a1a', .6, 60); H.shell(1.47, .07, '#ffc21a', .5); H.band(1.455, 1.51, .078, '#ffffff', .5, wt={'chest': 1}); ell((0, 1.90, 0), (.06, .035, .06), '#ffffff', {'chest': 1}, 12, 7)
        ell((0, 1.50, .66), (.40, .04, .36), '#ff9d14', {'chest': 1}, 32, 10, .5, rx=.10); H.patch(0, 1.645, .1, .085, .03, '#ffffff', {'chest': 1}, .085, g=.4)
        ACC = (0, 1.8, 0)
    else:
        H.shell(lambda th: 1.50-.52*sm((fr(th)-.62)/.35)+.02*sin(th*11), .05, '#2e1d3a', .45, 64)
        for s in (-1, 1): ell((s*.40, 1.83, -.05), (.21, .2, .2), '#2e1d3a', {'straw': 1}, 20, 12, .45); ell((s*.32, 1.72, -.03), (.13, .06, .13), '#ffc21a', {'straw': 1}, 16, 7, .4, rz=s*-.7)
        ACC = (0, 1.7, 0)
    face(H, 1.33, .30, .07, .108, '#ff9088', True, 1.155, ink='#2a1626'); POS['mouth'] = H.at(0, 1.15); limbs(T, .84, hood, SKIN, '#3c4b8f' if style == 'cap' else '#ffffff', shoe, trim, LA=.34, hx=.19)
    return H
def astro():
    global ACC; C = '#f7f8ff'; S = Body(1.0, .68, .59, 2.6, .03); S.draw(C, 44, 26, .35)
    S.patch(0, 1.14, .455, .345, .03, '#ff7a1a', wb, .012, 2.8, 56, 6, g=.35); S.patch(0, 1.14, .395, .285, .05, '#141c4a', wb, .03, 2.8, 56, 8, g=.06)
    S.patch(-.34, 1.30, .09, .04, .006, '#8fb6ff', wb, .066, rot=.5, g=.1)
    for s, n in ((1, 'eyeL'), (-1, 'eyeR')): S.patch(s*.24, 1.14, .06, .105, .012, '#5dfcff', {n: 1}, .075, g=.3); S.patch(s*.46, 1.0, .05, .026, .004, '#ff6fa8', wb, .05)
    S.patch(0, 1.0, .08, .05, .008, '#5dfcff', {'mouthA': 1}, .08, shape=lambda x, q: (x, (q if q < 0 else q*.1)+2.5*x*x)); S.patch(0, 1.0, .04, .05, .008, '#5dfcff', {'mouthB': 1}, .08)
    S.band(.68, .75, .02, '#ff7a1a'); S.patch(-.3, .56, .05, .05, .02, '#ff2d55', wb, .01); S.patch(0, .56, .05, .05, .02, '#ffc21a', wb, .01); S.patch(.3, .56, .05, .05, .02, '#19c37d', wb, .01)
    ell((0, .95, -.60), (.36, .40, .2), '#c8cfea', wb, 24, 14); [ell((s*.2, .6, -.66), (.1, .13, .1), '#ff7a1a', wb, 14, 9) for s in (-1, 1)]
    for s in (-1, 1): ell((s*.585, 1.14, 0), (.07, .15, .15), '#c8cfea', wb, 16, 10)
    tube(lambda t: (.24+.05*t, 1.58+.34*t, 0), .018, '#8a93b8', {'straw': 1}, 8, 8); ell((.29, 1.95, 0), (.07, .07, .07), '#ff2d55', {'straw': 1}, 14, 9, .2)
    ACC = (.24, 1.58, 0); limbs(S, .9, C, '#ff7a1a', C, '#5a6bd8', '#c8cfea')
def cloud():
    global ACC; C = '#ffffff'; S = Body(1.02, .60, .60, 2.2, 0, .9); S.draw(C, 44, 26, .8)
    for x, y, z, r in ((.52, 1.12, -.08, .33), (-.52, 1.10, -.08, .34), (.50, .78, -.05, .29), (-.50, .76, -.05, .30), (.28, 1.50, -.02, .33), (-.27, 1.47, -.02, .31), (0, 1.62, -.08, .32), (0, 1.2, -.42, .42), (.3, .8, -.36, .34), (-.3, .82, -.36, .34), (0, .6, -.1, .36), (.25, .58, .2, .26), (-.25, .58, .2, .26), (0, .56, .28, .26)): ell((x, y, z), (r, r*.95, r), C, wb, 24, 15, .8)
    cols = ['#ff3b6b', '#ff9a1f', '#ffd52e', '#34c96a', '#2f8dff', '#8a4dff']
    for i, c in enumerate(cols): tube(lambda t, i=i: ((.50-.055*i)*cos(pi*t), 1.60+(.62-.055*i)*sin(pi*t), -.2), .032, c, {'straw': 1}, 10, 30, .35, ref=(0, 0, 1))
    face(S, 1.10, .235, off=.012, cheek='#ff8fb0', my=.97); ACC = (0, 1.6, -.2); limbs(S, .86, C, C, '#ffffff', '#8a4dff', '#ffd52e')

CAST = dict(onigiri=onigiri, bao=bao, pineapple=pineapple, bear=bear, cat=cat, magpie=magpie, capy=capy, kidcap=lambda: kid('#12b3a0', '#fff3dc', '#ff7a1a', 'cap'), kidbun=lambda: kid('#ff5fa2', '#fff3dc', '#8a4dff', 'bun'), astro=astro, cloud=cloud)
def lin(h): return [((int(h[i:i+2], 16)/255+.055)/1.055)**2.4 if int(h[i:i+2], 16) > 10 else 0 for i in (1, 3, 5)]
def export(name, fn, out):
    bpy.ops.wm.read_factory_settings(use_empty=True); [x.clear() for x in (V, F, FM, W, MATS, POS)]
    H = fn() or Body(1.0, .67, .56)
    me = bpy.data.meshes.new(name); me.from_pydata([B(p) for p in V], [], F)
    for c, r in MATS:
        c = c if len(c) == 7 else '#'+''.join(x*2 for x in c[1:]); m = bpy.data.materials.new(f'{c}_{r}'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*lin(c), 1); b.inputs['Roughness'].default_value = r; me.materials.append(m)
    me.polygons.foreach_set('material_index', FM); me.polygons.foreach_set('use_smooth', [True]*len(F))
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    def cen(g): P = [V[i] for i, w in enumerate(W) if w.get(g, 0) > .9]; return tuple(sum(p[k] for p in P)/len(P) for k in range(3)) if P else H.at(0, .85)
    BN = [('root', None, (0, 0, 0)), ('pelvis', 'root', (0, .42, 0)), ('hips', 'pelvis', (0, .42, 0)), ('chest', 'hips', (0, .7, 0))]+[(g, 'chest', cen(g)) for g in ('eyeL', 'eyeR', 'mouthA', 'mouthB')]+[('straw', 'chest', ACC)]
    for c in 'LR': BN += [('arm'+c, 'chest', POS['arm'+c]), ('fore'+c, 'arm'+c, POS['fore'+c]), ('leg'+c, 'pelvis', POS['leg'+c]), ('shin'+c, 'leg'+c, POS['shin'+c]), ('foot'+c, 'shin'+c, POS['foot'+c])]
    ad = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('Rig', ad); bpy.context.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
    for n, par, p in BN:
        b = ad.edit_bones.new(n); b.head = B(p); b.tail = b.head+Vector((0, 0, .1)); b.roll = 0
        if par: b.parent = ad.edit_bones[par]
    bpy.ops.object.mode_set(mode='OBJECT'); vg = {n: ob.vertex_groups.new(name=n) for n, _, _ in BN}
    for i, w in enumerate(W):
        for n, x in w.items():
            if x > .001: vg[n].add([i], x, 'REPLACE')
    ob.parent = rig; ob.modifiers.new('rig', 'ARMATURE').object = rig; me.calc_loop_triangles(); print(name, '三角形', len(me.loop_triangles))
    bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', export_format='GLB', export_animations=False)

if __name__ == '__main__':
    for name, fn in CAST.items():
        if len(sys.argv) < 3 or name in sys.argv[2:]: export(name, fn, sys.argv[1])
