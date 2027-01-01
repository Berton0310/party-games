# B 版：人形派對角色（跟小機器人是兩套獨立的方向）。用法：python people.py 輸出資料夾 [只做某幾個]
# 風格：兩個半頭高、圓筒頭、斜肩、八字腳、楔形鞋、兩條直線眼睛。服裝都是自己設計的，不做別人的角色
# 男生、女生各一副身體，在 BODY 裡。每個角色第一行先用 as_boy() 或 as_girl() 選，再做造型
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sdf import *
W = '#ffffff'; sides = ((1, 'L'), (-1, 'R'))
HEAD = rcyl((0, 1.405, 0), .345, .33, .365, .16, .03); BIG = rcyl((0, 1.425, -.01), .345, .335, .375, .19, .02)      # BIG：頭髮、帽子的底
# 兩副身體：骨頭一樣多、名字一樣，所以動作共用；粗細、肩寬、腳距不同。每個角色開頭用 as_boy() 或 as_girl() 選
BODY = dict(
    boy=dict(torso=(.272, .222, .15, -.05), arm=[(.08, .935, 0), (.285, .87, 0), (.470, .70, 0), (.535, .505, .02)], rad=[.095, .128, .126, .112], leg=[(.112, .47, 0), (.180, .29, 0), (.232, .10, -.01)], lr=[.126, .130, .136], hip=(.258, .21), sh=.238, fist=1, foot=1, fx=.245, turn=.24, sx=.25),
    girl=dict(torso=(.222, .190, .14, .02), arm=[(.07, .925, 0), (.225, .872, 0), (.372, .715, 0), (.432, .535, .02)], rad=[.074, .088, .080, .070], leg=[(.095, .47, 0), (.132, .29, 0), (.160, .10, -.01)], lr=[.112, .100, .098], hip=(.198, .170), sh=.186, fist=.80, foot=.86, fx=.170, turn=.15, sx=.20))
def use(k):
    global B_, TORSO, ARM, RAD, SEG, LEN, LEG, LR, FR, FC
    B_ = b = BODY[k]; TORSO = rcyl((0, .70, 0), b['torso'][0], b['torso'][1], .32, b['torso'][2], b['torso'][3], 2.5); ARM, RAD, LEG, LR = b['arm'], b['rad'], b['leg'], b['lr']
    SEG = [math.dist(ARM[i], ARM[i+1]) for i in range(3)]; LEN = sum(SEG); FR = {s: rot('y', s*b['turn']) for s in (1, -1)}; FC = {s: (s*b['fx'], 0, .02) for s in (1, -1)}
as_boy, as_girl = lambda: use('boy'), lambda: use('girl')
mir = lambda P, s: [(s*q[0],)+tuple(q[1:]) for q in P]
def on(s, t):
    d = t*LEN
    for i in range(3):
        if d <= SEG[i] or i == 2: k = d/SEG[i]; a, b = A(ARM[i]), A(ARM[i+1]); q = a+(b-a)*k; u = (b-a)/SEG[i]; return q*A([s, 1, 1]), u*A([s, 1, 1])
        d -= SEG[i]
def tube(s, e=0): return path(mir(ARM, s), [r+e for r in RAD], .05)
def cut(s, t, keep=1): q, u = on(s, t); return half(u*keep, q)           # keep=1 留靠肩膀那邊
def legs(e=0): return U(rcyl((0, .505, 0), B_['hip'][0]+e, B_['hip'][1]+e, .13, .07), *[path(mir(LEG, s), [r+e for r in LR], .05) for s in (1, -1)], k=.05)
def shirt(e=0, sleeve=.56, hemy=.415, flare=.016):
    a = [I(tube(s, e+flare), cut(s, sleeve)) for s in (1, -1)]; return I(U(O(TORSO, e), *a, k=.075), above(hemy))
rag = lambda s: half((-s, -.38, 0), (s*B_['sh'], .85, 0))          # 袖子跟身體的接縫
as_boy()
wide = lambda f: (lambda p: f(p/A([B_['foot'], 1, B_['foot']]))*B_['foot'])      # 腳的大小
def boot(s, e=0, hi=.20): return place(wide(U(I(box((.126+e, .15, .190+e), .065, (0, .08, .05)), half((0, 1, .34), (0, .140+e, .06)), above(.012)), I(cone((0, .1, -.035), (0, hi+.1, -.035), (.116 if hi < .2 else .172)+e), below(hi), above(.012)), k=.04)), FC[s], FR[s])
def sole(s, h=.045): return place(wide(I(box((.137, .15, .202), .070, (0, .05, .05)), below(h), above(0))), FC[s], FR[s])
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
    """一個人：add(形狀, 顏色, 權重, 三角形數, 格子)。後面接 .k(種類) 改最後一件的材質：0 霧面 1 亮面 2 金屬 3 發光 4 果凍"""
    def __init__(o): o.L = []; o.pos = {'straw': (0, 1.75, 0)}
    def add(o, f, col, wt=TO, tris=500, sp=.014, g=.10, dark=.62): o.L.append((f, col, wt, tris, sp, g, dark, 0)); return o
    def k(o, kind): o.L[-1] = o.L[-1][:7]+(kind,); return o
    def tint(o, col, kind): o.L = [q[:7]+(kind,) if isinstance(q[1], str) and q[1] == col else q for q in o.L]; return o      # 同一個顏色的全部換材質
    def trim(o, keep, tris=520): o.L[0] = (I(HEAD, keep),)+o.L[0][1:3]+(tris,)+o.L[0][4:]; return o      # 頭被頭髮、頭套蓋住的部分不做，省三角形
    def hood(o, H, hole, col, tris=1500): return o.trim(O(hole, .035), 420).add(D(H, hole), col, HD, tris)
    def body(o, skin, top, pants, shoe, sleeve=.56, hemy=.415, sl=None, hand=None, cuff=None, cut_=None, sole_=None, sock=None, eye='#17131c', lash=0, blush=None, brow=None, mean=0, hi=.165, flare=.016, toe=None, shine=1, mouth='#8a3b3a'):
        hemy += .035
        o.add(HEAD, skin, HD, 1100, .018, .17, .36); o.add(rcyl((0, 1.0, 0), .135, .125, .10, .02), skin, HD, 160, .02); o.S = S = shirt(0, sleeve, hemy, flare)
        if sl: o.add(I(S, *[N(rag(s)) for s in (1, -1)]), top, wtop, 1500); [o.add(I(S, rag(s)), sl, wtop, 420) for s in (1, -1)]
        else: o.add(S, top, wtop, 2100)
        for s, c in sides:
            q, u = on(s, 1); z = B_['fist']; H = q+u*.035*z; fist = U(ball(H, (.112*z, .122*z, .120*z)), cone(H+A([-s*.055, .055, .075])*z, H+A([-s*.045, -.02, .108])*z, .040*z, .044*z), k=.02); w = one('fore'+c)
            o.add(U(I(tube(s, -.004), cut(s, sleeve-.08, -1)), fist, k=.035) if not hand and sleeve < .8 else fist, skin if not hand else hand, wa(s), 560)
            if cuff: t, r, col = cuff; r = max(r, flare+.014); o.add(I(tube(s, r), cut(s, t+.085), cut(s, t, -1)), col, wa(s), 220)
            # 腳
            if toe: o.add(place(I(box((.125, .12, .19), .06, (0, .075, .045)), half((0, 1, .5), (0, .13, .05)), above(.04)), FC[s], FR[s]), skin, foot(s), 260); o.add(sole(s, .05), sole_, foot(s), 220); o.add(place(I(D(ring((0, .055, .085), .125, .2, .2), N(box((.155, .3, .055), .02, (0, .1, .10)))), N(box((.118, .085, .5), .05, (0, .05, .05))), box((.15, .16, .055), .05, (0, .05, .10)), above(.03)), FC[s], FR[s]), toe, foot(s), 320, .011)
            else:
                o.add(boot(s, 0, hi), shoe, foot(s), 520)
                if sole_: o.add(sole(s), sole_, foot(s), 240)
            E = decal(HEAD, .010, seg((s*.118, 1.275), (s*.118, 1.356), .0205)); o.add(E, eye, one('eye'+c), 150, .008, 0); o.pos['eye'+c] = (s*.118, 1.313, .31); shine and o.add(decal(HEAD, .015, circ(s*.118+.006, 1.345, .0095, .012)), W, one('eye'+c), 60, .005, 0)
            if lash: o.add(decal(HEAD, .010, U(*[seg((s*.13, 1.362-i*.026), (s*(.163+.006*i), 1.385-i*.022), .0062) for i in (0, 1)])), eye, one('eye'+c), 110, .006, 0)
            if blush: o.add(decal(HEAD, .004, circ(s*.205, 1.205, .042, .032)), blush, HD, 90, .010, 0)
            if brow: o.add(decal(HEAD, .010, seg((s*.085, 1.425-mean), (s*.155, 1.425+mean), .0085)), brow, HD, 90, .007, 0)
        if mouth:      # 平常微笑（mouthA），跑跳時張開（mouthB），開合由 character.js 控制
            o.add(decal(HEAD, .009, U(seg((-.040, 1.200), (0, 1.186), .0085), seg((.040, 1.200), (0, 1.186), .0085), k=.006)), mouth, one('mouthA'), 90, .007, 0); o.add(decal(HEAD, .008, circ(0, 1.196, .046, .038)), '#5c1f2b', one('mouthB'), 110, .008, 0); o.add(decal(HEAD, .012, I(circ(0, 1.170, .034, .026), circ(0, 1.196, .040, .032))), '#ff7f8a', one('mouthB'), 70, .007, 0)
        if cut_: o.add(I(legs(-.012), below(cut_+.06)), skin if not sock else sock, wleg, 500); o.add(I(legs(.012), above(cut_)), pants, wleg, 900)
        else: o.add(I(legs(), above(.118)), pants, wleg, 1100)
        return o
    def hair(o, col, pts, e=.055, more=(), f=BIG, tris=1000): o.trim(O(N(hem(pts)), .030), 620).add(U(I(O(f, e), hem(pts)), *more, k=.02), col, HD, tris, .0125, .16); return o
    def on(o, e, shape, col, wt=None, side=front, S=None, tris=180, sp=.009, g=.05): o.add(decal(S or o.S, e, shape, side), col, wt or wtop, tris, sp, g); return o
    def belt(o, y, h, col, e=.018, buckle=None):
        o.add(I(O(U(TORSO, legs(-.01)), e), above(y-h), below(y+h)), col, TO, 380)
        if buckle: z = B_['torso'][1]+e; o.add(D(box((.058, h+.016, .022), .012, (0, y, z)), box((.030, h-.012, .05), .006, (0, y, z))), buckle, TO, 200, .009)
        return o
    def done(o, name, out):
        p = lambda q, s: (s*q[0], q[1], q[2]); Z = o.pos; B = [('root', None, (0, 0, 0)), ('pelvis', 'root', (0, .42, 0)), ('hips', 'pelvis', (0, .42, 0)), ('chest', 'hips', (0, 1.0, 0)), ('eyeL', 'chest', Z['eyeL']), ('eyeR', 'chest', Z['eyeR']), ('mouthA', 'chest', (0, 1.2, .33)), ('mouthB', 'chest', (0, 1.2, .33)), ('straw', 'chest', Z['straw'])]
        for s, c in sides: B += [('arm'+c, 'chest', (s*B_['sx'], .88, 0)), ('fore'+c, 'arm'+c, p(ARM[2], s)), ('leg'+c, 'pelvis', p(LEG[0], s)), ('shin'+c, 'leg'+c, p(LEG[1], s)), ('foot'+c, 'shin'+c, (s*(B_['fx']-.010), .13, 0))]
        export(name, o.L, B, out)
