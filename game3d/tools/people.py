# B 版：人形派對角色（跟小機器人是兩套獨立的方向）。用法：python people.py 輸出資料夾 [只做某幾個]
# 風格：兩個半頭高、圓筒頭、斜肩、手臂外開越往手越粗、八字腳、楔形鞋、只有兩條直線眼睛。服裝都是自己設計的
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sdf import *
W = '#ffffff'; sides = ((1, 'L'), (-1, 'R'))
HEAD = rcyl((0, 1.405, 0), .345, .33, .365, .16, .03); BIG = rcyl((0, 1.425, -.01), .345, .335, .375, .19, .02)      # BIG：頭髮、帽子的底
TORSO = rcyl((0, .70, 0), .272, .222, .32, .15, -.05, 2.5)
ARM = [(.08, .935, 0), (.285, .87, 0), (.470, .70, 0), (.535, .505, .02)]; RAD = [.095, .128, .126, .112]
mir = lambda P, s: [(s*q[0],)+tuple(q[1:]) for q in P]
SEG = [math.dist(ARM[i], ARM[i+1]) for i in range(3)]; LEN = sum(SEG)
def on(s, t):
    d = t*LEN
    for i in range(3):
        if d <= SEG[i] or i == 2: k = d/SEG[i]; a, b = A(ARM[i]), A(ARM[i+1]); q = a+(b-a)*k; u = (b-a)/SEG[i]; return q*A([s, 1, 1]), u*A([s, 1, 1])
        d -= SEG[i]
def tube(s, e=0): return path(mir(ARM, s), [r+e for r in RAD], .05)
def cut(s, t, keep=1): q, u = on(s, t); return half(u*keep, q)           # keep=1 留靠肩膀那邊
LEG = [(.112, .47, 0), (.180, .29, 0), (.232, .10, -.01)]; LR = [.126, .130, .136]
def legs(e=0): return U(rcyl((0, .505, 0), .258+e, .21+e, .13, .07), *[path(mir(LEG, s), [r+e for r in LR], .05) for s in (1, -1)], k=.05)
def shirt(e=0, sleeve=.56, hemy=.415, flare=.016):
    a = [I(tube(s, e+flare), cut(s, sleeve)) for s in (1, -1)]; return I(U(O(TORSO, e), *a, k=.075), above(hemy))
rag = lambda s: half((-s, -.38, 0), (s*.238, .85, 0))          # 袖子跟身體的接縫
FR = {s: rot('y', s*.24) for s in (1, -1)}; FC = {s: (s*.245, 0, .02) for s in (1, -1)}
def boot(s, e=0, hi=.20): return place(U(I(box((.126+e, .15, .190+e), .065, (0, .08, .05)), half((0, 1, .34), (0, .140+e, .06)), above(.012)), I(cone((0, .1, -.035), (0, hi+.1, -.035), (.116 if hi < .2 else .172)+e), below(hi), above(.012)), k=.04), FC[s], FR[s])
def sole(s, h=.045): return place(I(box((.137, .15, .202), .070, (0, .05, .05)), below(h), above(0)), FC[s], FR[s])
# 權重
one = lambda b: (lambda v: {b: np.ones(len(v))})
HD, TO, TP = one('chest'), one('hips'), one('straw')
def along(s, v):
    best, t = np.full(len(v), 9.), np.zeros(len(v)); P = mir(ARM, s); acc = 0
    for i in range(3): a, b = A(P[i]), A(P[i+1]); h = np.clip((v-a) @ (b-a)/SEG[i]**2, 0, 1); d = L2(v-a-h[:, None]*(b-a)); q = d < best; t = np.where(q, (acc+h*SEG[i])/LEN, t); best = np.minimum(d, best); acc += SEG[i]
    return t
def wa(s): c = 'L' if s > 0 else 'R'; return lambda v: (lambda k: {'arm'+c: 1-k, 'fore'+c: k})(sm((along(s, v)-.50)/.24))
def wtop(v):
    o = {'hips': np.ones(len(v))}
    for s, c in sides: a = sm((TORSO(v)-tube(s)(v)-.005)/.10)*(v[:, 0]*s > 0); w = wa(s)(v); o.update({k: x*a for k, x in w.items()}); o['hips'] = o['hips']-a
    return o
def wleg(v):
    a = sm((.44-v[:, 1])/.14); k = sm((.25-v[:, 1])/.10); l = sm(v[:, 0]/.07+.5); return {'hips': 1-a, 'legL': a*l*(1-k), 'shinL': a*l*k, 'legR': a*(1-l)*(1-k), 'shinR': a*(1-l)*k}
