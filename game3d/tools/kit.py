# 場景積木：形狀、樹、浮島、算光、輸出。座標：x 右、y 上、z 朝鏡頭。
# 材質直接寫成字串：'#顏色'、'#顏色|.3'（粗糙度）、'#顏色|g'（自己會發光）
import bpy, bmesh, math, json, random, numpy as np
from contextlib import contextmanager
from mathutils import Vector, Matrix
from math import sin, cos, pi
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
def lin(h): return [((int(h[i:i+2], 16)/255+.055)/1.055)**2.4 if int(h[i:i+2], 16) > 10 else 0 for i in (1, 3, 5)]
MAT, NEAR, FAR, GLOW = {}, [], [], []
T, bucket = Matrix(), NEAR
@contextmanager
def at(p=(0, 0, 0), ry=0, s=1, rx=0, rz=0):
    """在這個區塊裡畫的東西，全部搬到 p、轉 ry、放大 s"""
    global T; old = T; T = T @ Matrix.Translation(p) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(s, 4); yield; T = old
@contextmanager
def far():
    """遠景：不算光照貼圖，省空間"""
    global bucket; old = bucket; bucket = FAR; yield; bucket = old
def glow(p, r, col, power=0):
    """光暈；power > 0 時也會照亮旁邊"""
    q = T @ Vector(p); GLOW.append([round(x, 3) for x in q]+[round(r*T.to_scale()[0], 3), col])
    if power:
        l = bpy.data.lights.new('l', 'POINT'); l.energy = power; l.color = lin(col); l.shadow_soft_size = .3; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = C @ q
def mat(n):
    if n not in MAT:
        m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*lin(n), 1); b.inputs['Roughness'].default_value = .6
        if n.endswith('|g'): b.inputs['Emission Color'].default_value = (*lin(n), 1); b.inputs['Emission Strength'].default_value = 1.5
        MAT[n] = m
    return MAT[n]
def add(verts, faces, m, smooth=True, bevel=0, seg=2, fm=None, thick=0):
    me = bpy.data.meshes.new('p'); me.from_pydata([C @ (T @ Vector(v)) for v in verts], [], faces); me.validate(); o = bpy.data.objects.new('p', me); sc.collection.objects.link(o)
    for x in ([m] if isinstance(m, str) else m): me.materials.append(mat(x))
    if fm: me.polygons.foreach_set('material_index', fm)
    k = T.to_scale()[0]; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel*k, segments=seg, profile=.5, affect='EDGES')
    bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', [smooth]*len(me.polygons))
    if thick: q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = thick*k; q.offset = 0
    if bevel: o.modifiers.new('w', 'WEIGHTED_NORMAL').keep_sharp = False
    bucket.append(o); return o