def brim(y, out=.56, w=.36, bend=.55, drop=.18, th=.020, x0=0): return lambda p: (lambda q: np.maximum(np.maximum((np.hypot(q[:, 0]/w, (q[:, 2]-.10)/(out-.10))-1)*w, .10-q[:, 2]), np.abs(q[:, 1]-y+bend*q[:, 0]**2+drop*(q[:, 2]-.3))-th)*.8)(p-A([x0, 0, 0]))
def puffs(fn, n, r): return U(*[ball(fn(i/n), r*(1+.14*(i % 2))) for i in range(n)], k=.012)
cs = lambda t: (math.cos(2*math.pi*t), math.sin(2*math.pi*t)); pi, sin, cos = math.pi, math.sin, math.cos
hoodcut = lambda a=.255, t=1.545, b=1.115, r=.13: I(rr(0, (t+b)/2, a, (t-b)/2, r), front)
SKIN = '#ffc083'
def skirt(a, b, e=0, r=.215, w=.52, n=11): return lambda p: (lambda th, d, y: np.maximum(d-(r+e+w*np.maximum(0, b-y)**.85*.9)*(1+.045*sm((b-.02-y)/.2)*np.cos(th*n)), np.maximum(a-y, y-b))*.7)(np.arctan2(p[:, 0], p[:, 2]*1.16), np.hypot(p[:, 0], p[:, 2]*1.16), p[:, 1])
def up(y0, c0, y1, c1): return lambda v: (lambda k: lin(c0)*(1-k)+lin(c1)*k)(sm((v[:, 1]-y0)/(y1-y0))[:, None])
disc = lambda r, h, rd=.02: rcyl((0, 0, 0), r, r, h, rd, 0, 2)
FWD = rot('x', math.pi/2)
def ws(v):      # 裙子跟著腿擺，跑步時腿才不會穿出來
    a = sm((.54-v[:, 1])/.34)*.72; l = sm(v[:, 0]/.34+.5); return {'hips': 1-a, 'legL': a*l, 'legR': a*(1-l)}
def flower(x, y, r): return U(*[circ(x+r*.60*sin(a), y+r*.60*cos(a), r*.46) for a in [i*2*pi/5 for i in range(5)]])
def shell(cs_, r): return U(*[ball(c, r*(1+.12*(i % 2))) for i, c in enumerate(cs_)], k=.018)

def sword():       # 御劍少俠：高馬尾、白長袍、背一把會發光的大劍
    as_boy(); K, T, N, M = '#2b2940', '#14b4cc', '#27406e', '#b4c0d6'; o = P().body('#ffd6a8', W, N, N, .84, .42, hand='#ffd6a8', sole_=W, eye='#14294a', brow=K, mean=.017, hi=.26, flare=.03); o.pos['straw'] = (0, 1.90, -.14)
    o.hair(K, [(-180, 1.10), (-112, 1.10), (-100, 1.17), (-86, 1.00), (-74, 1.04), (-66, 1.38), (-50, 1.45), (-34, 1.39), (-27, 1.53), (-10, 1.58), (3, 1.36), (11, 1.52), (24, 1.57), (40, 1.41), (54, 1.46), (66, 1.38), (74, 1.04), (86, 1.00), (100, 1.17), (112, 1.10)], .060, [cone((.10, 1.76, .16), (-.20, 1.85, .30), .10, .012), cone((-.06, 1.78, .10), (.24, 1.88, .22), .10, .012)])
    o.add(I(cone((0, 1.79, -.09), (0, 2.02, -.15), .150, .150), lambda p: (p[:, 1]-1.925-.060*np.cos(np.arctan2(p[:, 0], p[:, 2]+.12)*5))*.8), M, HD, 360, .011).k(2); o.add(ball((0, 1.890, .035), (.036, .050, .026)), '#3fdcff', HD, 90, .009).k(3); o.add(curve(lambda t: (.07*sin(t*5), 1.92+.32*sin(t*2.5)-1.05*t**2, -.14-.66*sin(t*1.75)), lambda t: .022+.135*sin(pi*min(1, .22+t*.78))**.8*(1-t**6), 14, .02), K, TP, 760, .015, .2)
    for s in (1, -1): o.add(path([(s*.06, 1.87, -.16), (s*.17, 1.84, -.34), (s*.20, 1.58, -.50), (s*.25, 1.34, -.50)], [.020, .030, .030, .022], .02), T, TP, 200, .011)
    sk = D(skirt(.15, .60, 0, .250, .30, 9), lambda p: np.maximum(np.abs(p[:, 0])-.02-.34*np.maximum(0, .56-p[:, 1]), -p[:, 2])*.8); o.add(sk, W, ws, 1100, .014, .12); o.add(I(O(sk, .012), below(.205), above(.14)), T, ws, 480, .012)
    o.belt(.590, .050, N, .026); o.on(.046, circ(0, .590, .050), T, TO, tris=90).k(3); o.on(.018, U(seg((-.15, .99), (.07, .70), .030), seg((.15, .99), (-.01, .80), .030)), T, tris=220)
    for s, c in sides: a, b = on(s, .60)[0], on(s, .94)[0]+A([s*.045, -.05, 0]); w_, in_ = cone(a, b, .130, .205), cone(a+(b-a)*.45, b+(b-a)*.15, .090, .190); o.add(D(I(w_, half(b-a, b)), in_), W, one('fore'+c), 480, .013); o.add(D(I(O(w_, .010), half(b-a, b+(b-a)*.03), half(a-b, b+(a-b)*.22)), O(in_, .007)), T, one('fore'+c), 300, .011)
    q = A(on(1, .34)[0]); o.add(I(ball(q, (.215, .190, .215)), half((-.55, -1, 0), q-A([0, .03, 0]))), M, one('armL'), 300).k(2); o.add(I(ball(q, (.230, .205, .230)), half((-.55, -1, 0), q-A([0, .03, 0])), half((.55, 1, 0), q+A([.01, .018, 0]))), T, one('armL'), 200, .012)
    d = A([.75, .66, 0]); d = d/np.linalg.norm(d); R_ = rot('z', -math.atan2(d[0], d[1])); a = A([-.62, .30, -.43]); L = 1.36; bl = lambda w, t, e=0: (lambda p: np.maximum(np.maximum(np.abs(p[:, 0])-np.minimum(w, .02+np.maximum(0, p[:, 1]-e)*.62), np.abs(p[:, 2])-t), np.maximum(e-p[:, 1], p[:, 1]-L))*.8)
    o.add(place(bl(.100, .024), a, R_), '#3fdcff', TO, 300, .013, 0).k(3); o.add(place(bl(.030, .036, .13), a, R_), '#f2feff', TO, 160, .010, 0).k(3); o.add(place(box((.190, .034, .050), .018), a+d*L, R_), M, TO, 200, .012).k(2); o.add(cone(a+d*L, a+d*(L+.30), .038), N, TO, 120, .012)
    return o.add(ball(a+d*(L+.33), .058), '#3fdcff', TO, 120, .012).k(3)
def valkyrie():    # 女武神：翅膀頭盔、金盔甲、紫披風、長辮子
    as_girl(); G, HC, V, DK = '#ffbe32', '#eceaff', '#7a3cf0', '#352c66'; o = P().body('#ffd6a8', DK, DK, '#4a3d8c', .86, .44, hand=DK, cuff=(.66, .030, G), sole_=G, lash=1, eye='#3d2796', brow='#9d96cc', mean=.017, hi=.27); o.pos['straw'] = (0, 1.04, -.26)
    o.hair(HC, [(-180, 1.02), (-112, 1.02), (-98, .96), (-78, .92), (-70, 1.34), (-54, 1.42), (-36, 1.37), (-28, 1.50), (-6, 1.56), (6, 1.37), (14, 1.50), (30, 1.52), (46, 1.39), (70, 1.34), (78, .92), (98, .96), (112, 1.02)], .055)
    hp = [(-180, 1.40), (-90, 1.42), (-58, 1.50), (-22, 1.60), (0, 1.52), (22, 1.60), (58, 1.50), (90, 1.42)]; o.add(I(O(BIG, .078), hem(hp)), G, HD, 800).k(2); o.add(I(O(BIG, .096), hem(hp), lambda p: -hem([(a, y+.055) for a, y in hp])(p)), '#ffe08a', HD, 560, .012).k(2); o.add(ball((0, 1.615, .415), (.050, .064, .030)), '#b98bff', HD, 120, .010).k(3)
    o.add(I(lambda p: np.abs(p[:, 0])-.030, O(BIG, .125), above(1.60)), '#ffe08a', HD, 300, .012).k(2)
    for s in (1, -1):
        o.add(U(*[cone((s*.42, y0, -.01), (s*x, y, z), r*.80, r*.74) for y0, x, y, z, r in ((1.60, .62, 2.22, -.20, .085), (1.58, .76, 2.06, -.28, .085), (1.55, .82, 1.87, -.33, .078), (1.52, .78, 1.69, -.33, .068), (1.50, .68, 1.54, -.29, .055))], k=.010), W, HD, 800, .013, .16); o.add(place(disc(.105, .045), (s*.425, 1.54, .01), rot('z', pi/2)), '#ffe08a', HD, 200, .012).k(2)
    o.add(I(O(TORSO, .032), above(.625), lambda p: p[:, 1]-.935-.10*np.abs(p[:, 0])/.2), G, TO, 620).k(2); o.on(.044, poly([(0, .70), (.060, .80), (0, .90), (-.060, .80)]), '#b98bff', TO, tris=120, sp=.008).k(3)
    for s, c in sides: q = A(on(s, .30)[0]); o.add(I(ball(q, (.150, .140, .155)), half((-s*.50, -1, 0), q-A([0, .02, 0]))), G, one('arm'+c), 260, .012).k(2)
    sk = skirt(.33, .60, 0, .205, .56, 8); o.add(sk, W, ws, 900, .013, .12); o.add(I(O(sk, .016), lambda p: (.05-np.cos(np.arctan2(p[:, 0], p[:, 2])*6))*.12, above(.36)), G, ws, 700, .012).k(2); o.belt(.605, .030, '#ffe08a', .026); o.k(2)
    cape = lambda e=0: (lambda p: (lambda y: np.maximum(np.maximum(np.abs(p[:, 2]+.240+.14*sm((1-y)/.45)+.42*np.maximum(0, .75-y)+.014*np.cos(p[:, 0]*24)*sm((.9-y)/.3))-.016-e, np.abs(p[:, 0])-.17-.22*sm((1.0-y)/.6)), np.maximum(.17-y, y-.985)))(p[:, 1])*.8); cw = lambda v: (lambda k: {'straw': k, 'hips': 1-k})(sm((.98-v[:, 1])/.3))
    o.add(cape(), V, cw, 720); o.add(I(cape(.010), below(.225)), '#ffe08a', cw, 220, .012); o.tint(G, 2)
    return o.add(U(*[ball((.034*(-1)**i, 1.16-.105*i, -.405-.055*i+.004*i*i), .100-.005*i) for i in range(7)], k=.012), HC, TP, 600, .013, .2).add(ball((0, .44, -.63), (.062, .034, .062)), '#ffe08a', TP, 110, .012).k(2).add(cone((0, .43, -.63), (0, .30, -.66), .058, .014), HC, TP, 120, .012)