foot = lambda s: one('foot'+('L' if s > 0 else 'R'))
class P:
    """一個人：add(形狀, 顏色, 權重, 三角形數, 格子)"""
    def __init__(o): o.L = []; o.pos = {'straw': (0, 1.75, 0)}
    def add(o, f, col, wt=TO, tris=500, sp=.014, g=.10, dark=.62): o.L.append((f, col, wt, tris, sp, g, dark)); return o
    def body(o, skin, top, pants, shoe, sleeve=.56, hemy=.415, sl=None, hand=None, cuff=None, cut_=None, sole_=None, sock=None, eye='#17131c', lash=0, blush=None, brow=None, mean=0, hi=.165, flare=.016, toe=None):
        hemy += .035
        o.add(HEAD, skin, HD, 1100, .018, .17, .36); o.add(rcyl((0, 1.0, 0), .135, .125, .10, .02), skin, HD, 160, .02); o.S = S = shirt(0, sleeve, hemy, flare)
        if sl: o.add(I(S, *[N(rag(s)) for s in (1, -1)]), top, wtop, 1500); [o.add(I(S, rag(s)), sl, wtop, 420) for s in (1, -1)]
        else: o.add(S, top, wtop, 2100)
        for s, c in sides:
            q, u = on(s, 1); H = q+u*.035; fist = U(ball(H, (.112, .122, .120)), cone(H+A([-s*.055, .055, .075]), H+A([-s*.045, -.02, .108]), .040, .044), k=.02); w = one('fore'+c)
            o.add(U(I(tube(s, -.004), cut(s, sleeve-.08, -1)), fist, k=.035) if not hand and sleeve < .8 else fist, skin if not hand else hand, wa(s), 560)
            if cuff: t, r, col = cuff; r = max(r, flare+.014); o.add(I(tube(s, r), cut(s, t+.085), cut(s, t, -1)), col, wa(s), 220)
            # 腳
            if toe: o.add(place(I(box((.125, .12, .19), .06, (0, .075, .045)), half((0, 1, .5), (0, .13, .05)), above(.04)), FC[s], FR[s]), skin, foot(s), 260); o.add(sole(s, .05), sole_, foot(s), 220); o.add(place(I(D(ring((0, .055, .085), .125, .2, .2), N(box((.155, .3, .055), .02, (0, .1, .10)))), N(box((.118, .085, .5), .05, (0, .05, .05))), box((.15, .16, .055), .05, (0, .05, .10)), above(.03)), FC[s], FR[s]), toe, foot(s), 320, .011)
            else:
                o.add(boot(s, 0, hi), shoe, foot(s), 520)
                if sole_: o.add(sole(s), sole_, foot(s), 240)
            E = decal(HEAD, .010, seg((s*.118, 1.275), (s*.118, 1.356), .0205)); o.add(E, eye, one('eye'+c), 150, .008, 0); o.pos['eye'+c] = (s*.118, 1.313, .31)
            if lash: o.add(decal(HEAD, .010, U(*[seg((s*.13, 1.362-i*.026), (s*(.163+.006*i), 1.385-i*.022), .0062) for i in (0, 1)])), eye, one('eye'+c), 110, .006, 0)
            if blush: o.add(decal(HEAD, .004, circ(s*.205, 1.205, .042, .032)), blush, HD, 90, .010, 0)
            if brow: o.add(decal(HEAD, .010, seg((s*.085, 1.425-mean), (s*.155, 1.425+mean), .0085)), brow, HD, 90, .007, 0)
        if cut_: o.add(I(legs(-.012), below(cut_+.06)), skin if not sock else sock, wleg, 500); o.add(I(legs(.012), above(cut_)), pants, wleg, 900)
        else: o.add(I(legs(), above(.118)), pants, wleg, 1100)
        return o
    def hair(o, col, pts, e=.055, more=(), f=BIG, tris=1000): o.add(U(I(O(f, e), hem(pts)), *more, k=.02), col, HD, tris, .0125, .16); return o
    def on(o, e, shape, col, wt=None, side=front, S=None, tris=180, sp=.009, g=.05): o.add(decal(S or o.S, e, shape, side), col, wt or wtop, tris, sp, g); return o
    def belt(o, y, h, col, e=.018, buckle=None):
        o.add(I(O(U(TORSO, legs(-.01)), e), above(y-h), below(y+h)), col, TO, 380)
        if buckle: z = .222+e; o.add(D(box((.058, h+.016, .022), .012, (0, y, z)), box((.030, h-.012, .05), .006, (0, y, z))), buckle, TO, 200, .009)
        return o
    def done(o, name, out):
        p = lambda q, s: (s*q[0], q[1], q[2]); Z = o.pos; B = [('root', None, (0, 0, 0)), ('pelvis', 'root', (0, .42, 0)), ('hips', 'pelvis', (0, .42, 0)), ('chest', 'hips', (0, 1.0, 0)), ('eyeL', 'chest', Z['eyeL']), ('eyeR', 'chest', Z['eyeR']), ('mouthA', 'chest', (0, 1.2, .33)), ('mouthB', 'chest', (0, 1.2, .33)), ('straw', 'chest', Z['straw'])]
        for s, c in sides: B += [('arm'+c, 'chest', (s*.25, .88, 0)), ('fore'+c, 'arm'+c, (s*.470, .70, 0)), ('leg'+c, 'pelvis', p(LEG[0], s)), ('shin'+c, 'leg'+c, p(LEG[1], s)), ('foot'+c, 'shin'+c, (s*.235, .13, 0))]
        export(name, o.L, B, out)
