# 木頭人關卡：場景（含預先算好的柔光貼圖）和會轉身的巨大木頭人。
# 用法：python build_stage.py 輸出資料夾 [光照取樣數]
import bpy, sys, math, random, numpy as np
from mathutils import Vector, Matrix
from math import sin, cos, pi
OUT = sys.argv[1]; SPP = int(sys.argv[2]) if len(sys.argv) > 2 else 128
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; random.seed(4)
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))          # 遊戲座標 → Blender
COL = dict(floorA='#2f6dff', floorB='#4b8dff', start='#ffb400', startB='#ffc933', white='#ffffff', check='#ff2e86', coral='#ff2d6f', cream='#fff7ea',
  base='#4a1fc4', band='#ffbe0a', teal='#00c2c7', grass='#62cf24', soil='#b5653a', leaf='#12a85a', leaf2='#57c41e', trunk='#8c4a24', lantern='#ff2a1c', gold='#ffb70f', rope='#4a2f8a',
  bark='#8a4a24', bark2='#5d2c14', wood='#ffc27a', ring='#c87a35', dark='#2a0f12', eyew='#fffaf0', iris='#ff2d2d', cheek='#ff6a5a', glyph='#ffe9a8', stone='#a79cf0')
def lin(h): return [((int(h[i:i+2], 16)/255+.055)/1.055)**2.4 if int(h[i:i+2], 16) > 10 else 0 for i in (1, 3, 5)]
MAT = {}
def mat(n):
    if n not in MAT:
        m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*lin(COL[n]), 1); b.inputs['Roughness'].default_value = .6; MAT[n] = m
    return MAT[n]
parts = []
def add(verts, faces, m, bucket=None, smooth=True, bevel=0, seg=3, fm=None):
    me = bpy.data.meshes.new('p'); me.from_pydata([C @ Vector(v) for v in verts], [], faces); me.validate()
    o = bpy.data.objects.new('p', me); sc.collection.objects.link(o)
    ms = [m] if isinstance(m, str) else m
    for x in ms: me.materials.append(mat(x))
    if fm: me.polygons.foreach_set('material_index', fm)
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=seg, profile=.5, affect='EDGES')
    bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', [smooth]*len(me.polygons))
    if bevel: o.modifiers.new('w', 'WEIGHTED_NORMAL').keep_sharp = False
    (parts if bucket is None else bucket).append(o); return o