def skater():      # 滑板女孩
    as_girl(); K, V, PK = '#ff8a2e', '#7b45f0', '#ff4f8f'; o = P().body('#ffc88a', V, '#3d6df5', PK, .90, .42, sl=W, hand='#ffc88a', cuff=(.80, .014, PK), cut_=.29, sole_=W, lash=1, blush='#ffa27e', brow=None)
    o.hair(K, [(-180, 1.14), (-112, 1.14), (-100, 1.06), (-74, 1.09), (-70, 1.34), (-56, 1.50), (-38, 1.44), (-14, 1.575), (-6, 1.505), (20, 1.60), (28, 1.50), (52, 1.43), (68, 1.33), (74, 1.09), (100, 1.06), (112, 1.14)], .058)
    o.pos['straw'] = (0, 1.66, -.36); o.add(curve(lambda t: (.03*sin(t*6), 1.69+.17*sin(t*2.5)-.66*t*t, -.40-.30*sin(t*2.0)), lambda t: .012+.125*math.sin(pi*min(1, .22+t*.80))**.8*(1-t**6), 11, .02), K, TP, 560, .016, .2); o.add(ring((0, 1.685, -.415), .065, .065, .034, 1, 1.35), PK, HD, 220, .012)
    o.on(.008, poly([(-.075, .415), (-.085, .99), (.085, .99), (.075, .415)]), W, tris=260); o.on(.016, star(0, .72, .075), PK, sp=.007)
    for s in (1, -1): o.on(.018, seg((s*.088, .43), (s*.095, .97), .013), '#ffd23a')
    o.add(I(O(TORSO, .016), above(.415), below(.465), lambda p: .09-np.abs(p[:, 0])*np.where(p[:, 2] > 0, 1, 9)), W, TO, 300); R = rot('z', .62); bd = lambda f: place(f, (.0, .72, -.285), R)
    o.add(bd(lambda p: np.maximum(np.hypot(np.maximum(np.abs(p[:, 0])-.27, 0), p[:, 1])-.125, np.abs(p[:, 2]+.35*np.maximum(0, np.abs(p[:, 0])-.27))-.020)), '#2ad0b0', TO, 380)
    return o.add(bd(U(*[place(rcyl((0, 0, 0), .042, .042, .026, .01), (a, b, -.065), rot('x', 0)) for a in (-.24, .24) for b in (-.082, .082)])), '#ffd23a', TO, 420, .011).add(bd(U(*[box((.022, .07, .025), .008, (a, 0, -.045)) for a in (-.24, .24)])), '#c9cfe4', TO, 120)
def idol():        # 偶像女孩
    as_girl(); K, PK, Y = '#7a55e6', '#ff6fae', '#ffd23a'; o = P().body('#ffd6a8', W, W, PK, .46, .44, sl=PK, hand=None, cut_=.34, sole_=W, lash=1, blush='#ffa6a0', hi=.235, flare=.03, eye='#2a1c4a')
    o.hair(K, [(-180, 1.12), (-112, 1.12), (-100, 1.03), (-72, 1.06), (-68, 1.34), (-56, 1.46), (-34, 1.455), (-32, 1.53), (-12, 1.455), (-9, 1.53), (12, 1.455), (15, 1.53), (36, 1.455), (38, 1.50), (56, 1.45), (68, 1.34), (72, 1.06), (100, 1.03), (112, 1.12)], .06)
    o.pos['straw'] = (0, 1.62, -.1)
    for s, c in sides: o.add(curve(lambda t, s=s: (s*(.43+.27*sin(t*2.5)**.9), 1.64+.13*sin(t*2.6)-.92*t**1.6, -.10-.06*t), lambda t: .012+.135*math.sin(pi*min(1, .20+t*.80))**.8*(1-t**6), 12, .02), K, TP, 620, .017, .2); o.add(place(ring((0, 0, 0), .07, .07, .034), (s*.425, 1.645, -.10), rot('z', pi/2)), Y, HD, 220, .012)
    bow = lambda p: (lambda x: np.maximum(np.abs(p[:, 1]-1.895)-.026-.38*np.minimum(x, .13), np.maximum(x-.15, np.abs(p[:, 2]-.06)-.035)))(np.abs(p[:, 0]))*.8; o.add(U(bow, ball((0, 1.895, .06), (.045, .05, .055)), k=.01), PK, HD, 300, .010).k(1)
    sk = lambda a, b, e=0: (lambda p: (lambda th, r, y: np.maximum(np.maximum(r-(.265+e+.52*np.maximum(0, .60-y)**.85*.9)*(1+.045*sm((.58-y)/.2)*np.cos(th*11)), np.maximum(a-y, y-b)), 0*y-9)*.7)(np.arctan2(p[:, 0], p[:, 2]*1.16), np.hypot(p[:, 0], p[:, 2]*1.16), p[:, 1]))
    o.add(sk(.34, .60), PK, ws, 1100, .014, .18); o.add(sk(.30, .345, .006), W, ws, 520); o.belt(.605, .028, Y, .022)
    o.on(.016, star(0, .80, .085), Y, sp=.007); return o.add(puffs(lambda t: (.185*cs(t)[0], 1.0, .17*cs(t)[1]), 16, .036), PK, TO, 600, .012)
def courier():     # 外送員
    as_boy(); Y, NV = '#ffc21a', '#26356f'; o = P().body('#ffc083', Y, NV, W, .90, .40, hand=NV, cuff=(.80, .016, W), sole_=Y)
    o.hair('#3a2a26', [(-180, 1.18), (-112, 1.18), (-104, 1.27), (-80, 1.24), (-74, 1.45), (0, 1.56), (74, 1.45), (80, 1.24), (104, 1.27), (112, 1.18)], .03); hp = [(-180, 1.33), (-110, 1.33), (-80, 1.37), (-62, 1.52), (0, 1.535), (62, 1.52), (80, 1.37), (110, 1.33)]
    o.add(I(O(BIG, .088), hem(hp)), Y, HD, 1000).k(1); o.add(I(O(BIG, .102), lambda p: np.abs(p[:, 0])-.075, hem(hp)), NV, HD, 420); o.add(I(O(BIG, .125), hem([(-180, 9), (-78, 9), (-76, 1.56), (0, 1.56), (76, 1.56), (78, 9)]), below(1.675)), '#63d2ff', HD, 380).k(1)
    for s in (1, -1): o.add(path([(s*.375, 1.36, .03), (s*.33, 1.14, .13), (s*.14, 1.045, .25)], [.016]*3), NV, HD, 160, .010)
    for y in (.62, .71): o.add(I(O(TORSO, .010), above(y-.018), below(y+.018)), W, TO, 300)
    o.on(.014, seg((0, .41), (0, .98), .013), NV); o.add(ring((0, .985, 0), .165, .16, .05), NV, TO, 360)
    for s in (1, -1): o.add(I(O(o.S, .020), lambda p, s=s: np.abs(s*p[:, 0]-.175)-.030, above(.55)), NV, wtop, 420)
    bx = lambda h, c, r=.03: box(h, r, c); o.add(bx((.315, .30, .20), (0, .80, -.44)), NV, TO, 400, .018); o.add(bx((.33, .05, .215), (0, 1.11, -.44)), Y, TO, 260, .018); o.add(I(bx((.40, .30, .212), (0, .80, -.44)), circ(0, .80, .145), back), Y, TO, 200); bag = bx((.40, .30, .212), (0, .80, -.44))
    return o.add(decal(bag, .012, I(circ(0, .775, .095), below(.785)), back), W, TO, 160, .010).add(decal(bag, .012, U(*[seg((i*.05, .815), (i*.05+.012, .875), .011) for i in (-1, 0, 1)]), back), W, TO, 200, .009)