def brim(y, out=.56, w=.36, bend=.55, drop=.18, th=.020, x0=0): return lambda p: (lambda q: np.maximum(np.maximum((np.hypot(q[:, 0]/w, (q[:, 2]-.10)/(out-.10))-1)*w, .10-q[:, 2]), np.abs(q[:, 1]-y+bend*q[:, 0]**2+drop*(q[:, 2]-.3))-th)*.8)(p-A([x0, 0, 0]))
def puffs(fn, n, r): return U(*[ball(fn(i/n), r*(1+.14*(i % 2))) for i in range(n)], k=.012)
cs = lambda t: (math.cos(2*math.pi*t), math.sin(2*math.pi*t)); pi, sin, cos = math.pi, math.sin, math.cos
hoodcut = lambda a=.255, t=1.545, b=1.115, r=.13: I(rr(0, (t+b)/2, a, (t-b)/2, r), front)
SKIN = '#ffc083'

def street():      # 潮男：帽T、脖子掛耳機
    K, NV, OR = '#2a2733', '#2f3a78', '#ff7a2a'; o = P().body('#ffc88a', NV, '#7fa6e6', W, .90, .40, cuff=(.82, .012, '#26306a'), hand='#ffc88a', sole_=OR, brow=K, mean=.012)
    o.hair(K, [(-180, 1.20), (-118, 1.20), (-112, 1.30), (-84, 1.26), (-76, 1.42), (-52, 1.45), (-36, 1.56), (-34, 1.46), (-8, 1.57), (-5, 1.47), (22, 1.58), (26, 1.48), (48, 1.55), (72, 1.40), (80, 1.26), (112, 1.30), (118, 1.20)], .06, [cone((.02, 1.80, .05), (-.17, 1.93, .16), .10, .012), cone((.10, 1.80, -.02), (.02, 1.96, .05), .10, .012), cone((.16, 1.78, -.10), (.20, 1.91, -.10), .10, .012)])
    o.add(D(ring((0, .985, -.06), .215, .215, .085, .9, -.22), rcyl((0, 1.0, .0), .15, .15, .3, .02)), NV, TO, 700); o.on(.020, poly([(-.15, .50), (.15, .50), (.17, .585), (.10, .685), (-.10, .685), (-.17, .585)]), '#3b4890')
    for s in (1, -1): o.add(cone((s*.05, .93, .225), (s*.055, .80, .245), .012, .014), W, TO, 90, .009); o.add(I(place(rcyl((0, 0, 0), .088, .088, .04, .02), (s*.235, 1.0, .155), rot('z', s*pi/2-.0) @ rot('x', 0))), OR, TO, 300, .011)
    return o.add(D(ring((0, 1.0, .02), .235, .25, .028), lambda p: -p[:, 2]*-1-.13), W, TO, 360, .011).on(.006, rr(.155, .80, .034, .034, .006, .78), OR)
def prince():      # 王子
    K, G, B = '#e3e8fa', '#ffc42e', '#3d63ee'; o = P().body('#ffd6a8', W, '#f2f4ff', B, .90, .385, hand=W, cuff=(.80, .022, G), sole_=G, eye='#1f2a5c', brow='#aab2d2', hi=.26)
    o.hair(K, [(-180, 1.16), (-116, 1.16), (-108, 1.27), (-82, 1.20), (-78, 1.38), (-58, 1.42), (-32, 1.50), (-4, 1.545), (20, 1.61), (30, 1.655), (34, 1.60), (52, 1.48), (74, 1.36), (80, 1.20), (108, 1.27), (116, 1.16)], .062, [cone((.14, 1.80, .12), (-.20, 1.86, .18), .09, .012), cone((.18, 1.79, .02), (.28, 1.88, .06), .09, .012)])
    o.belt(.50, .034, B, .018, G); o.on(.014, poly([(-.235, .93), (-.155, .985), (.25, .60), (.25, .50)]), B, tris=240)
    for s, c in sides:
        q, M = A([s*.300, .995, 0]), rot('z', -s*.50); o.add(place(ball((0, -.01, 0), (.165, .060, .165)), q, M), G, one('arm'+c), 260); o.add(puffs(lambda t, q=q, M=M: q+M @ A([.142*cs(t)[0], -.020, .142*cs(t)[1]]), 15, .029), G, one('arm'+c), 620, .012)
    for y in (.60, .70, .80): o.on(.022, circ(.10, y, .021), G, tris=70)
    cape = lambda p: (lambda y: np.maximum(np.maximum(np.abs(p[:, 2]+.245+.10*sm((1-y)/.5)+.16*np.maximum(0, .75-y)+.012*np.cos(p[:, 0]*26)*sm((.9-y)/.3))-.016, np.abs(p[:, 0])-.20-.17*sm((1.0-y)/.6)), np.maximum(.20-y, y-.99)))(p[:, 1])*.8
    o.pos['straw'] = (0, .98, -.22); return o.add(cape, B, lambda v: (lambda k: {'straw': k, 'hips': 1-k})(sm((.98-v[:, 1])/.3)), 900).add(ring((0, .985, 0), .17, .165, .045), G, TO, 260)
