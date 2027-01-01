# 用「距離場」捏模型：肩膀、褲襠這種地方會自然融在一起，衣服切邊又能保持俐落。
# 座標：x 右、y 上、z 前。每個形狀都是 f(p) -> 距離，p 是 (N,3)
import bpy, numpy as np, math
from mathutils import Vector
A = np.array; L2 = lambda v: np.sqrt((v*v).sum(-1))
def sm(t): t = np.clip(t, 0, 1); return t*t*(3-2*t)
def U(*f, k=0):
    def g(p):
        d = f[0](p)
        for q in f[1:]:
            e = q(p)
            if k: h = np.clip(.5+.5*(e-d)/k, 0, 1); d = e*(1-h)+d*h-k*h*(1-h)
            else: d = np.minimum(d, e)
        return d
    return g
def I(*f): return lambda p: np.maximum.reduce([q(p) for q in f])
def N(f): return lambda p: -f(p)
def D(a, *b): return I(a, *[N(x) for x in b])
def O(f, e): return lambda p: f(p)-e                                  # 往外長 e
def below(y): return lambda p: p[:, 1]-y
def above(y): return lambda p: y-p[:, 1]
def half(n, c): n = A(n, float)/np.linalg.norm(n); return lambda p: (p-A(c)) @ n       # 留下 n 的反方向
def front(p): return -p[:, 2]
def back(p): return p[:, 2]
def rot(ax, a): c, s = math.cos(a), math.sin(a); return {'x': A([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': A([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': A([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]
def place(f, c=(0, 0, 0), R=np.eye(3)): return lambda p: f((p-A(c)) @ R)
def cone(a, b, ra, rb=None):
    a, b = A(a, float), A(b, float); rb = ra if rb is None else rb; d = b-a
    def g(p): h = np.clip((p-a) @ d/(d @ d), 0, 1); return L2(p-a-h[:, None]*d)-(ra+(rb-ra)*h)
    return g
def path(P, R, k=.03): return U(*[cone(P[i], P[i+1], R[i], R[i+1]) for i in range(len(P)-1)], k=k)
def curve(fn, rad, n=10, k=.012): T = [i/n for i in range(n+1)]; return path([fn(t) for t in T], [rad(t) if callable(rad) else rad for t in T], k)
def ball(c, r):
    c = A(c, float); r = A(r if np.ndim(r) else (r,)*3, float)
    def g(p): q = p-c; a = L2(q/r); return a*(a-1)/np.maximum(L2(q/r/r), 1e-9)
    return g
def box(h, r=.02, c=(0, 0, 0), R=np.eye(3)):
    h = A(h, float)-r
    def g(p): q = np.abs(p)-h; return L2(np.maximum(q, 0))+np.minimum(q.max(-1), 0)-r
    return place(g, c, R)
def rcyl(c, rx, rz, h, r, tp=0, n=2.3, rt=None):
    """直立圓筒：半高 h、邊角圓 r（上緣可另外給 rt）、tp 上寬下窄、n 越大越方"""
    c = A(c, float)
    def g(p):
        q = p-c; s = 1+tp*q[:, 1]/h; e = (np.abs(q[:, 0]/rx)**n+np.abs(q[:, 2]/rz)**n)**(1/n); m = np.minimum(rx, rz); w = np.where(q[:, 1] > 0, rt or r, r)
        a = (e-s)*m+w; b = np.abs(q[:, 1])-h+w; return np.minimum(np.maximum(a, b), 0)+np.hypot(np.maximum(a, 0), np.maximum(b, 0))-w
    return g
def ring(c, rx, rz, r, sq=1, tilt=0):
    return place(lambda p: (lambda e: np.hypot(e, p[:, 1]/sq)-r)((np.hypot(p[:, 0]/rx, p[:, 2]/rz)-1)*min(rx, rz)), c, rot('x', tilt))
def hem(pts):
    """下緣：角度（0 是正面，正的是角色左手邊）對高度的折線，用來切頭髮和帽子"""
    a = sorted(pts); X = [a[-1][0]-360]+[q[0] for q in a]+[a[0][0]+360]; Y = [a[-1][1]]+[q[1] for q in a]+[a[0][1]]
    return lambda p: (np.interp(np.degrees(np.arctan2(p[:, 0], p[:, 2])), X, Y)-p[:, 1])*.6
# 平面圖案：貼在身上用
def d2(f): return lambda p: f(p[:, 0], p[:, 1])
def circ(x, y, r, ry=None): return d2(lambda X, Y: (np.hypot((X-x)/r, (Y-y)/(ry or r))-1)*min(r, ry or r))
def rr(x, y, a, b, r=.01, w=0):
    def f(X, Y): c, s = math.cos(w), math.sin(w); u, v = (X-x)*c+(Y-y)*s, -(X-x)*s+(Y-y)*c; q, t = np.abs(u)-a+r, np.abs(v)-b+r; return np.hypot(np.maximum(q, 0), np.maximum(t, 0))+np.minimum(np.maximum(q, t), 0)-r
    return d2(f)
def seg(a, b, r): return d2(lambda X, Y: (lambda h: np.hypot(X-a[0]-h*(b[0]-a[0]), Y-a[1]-h*(b[1]-a[1]))-r)(np.clip(((X-a[0])*(b[0]-a[0])+(Y-a[1])*(b[1]-a[1]))/((b[0]-a[0])**2+(b[1]-a[1])**2), 0, 1)))
def poly(V):
    def f(X, Y):
        d = np.full(X.shape, 1e9); s = np.ones(X.shape)
        for i in range(len(V)):
            (ax, ay), (bx, by) = V[i], V[i-1]; ex, ey = bx-ax, by-ay; wx, wy = X-ax, Y-ay; h = np.clip((wx*ex+wy*ey)/(ex*ex+ey*ey), 0, 1); d = np.minimum(d, np.hypot(wx-ex*h, wy-ey*h))
            c1, c2, c3 = Y >= ay, Y < by, ex*wy > ey*wx; s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
        return s*d
    return d2(f)
def star(x, y, r, k=.48): return poly([(x+(r if i % 2 == 0 else r*k)*math.sin(i*math.pi/5), y+(r if i % 2 == 0 else r*k)*math.cos(i*math.pi/5)) for i in range(10)])
def decal(S, e, shape, side=front): return I(O(S, e), N(O(S, -.03)), shape, side)      # 在 S 表面凸起 e 的圖案

def surf(S, x, y):
    """從正前方看，(x, y) 這一點的表面 z"""
    a, b = 0., .9
    for _ in range(22): m = (a+b)/2; a, b = (m, b) if S(A([[x, y, m]]))[0] < 0 else (a, m)
    return a
def grad(f, p, e=.0012): G = np.stack([f(p+d)-f(p-d) for d in np.eye(3)*e], -1); return G/np.maximum(L2(G), 1e-9)[:, None]
def mesh(f, sp, lo=(-1.3, -.1, -1.3), hi=(1.3, 2.6, 1.3)):
    """距離場轉網格（dual contouring，會保留銳利的邊）"""
    def pts(a, b, s): ax = [np.arange(a[i], b[i]+s, s) for i in range(3)]; return ax, np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    ax, P = pts(lo, hi, .06); q = P[f(P) < .075]; assert len(q), '形狀是空的'
    ax, P = pts(q.min(0)-.05, q.max(0)+.05, sp); n = [len(a) for a in ax]; val = f(P).reshape(n); ins = val < 0; o = A([a[0] for a in ax]); M = A(n)-1
    X, Nn, C, Q = [], [], [], []
    for a in range(3):
        sl0 = [slice(None)]*3; sl1 = list(sl0); sl0[a] = slice(0, -1); sl1[a] = slice(1, None); i = np.argwhere(ins[tuple(sl0)] != ins[tuple(sl1)]); d = np.eye(3)[a]*sp; p0 = o+i*sp; flip = ins[tuple(i.T)]
        t0, t1 = np.zeros(len(i)), np.ones(len(i))
        for _ in range(7): t = (t0+t1)/2; s = (f(p0+t[:, None]*d) < 0) == flip; t0, t1 = np.where(s, t, t0), np.where(s, t1, t)
        x = p0+((t0+t1)/2)[:, None]*d; b, c = (a+1) % 3, (a+2) % 3; eb, ec = np.eye(3, dtype=int)[b], np.eye(3, dtype=int)[c]; cells = [i-eb-ec, i-ec, i, i-eb]; idx = [np.ravel_multi_index(tuple(k.T), M) for k in cells]
        X.append(x); Nn.append(grad(f, x)); C.append(np.stack(idx, 1)); q = np.stack(idx, 1); q[~flip] = q[~flip][:, ::-1]; Q.append(q)
    X, Nn, C, Q = map(np.concatenate, (X, Nn, C, Q)); u, inv = np.unique(C, return_inverse=True); inv = inv.reshape(C.shape); K = len(u)
    cnt = np.bincount(inv.ravel(), minlength=K); mean = np.stack([np.bincount(inv.ravel(), np.repeat(X[:, k], 4), K) for k in range(3)], 1)/cnt[:, None]
    AA = np.zeros((K, 3, 3)); bb = np.zeros((K, 3))
    for c in range(4): r = ((X-mean[inv[:, c]])*Nn).sum(1); np.add.at(AA, inv[:, c], Nn[:, :, None]*Nn[:, None, :]); np.add.at(bb, inv[:, c], Nn*r[:, None])
    v = mean+np.clip(np.linalg.solve(AA+np.eye(3)*.06, bb[:, :, None])[:, :, 0], -sp, sp); return v, np.searchsorted(u, Q)
def slim(v, q, tris):
    """減面"""
    me = bpy.data.meshes.new('t'); me.from_pydata(v.tolist(), [], q.tolist()); ob = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(ob); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris/(2*len(q))); m.use_collapse_triangulate = True
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); V = np.empty(len(e.vertices)*3); e.vertices.foreach_get('co', V); T = np.empty(len(e.loop_triangles)*3, int); e.loop_triangles.foreach_get('vertices', T); bpy.data.objects.remove(ob); return V.reshape(-1, 3), T.reshape(-1, 3)
lin = lambda h: A([(c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4) for c in (int(h[i:i+2], 16)/255 for i in (1, 3, 5))])
def export(name, parts, bones, out, cols=None):
    """parts：[(形狀, 顏色, 權重函式, 三角形數, 格子大小, 漸層, 接縫陰影, 材質種類)]。顏色和陰影烤進頂點色，種類存在 _MAT，整隻還是一個材質"""
    V, T, C, W, K = [], [], [], [], []; n = 0; occ = [q[0] for q in parts]+[lambda p: p[:, 1]]
    for f, col, wt, tris, sp, g, dark, *mat in parts:
        v, t = slim(*mesh(f, sp), tris); nm = grad(f, v); ao = np.zeros(len(v))
        for d, w in ((.025, .30), (.07, .34), (.16, .36)): q = v+nm*d; ao += w*(1-np.clip(np.minimum.reduce([h(q) for h in occ])/d, 0, 1))
        k = np.clip(1-dark*ao, .25, 1); y = v[:, 1]; z = (y-y.min())/max(.12, np.ptp(y)); c = lin(col)[None] if not callable(col) else col(v); k = k*(1-g*(1-z))
        sat = (c.max(-1)-c.min(-1))/np.maximum(c.max(-1), 1e-6); warm = np.clip(sat*2.2, 0, 1)[:, None]; C.append(np.clip(c*k[:, None]**(A([.70, 1.12, 1.05])*warm+A([1.05, .95, .78])*(1-warm)), 0, 1)); W.append(wt(v)); K.append(np.full(len(v), float(mat[0] if mat else 0))); V.append(v); T.append(t+n); n += len(v)
    V, T, C = map(np.concatenate, (V, T, C)); me = bpy.data.meshes.new(name); me.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).tolist(), [], T.tolist()); me.polygons.foreach_set('use_smooth', [True]*len(T)); me.set_sharp_from_angle(angle=.62)
    at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).ravel()); me.color_attributes.active_color = at; me.attributes.new('_MAT', 'FLOAT', 'POINT').data.foreach_set('value', np.concatenate(K))
    m = bpy.data.materials.new('toy'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .6; a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; m.node_tree.links.new(a.outputs[0], b.inputs['Base Color']); me.materials.append(m)
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); ad = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('Rig', ad); bpy.context.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
    for b_, par, p in bones:
        b = ad.edit_bones.new(b_); b.head = Vector((p[0], -p[2], p[1])); b.tail = b.head+Vector((0, 0, .1)); b.roll = 0
        if par: b.parent = ad.edit_bones[par]
    bpy.ops.object.mode_set(mode='OBJECT'); vg = {b[0]: ob.vertex_groups.new(name=b[0]) for b in bones}; n = 0
    for w, v in zip(W, [len(x) if np.ndim(x) else 0 for w in W for x in [next(iter(w.values()))]]):
        for g, x in w.items():
            for i in np.nonzero(x > .002)[0]: vg[g].add([int(n+i)], float(x[i]), 'REPLACE')
        n += v
    ob.parent = rig; ob.modifiers.new('rig', 'ARMATURE').object = rig; print(name, '三角形', len(T), flush=True)
    bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', export_format='GLB', export_animations=False, export_vertex_color='MATERIAL', export_attributes=True)