def vendor():      # 夜市老闆
    as_boy(); R, AP = '#f23d3d', '#14705c'; o = P().body('#f2ab6c', W, '#4a78e0', W, .50, .42, cut_=.25, sole_='#3b82f6', toe='#3b82f6', mouth=None); o.pos['straw'] = (0, 1.58, -.44)
    o.hair('#2b2430', [(-180, 1.22), (-112, 1.22), (-104, 1.30), (-82, 1.26), (-74, 1.47), (-50, 1.53), (0, 1.55), (50, 1.53), (74, 1.47), (82, 1.26), (104, 1.30), (112, 1.22)], .05); o.add(I(O(BIG, .080), above(1.52), below(1.63)), R, HD, 520)
    for a in (-1, 1): o.add(place(lambda p: np.maximum(np.maximum(np.abs(p[:, 2])-.018, np.abs(p[:, 0])-.03-.24*np.maximum(0, -p[:, 1])), np.abs(p[:, 1]+.20)-.20)*.8, (.03*a, 1.58, -.44), rot('z', a*.60) @ rot('x', .45)), R, TP, 200)
    o.add(ball((0, 1.58, -.44), (.05, .05, .04)), R, HD, 120); B2 = O(BIG, .080)
    for i in range(-3, 4): o.on(.008, rr(i*.095, 1.575, .016, .036, .008, .5), W, HD, S=B2, tris=80)
    o.on(.014, U(*[U(seg((s*.012, 1.222), (s*.075, 1.212), .021), seg((s*.075, 1.212), (s*.112, 1.240), .011), k=.01) for s in (1, -1)], k=.012), '#2b2430', HD, S=HEAD, sp=.007); ap = O(U(TORSO, legs(.0), k=.03), .034)
    o.add(I(ap, lambda p: .02-p[:, 2], U(rr(0, .48, .235, .20, .05), rr(0, .74, .135, .19, .03), k=.03)), AP, lambda v: (lambda k: {'hips': k, 'pelvis': 1-k})(sm((v[:, 1]-.3)/.1)), 620); o.on(.016, poly([(-.12, .44), (-.10, .33), (.10, .33), (.12, .44)]), '#ffd24a', TO, S=ap)
    o.add(I(ap, above(.60), below(.645), lambda p: np.minimum(.215-np.abs(p[:, 0]), p[:, 2])), AP, TO, 280)
    for s in (1, -1): o.on(.018, seg((s*.115, .90), (s*.095, 1.02), .016), AP)
    q, u = on(-1, 1.0); q = q+A([0, -.03, .02]); w = one('foreR'); o.add(cone(q+A([0, -.03, -.14]), q+A([0, .11, .36]), .030, .026), '#9a5a2c', w, 120)
    o.add(I(O(o.S, .052), lambda p: np.abs(p[:, 0]-.165)-.078, above(.60)), '#ffe27a', wtop, 420).add(I(O(o.S, .058), lambda p: np.abs(p[:, 0]-.165)-.080, above(.635), below(.680)), R, wtop, 200, .012)
    return o.add(box((.135, .016, .165), .012, q+A([0, .165, .50]), rot('x', -.24)), '#dfe5f2', w, 140).k(2)
def batter():      # 棒球少年
    as_boy(); B, R = '#2f74ff', '#ff3d4a'; o = P().body('#e5a368', B, W, B, .54, .40, sole_=W)
    o.hair('#4a2f22', [(-180, 1.16), (-112, 1.16), (-102, 1.26), (-80, 1.22), (-72, 1.42), (-40, 1.56), (40, 1.56), (72, 1.42), (80, 1.22), (102, 1.26), (112, 1.16)], .045); o.add(I(O(BIG, .075), hem([(-180, 1.45), (-90, 1.48), (0, 1.545), (90, 1.48)])), B, HD, 900); o.add(brim(1.575, .66, .37, .42, .16), R, HD, 460); o.add(ball((0, 1.885, 0), (.045, .025, .045)), R, HD, 90)
    C = O(BIG, .075); o.on(.010, circ(0, 1.68, .088), W, HD, S=C); o.on(.020, star(0, 1.68, .066), R, HD, S=C, sp=.006)
    for x in (-.21, -.14, -.07, .07, .14, .21): o.add(decal(o.S, .005, I(d2(lambda X, Y, x=x: np.abs(X-x)-.0075), below(.93))), '#8db6ff', wtop, 120, .0085)
    o.on(.010, seg((0, .41), (0, .97), .013), R); o.add(I(ring((0, .985, 0), .165, .16, .030), above(.95)), R, TO, 260, .012); o.belt(.445, .030, R, .020, '#ffc42e'); a, d = A([.30, .30, -.30]), A([-.55, .80, .0]); d = d/np.linalg.norm(d)
    return o.add(path([a+d*t for t in (0, .35, .75, 1.0)], [.030, .032, .068, .070]), '#e6a65c', TO, 420, .014).add(ball(a, .045), '#b8753a', TO, 90).add(cone(a+d*.04, a+d*.26, .036), R, TO, 120)
def boba():        # 珍奶人偶裝
    as_boy(); M, C, K, T = '#f6d9a8', '#d99a5a', '#3b2320', '#ff7fa8'; o = P().body('#ffc88a', '#c98a50', '#8a5a34', K, .90, .46, hand=W, sole_=W, blush='#ffa27e', cuff=(.80, .016, M)); cup = rcyl((0, 1.335, 0), .45, .43, .47, .10, .09, 2.1)
    o.add(D(cup, hoodcut(.265, 1.53, 1.10, .15)), lambda v: (lambda k: lin(C)*(1-k)+lin(M)*k)(sm((v[:, 1]-1.02)/.45)[:, None]), HD, 1500, .016, 0).k(1).trim(O(hoodcut(.265, 1.53, 1.10, .15), .035), 420); o.add(I(D(rr(0, 1.315, .300, .250, .18), rr(0, 1.315, .262, .212, .15)), O(cup, .018), N(O(cup, -.05)), front), W, HD, 420, .012)
    o.add(rcyl((0, 1.805, 0), .515, .495, .035, .03, 0, 2), W, HD, 420); o.add(I(ball((0, 1.825, 0), (.47, .20, .45)), above(1.83)), '#eef6ff', HD, 420, .016).k(1); o.pos['straw'] = (.12, 2.0, 0); o.add(cone((.10, 1.95, -.02), (.22, 2.36, -.06), .050), T, TP, 160); [o.add(I(cone((.10, 1.95, -.02), (.22, 2.36, -.06), .054), half((.28, .96, 0), (.10+.28*t, 1.95+.96*t, 0)), half((-.28, -.96, 0), (.10+.28*(t-.06), 1.95+.96*(t-.06), 0))), W, TP, 110, .012) for t in (.16, .30, .44)]
    pr = [(-.33, .965), (-.21, .915), (-.07, .955), (.07, .91), (.20, .955), (.33, .92)]; o.add(U(*[ball((.430*sin(a), y+.02, .410*cos(a)), .052) for a, y in [(i*2*pi/15, .925+.055*(i % 2)) for i in range(15)]]), K, HD, 1100, .016).k(1)
    return o.on(.014, rr(0, .70, .12, .10, .03), M).on(.022, circ(-.045, .72, .016), K, sp=.007).on(.022, circ(.045, .72, .016), K, sp=.007).on(.022, circ(0, .665, .028, .016), T, sp=.007)
def ninja():       # 忍者
    as_boy(); V, DK, G = '#8a45ff', '#37356a', '#ffc42e'; o = P().body('#ffc88a', DK, DK, '#2b294f', .90, .36, hand='#4d4a86', cuff=(.70, .022, V), sole_=V, brow='#22203a', mean=.022, mouth=None); H = O(BIG, .055)
    o.hood(H, I(rr(0, 1.36, .262, .135, .07), front), DK, 1300); o.add(I(O(BIG, .075), above(1.505), below(1.60)), V, HD, 520); S2 = O(BIG, .075); o.on(.016, rr(0, 1.553, .125, .038, .012), '#e6eaf6', HD, S=S2); o.on(.024, circ(0, 1.553, .020), V, HD, S=S2, sp=.007)
    o.pos['straw'] = (0, 1.55, -.42); o.add(ball((0, 1.553, -.43), (.055, .05, .045)), V, HD, 120); rb = lambda x, l: place(lambda p: np.maximum(np.maximum(np.abs(p[:, 2]-.05*np.sin(p[:, 1]*11))-.014, np.abs(p[:, 0])-.045-.08*np.maximum(0, -p[:, 1])), np.abs(p[:, 1]+l/2)-l/2)*.75, (x*.2, 1.55, -.45), rot('z', x) @ rot('x', .95)); o.add(rb(.45, .84), V, TP, 260); o.add(rb(-.30, .68), V, TP, 260)
    for s in (1, -1): o.on(.016, seg((s*.16, 1.02), (-s*.10, .52), .026) if s > 0 else seg((-.16, 1.02), (.02, .72), .026), V)
    o.belt(.495, .036, V, .020); o.add(box((.055, .05, .03), .016, (.07, .495, .225)), V, TO, 120); o.add(place(box((.03, .10, .014), .008), (.085, .41, .235), rot('z', .25)), V, TO, 90); o.add(place(box((.03, .09, .014), .008), (.045, .415, .24), rot('z', -.18)), V, TO, 90)
    for s, c in sides: o.add(I(O(legs(.0), .014), above(.215), below(.285), lambda p, s=s: .02-s*p[:, 0]), V, wleg, 240)
    a, d = A([-.30, .50, -.29]), A([.60, .74, 0]); d = d/np.linalg.norm(d); return o.add(cone(a, a+d*.78, .052), '#2b294f', TO, 150).k(1).add(place(rcyl((0, 0, 0), .105, .105, .020, .012), a+d*.80, rot('z', -math.atan2(.60, .74))), G, TO, 200, .011).k(2).add(cone(a+d*.83, a+d*1.14, .040), V, TO, 130)
def knight():      # 騎士
    as_boy(); M, B, G, R = '#c6ccd9', '#3d74ff', '#ffc42e', '#ff4057'; o = P().body('#ffc88a', M, '#8a93a8', M, .90, .36, hand='#8a93a8', cuff=(.68, .026, M), sole_='#8a93a8', brow='#b5762e', mean=.010, hi=.27); H = O(BIG, .065)
    o.hood(H, hoodcut(.262, 1.52, 1.075, .10), M, 1300); o.add(I(D(rr(0, 1.30, .300, .262, .13), rr(0, 1.30, .255, .218, .09)), O(H, .018), N(O(H, -.03)), front), G, HD, 420, .011); o.add(I(O(BIG, .118), lambda p: .02-p[:, 2], above(1.56), below(1.755)), '#a9b1c2', HD, 460)
    for x in (-.18, -.09, 0, .09, .18): o.on(.006, rr(x, 1.655, .013, .05, .012), '#3c4676', HD, S=O(BIG, .118), tris=70, sp=.008)
    for s in (1, -1): o.add(ball((s*.415, 1.60, .02), (.035, .065, .065)), G, HD, 140)
    o.pos['straw'] = (0, 1.86, 0); o.add(curve(lambda t: (0, 1.87+.34*sin(t*2.5), -.0-.50*t), lambda t: .045+.085*sin(t*pi)**.7, 9, .02), R, TP, 420, .016, .2); o.add(ball((0, 1.875, 0), (.06, .045, .06)), G, HD, 120)
    o.on(.018, poly([(-.165, .36), (-.185, .96), (.185, .96), (.165, .36), (0, .30)]), B, TO, tris=260, S=U(TORSO, legs())); o.on(.030, star(0, .76, .105), G, TO, S=U(TORSO, legs()), sp=.008); o.belt(.475, .034, '#9a5a2c', .030, G)
    for s, c in sides: q = A(on(s, .36)[0]); o.add(I(ball(q, (.190, .178, .190)), half((-s*.55, -1, 0), q-A([0, .01, 0]))), '#dfe7fb', one('arm'+c), 320); o.add(ball((s*.185, .29, .115), (.085, .07, .05)), '#e3e9f8', one('shin'+c), 160)
    sh = lambda g: poly([(x*g, .72+y*g) for x, y in ((0, -.36), (.19, -.20), (.27, .06), (.27, .28), (0, .33), (-.27, .28), (-.27, .06), (-.19, -.20))]); z = lambda a, b: (lambda p: np.abs(p[:, 2]-.25*p[:, 0]**2*2+(a+b)/2)-(b-a)/2)
    for c_ in (M, '#8a93a8', '#a9b1c2', '#dfe7fb', '#e3e9f8', G): o.tint(c_, 2)
    return o.add(I(sh(1), z(.245, .295)), M, TO, 260).k(2).add(I(sh(.80), z(.27, .310)), B, TO, 240).add(I(star(0, .74, .12), z(.28, .325)), G, TO, 120, .010)