def skater():      # 滑板女孩
    K, V, PK = '#ff8a2e', '#7b45f0', '#ff4f8f'; o = P().body('#ffc88a', V, '#3d6df5', PK, .90, .42, sl=W, hand='#ffc88a', cuff=(.80, .014, PK), cut_=.29, sole_=W, lash=1, blush='#ffa27e', brow=None)
    o.hair(K, [(-180, 1.14), (-112, 1.14), (-100, 1.06), (-74, 1.09), (-70, 1.34), (-56, 1.50), (-38, 1.44), (-14, 1.575), (-6, 1.505), (20, 1.60), (28, 1.50), (52, 1.43), (68, 1.33), (74, 1.09), (100, 1.06), (112, 1.14)], .058)
    o.pos['straw'] = (0, 1.66, -.36); o.add(curve(lambda t: (.03*sin(t*6), 1.69+.17*sin(t*2.5)-.66*t*t, -.40-.30*sin(t*2.0)), lambda t: .012+.125*math.sin(pi*min(1, .22+t*.80))**.8*(1-t**6), 11, .02), K, TP, 560, .016, .2); o.add(ring((0, 1.685, -.415), .065, .065, .034, 1, 1.35), PK, HD, 220, .012)
    o.on(.008, poly([(-.075, .415), (-.085, .99), (.085, .99), (.075, .415)]), W, tris=260); o.on(.016, star(0, .72, .075), PK, sp=.007)
    for s in (1, -1): o.on(.018, seg((s*.088, .43), (s*.095, .97), .013), '#ffd23a')
    o.add(I(O(TORSO, .016), above(.415), below(.465), lambda p: .09-np.abs(p[:, 0])*np.where(p[:, 2] > 0, 1, 9)), W, TO, 300); R = rot('z', .62); bd = lambda f: place(f, (.0, .72, -.285), R)
    o.add(bd(lambda p: np.maximum(np.hypot(np.maximum(np.abs(p[:, 0])-.27, 0), p[:, 1])-.125, np.abs(p[:, 2]+.35*np.maximum(0, np.abs(p[:, 0])-.27))-.020)), '#2ad0b0', TO, 380)
    return o.add(bd(U(*[place(rcyl((0, 0, 0), .042, .042, .026, .01), (a, b, -.065), rot('x', 0)) for a in (-.24, .24) for b in (-.082, .082)])), '#ffd23a', TO, 420, .011).add(bd(U(*[box((.022, .07, .025), .008, (a, 0, -.045)) for a in (-.24, .24)])), '#c9cfe4', TO, 120)
def idol():        # 偶像女孩
    K, PK, Y = '#7a55e6', '#ff6fae', '#ffd23a'; o = P().body('#ffd6a8', W, W, PK, .46, .44, sl=PK, hand=None, cut_=.34, sole_=W, lash=1, blush='#ffa6a0', hi=.235, flare=.03, eye='#2a1c4a')
    o.hair(K, [(-180, 1.12), (-112, 1.12), (-100, 1.03), (-72, 1.06), (-68, 1.34), (-56, 1.46), (-34, 1.455), (-32, 1.53), (-12, 1.455), (-9, 1.53), (12, 1.455), (15, 1.53), (36, 1.455), (38, 1.50), (56, 1.45), (68, 1.34), (72, 1.06), (100, 1.03), (112, 1.12)], .06)
    o.pos['straw'] = (0, 1.62, -.1)
    for s, c in sides: o.add(curve(lambda t, s=s: (s*(.43+.27*sin(t*2.5)**.9), 1.64+.13*sin(t*2.6)-.92*t**1.6, -.10-.06*t), lambda t: .012+.135*math.sin(pi*min(1, .20+t*.80))**.8*(1-t**6), 12, .02), K, TP, 620, .017, .2); o.add(place(ring((0, 0, 0), .07, .07, .034), (s*.425, 1.645, -.10), rot('z', pi/2)), Y, HD, 220, .012)
    bow = lambda p: (lambda x: np.maximum(np.abs(p[:, 1]-1.895)-.026-.38*np.minimum(x, .13), np.maximum(x-.15, np.abs(p[:, 2]-.06)-.035)))(np.abs(p[:, 0]))*.8; o.add(U(bow, ball((0, 1.895, .06), (.045, .05, .055)), k=.01), PK, HD, 300, .010)
    sk = lambda a, b, e=0: (lambda p: (lambda th, r, y: np.maximum(np.maximum(r-(.265+e+.52*np.maximum(0, .60-y)**.85*.9)*(1+.045*sm((.58-y)/.2)*np.cos(th*11)), np.maximum(a-y, y-b)), 0*y-9)*.7)(np.arctan2(p[:, 0], p[:, 2]*1.16), np.hypot(p[:, 0], p[:, 2]*1.16), p[:, 1]))
    o.add(sk(.34, .60), PK, TO, 1100, .014, .18); o.add(sk(.30, .345, .006), W, TO, 520); o.belt(.605, .028, Y, .022)
    o.on(.016, star(0, .80, .085), Y, sp=.007); return o.add(puffs(lambda t: (.185*cs(t)[0], 1.0, .17*cs(t)[1]), 16, .036), PK, TO, 600, .012)
