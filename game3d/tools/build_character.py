# 珍奶杯角色：建模、骨架、權重，匯出 GLB。用法：python build_character.py 輸出.glb [精細度 0.5~1]
# 座標一律用遊戲裡的座標：x 右、y 上、z 前（角色面向 +z）。輸出前才轉成 Blender 座標。
import bpy, sys, math
from mathutils import Vector
from math import sin, cos, pi

bpy.ops.wm.read_factory_settings(use_empty=True)
B = lambda p: Vector((p[0], -p[2], p[1]))
SW = ['foam','straw','stripe','limb','shoe','sole','eye','white','cheek','mouth','tongue','pearl','label','lace','hand','rim']
def sw(n): i = SW.index(n); return lambda u, v: ((i+.5)/16, .125)

DET = float(sys.argv[2]) if len(sys.argv) > 2 else 1
q_ = lambda n, lo: max(lo, round(n*DET/2)*2)
V, F, UV, W = [], [], [], []

def grid(fn, nu, nv, uv, wt, wrap=True, center=None, flip=None):
    """fn(u,v)->座標，u、v 都是 0..1。wrap=True 時 u 方向首尾相接。"""
    base = len(V); cols = nu if wrap else nu+1
    for j in range(nv+1):
        for i in range(cols):
            p = fn(i/nu, j/nv); V.append(p); W.append(wt(p) if callable(wt) else wt)
    fs, us = [], []
    for j in range(nv):
        for i in range(nu):
            q = [(i, j), (i+1, j), (i+1, j+1), (i, j+1)]
            ids = [base + b*cols + (a % cols if wrap else a) for a, b in q]
            fs.append(ids); us.append([uv(a/nu, b/nv) for a, b in q])
    if flip is None:
        c = Vector(center) if center else sum((Vector(p) for p in V[base:]), Vector())/(len(V)-base)
        s = 0
        for f in fs:
            a, b, cc, d = (Vector(V[k]) for k in f); n = (cc-a).cross(d-b); s += n.dot((a+b+cc+d)/4-c)
        flip = s < 0
    for f, u in zip(fs, us):
        if flip: f, u = f[::-1], u[::-1]
        F.append(f); UV.append(u)

def ellipsoid(c, r, col, wt, nu=16, nv=10, fn=lambda p: p):
    nu, nv = q_(nu, 6), max(4, round(nv*DET))
    def f(u, v):
        t = u*2*pi; a = v*pi
        return fn((c[0]+r[0]*sin(a)*cos(t), c[1]+r[1]*cos(a), c[2]+r[2]*sin(a)*sin(t)))
    grid(f, nu, nv, sw(col), wt, center=c)

def tube(path, rad, col, wt, nu=12, nv=8, caps=True):
    """path(t)->中心點，rad(t)->半徑；兩端收圓。col 可以是函式 (u,v)->uv。"""
    nu, nv = q_(nu, 8), max(5, round(nv*DET))
    def f(u, v):
        t = v; d = 1e-3
        a, b = Vector(path(max(0, t-d))), Vector(path(min(1, t+d))); T = (b-a).normalized()
        X = T.cross(Vector((0, 0, 1))); X = X.normalized() if X.length > .1 else Vector((1, 0, 0)); Y = T.cross(X)
        return tuple(Vector(path(t)) + (X*cos(u*2*pi)+Y*sin(u*2*pi))*rad(t))
    grid(f, nu, nv, sw(col) if isinstance(col, str) else col, wt, center=path(.5))

# ---------- 杯身 ----------
Y0, Y1 = .34, 1.42; DEPTH = .93
def cup_r(y):
    t = min(1, max(0, (y-Y0)/(Y1-Y0))); return .42+.13*t+.035*sin(pi*t)
def surf(th, y, off=0):
    r = cup_r(y)+off; return (r*sin(th), y, r*cos(th)*DEPTH)
def wbody(p):
    t = min(1, max(0, (p[1]-.38)/.38)); t = t*t*(3-2*t); return {'hips': 1-t, 'chest': t}