def dino():        # 恐龍裝
    as_boy(); G, Y, OR, DG = '#56cf5c', '#ffe7a0', '#ff9a3a', '#2f9e44'; o = P().body('#ffc88a', G, G, G, .90, .33, hand=G, blush='#ffa27e'); H = U(O(BIG, .070), ball((0, 1.70, .25), (.27, .15, .22)), k=.10)
    o.hood(H, hoodcut(.282, 1.545, 1.075, .15), G, 1700)
    for s in (1, -1): o.add(ball((s*.20, 1.865, .13), (.10, .105, .095)), G, HD, 240); o.add(ball((s*.205, 1.875, .185), (.072, .078, .055)), W, HD, 220, .011); o.add(ball((s*.200, 1.875, .228), (.030, .046, .022)), '#17131c', HD, 120, .009); o.on(.004, circ(s*.07, 1.755, .016, .013), DG, HD, S=H, tris=60, sp=.007)
    o.add(U(*[cone((x, 1.565, surf(H, x, 1.575)-.030), (x, 1.478, surf(H, x, 1.575)-.022), .036, .006) for x in (-.215, -.129, -.043, .043, .129, .215)]), W, HD, 420, .010)
    fin = lambda y, z, a, r, l, w: o.add(place(lambda p: np.maximum(np.abs(p[:, 0])-.030*(1-p[:, 1]/l*.5), np.maximum(np.abs(p[:, 2])*.9+p[:, 1]*r/l-r, -p[:, 1]-.03))*.8, (0, y, z), rot('x', a)), OR, w, 130, .012)
    for y, z, a in ((1.86, -.05, -.15), (1.77, -.30, -.85), (1.56, -.405, -1.45), (1.30, -.405, -1.6)): fin(y, z, a, .135, .25, HD)
    for y in (.88, .72): fin(y, -.215, -1.5, .105, .19, TO)
    o.on(.012, circ(0, .655, .185, .255), Y, TO, S=U(TORSO, legs(), k=.02), tris=320); [o.on(.018, seg((-.13, y), (.13, y), .0075), '#f2c766', TO, S=U(TORSO, legs(), k=.02), tris=90) for y in (.55, .65, .75)]
    o.pos['straw'] = (0, .48, -.18); tl = lambda t: (.0, .46-.20*t+.30*t*t, -.12-.60*t); o.add(curve(tl, lambda t: .175*(1-t)**.75+.025, 10, .02), G, TP, 520, .018); [fin(tl(t)[1]+.16*(1-t)**.75, tl(t)[2], -.55, .085, .155, TP) for t in (.35, .60, .82)]
    for s in (1, -1): o.add(place(U(*[ball((x, .035, .245-abs(x)*.25), (.034, .034, .04)) for x in (-.085, 0, .085)]), FC[s], FR[s]), W, foot(s), 240, .012)
    return o
def lion():        # 舞獅
    as_boy(); R, G, K, F = '#ff3b42', '#ffc42e', '#1d1726', '#fff6e2'; o = P().body('#ffc88a', R, G, R, .90, .40, hand='#ffc88a', sole_=F, blush='#ffa27e'); H = U(O(BIG, .070), ball((0, 1.70, .22), (.29, .14, .22)), k=.10)
    o.hood(H, hoodcut(.285, 1.535, 1.085, .17), R, 1700); q = [(.292*math.copysign(abs(c)**.72, c), 1.31+.232*math.copysign(abs(k)**.72, k)) for c, k in (cs(i/26) for i in range(26))]; z = [surf(H, *e)+.004 for e in q]; rp = lambda t: (lambda i: (*q[i], z[i]))(round(t*26) % 26); o.add(puffs(rp, 26, .046), F, HD, 1300, .013)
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
# ---- 第二批 ----
def swift():      # 閃電兔：跑超快
    as_girl(); F, C, OR, Y, N = '#b4e42c', '#fff3dc', '#ff5c8a', '#ffd23a', '#26306a'
    o = P().body('#ffd6a8', F, F, N, .90, .36, hand=N, cuff=(.80, .018, Y), sole_=Y, lash=1, blush='#ffa27e', hi=.235); H = O(BIG, .070); o.hood(H, hoodcut(.272, 1.49, 1.085, .15), F, 1500)
    for s in (1, -1):
        e = lambda t, s=s, d=0: (s*(.13+.16*t), 1.74+d*.75+.34*sin(t*2.3), -.04+d-.86*t**1.1); o.add(curve(e, lambda t: .050+.110*sin(pi*min(1, .16+t*.80))*(1-.35*t), 12, .03), F, HD, 460, .014)
        o.add(curve(lambda t, e=e: e(.14+t*.62, d=.088), lambda t: .022+.060*sin(pi*min(1, .2+t*.7)), 12, .03), '#ffb59a', HD, 240, .012)
    o.add(I(O(BIG, .092), above(1.555), below(1.640)), N, HD, 420); G = O(BIG, .092)
    for s in (1, -1): z = surf(G, s*.135, 1.60); q = (s*.135, 1.600, z); o.add(place(disc(.118, .040), q, rot('y', s*.16) @ FWD), OR, HD, 240, .012).k(1); o.add(place(disc(.088, .058, .03), q, rot('y', s*.16) @ FWD), Y, HD, 200, .012).k(1)
    o.add(ring((0, 1.0, .01), .165, .155, .058, .9), OR, TO, 360); o.pos['straw'] = (0, 1.0, -.18)
    for a, l in ((.16, .80), (-.14, .62)): o.add(curve(lambda t, a=a, l=l: (a*t+.05*sin(t*5), 1.0+.09*sin(t*5.5)+.05*t, -.17-l*t), lambda t: .050+.018*t, 9, .02), OR, TP, 260, .014)
    return o.on(.016, poly([(.05, .92), (-.115, .68), (-.015, .68), (-.055, .50), (.115, .76), (.015, .76)]), Y, tris=160).add(ball((0, .50, -.25), .105), C, TO, 200)
def bear():       # 台灣黑熊：胸口 V 字、斗笠
    as_boy(); K, C, ST = '#3a3747', '#fff3dc', '#f0c869'; o = P().body('#ffc88a', K, K, K, .90, .34, hand=K, blush='#ffa27e'); H = O(BIG, .075); o.hood(H, hoodcut(.285, 1.50, 1.08, .17), K, 1500)
    for s in (1, -1): o.add(ball((s*.335, 1.985, .03), (.145, .150, .085)), K, HD, 280); o.add(ball((s*.340, 1.985, .085), (.090, .095, .050)), '#d08a66', HD, 160)
    o.on(.018, U(seg((-.205, .915), (0, .70), .046), seg((.205, .915), (0, .70), .046), k=.02), C, tris=260); hat = lambda p: (lambda d: np.maximum((d-.50*(2.20-p[:, 1])/.42)*.64, 1.775-p[:, 1]))(np.hypot(p[:, 0], p[:, 2])); o.add(O(hat, .018), ST, HD, 620, .014)
    for y in (1.84, 1.93, 2.02): o.add(ring((0, y, 0), .50*(2.20-y)/.42+.014, .50*(2.20-y)/.42+.014, .011), '#c9963c', HD, 200, .010)
    o.add(ball((0, .48, -.24), .085), K, TO, 140); o.belt(.475, .030, '#c9963c', .018)
    for s in (1, -1): o.add(place(U(*[ball((x, .035, .245-abs(x)*.25), (.032, .032, .04)) for x in (-.085, 0, .085)]), FC[s], FR[s]), C, foot(s), 240, .012)
    return o
def mango():      # 芒果冰：頭上頂一碗剉冰
    as_girl(); Y, D1, M, BL = '#ffc21f', '#ff9416', '#fffaf0', '#3f8cff'; o = P().body('#ffd6a8', M, M, Y, .46, .44, sl=Y, cut_=.34, sole_=W, lash=1, blush='#ffa27e', hi=.235, flare=.03)
    o.hair('#7a3f2a', [(-180, 1.08), (-112, 1.08), (-98, 1.10), (-74, 1.13), (-70, 1.34), (-56, 1.47), (-20, 1.50), (30, 1.46), (56, 1.45), (70, 1.34), (74, 1.13), (98, 1.10), (112, 1.08)], .060)
    bowl = lambda p: np.maximum((np.hypot(p[:, 0], p[:, 2])-(.405+.62*np.maximum(0, p[:, 1]-1.60)))*.85, np.maximum(1.60-p[:, 1], p[:, 1]-1.80)); o.add(bowl, '#d6f0ff', HD, 620, .014).k(1); o.add(ring((0, 1.80, 0), .530, .530, .026), BL, HD, 360, .011).k(1)
    for i in range(10): a = i*2*pi/10; y = 1.70; r = .405+.062+.008; o.add(ball((r*sin(a), y, r*cos(a)), (.038, .038, .038)), BL, HD, 70, .012).k(1)
    ice = U(ball((0, 1.80, 0), (.50, .36, .50)), *[ball((.36*sin(a), 1.90+.03*(i % 2), .36*cos(a)), .13) for i, a in enumerate([j*2*pi/9 for j in range(9)])], *[ball((.20*sin(a), 2.09, .20*cos(a)), .12) for a in (0, 1.3, 2.6, 3.9, 5.2)], k=.05); o.add(ice, M, HD, 1100, .016)
    for a, y, r, w in ((.25, 1.97, .44, .3), (-.55, 1.94, .46, .9), (1.15, 1.95, .45, .5), (-1.45, 1.97, .44, .2), (2.2, 1.95, .45, .7), (-2.5, 1.96, .45, .4), (.75, 2.14, .30, .6), (-.95, 2.14, .30, .1), (-.10, 2.13, .32, .5), (3.0, 2.13, .30, .5)): o.add(place(box((.070, .062, .070), .020), (r*sin(a), y, r*cos(a)), rot('y', a+w) @ rot('x', .5)), D1 if int(w*10) % 2 else Y, HD, 130, .012).k(1)
    o.add(ball((0, 2.27, 0), (.165, .150, .165)), Y, HD, 300).k(1); o.add(U(ball((0, 2.36, 0), (.13, .075, .13)), *[cone((.11*sin(a), 2.34, .11*cos(a)), (.15*sin(a), 2.24-.03*(i % 2), .15*cos(a)), .030) for i, a in enumerate([j*pi/3 for j in range(6)])], k=.02), M, HD, 300, .012).k(1)
    o.add(skirt(.32, .58), Y, ws, 1000, .014, .18); o.add(skirt(.285, .58, -.016), M, ws, 500); o.belt(.585, .026, D1, .022); o.pos['straw'] = (.25, 2.05, 0); o.add(cone((.22, 2.0, -.04), (.50, 2.50, -.12), .024), '#c9d6ea', TP, 130, .010).k(2); o.add(ball((.52, 2.54, -.125), (.050, .070, .030)), '#c9d6ea', TP, 90, .010).k(2)
    return o.on(.016, U(circ(0, .80, .060, .075), seg((0, .87), (.03, .915), .012)), D1, tris=120).add(puffs(lambda t: (.158*cs(t)[0], 1.0, .148*cs(t)[1]), 14, .034), Y, TO, 520, .012)