def courier():     # 外送員
    Y, NV = '#ffc21a', '#26356f'; o = P().body('#ffc083', Y, NV, W, .90, .40, hand=NV, cuff=(.80, .016, W), sole_=Y)
    o.hair('#3a2a26', [(-180, 1.18), (-112, 1.18), (-104, 1.27), (-80, 1.24), (-74, 1.45), (0, 1.56), (74, 1.45), (80, 1.24), (104, 1.27), (112, 1.18)], .03); hp = [(-180, 1.33), (-110, 1.33), (-80, 1.37), (-62, 1.52), (0, 1.535), (62, 1.52), (80, 1.37), (110, 1.33)]
    o.add(I(O(BIG, .088), hem(hp)), Y, HD, 1000); o.add(I(O(BIG, .102), lambda p: np.abs(p[:, 0])-.075, hem(hp)), NV, HD, 420); o.add(I(O(BIG, .125), hem([(-180, 9), (-78, 9), (-76, 1.56), (0, 1.56), (76, 1.56), (78, 9)]), below(1.675)), '#63d2ff', HD, 380)
    for s in (1, -1): o.add(path([(s*.375, 1.36, .03), (s*.33, 1.14, .13), (s*.14, 1.045, .25)], [.016]*3), NV, HD, 160, .010)
    for y in (.62, .71): o.add(I(O(TORSO, .010), above(y-.018), below(y+.018)), W, TO, 300)
    o.on(.014, seg((0, .41), (0, .98), .013), NV); o.add(ring((0, .985, 0), .165, .16, .05), NV, TO, 360)
    for s in (1, -1): o.add(I(O(o.S, .020), lambda p, s=s: np.abs(s*p[:, 0]-.175)-.030, above(.55)), NV, wtop, 420)
    bx = lambda h, c, r=.03: box(h, r, c); o.add(bx((.315, .30, .20), (0, .80, -.44)), NV, TO, 400, .018); o.add(bx((.33, .05, .215), (0, 1.11, -.44)), Y, TO, 260, .018); o.add(I(bx((.40, .30, .212), (0, .80, -.44)), circ(0, .80, .145), back), Y, TO, 200); bag = bx((.40, .30, .212), (0, .80, -.44))
    return o.add(decal(bag, .012, I(circ(0, .775, .095), below(.785)), back), W, TO, 160, .010).add(decal(bag, .012, U(*[seg((i*.05, .815), (i*.05+.012, .875), .011) for i in (-1, 0, 1)]), back), W, TO, 200, .009)
def vendor():      # 夜市老闆
    R, AP = '#f23d3d', '#1fa88c'; o = P().body('#f2ab6c', W, '#4a78e0', W, .50, .42, cut_=.25, sole_='#3b82f6', toe='#3b82f6')
    o.hair('#2b2430', [(-180, 1.22), (-112, 1.22), (-104, 1.30), (-82, 1.26), (-74, 1.47), (-50, 1.53), (0, 1.55), (50, 1.53), (74, 1.47), (82, 1.26), (104, 1.30), (112, 1.22)], .05); o.add(I(O(BIG, .080), above(1.52), below(1.63)), R, HD, 520)
    for a in (-1, 1): o.add(place(lambda p: np.maximum(np.maximum(np.abs(p[:, 2])-.018, np.abs(p[:, 0])-.02-.35*np.maximum(0, -p[:, 1])), np.abs(p[:, 1]+.12)-.12)*.8, (.03*a, 1.58, -.44), rot('z', a*.55) @ rot('x', .35)), R, HD, 160)
    o.add(ball((0, 1.58, -.44), (.05, .05, .04)), R, HD, 120); B2 = O(BIG, .080)
    for i in range(-3, 4): o.on(.008, rr(i*.095, 1.575, .016, .036, .008, .5), W, HD, S=B2, tris=80)
    o.on(.014, U(*[U(seg((s*.012, 1.222), (s*.075, 1.212), .021), seg((s*.075, 1.212), (s*.112, 1.240), .011), k=.01) for s in (1, -1)], k=.012), '#2b2430', HD, S=HEAD, sp=.007); ap = O(U(TORSO, legs(.0), k=.03), .034)
    o.add(I(ap, lambda p: .02-p[:, 2], U(rr(0, .48, .235, .20, .05), rr(0, .74, .135, .19, .03), k=.03)), AP, lambda v: (lambda k: {'hips': k, 'pelvis': 1-k})(sm((v[:, 1]-.3)/.1)), 620); o.on(.016, poly([(-.12, .44), (-.10, .33), (.10, .33), (.12, .44)]), '#ffd24a', TO, S=ap)
    o.add(I(ap, above(.60), below(.645), lambda p: np.minimum(.215-np.abs(p[:, 0]), p[:, 2])), AP, TO, 280)
    for s in (1, -1): o.on(.018, seg((s*.115, .90), (s*.095, 1.02), .016), AP)
    q, u = on(-1, 1.0); q = q+A([0, -.03, .02]); w = one('foreR'); o.add(cone(q+A([0, -.01, -.10]), q+A([0, .09, .28]), .022, .020), '#9a5a2c', w, 120); return o.add(box((.085, .014, .11), .010, q+A([0, .125, .37]), rot('x', -.22)), '#dfe5f2', w, 120)