RC = .15
prof = [(0, Y0)] + [(cup_r(Y0)-RC, Y0)] + [(cup_r(Y0+RC*(1-cos(a)))-RC+RC*sin(a), Y0+RC*(1-cos(a))) for a in [pi/2*k/6 for k in range(1, 7)]]
prof += [(cup_r(y), y) for y in [Y0+RC+(Y1-Y0-RC)*k/12 for k in range(1, 13)]] + [(cup_r(Y1)-.06, Y1+.03)]
M = len(prof)-1
def cup(u, v):
    r, y = prof[round(v*M)]; t = u*2*pi; return (r*sin(t), y, r*cos(t)*DEPTH)
grid(cup, q_(36, 20), M, lambda u, v: (u, .26+.73*min(1, max(0, (prof[round(v*M)][1]-Y0)/(Y1-Y0)))), wbody, center=(0, .9, 0))

# 珍珠：杯底一圈，半埋在杯身裡
k = 0
for row, (y, n, r) in enumerate([(.47, 13, .072), (.60, 12, .066), (.715, 9, .056)]):
    for i in range(n):
        th = 2*pi*(i+.5*(row % 2)+.18*sin(k*2.4))/n; k += 1
        yy = y+.022*sin(k*1.9)
        if row == 2 and abs((th+pi) % (2*pi)-pi) < .75: continue   # 讓開臉
        c = surf(th, yy, -.022); ellipsoid(c, (r, r, r), 'pearl', wbody(c), 12 if DET == 1 else 18, 7 if DET == 1 else 11)

# ---------- 奶蓋：圓頂加往下流的邊 ----------
drips = [(-.95, .17, .13), (-.5, .05, .14), (.15, .035, .2), (.72, .12, .13), (1.35, .22, .15), (1.95, .1, .14), (2.55, .24, .16), (3.2, .13, .15), (3.85, .25, .15), (4.5, .12, .14)]
def edge(th):
    e = 0
    for a, d, w in drips:
        x = (th-a+pi) % (2*pi)-pi; e = max(e, d*math.exp(-(x/w)**2))
    return 1.315-e
def foam(u, v):
    th = u*2*pi; R = .622; ymid = 1.42
    if v <= .5+1e-6:
        a = min(v, .5)*pi; lump = 1+.022*sin(3*th+.6)*sin(a)**2+.014*sin(5*th)*sin(2*a)
        r = R*sin(a)*lump; y = ymid+.27*cos(a)**.9 if a < pi/2-1e-6 else ymid
    else:
        t = (v-.5)*2; e = edge(th)
        if t <= .8: q = t/.8; y = ymid+(e-ymid)*q; r = cup_r(min(y, Y1))+.055*(1-q**5)+.022*q+(R-cup_r(Y1)-.055)*(1-q)**2
        else: q = (t-.8)/.2; y = e-.014*sin(q*pi)+.01*q; r = cup_r(y)+.022-.05*q
    return (r*sin(th), y, r*cos(th)*DEPTH)
grid(foam, q_(64, 36), 20 if DET == 1 else 15, sw('foam'), {'chest': 1}, center=(0, 1.3, 0))
# 頂端的小旋
ellipsoid((-.06, 1.69, .06), (.2, .075, .18), 'foam', {'chest': 1}, 18, 8)
ellipsoid((-.09, 1.755, .08), (.105, .055, .1), 'foam', {'chest': 1}, 14, 7)

# ---------- 吸管 ----------
def spath(t): return (.2+.16*t, 1.55+.62*t, -.1-.04*t)
def scol(u, v): return sw('stripe' if int(v*12+u*2+1e-6) % 2 else 'straw')(u, v)
L = 24
def straw(u, v):
    t = min(v/.86, 1); c = Vector(spath(t)); T = Vector((.16, .62, -.04)).normalized()
    X = T.cross(Vector((0, 0, 1))).normalized(); Y = T.cross(X)
    r = .078 if v <= .87 else .06; c = c-T*(.0 if v <= .93 else .12)
    return tuple(c+(X*cos(u*2*pi)+Y*sin(u*2*pi))*r)