def witch():      # 星星魔女：大歪帽
    as_girl(); N, HC, Y, V = '#2c3f9e', '#9be8ff', '#ffe04a', '#1c2870'; o = P().body('#ffd6a8', N, '#f2f4ff', V, .84, .44, cuff=(.72, .034, Y), sole_=Y, lash=1, blush='#ffa6a0', hi=.25, flare=.03, eye='#1f2a5c')
    o.hair(HC, [(-180, .86), (-118, .90), (-100, .96), (-76, 1.02), (-70, 1.34), (-56, 1.44), (-30, 1.50), (-26, 1.42), (4, 1.50), (10, 1.42), (40, 1.50), (46, 1.42), (60, 1.40), (70, 1.34), (76, 1.02), (100, .96), (118, .90)], .066, [cone((0, 1.1, -.24), (0, .93, -.27), .20, .15)])
    br = place(lambda p: (lambda d: np.maximum(d-.66, np.abs(p[:, 1]+.10*(d/.66)**3*np.cos(2*np.arctan2(p[:, 0], p[:, 2]))-.0)-.026)*.75)(np.hypot(p[:, 0], p[:, 2])), (0, 1.655, -.01), rot('x', -.10)); wh = lambda v: (lambda k: {'chest': 1-k, 'straw': k})(sm((v[:, 1]-2.0)/.30)); o.pos['straw'] = (0, 2.02, -.05)
    cr = path([(0, 1.66, -.02), (0, 1.90, -.03), (.03, 2.10, -.06), (.17, 2.28, -.10), (.38, 2.32, -.12)], [.455, .330, .215, .125, .040], .05); hat = D(I(cr, above(1.66)), O(BIG, .02)); o.add(br, N, HD, 700, .014); o.add(hat, N, wh, 800, .014); o.add(I(O(cr, .016), above(1.675), below(1.745)), Y, HD, 420, .012).k(3)
    o.add(decal(hat, .012, star(-.05, 1.90, .092)), Y, HD, 120, .008).k(3); o.add(decal(hat, .012, star(.14, 2.06, .050)), Y, wh, 90, .007).k(3); o.add(ball((.41, 2.30, -.12), .062), Y, TP, 160, .012).k(3)
    o.add(skirt(.30, .60, 0, .215, .62), N, ws, 1000, .014, .12); o.add(skirt(.272, .60, -.014, .215, .62), Y, ws, 500).k(3); o.belt(.605, .024, Y, .020); o.on(.016, star(0, .80, .062), Y, sp=.007).k(3)
    return o.add(I(O(TORSO, .030), above(.915), lambda p: p[:, 1]-1.0), W, TO, 300).add(ring((0, .99, 0), .150, .140, .030), W, TO, 240)
def lava():       # 岩漿小子：裂縫和頭髮會發光
    as_boy(); R, G, Y = '#4b3a44', '#ff6a12', '#ffd84a'; o = P().body('#5c4750', R, R, '#33262e', .90, .38, hand='#5c4750', eye=Y, hi=.20, shine=0, mouth=Y); o.tint(Y, 3)
    fl = [(0, .0, .46, .17), (.21, .02, .30, .13), (-.21, .02, .34, .13), (.10, .20, .26, .12), (-.12, .20, .22, .12), (.12, -.20, .34, .13), (-.10, -.20, .38, .13), (.30, -.04, .16, .10), (-.30, -.04, .18, .10)]; o.pos['straw'] = (0, 1.80, 0)
    o.add(U(I(O(BIG, .045), hem([(-180, 1.30), (-100, 1.32), (-72, 1.46), (-50, 1.60), (-25, 1.53), (0, 1.62), (25, 1.53), (50, 1.60), (72, 1.46), (100, 1.32)])), *[curve(lambda t, x=x, z=z, l=l: (x+.07*sin(t*4+x*9), 1.74+l*t, z), lambda t, r=r: r*(1-t)**.8+.006, 7, .03) for x, z, l, r in fl], k=.05), up(1.45, '#ff3d0a', 2.15, '#ffe45a'), lambda v: (lambda k: {'chest': 1-k, 'straw': k})(sm((v[:, 1]-1.85)/.4)), 1500, .016, 0, 0).k(3)
    zz = lambda pts, r: U(*[seg(pts[i], pts[i+1], r) for i in range(len(pts)-1)]); B2 = U(TORSO, legs(), k=.02)
    o.on(.007, U(zz([(-.02, .99), (.05, .88), (-.04, .78), (.04, .67), (-.02, .56), (.03, .47)], .017), zz([(.05, .88), (.16, .84), (.24, .74)], .012), zz([(-.04, .78), (-.15, .74), (-.20, .62)], .012)), G, tris=420, sp=.008).k(3); o.on(.007, U(zz([(0, .96), (-.08, .84), (.05, .72), (-.03, .58)], .016), zz([(.05, .72), (.17, .66)], .012)), G, side=back, tris=300, sp=.008).k(3)
    for s in (1, -1): o.add(decal(o.S, .007, zz([(s*.30, .90), (s*.38, .80), (s*.36, .72), (s*.47, .66), (s*.49, .58)], .013)), G, wtop, 220, .008).k(3); o.add(decal(legs(), .007, zz([(s*.15, .36), (s*.21, .28), (s*.17, .20)], .013)), G, wleg, 140, .008).k(3); o.add(decal(HEAD, .006, zz([(s*.20, 1.20), (s*.27, 1.25), (s*.25, 1.32)], .010)), G, HD, 90, .007).k(3)
    for s, c in sides: q = A(on(s, .30)[0]); o.add(place(box((.15, .095, .15), .035), q+A([s*.02, .075, 0]), rot('z', -s*.45) @ rot('y', .5)), '#33262e', one('arm'+c), 220)
    return o
def robot():      # 發條機器人：背後有鑰匙
    as_boy(); CU, T, D1, CY = '#d98248', '#16697a', '#14202c', '#6ff2ff'; o = P().body('#dfe8f2', CU, T, CU, .80, .38, hand='#dfe8f2', cuff=(.72, .026, T), sole_='#8a5a34', hi=.22, shine=0, mouth=None); o.L = [q for q in o.L if q[1] != '#17131c']; o.tint(CU, 2); o.tint(T, 1); o.tint('#dfe8f2', 2)
    o.add(decal(HEAD, .016, rr(0, 1.31, .275, .175, .09)), CU, HD, 300, .012).k(2); o.add(decal(HEAD, .024, rr(0, 1.31, .245, .145, .07)), D1, HD, 260, .012, 0).k(1)
    for s, c in sides: o.add(decal(HEAD, .034, rr(s*.105, 1.325, .032, .060, .03)), CY, one('eye'+c), 120, .008, 0).k(3)
    o.add(decal(HEAD, .034, U(seg((-.045, 1.222), (.045, 1.222), .010))), CY, HD, 60, .007, 0).k(3); o.add(I(O(BIG, .030), above(1.60)), T, HD, 700).k(1); o.add(I(O(BIG, .046), above(1.575), below(1.635)), CU, HD, 420, .012).k(2)
    for s in (1, -1): o.add(place(disc(.095, .055), (s*.375, 1.34, 0), rot('z', pi/2)), CU, HD, 240, .012).k(2); o.add(path([(s*.18, 1.78, 0), (s*.235, 2.02, 0)], [.018, .018]), CU, HD, 90, .010).k(2); o.add(ball((s*.245, 2.07, 0), .058), '#ff5a5a' if s > 0 else CY, HD, 140, .012).k(3)
    for s in (1, -1): o.add(I(tube(s, -.016), cut(s, .66, -1)), D1, wa(s), 200).k(1)
    o.on(.016, rr(0, .74, .150, .125, .04), T, tris=260).k(1); o.on(.024, circ(-.045, .765, .068), W, tris=150, sp=.008).k(1); o.on(.032, seg((-.045, .765), (-.005, .805), .008), '#ff4d4d', tris=60, sp=.006)
    for i, c in enumerate(('#ff5a5a', '#ffd23a', '#5fe07a')): o.on(.028, circ(.088, .815-i*.052, .018), c, tris=60, sp=.007).k(3)
    o.belt(.475, .030, CU, .018); o.k(2); o.pos['straw'] = (0, .78, -.22); o.add(cone((0, .78, -.18), (0, .78, -.46), .030), CU, TP, 100, .012).k(2)
    return o.add(U(*[D(place(disc(.135, .024), (s*.145, .78, -.47), FWD), place(disc(.062, .08), (s*.145, .78, -.47), FWD)) for s in (1, -1)], k=.01), CU, TP, 420, .012).k(2)