def batter():      # 棒球少年
    B, R = '#2f74ff', '#ff3d4a'; o = P().body('#e5a368', W, W, B, .54, .40, sl=B, sole_=W)
    o.hair('#4a2f22', [(-180, 1.16), (-112, 1.16), (-102, 1.26), (-80, 1.22), (-72, 1.42), (-40, 1.56), (40, 1.56), (72, 1.42), (80, 1.22), (102, 1.26), (112, 1.16)], .045); o.add(I(O(BIG, .075), hem([(-180, 1.45), (-90, 1.48), (0, 1.545), (90, 1.48)])), B, HD, 900); o.add(brim(1.575, .66, .37, .42, .16), R, HD, 460); o.add(ball((0, 1.885, 0), (.045, .025, .045)), R, HD, 90)
    C = O(BIG, .075); o.on(.010, circ(0, 1.68, .088), W, HD, S=C); o.on(.020, star(0, 1.68, .066), R, HD, S=C, sp=.006)
    for x in (-.21, -.14, -.07, .07, .14, .21): o.add(decal(o.S, .005, I(d2(lambda X, Y, x=x: np.abs(X-x)-.0075), below(.93))), B, wtop, 120, .0085)
    o.on(.010, seg((0, .41), (0, .97), .013), R); o.add(I(ring((0, .985, 0), .165, .16, .030), above(.95)), R, TO, 260, .012); o.belt(.445, .030, B, .020, '#ffc42e'); a, d = A([.30, .30, -.30]), A([-.55, .80, .0]); d = d/np.linalg.norm(d)
    return o.add(path([a+d*t for t in (0, .35, .75, 1.0)], [.030, .032, .068, .070]), '#e6a65c', TO, 420, .014).add(ball(a, .045), '#b8753a', TO, 90).add(cone(a+d*.04, a+d*.26, .036), R, TO, 120)
def boba():        # 珍奶人偶裝
    M, C, K, T = '#f6d9a8', '#d99a5a', '#3b2320', '#ff7fa8'; o = P().body('#ffc88a', '#c98a50', '#8a5a34', K, .90, .46, hand=W, sole_=W, blush='#ffa27e', cuff=(.80, .016, M)); cup = rcyl((0, 1.335, 0), .45, .43, .47, .10, .09, 2.1)
    o.add(D(cup, hoodcut(.265, 1.53, 1.10, .15)), lambda v: (lambda k: lin(C)*(1-k)+lin(M)*k)(sm((v[:, 1]-1.02)/.45)[:, None]), HD, 1500, .016, 0); o.add(I(D(rr(0, 1.315, .300, .250, .18), rr(0, 1.315, .262, .212, .15)), O(cup, .018), N(O(cup, -.05)), front), W, HD, 420, .012)
    o.add(rcyl((0, 1.805, 0), .515, .495, .035, .03, 0, 2), W, HD, 420); o.add(I(ball((0, 1.825, 0), (.47, .20, .45)), above(1.83)), '#eef6ff', HD, 420, .016); o.pos['straw'] = (.12, 2.0, 0); o.add(cone((.10, 1.95, -.02), (.22, 2.36, -.06), .050), T, TP, 160); [o.add(I(cone((.10, 1.95, -.02), (.22, 2.36, -.06), .054), half((.28, .96, 0), (.10+.28*t, 1.95+.96*t, 0)), half((-.28, -.96, 0), (.10+.28*(t-.06), 1.95+.96*(t-.06), 0))), W, TP, 110, .012) for t in (.16, .30, .44)]
    pr = [(-.33, .965), (-.21, .915), (-.07, .955), (.07, .91), (.20, .955), (.33, .92)]; o.add(U(*[ball((.430*sin(a), y+.02, .410*cos(a)), .052) for a, y in [(i*2*pi/15, .925+.055*(i % 2)) for i in range(15)]]), K, HD, 1100, .016)
    return o.on(.014, rr(0, .70, .12, .10, .03), M).on(.022, circ(-.045, .72, .016), K, sp=.007).on(.022, circ(.045, .72, .016), K, sp=.007).on(.022, circ(0, .665, .028, .016), T, sp=.007)
def ninja():       # 忍者
    V, DK, G = '#8a45ff', '#37356a', '#ffc42e'; o = P().body('#ffc88a', DK, DK, '#2b294f', .90, .36, hand='#4d4a86', cuff=(.70, .022, V), sole_=V, brow='#22203a', mean=.022); H = O(BIG, .055)
    o.add(D(H, I(rr(0, 1.36, .262, .135, .07), front)), DK, HD, 1300); o.add(I(O(BIG, .075), above(1.505), below(1.60)), V, HD, 520); S2 = O(BIG, .075); o.on(.016, rr(0, 1.553, .125, .038, .012), '#e6eaf6', HD, S=S2); o.on(.024, circ(0, 1.553, .020), V, HD, S=S2, sp=.007)
    o.pos['straw'] = (0, 1.55, -.42); o.add(ball((0, 1.553, -.43), (.055, .05, .045)), V, HD, 120); rb = lambda x, l: place(lambda p: np.maximum(np.maximum(np.abs(p[:, 2]-.05*np.sin(p[:, 1]*11))-.014, np.abs(p[:, 0])-.045-.08*np.maximum(0, -p[:, 1])), np.abs(p[:, 1]+l/2)-l/2)*.75, (x*.2, 1.55, -.45), rot('z', x) @ rot('x', .95)); o.add(rb(.45, .52), V, TP, 220); o.add(rb(-.30, .42), V, TP, 220)
    for s in (1, -1): o.on(.016, seg((s*.16, 1.02), (-s*.10, .52), .026) if s > 0 else seg((-.16, 1.02), (.02, .72), .026), V)
    o.belt(.495, .036, V, .020); o.add(box((.055, .05, .03), .016, (.07, .495, .225)), V, TO, 120); o.add(place(box((.03, .10, .014), .008), (.085, .41, .235), rot('z', .25)), V, TO, 90); o.add(place(box((.03, .09, .014), .008), (.045, .415, .24), rot('z', -.18)), V, TO, 90)
    for s, c in sides: o.add(I(O(legs(.0), .014), above(.215), below(.285), lambda p, s=s: .02-s*p[:, 0]), V, wleg, 240)
    a, d = A([-.30, .50, -.29]), A([.60, .74, 0]); d = d/np.linalg.norm(d); return o.add(cone(a, a+d*.74, .038), '#2b294f', TO, 130).add(place(rcyl((0, 0, 0), .075, .075, .018, .012), a+d*.76, rot('z', -math.atan2(.60, .74))), G, TO, 200, .011).add(cone(a+d*.79, a+d*1.02, .032), V, TO, 120)