def suv(u, v): return sw('stripe')(u, v)
TW = 1.1   # 網格跟著條紋一起扭轉，條紋邊緣才會平滑
base = len(F); grid(lambda u, v: straw(u+TW*min(v, .87), v), 18, L, suv, {'straw': 1}, center=(.28, 1.86, -.12), flip=False)
n = 0
for j in range(L):
    for i in range(18):
        col = 'straw' if (i//3) % 2 else 'stripe'
        if j >= 21: col = 'rim' if j < 22 else 'mouth'
        UV[base+n] = [sw(col)(0, 0)]*4; n += 1

# ---------- 臉 ----------
def patch(th0, y0, a, b, dome, col, wt, off=.0, p=2.0, nu=24, nv=5, shape=None):
    """貼在杯身表面的一片：a、b 是半寬半高，dome 是鼓起高度。"""
    nu, nv = q_(nu, 8), max(3, round(nv*DET))
    def f(u, v):
        t = u*2*pi; c, s = cos(t), sin(t); q = (abs(c)**p+abs(s)**p)**(-1/p)
        x, y = a*q*c*min(1, v*1.0), b*q*s*min(1, v*1.0)
        if shape: x, y = shape(x, y)
        h = dome*math.sqrt(max(0, 1-v**2.6)); return surf(th0+x/cup_r(y0), y0+y, off+h-(.03 if col == 'label' else .012)*(v >= .999))
    grid(f, nu, nv, sw(col), wt, flip=None, center=surf(th0, y0, -.4))
patch(0, .945, .385, .285, .022, 'label', wbody, .014, 3.0, 56, 6)
for s, nme in ((1, 'eyeL'), (-1, 'eyeR')):
    th = s*.265
    patch(th, .985, .078, .125, .035, 'eye', {nme: 1}, .022, 2, 24, 6)
    patch(th+.045, 1.04, .03, .037, .018, 'white', {nme: 1}, .05, 2, 14, 3)
    patch(th-.05, .925, .015, .018, .012, 'white', {nme: 1}, .048, 2, 10, 3)
    patch(s*.5, .83, .062, .038, .008, 'cheek', wbody, .027, 2, 18, 3)
def smile(x, y):   # 上緣平、微微下彎的笑口
    y2 = y if y < 0 else y*.18; return (x, y2+.35*x*x/.1*.25)
patch(0, .855, .088, .088, .012, 'mouth', {'mouthA': 1}, .026, 2, 24, 4, smile)
patch(0, .808, .05, .03, .012, 'tongue', {'mouthA': 1}, .032, 2, 16, 3)
patch(0, .83, .055, .068, .012, 'mouth', {'mouthB': 1}, .026, 2, 20, 4)

# ---------- 手腳 ----------
def sm(t): t = min(1, max(0, t)); return t*t*(3-2*t)
for s, c in ((1, 'L'), (-1, 'R')):
    S0 = Vector((s*.49, .90, 0)); D = Vector((s*.74, -.67, 0)).normalized(); LA = .36
    path = lambda t, S0=S0, D=D: tuple(S0+D*(LA*t))
    def wa(p, S0=S0, D=D, c=c):
        t = (Vector(p)-S0).dot(D)/LA; k = sm((t-.3)/.4); return {'arm'+c: 1-k, 'fore'+c: k}
    tube(path, lambda t: .108-.012*t, 'limb', wa, 14, 10)
    ellipsoid(tuple(S0), (.115, .115, .115), 'limb', {'arm'+c: 1}, 14, 8)
    H = S0+D*(LA+.05)
    ellipsoid(tuple(S0+D*(LA-.02)), (.118, .085, .118), 'sole', {'fore'+c: 1}, 14, 7)            # 袖口
    ellipsoid(tuple(H), (.135, .135, .125), 'hand', {'fore'+c: 1}, 16, 10)
    ellipsoid(tuple(H+Vector((-s*.03, .03, .115))), (.055, .06, .07), 'hand', {'fore'+c: 1}, 10, 7)  # 拇指
    hx = s*.215
    def wl(p, c=c): k = sm((.31-p[1])/.1+.5); return {'leg'+c: 1-k, 'shin'+c: k}
    tube(lambda t, hx=hx: (hx, .47-.36*t, 0), lambda t: .125-.01*t, 'limb', wl, 14, 9)
    ellipsoid((hx, .185, 0), (.135, .05, .135), 'sole', {'shin'+c: 1}, 14, 6)
    f = {'foot'+c: 1}
    def shoe(p):   # 壓平鞋底、鞋頭加寬
        x, y, z = p; w = 1+.18*sm((z-.02)/.2); return (hx+(x-hx)*w, max(y, .045), z)
    ellipsoid((hx, .115, .055), (.14, .118, .215), 'shoe', f, 22, 12, shoe)
    def sole(u, v, hx=hx):
        t = u*2*pi; z = .055+.235*sin(t); x = .152*cos(t)*(1+.18*sm((z-.02)/.2))
        k = [(0, 0), (.95, 0), (1, .012), (1, .055), (.95, .068), (0, .068)][round(v*5)]
        return (hx+x*k[0], k[1], .055+(z-.055)*k[0])
    grid(sole, 24, 5, sw('sole'), f, center=(hx, .034, .055))
    for zz, yy in ((.1, .213), (.155, .188)):
        ellipsoid((hx, yy, zz), (.07, .016, .017), 'lace', f, 10, 5)

# ---------- 建成網格 ----------
me = bpy.data.meshes.new('Boba'); me.from_pydata([B(p) for p in V], [], F)
ul = me.uv_layers.new(name='UVMap'); i = 0
for u4 in UV:
    for u in u4: ul.data[i].uv = u; i += 1
ob = bpy.data.objects.new('Boba', me); bpy.context.collection.objects.link(ob)
me.materials.append(bpy.data.materials.new('boba'))
me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))