def ahma():       # 菜市場阿嬤：大捲燙髮、花布衫、茄芷袋插一把蔥
    as_girl(); V, HC, R, Y, PT = '#b49cff', '#57445f', '#ff4f6d', '#ffd23a', '#5a3f96'; o = P().body('#f4bd8c', V, PT, W, .62, .40, cut_=.22, sole_=R, toe=R, blush='#ff9d86', brow='#57445f', mean=-.016, cuff=(.50, .020, W))
    pts = [(.43*sin(a), y, .42*cos(a)) for y, n, lo, hi_ in ((1.20, 7, 1.75, 4.53), (1.42, 8, 1.45, 4.83)) for a in np.linspace(lo, hi_, n)]+[(.40*sin(a), 1.64, .40*cos(a)) for a in np.linspace(0, 2*pi, 12)[:-1]]+[(.27*sin(a), 1.84, .27*cos(a)) for a in np.linspace(.3, 2*pi+.3, 8)[:-1]]+[(0, 1.93, 0)]
    o.add(U(I(O(BIG, .05), hem([(-180, 1.10), (-95, 1.12), (-76, 1.36), (-50, 1.54), (50, 1.54), (76, 1.36), (95, 1.12)])), shell(pts, .145), k=.02), HC, HD, 2300, .018)
    for s in (1, -1): o.add(D(decal(HEAD, .026, circ(s*.118, 1.305, .084)), circ(s*.118, 1.305, .068)), '#ffc42e', HD, 220, .008, 0).k(2)
    o.add(decal(HEAD, .026, seg((-.036, 1.315), (.036, 1.315), .008)), '#ffc42e', HD, 50, .007, 0).k(2); 
    for x, y, r in ((-.10, .84, .085), (.10, .68, .095), (-.12, .54, .075), (.13, .90, .055)): o.on(.012, flower(x, y, r), R, tris=170, sp=.008); o.on(.020, circ(x, y, r*.30), Y, tris=50, sp=.007)
    for x, y, r in ((.02, .80, .105), (-.10, .56, .08), (.13, .55, .07)): o.on(.012, flower(x, y, r), R, side=back, tris=150, sp=.009); o.on(.020, circ(x, y, r*.30), Y, side=back, tris=50, sp=.007)
    o.pos['straw'] = (0, .96, -.24); bag = box((.27, .21, .10), .025, (0, .66, -.37)); o.add(bag, W, TP, 300, .014)
    for i, c in enumerate(('#ff3f4f', '#2f7dff', '#22b573', '#ff3f4f', '#2f7dff')): o.add(I(O(bag, .007), lambda p, x=(i-2)*.108: np.abs(p[:, 0]-x)-.030), c, TP, 150, .010, 0)
    for z in (-.29, -.45): o.add(curve(lambda t, z=z: (-.14+.28*t, .86+.15*sin(pi*t), z), .014, 8), '#2f7dff', TP, 130, .009)
    for x, z, a in ((.12, -.35, .18), (.18, -.40, .32), (.08, -.40, .05)): o.add(cone((x, .80, z), (x+a*.5, 1.17, z-.03), .026, .022), '#f7fbe9', TP, 90, .010); o.add(U(cone((x+a*.5, 1.15, z-.03), (x+a*1.1, 1.45, z-.06), .024, .010), cone((x+a*.5, 1.15, z-.03), (x+a*.3, 1.42, z-.12), .020, .008), k=.01), '#35b34a', TP, 130, .010)
    return o
def jelly():      # 水母妹：果凍傘蓋、觸手
    as_girl(); C, L, PK = '#35c3ff', '#dff7ff', '#ff9ad8'; o = P().body('#ffe0bd', L, L, C, .50, .44, sl=C, cut_=.32, sole_=W, lash=1, blush='#ff9fb0', hi=.235, flare=.035, eye='#1f3f7a')
    o.hair('#eafaff', [(-180, 1.06), (-112, 1.06), (-98, 1.10), (-74, 1.14), (-69, 1.34), (-56, 1.47), (-34, 1.50), (-12, 1.46), (12, 1.51), (34, 1.46), (56, 1.47), (69, 1.34), (74, 1.14), (98, 1.10), (112, 1.06)], .055); th = lambda p: np.arctan2(p[:, 0], p[:, 2])
    bell = I(ball((0, 1.60, 0), (.64, .56, .62)), lambda p: (1.60+.045*np.cos(th(p)*9)-p[:, 1])*.8); o.add(bell, up(1.58, '#1fa6ff', 2.12, '#a9f0ff'), HD, 1300, .016, 0, .35).k(4); o.add(puffs(lambda t: (.635*cs(t)[0], 1.585+.035*math.cos(9*(pi/2-2*pi*t)), .615*cs(t)[1]), 30, .050), '#c4f3ff', HD, 1100, .014).k(4)
    for a, y in ((0, 1.86), (.75, 1.78), (-.75, 1.80), (1.6, 1.88), (-1.6, 1.86), (2.5, 1.80), (-2.5, 1.84), (.38, 2.02), (-.42, 2.03), (3.1, 1.99)): r = math.sqrt(max(0, 1-((y-1.60)/.56)**2)); o.add(ball((.645*r*sin(a), y, .625*r*cos(a)), .046), '#fff7b8', HD, 70, .012).k(3)
    o.pos['straw'] = (0, 1.58, -.42)
    for i, x in enumerate((-.34, -.17, 0, .17, .34)): o.add(curve(lambda t, x=x, i=i: (x*(1+.25*t)+.055*sin(t*9+i*1.7), 1.60-(.80+.14*(i % 2))*t, -.47+.10*abs(x)-.10*t+.05*sin(t*6+i)), lambda t: .050-.028*t, 10, .015), PK if i % 2 else C, TP, 230, .012).k(4)
    o.add(skirt(.30, .59, 0, .205, .60, 8), C, ws, 1000, .014, .12).k(1); o.add(skirt(.268, .59, -.016, .205, .60, 8), W, ws, 420); o.belt(.595, .022, PK, .020)
    return o.on(.018, U(circ(0, .815, .062), I(seg((0, .80), (0, .70), .010), below(.80)), seg((-.035, .80), (-.045, .72), .009), seg((.035, .80), (.045, .72), .009)), C, tris=150, sp=.007).add(puffs(lambda t: (.158*cs(t)[0], 1.0, .148*cs(t)[1]), 14, .032), C, TO, 480, .012).k(1)
def wildcat():    # 石虎：粗環紋尾巴
    as_boy(); F, DK, C = '#e08a34', '#5a3320', '#fff3dc'; o = P().body('#ffc88a', F, F, F, .90, .34, hand=F, blush='#ffa27e'); H = O(BIG, .072); o.hood(H, hoodcut(.285, 1.49, 1.08, .17), F, 1500)
    for s in (1, -1):
        o.add(ball((s*.315, 1.845, -.02), (.150, .165, .080)), F, HD, 280); o.add(ball((s*.320, 1.850, .035), (.095, .105, .050)), '#ffb59a', HD, 160); o.add(ball((s*.320, 1.860, -.080), (.060, .060, .035)), W, HD, 90)
        o.on(.010, seg((s*.050, 1.56), (s*.075, 1.80), .020), C, HD, S=H, tris=110); o.on(.010, seg((s*.125, 1.57), (s*.165, 1.78), .020), DK, HD, S=H, tris=110)
        for y, x in ((1.24, .345), (1.14, .335)): o.on(.010, seg((s*x, y), (s*(x+.055), y+.03), .016), DK, HD, S=H, tris=70)
        for i, (x, y) in enumerate(((.17, .88), (.20, .66), (.13, .50))): o.on(.008, circ(s*x, y, .034, .026), DK, tris=60, sp=.009); o.on(.008, circ(s*x*.9, y-.04, .040, .030), DK, side=back, tris=60, sp=.009)
        for t in (.42, .62): q = on(s, t)[0]; o.add(I(O(tube(s), .008), cut(s, t+.035), cut(s, t-.035, -1)), DK, wa(s), 160, .012)
        o.add(I(O(legs(), .008), above(.235), below(.275), lambda p, s=s: .02-s*p[:, 0]), DK, wleg, 160, .012)
        for x, y in ((.13, 1.62), (.26, 1.42), (.10, 1.30)): o.on(.010, circ(s*x, y, .040, .032), DK, HD, side=back, S=H, tris=60, sp=.010)
    o.on(.014, circ(0, .66, .155, .215), C, TO, tris=280); o.on(.010, seg((0, 1.57), (0, 1.80), .014), DK, HD, S=H, tris=100)
    o.pos['straw'] = (0, .46, -.20); tl = lambda t: (.10*sin(t*3), .44+.10*t+.70*t**2.4, -.20-.66*sin(t*1.65)); K_ = [A(tl(i/30)) for i in range(31)]
    def rings(v): i = np.argmin(np.stack([L2(v-k) for k in K_]), 0)/30; return np.where(((i*5.2) % 1 > .55)[:, None] | (i > .90)[:, None], lin(DK), lin(F))
    return o.add(curve(tl, lambda t: .095+.070*sin(pi*min(1, t*1.1))*(t < .92)+.02, 14, .03), rings, TP, 1300, .012, .05)
def goose():      # 騎鵝小農：其實是鵝在跑
    as_boy(); G, OR, B, SK = '#fbfaf2', '#ff8f1f', '#3b82f6', '#ffc88a'; o = P().body(SK, '#ff5a4d', OR, OR, .55, .44, sole_='#e0720a', blush='#ffa27e', cuff=(.43, .018, W))
    o.hair('#3a2a26', [(-180, 1.18), (-112, 1.18), (-104, 1.28), (-80, 1.24), (-72, 1.44), (-30, 1.49), (30, 1.49), (72, 1.44), (80, 1.24), (104, 1.28), (112, 1.18)], .045); hc = I(O(BIG, .080), half((0, -1, -.16), (0, 1.585, 0))); o.add(hc, B, HD, 800); o.add(place(lambda p: np.maximum(np.hypot(p[:, 0], p[:, 2])-.555, np.abs(p[:, 1]+.10*(np.hypot(p[:, 0], p[:, 2])-.40))-.024)*.75, (0, 1.600, -.02), rot('x', .16)), B, HD, 620, .014); o.add(I(O(BIG, .094), half((0, -1, -.16), (0, 1.62, 0)), half((0, 1, .16), (0, 1.68, 0))), '#ffd23a', HD, 380, .012)
    o.add(U(ball((0, .53, -.06), (.43, .245, .54)), cone((0, .60, -.50), (0, .80, -.76), .13, .03), k=.10), G, lambda v: {'pelvis': np.ones(len(v))}, 1100, .018)
    for s, c in sides:
        o.add(place(ball((0, 0, 0), (.055, .150, .27)), (s*.415, .58, -.14), rot('x', -.25)), W, one('pelvis'), 260); o.add(path([(s*.20, .74, .12), (s*.44, .66, .20), (s*.49, .42, .20)], [.095, .100, .085], .05), B, one('pelvis'), 380); o.add(place(box((.075, .065, .120), .045), (s*.49, .33, .24), rot('y', s*.2)), '#3a2a26', one('pelvis'), 160)
    nk = curve(lambda t: (0, .60+.46*t, .40+.22*sin(t*2.6)), lambda t: .115-.040*sin(t*2.4), 9, .03); hd = ball((0, 1.07, .55), (.105, .105, .130)); o.pos['straw'] = (0, .62, .42); o.add(U(nk, hd, k=.04), G, lambda v: (lambda k: {'pelvis': 1-k, 'straw': k})(sm((v[:, 1]-.60)/.25)), 620, .014)
    o.add(U(cone((0, 1.05, .64), (0, 1.025, .82), .055, .030), ball((0, 1.115, .645), (.040, .040, .040)), k=.02), OR, TP, 180, .010)
    for s in (1, -1): o.add(ball((s*.090, 1.095, .585), (.020, .026, .024)), '#17131c', TP, 60, .008).k(1)
    for s in (1, -1): o.add(place(lambda p: np.maximum(np.maximum(np.abs(p[:, 1])-.022, np.abs(p[:, 0])-.045-.38*np.maximum(0, p[:, 2])), np.maximum(-p[:, 2]-.02, p[:, 2]-.24-.035*np.cos(p[:, 0]*55)))*.8, (s*.245, .030, .10), rot('y', s*.24)), OR, foot(s), 260, .011)
    return o