def knight():      # 騎士
    M, B, G, R = '#bccaf0', '#3d74ff', '#ffc42e', '#ff4057'; o = P().body('#ffc88a', M, '#8d99c4', M, .90, .36, hand='#8d99c4', cuff=(.68, .026, M), sole_='#8d99c4', brow='#b5762e', mean=.010, hi=.27); H = O(BIG, .065)
    o.add(D(H, hoodcut(.262, 1.52, 1.075, .10)), M, HD, 1300); o.add(I(D(rr(0, 1.30, .300, .262, .13), rr(0, 1.30, .255, .218, .09)), O(H, .018), N(O(H, -.03)), front), G, HD, 420, .011); o.add(I(O(BIG, .118), lambda p: .02-p[:, 2], above(1.56), below(1.755)), '#aab6da', HD, 460)
    for x in (-.18, -.09, 0, .09, .18): o.on(.006, rr(x, 1.655, .013, .05, .012), '#3c4676', HD, S=O(BIG, .118), tris=70, sp=.008)
    for s in (1, -1): o.add(ball((s*.415, 1.60, .02), (.035, .065, .065)), G, HD, 140)
    o.pos['straw'] = (0, 1.86, 0); o.add(curve(lambda t: (0, 1.87+.34*sin(t*2.5), -.0-.50*t), lambda t: .045+.085*sin(t*pi)**.7, 9, .02), R, TP, 420, .016, .2); o.add(ball((0, 1.875, 0), (.06, .045, .06)), G, HD, 120)
    o.on(.018, poly([(-.165, .36), (-.185, .96), (.185, .96), (.165, .36), (0, .30)]), B, TO, tris=260, S=U(TORSO, legs())); o.on(.030, star(0, .76, .105), G, TO, S=U(TORSO, legs()), sp=.008); o.belt(.475, .034, '#9a5a2c', .030, G)
    for s, c in sides: q = A(on(s, .36)[0]); o.add(I(ball(q, (.190, .178, .190)), half((-s*.55, -1, 0), q-A([0, .01, 0]))), '#dfe7fb', one('arm'+c), 320); o.add(ball((s*.185, .29, .115), (.085, .07, .05)), '#e3e9f8', one('shin'+c), 160)
    sh = lambda g: poly([(x*g, .72+y*g) for x, y in ((0, -.36), (.19, -.20), (.27, .06), (.27, .28), (0, .33), (-.27, .28), (-.27, .06), (-.19, -.20))]); z = lambda a, b: (lambda p: np.abs(p[:, 2]-.25*p[:, 0]**2*2+(a+b)/2)-(b-a)/2)
    return o.add(I(sh(1), z(.245, .295)), M, TO, 260).add(I(sh(.80), z(.27, .310)), B, TO, 240).add(I(star(0, .74, .12), z(.28, .325)), G, TO, 120, .010)
def dino():        # 恐龍裝
    G, Y, OR, DG = '#56cf5c', '#ffe7a0', '#ff9a3a', '#2f9e44'; o = P().body('#ffc88a', G, G, G, .90, .33, hand=G, blush='#ffa27e'); H = U(O(BIG, .070), ball((0, 1.70, .25), (.27, .15, .22)), k=.10)
    o.add(D(H, hoodcut(.282, 1.545, 1.075, .15)), G, HD, 1700)
    for s in (1, -1): o.add(ball((s*.20, 1.865, .13), (.10, .105, .095)), G, HD, 240); o.add(ball((s*.205, 1.875, .185), (.072, .078, .055)), W, HD, 220, .011); o.add(ball((s*.200, 1.875, .228), (.030, .046, .022)), '#17131c', HD, 120, .009); o.on(.004, circ(s*.07, 1.755, .016, .013), DG, HD, S=H, tris=60, sp=.007)
    o.add(U(*[cone((x, 1.565, surf(H, x, 1.575)-.030), (x, 1.478, surf(H, x, 1.575)-.022), .036, .006) for x in (-.215, -.129, -.043, .043, .129, .215)]), W, HD, 420, .010)
    fin = lambda y, z, a, r, l, w: o.add(place(lambda p: np.maximum(np.abs(p[:, 0])-.030*(1-p[:, 1]/l*.5), np.maximum(np.abs(p[:, 2])*.9+p[:, 1]*r/l-r, -p[:, 1]-.03))*.8, (0, y, z), rot('x', a)), OR, w, 130, .012)
    for y, z, a in ((1.86, -.05, -.15), (1.77, -.30, -.85), (1.56, -.405, -1.45), (1.30, -.405, -1.6)): fin(y, z, a, .095, .17, HD)
    for y in (.88, .72): fin(y, -.215, -1.5, .075, .13, TO)
    o.on(.012, circ(0, .655, .185, .255), Y, TO, S=U(TORSO, legs(), k=.02), tris=320); [o.on(.018, seg((-.13, y), (.13, y), .0075), '#f2c766', TO, S=U(TORSO, legs(), k=.02), tris=90) for y in (.55, .65, .75)]
    o.pos['straw'] = (0, .48, -.18); tl = lambda t: (.0, .46-.20*t+.30*t*t, -.12-.60*t); o.add(curve(tl, lambda t: .175*(1-t)**.75+.025, 10, .02), G, TP, 520, .018); [fin(tl(t)[1]+.16*(1-t)**.75, tl(t)[2], -.55, .06, .11, TP) for t in (.35, .60, .82)]
    for s in (1, -1): o.add(place(U(*[ball((x, .035, .245-abs(x)*.25), (.034, .034, .04)) for x in (-.085, 0, .085)]), FC[s], FR[s]), W, foot(s), 240, .012)
    return o