BONES = [('root', None, (0, 0, 0)), ('pelvis', 'root', (0, .42, 0)), ('hips', 'pelvis', (0, .42, 0)), ('chest', 'hips', (0, .7, 0)),
         ('eyeL', 'chest', surf(.265, .985)), ('eyeR', 'chest', surf(-.265, .985)), ('mouthA', 'chest', surf(0, .85)), ('mouthB', 'chest', surf(0, .83)),
         ('straw', 'chest', spath(0))]
for s, c in ((1, 'L'), (-1, 'R')):
    d = Vector((s*.74, -.67, 0)).normalized(); S0 = Vector((s*.49, .90, 0))
    BONES += [('arm'+c, 'chest', tuple(S0)), ('fore'+c, 'arm'+c, tuple(S0+d*.18)),
              ('leg'+c, 'pelvis', (s*.215, .44, 0)), ('shin'+c, 'leg'+c, (s*.215, .29, 0)), ('foot'+c, 'shin'+c, (s*.215, .13, 0))]
ad = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('Rig', ad); bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
for n, par, p in BONES:   # 骨頭全部朝上，匯出後每根的軸向就和世界一致，程式好控制
    b = ad.edit_bones.new(n); b.head = B(p); b.tail = b.head+Vector((0, 0, .1)); b.roll = 0
    if par: b.parent = ad.edit_bones[par]
bpy.ops.object.mode_set(mode='OBJECT')
vg = {n: ob.vertex_groups.new(name=n) for n, _, _ in BONES}
for i, w in enumerate(W):
    for n, x in w.items():
        if x > .001: vg[n].add([i], x, 'REPLACE')
ob.parent = rig; ob.modifiers.new('rig', 'ARMATURE').object = rig
me.calc_loop_triangles(); print('三角形', len(me.loop_triangles), '骨頭', len(BONES))
bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB', export_animations=False, export_materials='PLACEHOLDER')