def cheer():      # 啦啦隊女孩：彩球、大蝴蝶結
    as_girl(); T, Y, HC = '#10b8a0', '#ffd23a', '#33294d'; o = P().body('#ffd6a8', W, W, W, .40, .47, sl=T, cut_=.16, sole_=T, lash=1, blush='#ffa27e', hi=.235, flare=.022); o.L = [q if q[1] != W or q[2] is not wleg else (q[0], '#ffd6a8')+q[2:] for q in o.L]
    o.hair(HC, [(-180, 1.16), (-112, 1.16), (-100, 1.02), (-74, 1.05), (-69, 1.34), (-56, 1.48), (-20, 1.56), (-4, 1.46), (20, 1.50), (40, 1.47), (56, 1.45), (69, 1.34), (74, 1.05), (100, 1.02), (112, 1.16)], .060); o.pos['straw'] = (0, 1.90, -.16)
    o.add(curve(lambda t: (.05*sin(t*6), 1.88+.26*sin(t*2.7)-.88*t**2, -.14-.60*sin(t*1.9)), lambda t: .020+.150*sin(pi*min(1, .22+t*.78))**.8*(1-t**6), 12, .02), HC, TP, 620, .016, .2)
    bow = lambda p: (lambda x: np.maximum(np.maximum(np.abs(p[:, 1])-.050-.58*np.minimum(x, .20), x-.29), np.abs(p[:, 2])-.050))(np.abs(p[:, 0]))*.75; o.add(place(U(bow, ball((0, 0, .02), (.075, .085, .075)), k=.01), (0, 1.955, -.02), rot('x', -.15)), T, HD, 420, .012).k(1)
    for s, c in sides:
        q = on(s, 1)[0]+A([0, -.03, .03]); g = [(1-2*(i+.5)/22, i*2.399963) for i in range(22)]; o.add(U(*[ball(q+.135*A([math.sqrt(1-z*z)*cos(a), z, math.sqrt(1-z*z)*sin(a)]), .058+.016*(i % 2)) for i, (z, a) in enumerate(g)], ball(q, .13)), T if s > 0 else Y, one('fore'+c), 1100, .014).k(1)
    o.add(skirt(.34, .58, 0, .205, .60, 18), T, ws, 1100, .013, .12); o.add(skirt(.318, .58, -.012, .205, .60, 18), W, ws, 420); o.belt(.585, .026, Y, .020)
    return o.on(.014, U(seg((-.15, .90), (0, .74), .026), seg((.15, .90), (0, .74), .026)), T, tris=200).on(.020, star(0, .865, .055), Y, sp=.007)
def opera():      # 歌仔戲小生：兩根超長翎子
    as_girl(); M, G, C = '#b3164f', '#ffc53a', '#fff6e2'; o = P().body('#ffe2c8', M, M, '#2d2338', .80, .42, hand='#ffe2c8', sole_=W, lash=1, eye='#1d1726', brow='#1d1726', mean=.018, hi=.20, flare=.03, mouth='#e0203a')
    for s in (1, -1): o.add(decal(HEAD, .005, circ(s*.155, 1.315, .088, .100)), '#ff8fa8', HD, 150, .009, 0)
    o.hair('#1d1726', [(-180, 1.14), (-100, 1.14), (-76, 1.16), (-68, 1.44), (0, 1.54), (68, 1.44), (76, 1.16), (100, 1.14)], .035)
    hp = [(-180, 1.38), (-90, 1.42), (-60, 1.52), (0, 1.56), (60, 1.52), (90, 1.42)]; o.add(I(O(BIG, .075), hem(hp)), M, HD, 900); o.add(I(O(BIG, .095), hem(hp), lambda p: -hem([(a, y+.07) for a, y in hp])(p)), G, HD, 520, .012).k(2)
    fan = I(U(*[circ(x, y, r) for x, y, r in ((0, 1.84, .17), (-.17, 1.76, .12), (.17, 1.76, .12), (-.30, 1.67, .085), (.30, 1.67, .085))], k=.02), lambda p: np.abs(p[:, 2]-.36+.45*p[:, 0]**2)-.028); o.add(fan, G, HD, 520, .012).k(2); o.add(ball((0, 1.80, .39), .070), '#34c6ff', HD, 130, .012).k(1)
    for x, y, c in ((0, 2.055, '#ff5a7a'), (-.17, 1.925, '#fff6e2'), (.17, 1.925, '#fff6e2'), (-.315, 1.80, '#ff5a7a'), (.315, 1.80, '#ff5a7a')): o.add(ball((x, y, .36-.45*x*x), .062), c, HD, 110, .013)
    o.pos['straw'] = (0, 1.84, -.10)
    for s in (1, -1): f = lambda t, s=s: (s*(.20+.42*sin(t*1.7)), 1.80+.86*sin(t*2.35), -.06-.86*t**1.25); KP = [A(f(i/40)) for i in range(41)]; o.add(curve(f, lambda t: .036-.018*t, 16, .01), lambda v, KP=KP: np.where(((np.argmin(np.stack([L2(v-k) for k in KP]), 0)/40*9) % 1 > .5)[:, None], lin('#7a3b1e'), lin('#ffe3a0')), TP, 420, .010, 0)
    o.add(skirt(.12, .60, 0, .205, .18, 7), M, ws, 1000, .015, .12); o.add(I(O(skirt(.12, .60, 0, .205, .18, 7), .012), below(.165), above(.11)), G, ws, 420, .012).k(2); o.belt(.585, .036, G, .024); o.k(2); o.on(.045, circ(0, .585, .046), '#35c98f', TO, tris=90).k(1)
    for s, c in sides: a, b = on(s, .74)[0], on(s, 1)[0]+A([s*.05, -.17, .02]); w_, in_ = cone(a, b, .085, .175), cone(a+(b-a)*.62, b+(b-a)*.15, .085, .160); o.add(D(I(w_, half(b-a, b)), in_), C, one('fore'+c), 520, .012); o.add(D(I(O(w_, .010), half(b-a, b+(b-a)*.03), half(a-b, b+(a-b)*.16)), O(in_, .007)), M, one('fore'+c), 320, .010)
    o.on(.016, U(seg((-.13, .99), (.06, .74), .028), seg((.13, .99), (-.01, .84), .028)), C, tris=200); return o.on(.014, flower(.095, .74, .05), G, tris=110, sp=.008)
def mask():       # 敷面膜姊姊：毛巾塔、小黃瓜
    as_girl(); PC, GR, TW = '#ff9f78', '#9fe6b4', '#fffdf8'; o = P().body('#ffd6a8', PC, PC, PC, .84, .42, cuff=(.72, .034, TW), sole_=TW, lash=1, hi=.165, flare=.035, cut_=.20, mouth=None)
    o.add(D(decal(HEAD, .010, rr(0, 1.300, .262, .205, .15)), rr(.118, 1.315, .042, .062, .04), rr(0, 1.165, .060, .022, .02)), GR, HD, 520, .010, 0); o.add(decal(HEAD, .012, circ(0, 1.165, .040, .016)), '#e0506a', HD, 60, .007, 0)
    z = surf(HEAD, -.118, 1.315); o.add(place(disc(.088, .018, .01), (-.118, 1.315, z+.030), FWD), '#3fa34d', HD, 180, .010).k(1); o.add(place(disc(.072, .022, .01), (-.118, 1.315, z+.032), FWD), '#d6f5a8', HD, 150, .010).k(1)
    for a in range(5): o.add(ball((-.118+.036*sin(a*1.257), 1.315+.036*cos(a*1.257), z+.055), (.008, .014, .006)), '#a8d36a', HD, 30, .005)
    o.add(I(O(BIG, .075), hem([(-180, 1.20), (-90, 1.24), (-64, 1.46), (0, 1.54), (64, 1.46), (90, 1.24)])), TW, HD, 900); o.pos['straw'] = (0, 1.88, 0); wt = lambda v: (lambda k: {'chest': 1-k, 'straw': k})(sm((v[:, 1]-1.82)/.25))
    ax = lambda t: (.10*sin(t*2.6), 1.74+.66*t, -.03-.10*t); o.add(U(*[curve(lambda t, f=f: tuple(A(ax(t))+A([cos(f+t*5.2), 0, sin(f+t*5.2)])*(.20*(1-t)**.75+.012)), lambda t: .175*(1-t)**.65+.040, 14, .02) for f in (0, 2.094, 4.189)], k=.015), TW, wt, 1400, .014, .20)
    o.add(skirt(.20, .60, 0, .210, .34, 5), PC, ws, 900, .015, .12); o.add(I(O(skirt(.20, .60, 0, .210, .34, 5), .014), below(.245), above(.19)), TW, ws, 420, .012); o.belt(.585, .034, TW, .024); o.on(.040, U(seg((.02, .585), (.085, .46), .022), seg((.02, .585), (-.03, .45), .022)), TW, TO, S=U(TORSO, skirt(.20, .60, 0, .210, .34, 5)), tris=180)
    o.on(.016, U(seg((-.12, 1.0), (.035, .70), .034), seg((.12, 1.0), (-.005, .76), .034)), TW, tris=240)
    for s in (1, -1): o.add(place(wide(U(*[ball((.085*sin(a), .125, .085+.095*cos(a)), .058) for a in np.linspace(0, 2*pi, 9)[:-1]], k=.012)), FC[s], FR[s]), TW, foot(s), 420, .013)
    return o
CAST = dict(sword=sword, valkyrie=valkyrie, skater=skater, idol=idol, courier=courier, vendor=vendor, batter=batter, boba=boba, ninja=ninja, knight=knight, dino=dino, lion=lion,
    swift=swift, mango=mango, witch=witch, jelly=jelly, ahma=ahma, cheer=cheer, opera=opera, mask=mask, bear=bear, wildcat=wildcat, lava=lava, robot=robot, goose=goose)
if __name__ == '__main__':
    for n in sys.argv[2:] or CAST: bpy.ops.wm.read_factory_settings(use_empty=True); CAST[n]().done('p_'+n, sys.argv[1])