def box(c, s, m, bevel=.12, ry=0, rz=0, rx=0, **k):
    R = Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z'); c = Vector(c)
    v = [tuple(c+R @ Vector((x*s[0]/2, y*s[1]/2, z*s[2]/2))) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    return add(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, bevel=bevel, **k)
def grid(f, nu, nv, m, wu=True, wv=False, fm=None, cap=True, **k):
    cu = nu if wu else nu+1; cv = nv if wv else nv+1
    v = [f(i/nu, j/nv) for j in range(cv) for i in range(cu)]
    fs = [(j % cv*cu+i % cu, j % cv*cu+(i+1) % cu, (j+1) % cv*cu+(i+1) % cu, (j+1) % cv*cu+i % cu) for j in range(nv) for i in range(nu)]
    return add(v, fs, m, fm=[fm(i, j) for j in range(nv) for i in range(nu)] if fm else None, **k)
def ball(c, r, m, nu=20, nv=12, d=None, **k):
    r = (r, r, r) if not isinstance(r, tuple) else r
    def f(u, v):
        t = u*2*pi; a = .02+v*(pi-.04); n = (sin(a)*cos(t), cos(a), sin(a)*sin(t)); q = 1+(d(n) if d else 0)
        return tuple(c[i]+r[i]*n[i]*q for i in range(3))
    return grid(f, nu, nv, m, **k)
def lathe(c, prof, m, nu=32, fm=None, **k):
    return grid(lambda u, v: (c[0]+prof[round(v*(len(prof)-1))][0]*cos(u*2*pi), c[1]+prof[round(v*(len(prof)-1))][1], c[2]+prof[round(v*(len(prof)-1))][0]*sin(u*2*pi)), nu, len(prof)-1, m, fm=fm, **k)
def tube(path, r, m, nu=14, nv=20, fm=None, cap=False, ref=(0, 1, 0), **k):
    def f(u, v):
        if cap: w = v*nv; t = min(1, max(0, (w-4)/(nv-8))); e = min(w, nv-w); q = sin(min(1, e/4)*pi/2); push = (1-cos((1-min(1, e/4))*pi/2)) if False else 0
        else: t, q = v, 1
        d = 1e-3; P = lambda x: Vector(path(x)); a, b = P(max(0, t-d)), P(min(1, t+d)); T = (b-a).normalized()
        X = T.cross(Vector(ref)); X = X.normalized() if X.length > .1 else Vector((1, 0, 0)); Y = T.cross(X); R = r(t) if callable(r) else r
        c = P(t)
        if cap and e < 4: c = c+T*R*cos(min(1, e/4)*pi/2)*(-1 if w < nv/2 else 1)
        return tuple(c+(X*cos(u*2*pi)+Y*sin(u*2*pi))*max(R*q, .004))
    return grid(f, nu, nv, m, fm=fm, **k)

# ---------- 賽道：一格一格鼓起來的軟墊 ----------
T = 2.0; X0, X1, Z1 = -8, 8, 38
for i in range(8):
    for j in range(-4, 19):
        x, z = X0+T*(i+.5), T*(j+.5)
        m = ('start' if (i+j) % 2 else 'startB') if j < 0 else 'check' if j == 18 and i % 2 else 'white' if j == 18 else ('floorA' if (i//2+j//2) % 2 else 'floorB')
        box((x, -.25, z), (T-.02, .5, T-.02), m, .07, seg=2)
box((0, -1.55, 15), (16.9, 2.1, 46.9), 'base', .5, seg=5)
for y, m, g in ((-1.0, 'band', .17), (-2.0, 'teal', .1)):
    box((0, y, 15), (17.05, g*2, 47.05), m, .09, seg=3)
for z in range(-6, 38, 4):    # 底下的充氣圓柱
    tube(lambda t, z=z: (-7.3+14.6*t, -2.9, z+1.2), .95, 'teal' if (z//4) % 2 else 'coral', 16, 14, cap=True)
# 兩側充氣護欄，一節一節換色
for s in (-1, 1):
    for k in range(11):
        z = -7.6+k*4.17
        tube(lambda t, z=z, s=s: (s*8.35, .34, z+.5+3.15*t), .5, 'coral' if k % 2 else 'cream', 18, 16, cap=True)
tube(lambda t: (-7.3+14.6*t, .34, -8.3), .5, 'teal', 18, 20, cap=True)

# ---------- 起點拱門 ----------
def arch(t):
    a = pi*t; e = .55
    return (8.3*math.copysign(abs(cos(a))**e, cos(a)), 7.1*abs(sin(a))**e-.1, -.6)
tube(arch, .78, ['coral', 'cream'], 24, 72, fm=lambda i, j: (j//6) % 2, ref=(0, 0, 1))
box((0, 7.05, -.6), (7.0, 2.5, 2.1), 'base', .5, seg=5)
box((0, 7.05, -1.62), (6.2, 1.75, .3), 'band', .14, seg=3); box((0, 7.05, .42), (6.2, 1.75, .3), 'band', .14, seg=3)
# 牌子上三顆星
def star(c, r, m, d=.16, bucket=None, rot=0):
    v = []; n = 10
    for z in (-d, d):
        for i in range(n):
            a = pi/2+rot+i*pi/5; q = r if i % 2 == 0 else r*.52; v.append((c[0]+q*cos(a), c[1]+q*sin(a), c[2]+z))
    v += [(c[0], c[1], c[2]-d*1.9), (c[0], c[1], c[2]+d*1.9)]
    f = [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]+[(2*n, (i+1) % n, i) for i in range(n)]+[(2*n+1, n+i, n+(i+1) % n) for i in range(n)]
    return add(v, f, m, smooth=False, bucket=bucket)
for x, r in ((-1.8, .42), (0, .55), (1.8, .42)): star((x, 7.05, -1.85), r, 'white'); star((x, 7.05, .65), r, 'white')

# ---------- 燈籠串 ----------
def lantern(p, r=.42):
    def pf(u, v): return None
    n = 20
    ball(p, (r, r*.82, r), 'lantern', n, 8, d=lambda q: .035*cos(math.atan2(q[2], q[0])*10))
    for s in (-1, 1): lathe((p[0], p[1]+s*r*.8, p[2]), [(.01, -.06), (r*.42, -.06), (r*.46, 0), (r*.42, .06), (.01, .06)], 'gold', 14)
    lathe((p[0], p[1]-r*1.35, p[2]), [(.01, .28), (.05, .24), (.05, .1), (.1, -.16), (.01, -.18)], 'gold', 8)
PZ = [-1, 9, 19, 29, 39]
for s in (-1, 1):
    for k, z in enumerate(PZ):
        if k:
            x = s*9.55; lathe((x, 0, z), [(.01, -1.6), (.34, -1.6), (.34, -.9), (.2, -.75), (.17, 5.6), (.3, 5.7), (.3, 5.9), (.01, 5.95)], ['cream', 'coral'], 14, fm=lambda i, j: 1 if j in (0, 1, 2, 5) else 0)
            ball((x, 6.2, z), .33, 'gold', 16, 10)
            box((s*9.0, -1.2, z), (1.3, .4, .8), 'base', .12)
        if k < len(PZ)-1:
            x = s*9.55; z2 = PZ[k+1]
            line = lambda t, x=x, z=z, z2=z2: (x, 5.6-1.5*4*t*(1-t), z+(z2-z)*t)
            tube(line, .035, 'rope', 6, 18)
            for t in (.2, .4, .6, .8): p = line(t); lantern((p[0], p[1]-.45, p[2]))

# ---------- 終點圓台 ----------
def disc(c, r, top, side, h, n=64):
    lathe(c, [(.01, 0), (r*.97-.3, 0), (r-.2, -.02), (r-.06, -.08), (r, -.22), (r, -h+.3), (r-.3, -h), (.01, -h)], [top, side], n, fm=lambda i, j: 0 if j < 3 else 1)
GZ = 51
disc((0, .0, GZ), 13, 'grass', 'base', 2.9); disc((0, -1, GZ), 13.25, 'band', 'band', .45); disc((0, -2.9, GZ), 11.5, 'teal', 'teal', 1.2)
disc((0, .55, GZ+2), 6.9, 'cream', 'coral', .7, 48); disc((0, 1.1, GZ+2), 5.9, 'floorB', 'teal', .7, 48)
for i in range(16):
    a = 2*pi*i/16; ball((6.35*cos(a), .68, GZ+2+6.35*sin(a)), .2, 'gold', 10, 6)
def tree(p, s, m='leaf'):
    lathe(p, [(.01, -.1), (.42*s, -.1), (.26*s, .35*s), (.2*s, 1.5*s), (.01, 1.6*s)], 'trunk', 12)
    for dx, dy, dz, r in ((0, 2.3, 0, 1.15), (.7, 1.8, .25, .75), (-.65, 1.9, -.2, .8), (.1, 1.75, -.65, .7), (-.1, 1.8, .7, .7)):
        ball((p[0]+dx*s, p[1]+dy*s, p[2]+dz*s), r*s, m, 16, 9, d=lambda q: .03*sin(q[0]*7)*sin(q[2]*6))
for x, z, s, m in ((-9.6, 47, 1.25, 'leaf'), (-10.4, 52, .95, 'leaf2'), (9.8, 47.5, 1.1, 'leaf2'), (10.3, 53, 1.35, 'leaf'), (-8.2, 59, 1.5, 'leaf2'), (8.3, 59.5, 1.2, 'leaf')): tree((x, 0, z), s, m)
for s in (-1, 1):           # 終點旗柱
    lathe((s*8.35, 0, 38.9), [(.01, 0), (.75, 0), (.8, .2), (.6, .5), (.45, .7), (.4, 6.4), (.7, 6.6), (.7, 7), (.01, 7.1)], ['cream', 'coral'], 24, fm=lambda i, j: 1 if j in (0, 1, 2, 5, 6, 7) else 0)
    star((s*8.35, 7.9, 38.9), .85, 'gold', .22)
# ---------- 旁邊的小浮島 ----------
def island(c, r, h):
    def f(u, v):
        t = u*2*pi; w = 1+.1*sin(3*t+c[0])+.05*sin(5*t)
        q = [(0.01, .0), (.55, .05), (.88, 0), (1, -.1), (1, -.24), (.9, -.38), (.62, -.68), (.3, -.94), (.01, -1)][round(v*8)]
        return (c[0]+r*q[0]*w*cos(t), c[1]+h*q[1]*(1+.12*sin(4*t)*(q[1] < -.3)), c[2]+r*q[0]*w*sin(t))
    grid(f, 40, 8, ['grass', 'soil'], fm=lambda i, j: 0 if j < 4 else 1)
for c, r, h, ts in (((-20, -1.5, 8), 4.6, 5, ((-1, 0, 1.3), (1.7, 1.2, .9))), ((20, -3, 16), 5.2, 6, ((.5, .6, 1.5), (-2, -1, .9), (2.4, -1.8, .8))), ((-22, .5, 30), 5, 6, ((0, 0, 1.6), (2.2, 1, 1))), ((22, .5, 38), 4.2, 5, ((0, .4, 1.3), (-1.8, -1, .8))), ((-17, -4, -4), 3.2, 4, ((.3, 0, 1),))):
    island(c, r, h)
    for i, (x, z, s) in enumerate(ts): tree((c[0]+x, c[1]+.05, c[2]+z), s, 'leaf2' if i % 2 else 'leaf')
    for i in range(3): a = i*2.3+c[0]; ball((c[0]+r*.66*cos(a), c[1]+.1, c[2]+r*.66*sin(a)), (.45, .32, .4), 'stone', 10, 7)

# ---------- 巨大木頭人（以自己腳底為原點，臉朝 -z，也就是面向跑過來的玩家） ----------
G = []; EY = []; k = dict(bucket=G); R = 2.9; H = 8.6
def bark(t, y): return .10*abs(sin(t*9+.6*sin(y*.9)))**.5*1.2+.05*sin(t*4+y*.5)
def body(u, v):
    t = u*2*pi; y = v*H; r = R+bark(t, y)+.55*max(0, 1-y/1.4)**2*(1+.5*sin(5*t))+.14*sin(v*pi)
    if v > .965: r -= .25*((v-.965)/.035)**2
    return (r*cos(t), y, r*sin(t))
grid(body, 108, 30, ['bark', 'bark2'], fm=lambda i, j: 0, **k)
def top(u, v):
    t = u*2*pi; r = (R-.18)*(1-v)+.01; return (r*cos(t), H+.04*(1-(1-v)**6)+.03*sin(v*34), r*sin(t))
grid(top, 48, 24, ['wood', 'ring'], fm=lambda i, j: 1 if j % 5 == 2 or j == 0 else 0, **k)
def face_pt(x, y, off):   # 圓柱表面座標：x 是沿表面的橫向距離，朝 -z
    a = x/R; r = R+off; return (-r*sin(a), y, -r*cos(a))
def patch(x0, y0, a, b, dome, off, m, p=2.0, nu=36, nv=6, back=False, bucket=G, shape=None):
    def f(u, v):
        t = u*2*pi; c, s = cos(t), sin(t); q = (abs(c)**p+abs(s)**p)**(-1/p); x, y = a*q*c*v, b*q*s*v
        if shape: x, y = shape(x, y)
        r = face_pt(x0+x, y0+y, off+dome*math.sqrt(max(0, 1-v**3))-(.25 if v > .99 else 0)); return (r[0], r[1], -r[2]) if back else r
    grid(f, nu, nv, m, bucket=bucket)
patch(0, 5.0, 2.55, 2.5, .16, .2, 'ring', 2.8, 64); patch(0, 5.0, 2.36, 2.3, .16, .27, 'wood', 2.8, 64)
patch(0, 3.75, 1.15, .42, .05, .42, 'dark', 3, 40)
for i in range(5): box((-1.0*sin(0)+(-.8+.4*i), 3.98 if i % 2 == 0 else 3.55, -R-.47), (.3, .34, .12), 'eyew', .05, rx=0, **k)
for s in (-1, 1):
    patch(s*1.02, 5.55, .72, .8, .12, .4, 'eyew', 2.2, 36, **k)
    patch(s*1.72, 4.3, .36, .24, .03, .42, 'cheek', 2, 24, **k)
    o = tube(lambda t, s=s: face_pt(s*(.35+1.5*t), 6.38+.5*t-.1*sin(t*pi), .5), .17, 'bark2', 12, 16, cap=True, **k)   # 怒眉
    patch(s*.95, 5.5, .4, .46, .1, .5, 'iris', 2, 30, 5, bucket=EY)
    # 樹枝手
    tube(lambda t, s=s: (s*(R-.2+2.3*t), 4.6-.9*t+1.5*t*t, -.35-1.1*t*t), lambda t: .55-.2*t, 'bark', 16, 16, **k)
    for dx, dy, dz in ((.55, .55, -.2), (.7, 0, -.35), (.35, .75, -.55)):
        e = Vector((s*(R+2.05), 5.15, -1.4)); tube(lambda t, e=e, dx=dx, dy=dy, dz=dz, s=s: tuple(e+Vector((s*dx, dy, dz))*t*1.1), lambda t: .25-.06*t, 'bark', 10, 12, cap=True, **k)
# 背後大大的「木」字
patch(0, 5.0, 2.5, 2.5, .1, .2, 'bark2', 3.2, 64, back=True)
GL = []
def stroke(a, b, w):
    def f(t):
        x = a[0]+(b[0]-a[0])*t; y = a[1]+(b[1]-a[1])*t; q = face_pt(x, y, .36); return (-q[0], q[1], -q[2])
    tube(f, w, 'glyph', 14, 20, cap=True, bucket=GL)
stroke((-1.6, 5.75), (1.6, 5.75), .24); stroke((0, 7.0), (0, 3.1), .24); stroke((-.15, 5.5), (-1.6, 3.7), .22); stroke((.15, 5.5), (1.6, 3.7), .22)
# 頭頂的小樹苗
tube(lambda t: (.4+.25*sin(t*3), H+1.5*t, .2), lambda t: .2-.07*t, 'leaf', 12, 12, **k)
for s, l in ((1, 2.0), (-1, 1.6)):
    def leaf(u, v, s=s, l=l):
        t = u; w = .62*sin(pi*min(1, t*.96+.04))**.8; y = (v-.5)*2
        return (.45+s*l*t, H+1.45+1.0*sin(t*2.2)-.25*abs(y)*w*-1, .2+y*w)
    o = grid(leaf, 14, 6, 'leaf2', wu=False, **k); o.modifiers.new('s', 'SOLIDIFY').thickness = .12

# ---------- 合併、展 UV、算光 ----------
def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; return o
st = join(parts, 'Stage'); gi = join(G, 'Giant'); ey = join(EY, 'GiantEyes'); gl = join(GL, 'GiantGlyph')
off = C @ Vector((0, 1.1, GZ+2))
for o in (gi, ey, gl): o.location = off
for o in (st, gi):
    me = o.data
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    u0 = me.uv_layers.new(name='UVMap'); u1 = me.uv_layers.new(name='Light')
    co = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); u0.data.foreach_set('uv', (co[vi][:, :2]/4).ravel())
    me.uv_layers.active = u1; u1.active_render = True
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0015, area_weight=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    me.calc_loop_triangles(); print(o.name, '三角形', len(me.loop_triangles))
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP; sc.cycles.max_bounces = 4; sc.cycles.use_denoising = False
sc.render.bake.margin = 6; sc.render.bake.use_pass_color = False
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.rotation_euler = (C.to_3x3() @ Vector((-.55, 1.0, -.5))).to_track_quat('Z', 'Y').to_euler(); sun.data.color = (1, .93, .8)
def bake(o, size, world, sunE, filt, spp):
    im = bpy.data.images.new('b', size, size, float_buffer=True, is_data=True)
    for m in o.data.materials:
        nt = m.node_tree; n = nt.nodes.get('BK') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BK'; n.image = im; nt.nodes.active = n
    bg.inputs['Color'].default_value = (.62, .8, 1, 1); bg.inputs['Strength'].default_value = world; sun.data.energy = sunE; sc.cycles.samples = spp
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=filt)
    a = np.empty(size*size*4, 'f4'); im.pixels.foreach_get(a); return a.reshape(size, size, 4)[..., :3]
from scipy.ndimage import gaussian_filter, median_filter
from PIL import Image
for o, size in ((st, 2048), (gi, 512)):
    gi.hide_render = ey.hide_render = gl.hide_render = (o is gi and False)
    # 天空光＋太陽的反射光；太陽直射留給遊戲即時算（角色才能有會動的影子）
    sky = bake(o, size, 1.0, 0, {'DIRECT', 'INDIRECT'}, SPP); bounce = bake(o, size, 0, 3.2, {'INDIRECT'}, SPP)
    a = sky+bounce; a = median_filter(a, size=(3, 3, 1)); a = gaussian_filter(a, (.7, .7, 0)); print(o.name, '亮度', a.mean(), a.max())
    Image.fromarray((np.sqrt(np.clip(a/2, 0, 1))[::-1]*255).astype('uint8')).save(f'{OUT}/light_{o.name.lower()}.webp', quality=90)
for o in (gi, ey, gl): o.location = (0, 0, 0)
bpy.data.objects.remove(sun)
for m in MAT.values():
    n = m.node_tree.nodes.get('BK')
    if n: m.node_tree.nodes.remove(n)
bpy.ops.export_scene.gltf(filepath=f'{OUT}/stage.glb', export_format='GLB', export_animations=False, export_yup=True)