def lion():        # 舞獅
    R, G, K, F = '#ff3b42', '#ffc42e', '#1d1726', '#fff6e2'; o = P().body('#ffc88a', R, G, R, .90, .40, hand='#ffc88a', sole_=F, blush='#ffa27e'); H = U(O(BIG, .070), ball((0, 1.70, .22), (.29, .14, .22)), k=.10)
    o.add(D(H, hoodcut(.285, 1.535, 1.085, .17)), R, HD, 1700); q = [(.292*math.copysign(abs(c)**.72, c), 1.31+.232*math.copysign(abs(k)**.72, k)) for c, k in (cs(i/26) for i in range(26))]; z = [surf(H, *e)+.004 for e in q]; rp = lambda t: (lambda i: (*q[i], z[i]))(round(t*26) % 26); o.add(puffs(rp, 26, .046), F, HD, 1300, .013)
    for s in (1, -1):
        o.add(ball((s*.185, 1.855, .175), (.112, .115, .09)), F, HD, 260); o.add(ball((s*.185, 1.855, .235), (.066, .072, .045)), K, HD, 200, .011); o.add(ball((s*.165, 1.885, .270), (.020, .022, .014)), W, HD, 70, .007); o.add(path([(s*.06, 1.935, .24), (s*.18, 1.995, .22), (s*.32, 1.945, .17)], [.022, .032, .014]), G, HD, 180, .011)
        er = lambda r, l, z: place(lambda p: np.maximum(np.abs(p[:, 2]-z)-.030, np.maximum(np.abs(p[:, 0])+p[:, 1]*r/l-r, -p[:, 1]-.05))*.8, (s*.36, 1.72, -.03), rot('z', -s*.75)); o.add(er(.115, .26, 0), R, HD, 130); o.add(er(.068, .17, .018), G, HD, 110)
        o.add(ball((s*.40, 1.09, .17), .062), '#3bb8ff' if s > 0 else '#56cf5c', HD, 200)
    o.add(ball((0, 1.755, .455), (.070, .048, .05)), G, HD, 160); o.add(cone((0, 1.88, .10), (0, 2.06, .13), .045, .018), G, HD, 110); o.add(ball((0, 2.09, .135), .052), '#3bb8ff', HD, 180); o.add(puffs(lambda t: (.20*cs(t)[0], .99, .185*cs(t)[1]), 16, .050), F, TO, 800, .014)
    for j, y in enumerate((.88, .785, .69, .595)):
        for i in range(-2, 3): x = (i+.5*(j % 2))*.100; abs(x) < .23 and o.add(decal(o.S, .010, I(circ(x, y, .046), below(y+.012))), G, wtop, 80, .009, 0)
    o.belt(.475, .032, '#3bb8ff', .020)
    for s, c in sides: q, u = on(s, .84); a, b = A([u[1], -u[0], 0]), A([0, 0, 1]); o.add(puffs(lambda t: q+a*.128*cs(t)[0]+b*.128*cs(t)[1], 12, .042), F, one('fore'+c), 440, .013); o.add(puffs(lambda t: (s*.215+.140*cs(t)[0], .175, -.01+.140*cs(t)[1]), 13, .044), F, one('shin'+c), 480, .013)
    o.pos['straw'] = (0, .50, -.2); return o.add(curve(lambda t: (.03*sin(t*5), .50+.26*t, -.19-.22*t), .040, 6), R, TP, 180).add(ball((0, .79, -.44), .10), F, TP, 260)
CAST = dict(street=street, prince=prince, skater=skater, idol=idol, courier=courier, vendor=vendor, batter=batter, boba=boba, ninja=ninja, knight=knight, dino=dino, lion=lion)
if __name__ == '__main__':
    for n in sys.argv[2:] or CAST: bpy.ops.wm.read_factory_settings(use_empty=True); CAST[n]().done('p_'+n, sys.argv[1])