def box(c, s, m, bevel=.08, ry=0, rz=0, rx=0, seg=2):
    with at(c, ry, 1, rx, rz): return add([(x*s[0]/2, y*s[1]/2, z*s[2]/2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, bevel=min(bevel, min(s)*.45), seg=seg)
def grid(f, nu, nv, m, wu=True, fm=None, **k):
    cu = nu if wu else nu+1; v = [f(i/nu, j/nv) for j in range(nv+1) for i in range(cu)]
    return add(v, [(j*cu+i % cu, j*cu+(i+1) % cu, (j+1)*cu+(i+1) % cu, (j+1)*cu+i % cu) for j in range(nv) for i in range(nu)], m, fm=[fm(i, j) for j in range(nv) for i in range(nu)] if fm else None, **k)
def ball(c, r, m, nu=18, nv=11, d=None, fm=None, **k):
    r = r if isinstance(r, tuple) else (r, r, r)
    def f(u, v):
        t = u*2*pi; a = .02+v*(pi-.04); n = (sin(a)*cos(t), cos(a), sin(a)*sin(t)); q = 1+(d(n) if d else 0); return tuple(c[i]+r[i]*n[i]*q for i in range(3))
    return grid(f, nu, nv, m, fm=fm, **k)
def lathe(c, prof, m, nu=32, fm=None, **k):
    P = lambda v: prof[round(v*(len(prof)-1))]
    return grid(lambda u, v: (c[0]+P(v)[0]*cos(u*2*pi), c[1]+P(v)[1], c[2]+P(v)[0]*sin(u*2*pi)), nu, len(prof)-1, m, fm=fm, **k)
def tube(path, r, m, nu=12, nv=16, fm=None, ref=(0, 1, 0), flat=1, **k):
    def f(u, v):
        d = 1e-3; P = lambda x: Vector(path(x)); D = (P(min(1, v+d))-P(max(0, v-d))).normalized(); X = D.cross(Vector(ref)); X = X.normalized() if X.length > .05 else Vector((1, 0, 0)); Y = D.cross(X)
        R = r(v) if callable(r) else r; e = math.sqrt(max(0, 1-max(0, 1-min(v, 1-v)*nv/1.5)**2))+.01; return tuple(P(v)+(X*cos(u*2*pi)+Y*sin(u*2*pi)*flat)*R*min(1, e))
    return grid(f, nu, nv, m, fm=fm, **k)
def disc(c, r, h, top, side=None, n=64, ed=.12): return lathe(c, [(.01, 0), (r-ed*2, 0), (r-ed, -.01), (r-ed*.3, -ed*.35), (r, -ed), (r, -h+ed), (r-ed, -h), (.01, -h)], [top, side or top], n, fm=lambda i, j: 0 if j < 3 else 1)
def ring(c, r0, r1, y, m, n=72, fm=None, h=.05): return lathe((c[0], c[1]+y, c[2]), [(r0, -h), (r0, 0), (r0+.04, .015), (r1-.04, .015), (r1, 0), (r1, -h)], m, n, fm=fm)
def prism(c, r, h, m, n=6, rot=0, ed=.1, side=None):
    P = [(.0015, 0), (r-ed, 0), (r, -ed), (r, -h), (r*.9, -h-.1), (.0015, -h-.1)]
    return grid(lambda u, v: (c[0]+P[round(v*5)][0]*cos(u*2*pi+rot), c[1]+P[round(v*5)][1], c[2]+P[round(v*5)][0]*sin(u*2*pi+rot)), n, 5, [m, side or m], fm=lambda i, j: 0 if j < 1 else 1, smooth=False)
def star(c, r, m, d=.16, n=5, q=.5, rot=0):
    N = 2*n; v = [(c[0]+(r if i % 2 == 0 else r*q)*cos(pi/2+rot+i*pi/n), c[1]+(r if i % 2 == 0 else r*q)*sin(pi/2+rot+i*pi/n), c[2]+z) for z in (-d, d) for i in range(N)]+[(c[0], c[1], c[2]-d*1.9), (c[0], c[1], c[2]+d*1.9)]
    return add(v, [(i, (i+1) % N, N+(i+1) % N, N+i) for i in range(N)]+[(2*N, (i+1) % N, i) for i in range(N)]+[(2*N+1, N+i, N+(i+1) % N) for i in range(N)], m, smooth=False)
def wave(t, s, a=.05): return 1+a*sin(3*t+s)+a*.6*sin(5*t+2*s)
def rim(c, R, m, drop=.9, n=13, off=.16, h0=.35, wob=0, seed=0, nu=None):
    """草皮或糖霜：平的頂面，邊緣垂下一滴一滴"""
    P = [(.01, 0, 0), (R*.5, 0, 0), (R-.6, 0, 0), (R-.2, -.02, 0), (R+off*.6, -.12, 0), (R+off, -h0, 0), (R+off*1.05, -h0, .6), (R+off*.8, -h0, .92), (R-.25, -h0, 1)]
    def f(u, v):
        t = u*2*pi; r, y, w = P[round(v*8)]; g = drop*(.5+.5*sin(n*t+seed))**1.3*(.62+.38*sin(3*t+seed*2)); r *= wave(t, seed, wob); return (c[0]+r*cos(t), c[1]+y-w*g, c[2]+r*sin(t))
    return grid(f, nu or n*7, 8, m)
def rock(c, R, H, cols, wob=0, seed=0, nu=26, top=-.25):
    def f(u, v):
        t = u*2*pi; j = round(v*7); a, y = [(1, 0), (.97, .12), (.9, .26), (.8, .40), (.62, .56), (.42, .73), (.2, .9), (.01, 1)][j]; k = 1+(.09*sin(7*t+j*2.1+seed)+.07*sin(11*t-j*1.7))*(j > 0); r = (R-.05)*a*k*wave(t, seed, wob)
        return (c[0]+r*cos(t), c[1]+top-H*y*(1+.10*sin(4*t+j)*(j > 1)), c[2]+r*sin(t))
    grid(f, nu, 7, cols, fm=lambda i, j: (j+(i*7 % 5 == 0)) % len(cols), smooth=False)
def isle(c, R, H, top='#6ed63c|.85', rk=('#b9784a|.9', '#a4623c|.9', '#c98a58|.9'), seed=1, drop=.7): rim(c, R, top, drop, max(7, int(R*2.2)), wob=.06, seed=seed); rock(c, R, H, list(rk), .06, seed)
def lump(n): return .06*sin(n[0]*8+1)*sin(n[1]*7)*sin(n[2]*8)+.03*sin(n[0]*15)*sin(n[2]*14)
def bloom(p, s, cols, trunk='#8a4f3a|.85', lean=.35, seed=1):
    """圓滾滾的花樹"""
    R = random.Random(seed); tube(lambda t: (p[0]+lean*s*sin(t*2.2), p[1]-.1+2.5*s*t, p[2]), lambda t: (.34-.16*t+.18*max(0, 1-t*6)**2)*s, trunk, 12, 12)
    for a in (-1, 1): tube(lambda t, a=a: (p[0]+lean*s*.85+a*.95*s*t, p[1]+(1.5+1.0*t)*s, p[2]+.15*a*s*t), lambda t: (.17-.07*t)*s, trunk, 8, 8)
    for i, (x, y, z, r) in enumerate(((0, 3.3, 0, 1.25), (1.15, 2.75, .2, .95), (-1.05, 2.75, .1, 1.0), (.4, 2.7, .95, .85), (-.35, 2.85, -.95, .9), (.65, 3.75, -.2, .8), (-.6, 3.7, .25, .85))):
        ball((p[0]+(x+lean)*s, p[1]+y*s, p[2]+z*s), (r*s, r*s*.86, r*s), cols[i % len(cols)], 20, 12, d=lump)
def bush(p, r, m, seed=0):
    for i in range(3): a = i*2.1+seed; ball((p[0]+r*.6*cos(a), p[1]+r*.3, p[2]+r*.5*sin(a)), (r*.75, r*.62, r*.7), m, 12, 8, d=lump)
def flower(p, m, s=.16, c='#ffd23a'):
    for i in range(5): a = i*2*pi/5; ball((p[0]+s*.8*cos(a), p[1]+.06, p[2]+s*.8*sin(a)), (s*.55, s*.28, s*.55), m, 7, 4)
    ball((p[0], p[1]+.1, p[2]), s*.42, c, 7, 5)
def lantern(p, r=.42, m='#ff3a22|g', gold='#ffbe2e|.3', power=0, col='#ff7a30', halo=3.6):
    ball(p, (r, r*.84, r), m, 20, 8, d=lambda q: .035*cos(math.atan2(q[2], q[0])*10))
    for s in (-1, 1): lathe((p[0], p[1]+s*r*.8, p[2]), [(.01, -.06), (r*.42, -.06), (r*.46, 0), (r*.42, .06), (.01, .06)], gold, 12)
    lathe((p[0], p[1]-r*1.35, p[2]), [(.01, .28), (.05, .24), (.05, .1), (.09, -.16), (.01, -.18)], gold, 7); glow(p, r*halo, col, power)

def finish(out, name, size, spp, sky=(.62, .8, 1), skyE=1.0, sun=(-.5, 1, .55), sunE=3.2, sunC=(1, .93, .8)):
    """合併、展開、算柔光，輸出 glb＋光照圖＋光暈清單"""
    from scipy.ndimage import gaussian_filter, median_filter; from PIL import Image
    def join(objs, n):
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = n; o.data.calc_loop_triangles(); print(name, n, len(o.data.loop_triangles), '三角形'); return o
    o = join(NEAR, 'Near'); f = join(FAR, 'Far') if FAR else None
    if f: f.hide_render = True
    me = o.data
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    me.uv_layers.new(name='Light'); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0015, area_weight=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.max_bounces = 4; sc.render.bake.margin = 6; sc.cycles.samples = spp
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (*sky, 1)
    L = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(L); L.rotation_euler = (C.to_3x3() @ Vector(sun)).to_track_quat('Z', 'Y').to_euler(); L.data.color = sunC; pts = [x for x in bpy.data.lights if x.type == 'POINT']; E0 = [x.energy for x in pts]
    def bake(we, se, filt):
        im = bpy.data.images.new('b', size, size, float_buffer=True, is_data=True)
        for m in me.materials: nt = m.node_tree; n = nt.nodes.get('BK') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BK'; n.image = im; nt.nodes.active = n
        bg.inputs['Strength'].default_value = we; L.data.energy = se
        for x, e in zip(pts, E0): x.energy = e if we else 0
        bpy.ops.object.bake(type='DIFFUSE', pass_filter=filt); a = np.empty(size*size*4, 'f4'); im.pixels.foreach_get(a); return a.reshape(size, size, 4)[..., :3]
    a = bake(skyE, 0, {'DIRECT', 'INDIRECT'})+bake(0, sunE, {'INDIRECT'}); a = gaussian_filter(median_filter(a, size=(3, 3, 1)), (.7, .7, 0))
    Image.fromarray((np.sqrt(np.clip(a/2, 0, 1))[::-1]*255).astype('uint8')).save(f'{out}/{name}.webp', quality=90); json.dump(GLOW, open(f'{out}/{name}.json', 'w'))
    for m in MAT.values():
        n = m.node_tree.nodes.get('BK')
        if n: m.node_tree.nodes.remove(n)
    for x in [x for x in bpy.data.objects if x.type == 'LIGHT']: bpy.data.objects.remove(x)
    bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', export_format='GLB', export_animations=False, export_yup=True)
