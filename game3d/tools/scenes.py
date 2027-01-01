# 六個場景候選。用法：python scenes.py 場景名 輸出資料夾 [貼圖大小] [取樣數]
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
R = random.Random(7)
def flat(c, r, m, d=.03, q=.5):
    with at(c, 0, 1, -pi/2): star((0, 0, 0), r, m, d, q=q)
def post(p, h, m, r=.16, cap='#ffbe2e|.3'): lathe(p, [(.01, 0), (r*2, 0), (r*2, .25), (r*1.2, .4), (r, .5), (r, h), (.01, h)], m, 14); ball((p[0], p[1]+h+r, p[2]), r*1.7, cap, 14, 9)
def string(a, b, sag, n, cols, r=.36, power=0, col='#ff7a30', rope='#3a2468|.8', halo=3.6):
    a, b = Vector(a), Vector(b); P = lambda t: tuple(a+(b-a)*t-Vector((0, sag*4*t*(1-t), 0))); tube(P, .035, rope, 5, 16)
    for i in range(n): q = P((i+.7)/(n+.4)); lantern((q[0], q[1]-r*1.1, q[2]), r, cols[i % len(cols)], power=power, col=col, halo=halo)
def roof(c, w, d, h, m, edge, up=.5):
    """翹角屋頂"""
    def f(u, v):
        x, z = (u-.5)*2, (v-.5)*2; e = max(abs(x), abs(z)); y = h*(1-e)**1.5+up*(abs(x)*abs(z))**3; return (c[0]+x*w/2, c[1]+y, c[2]+z*d/2)
    grid(f, 24, 24, m, wu=False, thick=.14)
    for s in (-1, 1):
        tube(lambda t, s=s: (c[0]+(t-.5)*w, c[1]+up*abs(2*t-1)**3, c[2]+s*d/2), .09, edge, 8, 24); tube(lambda t, s=s: (c[0]+s*w/2, c[1]+up*abs(2*t-1)**3, c[2]+(t-.5)*d), .09, edge, 8, 24)
    ball((c[0], c[1]+h+.15, c[2]), .24, edge, 12, 8)

def sakura():
    P = ['#ff8fc0|.75', '#ffb3d6|.75', '#ff74b0|.75']; G = '#7fc45c|.85'; W = '#4fd0ff|.06'
    rim((0, 0, 0), 9.4, G, 1.1, 15, seed=2, wob=.03); rock((0, 0, 0), 9.4, 8, ['#b9784a|.9', '#a4623c|.9', '#cf9462|.9'], .03, 2, 34)
    ring((0, 0, 1.2), 0.01, 5.6, .03, ['#fff3e2|.5', '#ffdcea|.5'], 48, lambda i, j: (i//4) % 2); ring((0, 0, 1.2), 5.6, 6.15, .07, '#ff86b6|.4'); ring((0, 0, 1.2), 1.5, 1.9, .05, '#ff86b6|.4', 40); 
    for i in range(5): a = 2*pi*i/5; ball((1.0*.72*sin(a), .05, 1.2+.72*cos(a)), (.44, .05, .44), '#ff9cc6|.4', 14, 5)
    bloom((-6.6, 0, -2.6), 1.55, P, seed=1); bloom((6.9, 0, -1.6), 1.35, P[::-1], lean=-.35, seed=2); bloom((-3.4, 0, -6.6), 1.2, P[1:]+P, seed=3); bloom((-8.0, 0, 3.0), .8, P[::-1], seed=4); bloom((8.1, 0, 3.4), .72, P, lean=-.3, seed=5)
    # 池塘和瀑布
    ring((3.9, 0, -6.0), .01, 1.9, .05, W, 32); 
    for i in range(13): a = i*2*pi/13; ball((3.9+2.05*cos(a), .1, -6.0+2.05*sin(a)), (.36, .26, .32), '#b9b3e6|.8' if i % 3 else '#d2cdf4|.8', 9, 6)
    def fall(x0, w, m, off):
        def f(u, v): t = v*1.0; z = -5+12*0; d = v; y = .07-(max(0, d-.22)/.78)**1.5*9; r = 5.2+min(d/.22, 1)*3.3+max(0, d-.22)*1.6; a = .98; x = (u-.5)*w; return (r*sin(a)+x*cos(a)+off*sin(a), y+off*.3+x0*0, -r*cos(a)*.72-1.2+x*sin(a))
        grid(f, 5, 26, m, wu=False, thick=.06)
    fall(0, 1.5, W, 0); fall(0, .22, '#e9fbff|.3', .05)
    for i in range(7): ball((7.5+R.uniform(-.7, .7), -8.2+R.uniform(-.3, .3), -6.2+R.uniform(-.6, .6)), R.uniform(.5, .9), '#ffffff|.9', 10, 7)
    # 紅色小拱橋，通往左邊的小島
    with at((-9.9, 0, .4), 0):
        B = lambda t: 1.25*sin(pi*t)
        for i in range(13): t = (i+.5)/13; box((2.1-4.9*t, B(t)+.02, 0), (.36, .12, 1.7), '#e8a25a|.6' if i % 2 else '#d98a45|.6', .03, rz=-1.25*pi*cos(pi*t)/4.9)
        for s in (-1, 1):
            tube(lambda t, s=s: (2.1-4.9*t, B(t)+.75, s*.85), .09, '#ff3b4e|.35', 8, 20)
            for t in (.03, .27, .5, .73, .97): tube(lambda v, s=s, t=t: (2.1-4.9*t, B(t)+.95*v, s*.85), .09, '#ff3b4e|.35', 8, 6); ball((2.1-4.9*t, B(t)+1.0, s*.85), .14, '#ffc53a|.3', 8, 6)
    isle((-15.4, 0, .2), 3.1, 4.2, G, seed=4); bloom((-16, 0, -.6), 1.0, P, seed=7)
    with at((-3.9, .0, -4.0)): pass
    for i in range(54):
        a = R.uniform(0, 6.283); r = R.uniform(6.7, 8.9); q = (r*sin(a), .02, r*cos(a)*.98)
        if q[2] < -5 and q[0] > 1: continue
        flower(q, R.choice(['#ffffff|.6', '#ff7fb4|.6', '#ffe04a|.6', '#b98cff|.6']), R.uniform(.11, .17), '#ffb42e|.6' if i % 2 else '#fff3b0|.6')
    for p, r in (((-7.6, 0, 5.2), .6), ((7.3, 0, 5.3), .55), ((-5.2, 0, 7.4), .45), ((5.0, 0, 7.5), .5), ((.9, 0, -8.0), .8), ((-1.2, 0, -8.1), .6)): bush(p, r, '#3fbf4a|.8', p[0])
    for s in (-1, 1): post((s*3.3, 0, -4.4), 3.3, '#fff3e2|.5', .15, '#ff5a9c|.3')
    string((-3.3, 3.5, -4.4), (3.3, 3.5, -4.4), .55, 6, ['#ff5a9c|g', '#fff0c8|g', '#8fd8ff|g'], .3, col='#ffd0e0', halo=2.4)
    with far():
        for c, r, h, s in (((-25, 3, -32), 6, 8, 1.9), ((21, 7, -40), 7, 9, 2.2), ((4, 11.5, -62), 7, 9, 2.0), ((-44, 12, -66), 8, 11, 2.4), ((42, 1, -38), 6, 8, 1.8)):
            isle(c, r, h, G, seed=c[0]); bloom((c[0]-r*.25, c[1], c[2]), s, P, seed=int(r)); bloom((c[0]+r*.45, c[1], c[2]+1), s*.62, P[::-1], seed=3)
            [tube(lambda t, d=d: (c[0]+r*.25+d, c[1]+.14-h*2.2*max(0, t-.06)**1.3, c[2]+r*(.55+.5*min(1, t*6))+z), lambda t, w=w: w*(1+.5*t), m, 8, 16, flat=.3, ref=(0, 0, 1)) for d, z, w, m in ((0, 0, .85, '#7fdcff|.15'), (-.4, .22, .16, '#f2fdff|.3'), (.15, .25, .2, '#f2fdff|.3'), (.6, .2, .1, '#f2fdff|.3'))]
    return dict(sky=(.72, .84, 1), skyE=1.05)

def stall(p, ry, c1, c2, kind, w=3.3):
    with at(p, ry):
        box((0, .55, .75), (w, 1.1, .9), c1, .12); box((0, 1.14, .8), (w+.2, .14, 1.1), '#ffd79a|.5', .05); box((0, 1.5, -.75), (w, 3.0, .16), '#ffb24a|g', .04)
        for i in range(5): box((-w/2+w*(i+.5)/5, .55, 1.21), (w/5-.14, .8, .05), c2, .02)
        for x in (-1, 1): tube(lambda t, x=x: (x*w/2, 2.9*t, 1.15), .08, '#ffe9c8|.5', 8, 6)
        n = 8
        for i in range(n):
            x0 = -w/2-.2+(w+.4)*i/n; ww = (w+.4)/n
            grid(lambda u, v: (x0+u*ww, 3.25-.75*v**1.7-(.22*sin(pi*u)**.6 if v > .99 else 0)+.05*sin(pi*u), -.95+2.75*min(v*1.06, 1)), 6, 8, c1 if i % 2 else '#fff6e6|.5', wu=False, thick=.07)
        box((0, 3.75, .3), (w*.62, .95, .22), c2, .12); box((0, 3.75, .43), (w*.55, .74, .06), '#fff3cf|g', .03); glow((0, 2.0, 1.0), 2.6, '#ffae50', 90)
        y = 1.21
        if kind == 'bun':
            for i, x in enumerate((-.95, -.1, .8)):
                for j in range((3, 2, 4)[i]): lathe((x, y+j*.27, .85), [(.01, 0), (.4, 0), (.42, .05), (.42, .2), (.36, .24), (.01, .24)], ['#e0a65a|.6', '#c88a42|.6'], 20, fm=lambda a, b: a % 2)
                ball((x, y+(3, 2, 4)[i]*.27+.12, .85), (.27, .2, .27), '#fffaf0|.6', 14, 8)
        if kind == 'boba':
            for x, c in ((-1.0, '#e8a05a|.3'), (-.35, '#ff9fc0|.3'), (.35, '#a8e06a|.3'), (1.0, '#c79bff|.3')): lathe((x, y, .85), [(.01, 0), (.2, 0), (.27, .6), (.29, .62), (.2, .72), (.01, .74)], [c, '#ffffff|.3'], 16, fm=lambda a, b: int(b > 2)); tube(lambda t, x=x: (x+.1*t, y+.5+.6*t, .85), .045, '#ff3b6b|.3', 8, 5)
        if kind == 'fruit':
            for i in range(11): ball((-1.2+.24*i, y+.17+.16*(i % 2), .75+.16*(i % 3)), .2, ['#ff5a3c|.4', '#ffc22e|.4', '#7fd63c|.4'][i % 3], 12, 8)
        if kind == 'stick':
            for i in range(6): tube(lambda t, i=i: (-1.1+.44*i, y+1.0*t, .8), .03, '#e8c48a|.7', 5, 4); [ball((-1.1+.44*i, y+.45+.24*k, .8), .135, '#ff2f3f|.12', 12, 8) for k in range(3)]
        star((0, 3.75, .5), .28, {'bun': '#ff7a2e|.4', 'boba': '#8a4dff|.4', 'fruit': '#27b56a|.4', 'stick': '#ff2f4f|.4'}[kind], .05)
def market():
    A, B, E = '#6a48d8|.45', '#8a66f0|.45', '#ffb72e|.3'
    lathe((0, 0, 0), [(.01, 0), (9.2, 0), (9.35, -.05), (9.4, -.2), (9.4, -.9), (9.1, -1.1), (.01, -1.1)], [A, '#3a2596|.6'], 72, fm=lambda i, j: 0 if j < 2 else 1)
    for k, (r0, r1) in enumerate(((.01, 1.6), (1.66, 3.5), (3.56, 5.6), (5.66, 7.6))): ring((0, 0, 0), r0, r1, .03, [A, B, '#a884ff|.45'], 48, lambda i, j, k=k: ((i//(8 if k < 2 else 4))+k) % 2 + (k == 1))
    ring((0, 0, 0), 7.7, 8.0, .08, E); ring((0, 0, 0), 9.15, 9.5, .1, E); ring((0, -1.0, 0), 9.0, 9.45, .1, E); flat((0, .08, 0), 1.15, E); rock((0, -.9, 0), 9.0, 8, ['#4a36a8|.9', '#3b2a92|.9', '#5a45bd|.9'], .02, 3, 34)
    stall((-7.0, 0, -2.6), 1.05, '#ff3d5c|.45', '#ffc43a|.45', 'bun'); stall((-3.9, 0, -6.4), .42, '#16b9a8|.45', '#ff7ab0|.45', 'boba'); stall((3.9, 0, -6.4), -.42, '#ff8a2a|.45', '#3fb6ff|.45', 'fruit'); stall((7.0, 0, -2.6), -1.05, '#a04dff|.45', '#ffe04a|.45', 'stick')
    # 正後方：巨大蒸籠塔
    with at((0, 0, -11.2)):
        isle((0, 0, 0), 4.3, 6, '#5a3fc4|.6', ('#4a36a8|.9', '#3b2a92|.9'), 2)
        for j, r in enumerate((3.3, 3.05, 2.8)):
            y = j*1.55; lathe((0, y, 0), [(.01, 0), (r, 0), (r+.08, .1), (r+.08, .3), (r, .36), (r, 1.1), (r+.08, 1.16), (r+.08, 1.4), (r-.1, 1.5), (r-.3, 1.3), (.01, 1.25)], ['#f0b565|.6', '#dd9a4a|.6', '#b97534|.6'], 64, fm=lambda a, b: 2 if b in (1, 2, 6, 7) else (a//2) % 2)
        for x, z, s in ((-1.05, .5, 1.1), (1.1, .55, 1.05), (0, -1.0, 1.2)):
            ball((x, 4.9, z), (s*1.02, s*.82, s*1.02), '#fff4e4|.55', 30, 18, d=lambda n: .05*cos(math.atan2(n[2], n[0])*9)*max(0, n[1])**1.5); ball((x, 4.9+s*.8, z), .16, '#ff6a8a|.5', 10, 7)
        glow((0, 6.4, 2.6), 2.2, '#ffb870', 260)
    for s in (-1, 1):
        post((s*8.6, 0, 3.4), 5.0, '#ff3a3a|.4', .17); post((s*5.7, 0, -4.7), 6.0, '#ff3a3a|.4', .17)
        string((s*8.6, 5.1, 3.4), (s*5.7, 6.1, -4.7), 1.1, 6, ['#ff4326|g', '#ffb52e|g', '#ff5f9a|g'], .42, 26); lantern((s*8.1, .75, 5.0), .55, '#ff4326|g', power=30)
    string((-5.7, 6.1, -4.7), (5.7, 6.1, -4.7), 1.2, 8, ['#ffb52e|g', '#ff4326|g', '#ff5f9a|g'], .42, 26)
    with far():
        for x, y, z, k in ((-27, 1, -30, 1.3), (28, 4, -36, 1.5), (-13, 11, -62, 1.7), (20, 15, -74, 1.8), (-50, 9, -60, 2)):
            with at((x, y, z), 0, k):
                isle((0, 0, 0), 4.2, 6, '#5a3fc4|.7', ('#4a36a8|.9', '#3b2a92|.9'), x)
                for j in range(3): box((0, .9+j*2.1, 0), (3.6-j*.8, 1.6, 3.2-j*.7), '#b8324a|.5', .1); [box(((i-1)*(1.12-j*.25), .9+j*2.1, 1.62-j*.35), (.78-j*.18, 1.0, .1), '#ffc55a|g', .04) for i in range(3)]; roof((0, 1.75+j*2.1, 0), 5.2-j*1.1, 4.6-j*1.0, .7, ['#ff3f5c|.5', '#ff3f5c|.5'], '#ffbe2e|.3', .45)
                glow((0, 3, 2.5), 3.6, '#ff9a40')
    return dict(sky=(.34, .30, .9), skyE=.55, sunE=.9, sunC=(.6, .62, 1))

def dessert():
    CR, PK, CH = '#fff1d8|.45', '#ff86b8|.25', '#6b3420|.25'; TT = ['#ff6f9f|.3', '#ffd23f|.3', '#55d6b0|.3', '#5ab8ff|.3', '#b08cff|.3', '#ff9a4a|.3']
    lathe((0, 0, 0), [(.01, -.3), (9.2, -.3), (9.2, -1.5), (9.05, -1.55), (9.05, -2.0), (9.2, -2.05), (9.2, -3.3), (8.8, -3.5), (.01, -3.5)], ['#f6c06a|.8', '#ffffff|.4'], 80, fm=lambda i, j: 1 if j in (2, 3, 4) else 0)
    for i in range(30): a = i*2*pi/30; ball((9.12*cos(a), -1.78, 9.12*sin(a)), (.3, .22, .3), '#ff2f4f|.2', 10, 7)
    rim((0, 0, 0), 9.15, PK, 1.15, 14, .22, .45, seed=1); rock((0, -3.3, 0), 8.9, 5, ['#e0a050|.9', '#cf8c40|.9', '#eab268|.9'], 0, 5, 34)
    for i in range(-3, 3):
        for j in range(-3, 3):
            if (abs(i+.5)+abs(j+.5)) < 5: box((1.72*(i+.5), .07, 1.0+1.72*(j+.5)), (1.62, .3, 1.62), TT[(i*2+j*3) % 6], .1, seg=3)
    for i in range(24): a = 2*pi*i/24; [ball((8.3*sin(a), .16+.2*k, 8.3*cos(a)), (.56-.17*k, .24, .56-.17*k), CR, 20, 6, d=lambda n, k=k: .08*cos(math.atan2(n[2], n[0])*5+k)) for k in range(3)]; i % 3 == 0 and ball((8.3*sin(a), .86, 8.3*cos(a)), .22, '#ff2140|.12', 12, 8)
    def cone(p, s, cols, rz=0):
        with at(p, 0, s, 0, rz):
            lathe((0, 0, 0), [(.01, 0), (.3, 0), (1.05, 2.5), (1.15, 2.6), (1.15, 2.85), (1.0, 2.9), (.01, 2.9)], ['#f0aa52|.7', '#dd9038|.7'], 24, fm=lambda a, b: (a//2+b) % 2)
            for i, c in enumerate(cols): r = 1.22-.2*i; y = 3.3+i*1.25; ball((0, y, 0), (r, r*.95, r), c, 24, 14, d=lump); rim((0, y-.1, 0), r*.95, c, .35, 7, .16, .1, seed=i, nu=42)
            ball((0, 3.4+len(cols)*1.25-.35, 0), .28, '#ff2140|.1', 12, 8)
    cone((-6.4, -.1, -4.6), 1.05, ['#ff9ac6|.45', '#fff1d8|.45', '#8fe3c8|.45'], .08); cone((-9.0, -1.2, -1.2), .75, ['#8a4a2c|.4', '#ffcf5a|.45'], .2)
    def donut(p, s, ry, ic, rx=0, seed=0):
        with at(p, ry, s, rx):
            def f(k, m, a0, a1, wv): grid(lambda u, v: (lambda t, q: ((1.5+(.72+k)*cos(q))*cos(t), (1.5+(.72+k)*cos(q))*sin(t), (.66+k)*sin(q)))(u*2*pi, a0+(a1-a0)*v+wv*(.5-v)*2*sin(u*2*pi*9)*.5), 54, 12, m)
            grid(lambda u, v: ((1.5+.72*cos(v*2*pi))*cos(u*2*pi), (1.5+.72*cos(v*2*pi))*sin(u*2*pi), .66*sin(v*2*pi)), 40, 16, '#eab066|.7'); f(.07, ic, -.1, pi+.1, .28); Q = random.Random(seed)
            for i in range(46): t, q = Q.uniform(0, 6.28), Q.uniform(.5, 2.64); c = Vector(((1.5+.82*cos(q))*cos(t), (1.5+.82*cos(q))*sin(t), .75*sin(q))); d = Vector((Q.uniform(-1, 1), Q.uniform(-1, 1), 0)).normalized()*.1; tube(lambda v: tuple(c+d*(v*2-1)), .04, TT[i % 6], 6, 4)
    donut((5.9, 2.3, -5.2), 1.15, -.35, '#ff6fa8|.18', -.08, 1); donut((8.7, 1.0, -1.0), .72, -.9, CH, -.05, 2)
    def lolly(p, h, r, a, b):
        tube(lambda t: (p[0], p[1]+h*t, p[2]), .1, '#ffffff|.3', 10, 6)
        def f(u, v): q = sin(pi*min(.995, max(.005, v)))**.75; w = u*2*pi+q*4.5; return (p[0]+r*q*cos(w), p[1]+h+r*q*sin(w), p[2]-.3*cos(pi*v))
        grid(f, 48, 24, [a, b], fm=lambda i, j: (i//6) % 2)
    lolly((-2.9, 0, -7.2), 4.3, 1.35, '#ff3d6e|.12', '#fff6ee|.12'); lolly((-.3, 0, -8.0), 3.0, 1.0, '#27c3e8|.12', '#fffbe0|.12'); lolly((2.4, 0, -7.4), 4.9, 1.25, '#a05cff|.12', '#ffe36a|.12'); lolly((7.6, 0, 3.9), 2.3, .75, '#ff8a2a|.12', '#fff6ee|.12'); lolly((-7.7, 0, 3.7), 2.6, .8, '#2fce8a|.12', '#fff6ee|.12')
    with at((-8.9, -.2, 1.5), .5, .85): lathe((0, 0, 0), [(.01, 0), (1.5, 0), (1.6, .1), (1.15, 1.75), (1.05, 1.85), (.01, 1.88)], '#ffd567|.15', 36); rim((0, 1.93, 0), 1.1, '#8a3d14|.06', .75, 7, .12, .12, nu=49); ball((0, 2.15, 0), .25, '#ff2140|.1', 12, 8)
    for i, (c, y) in enumerate((('#ff9ac6|.5', 0), ('#8fe3c8|.5', .85), ('#ffd95a|.5', 1.7))): 
        for q in (0, .46): ball((9.0, y+.28+q, 1.5), (.95, .24, .95), c, 26, 8)
        ball((9.0, y+.5, 1.5), (.85, .16, .85), '#fff8ec|.5', 22, 6)
    with far():
        donut((-24, 6, -34), 3.0, .4, '#59c7ff|.2', -.3, 4); donut((27, 11, -48), 3.6, -.5, '#ffd23f|.2', -.3, 5)
        for x, y, z, s, c in ((15, -1, -30, 2.1, '#8fe3c8|.4'), (-12, 8, -52, 2.6, '#ff9ac6|.4'), (44, 3, -52, 2.6, '#b08cff|.4'), (-44, 1, -46, 2.6, '#ffe08a|.4')):
            with at((x, y, z), 0, s):
                lathe((0, 0, 0), [(.01, -2), (1.2, -2), (1.75, 0), (.01, 0)], ['#ff6f9f|.5', '#ffe6f0|.5'], 36, fm=lambda a, b: (a//2) % 2)
                for j, r in enumerate((1.95, 1.5, 1.0, .5)): ball((0, .25+j*.62, 0), (r, .55, r), c, 30, 9, d=lambda n: .05*cos(math.atan2(n[2], n[0])*8))
                ball((0, 2.75, 0), .42, '#ff2140|.1', 14, 9)
    return dict(sky=(1, .86, .92), skyE=1.0)

def beach():
    S = '#ffe2a0|.9'
    def sand(u, v): t = u*2*pi; r = 12.6*v*wave(t, 2, .04); return (r*cos(t), -.06-1.9*max(0, (v-.72)/.28)**1.6, r*sin(t))
    grid(sand, 90, 26, S); W1, W2 = '#ffffff|.25', '#22b8f0|.25'
    lathe((0, 0, 1), [(.01, .12), (5.6, .12), (5.9, .1), (6.0, -.1), (6.0, -.4)], [W1, W2], 72, fm=lambda i, j: (i//6) % 2)
    tube(lambda t: (6.2*cos(2*pi*t), .28, 1+6.2*sin(2*pi*t)), .0, W1) if False else grid(lambda u, v: ((6.15+.42*cos(v*2*pi))*cos(u*2*pi), .28+.42*sin(v*2*pi), 1+(6.15+.42*cos(v*2*pi))*sin(u*2*pi)), 96, 12, ['#ff4f6d|.22', '#fff8ee|.22'], fm=lambda i, j: (i//6) % 2)
    flat((0, .16, 1), 1.9, '#ffd23a|.3'); ring((0, 0, 1), 2.3, 2.6, .15, '#ff8a2a|.3', 48)
    def palm(p, s, lean, ry, seed=0):
        with at(p, ry, s):
            P = lambda t: (lean*t*t*2.2, 5.2*t, 0); tube(P, lambda t: .34-.14*t+.05*((t*13) % 1)+.14*max(0, 1-t*7), ['#c98a4a|.85', '#b27538|.85'], 12, 39, fm=lambda i, j: (j//3) % 2); e = Vector(P(1))
            for k in range(9):
                a = k*2*pi/9+seed; L = 2.9+.4*(k % 2); d = Vector((cos(a), 0, sin(a))); n = Vector((-sin(a), 0, cos(a)))
                def leaf(u, v): x = (v-.5)*2; w = .62*sin(pi*min(1, u*.93+.07))**.7*(1-.18*((u*9) % 1)); return tuple(e+d*L*u*(1-.18*u)+n*x*w+Vector((0, .95*sin(u*2.0)-1.95*u**2.2-.28*abs(x)*w*1.2, 0)))
                grid(leaf, 27, 4, '#2fc24a|.6' if k % 2 else '#4fd84a|.6', wu=False, thick=.05)
            for k in range(3): a = k*2.1; ball((e.x+.3*cos(a), e.y-.22, .3*sin(a)), .24, '#8a5228|.7', 12, 8)
    palm((-7.4, -.1, -3.8), 1.25, .8, 0, .2); palm((-8.6, -.1, -1.2), .9, .8, 2.6, 1); palm((7.9, -.1, -4.6), 1.35, .8, pi, .5); palm((9.4, -.3, 1.6), .8, .7, 2.5, .8)
    # 充氣大滑梯
    with at((0, 0, -7.6)):
        for s in (-1, 1): tube(lambda t, s=s: (s*2.0, .5+4.3*(.5+.5*cos(pi*min(1, t*1.15))), -1.6+5.6*t), .42, '#ff8a2a|.22', 16, 28)
        grid(lambda u, v: ((u-.5)*3.8, .12+4.35*(.5+.5*cos(pi*min(1, v*1.15))), -1.6+5.5*v), 9, 30, ['#ffd83a|.2', '#ffef9a|.2'], wu=False, fm=lambda i, j: i % 2, thick=.16)
        for s in (-1, 1): tube(lambda t, s=s: (s*2.1, 7.0*t-.1, -1.9), .48, '#22b8f0|.22', 16, 16)
        tube(lambda t: (-2.3+4.6*t, 7.0+.9*sin(pi*t), -1.9), .55, '#ff4f6d|.22', 18, 22); star((0, 7.9, -1.3), .75, '#ffe04a|.25', .16); box((0, 2.2, -2.3), (4.4, 4.6, 1.2), '#ff6f8d|.3', .4, seg=4)
    def umb(p, r, h, a, b, ry=0):
        with at(p, ry, 1, 0, .14): tube(lambda t: (0, h*t, 0), .07, '#ffffff|.4', 8, 6); lathe((0, h, 0), [(.01, .35), (r*.35, .28), (r*.7, .05), (r, -.35), (r*.98, -.42), (r*.6, -.02), (.01, .2)], [a, b], 32, fm=lambda i, j: (i//4) % 2); ball((0, h+.4, 0), .12, a, 8, 6)
    umb((-8.2, -.1, 4.0), 1.9, 3.0, '#ff4f6d|.45', '#fff8ee|.45'); umb((8.6, -.1, 5.2), 1.7, 2.7, '#1fb8a6|.45', '#fff3b0|.45', 2.6); umb((4.9, -.1, -6.5), 1.6, 2.9, '#ff8a2a|.45', '#fff8ee|.45', 1)
    for p, ry, c in (((-9.4, .1, 5.4), .5, '#22b8f0|.4'), ((7.2, .1, 6.6), -.4, '#ff8ab0|.4')):
        with at(p, ry): box((0, .28, .3), (1.1, .16, 2.0), c, .07); box((0, .68, -.95), (1.1, .16, 1.2), c, .07, rx=.95)
    ball((6.9, .45, -2.6), .62, ['#ff4f6d|.2', '#ffffff|.2', '#22b8f0|.2', '#ffd23a|.2'], 24, 14, fm=lambda i, j: (i//3) % 4); ball((-5.3, .3, 7.6), .5, ['#ffd23a|.2', '#ffffff|.2', '#8a4dff|.2'], 24, 12, fm=lambda i, j: (i//4) % 3)
    for x, z, a, c in ((-4.0, 9.0, .3, '#ff7a3a|.6'), (3.4, 9.3, 1.2, '#ff5f8d|.6'), (9.0, 7.0, .8, '#ffb03a|.6'), (-9.3, 1.8, 2, '#ff7a3a|.6')):
        with at((x, .0-.18*(z > 8.5), z), a, 1, -pi/2): star((0, 0, .02), .48, c, .07, q=.45)
    def buoy(p, r, a, rx=.3): 
        with at(p, .4, 1, rx): grid(lambda u, v: ((r+r*.36*cos(v*2*pi))*cos(u*2*pi), r*.36*sin(v*2*pi), (r+r*.36*cos(v*2*pi))*sin(u*2*pi)), 40, 12, [a, '#ffffff|.2'], fm=lambda i, j: (i//5) % 2)
    with far():
        buoy((-13.5, -1.15, 6.5), 1.1, '#ff4f6d|.2', .05); buoy((15, -1.15, 3), 1.2, '#ffd23a|.2', .05); buoy((-16, -1.15, -6), 1.0, '#8a4dff|.2', .05)
        for x, z, k, c in ((-26, -28, 1.7, '#ff5a6a|.5'), (30, -46, 2.2, '#ffb52e|.5'), (-4, -70, 2.4, '#8a5cff|.5')):
            with at((x, -1.5, z), .5, k):
                ball((0, .2, 0), (2.4, 1.0, .95), '#ffffff|.35', 24, 12); box((0, 1.0, 0), (3.4, .2, 1.2), '#d98a45|.6', .05); tube(lambda t: (0, .8+6*t, 0), .09, '#a8642e|.7', 8, 5)
                for s, w in ((1, 2.6), (-1, 1.7)): add([(s*.15, 1.5, 0), (s*w, 1.6, .2), (s*.15, 6.4 if s > 0 else 5.4, 0)], [(0, 1, 2)], c if s > 0 else '#fff8ee|.5', thick=.06)
        with at((27, -1.6, -30), 0, 1.5):
            ball((0, -.3, 0), (5, 1.5, 4), '#a59a92|.9', 16, 8, d=lump, smooth=False); lathe((0, .8, 0), [(.01, 0), (1.35, 0), (1.25, 1.5), (1.15, 3), (1.05, 4.5), (.95, 6), (1.4, 6.05), (1.4, 6.3), (.75, 6.35), (.75, 7.4), (1.1, 7.45), (.01, 8.6)], ['#ffffff|.5', '#ff4b55|.5', '#ffe68a|g'], 24, fm=lambda i, j: 2 if j == 8 else 1 if j in (1, 3, 9, 10) else 0)
        for x, z, r in ((-46, -58, 9), (10, -100, 13), (58, -76, 11)):
            ball((x, -2.2, z), (r, 1.6, r*.7), S, 30, 8)
            for k in (-.4, .1, .45): palm((x+r*k, -1.2, z), 1.5+k, .8, k*5)
            ball((x-r*.2, -1.5, z-2), (r*.6, r*.38, r*.4), '#45c95a|.85', 20, 12, d=lump)
    return dict(sky=(.66, .86, 1), skyE=1.05)

def space():
    D, N, K = '#232a6a|.35', '#1a1f52|.4', '#3a46a8|.35'; cy, pk, yl = '#2ff3ff|g', '#ff3fa8|g', '#ffe04a|g'; Q = random.Random(3); cols = ['#4a5be0|.3', '#6a4df0|.3', '#3f8cf5|.3']
    hr = 1.06; gone = set()
    for q in range(-6, 7):
        for r in range(-6, 7):
            if abs(q+r) > 6: continue
            x, z = hr*1.5*q, hr*math.sqrt(3)*(r+q/2)+.5; d = max(abs(q), abs(r), abs(q+r))
            if d == 6 and Q.random() < .5 or d == 5 and Q.random() < .14: gone.add((q, r)); continue
            y = -.0 if d < 5 else -.0; e = {0: yl, 2: cy, 4: pk, 6: cy}.get(d)
            prism((x, y, z), hr*.955, .42, cols[(q-r) % 3] if d % 2 else ['#f4f6ff|.25', '#dfe6ff|.25'][(q-r) % 2], side=N, ed=.07)
            prism((x, y-.5, z), hr*.72, .16, e or '#8a7dff|g', ed=.03)
            if d in (0, 3): ball((x, .0, z), (.34, .035, .34), pk if d else yl, 12, 5)
    glow((0, -1.2, .5), 12, '#5a6bff', 500)
    for a in range(3): glow((7*sin(a*2.1), -1.4, 7*cos(a*2.1)), 7, '#ff4fb0' if a % 2 else '#2fd8ff', 200)
    # 下面的圓盤太空站
    lathe((0, -2.2, .5), [(.01, 0), (6, 0), (9.6, -.5), (10.4, -1.0), (10.4, -1.35), (9.4, -1.9), (5.5, -3.0), (3.0, -4.2), (1.2, -6.4), (.01, -6.6)], [K, D, cy, '#ffffff|.3'], 64, fm=lambda i, j: 2 if j == 3 else 3 if j == 2 else 1 if j > 5 else 0)
    for i in range(16): a = i*2*pi/16; ball((9.9*cos(a), -2.95, .5+9.9*sin(a)), .2, yl if i % 2 else pk, 10, 7); glow((9.9*cos(a), -2.95, .5+9.9*sin(a)), .9, '#ffe04a' if i % 2 else '#ff3fa8')
    # 後方：霓虹拱門、火箭、雷達
    with at((0, -1.6, -11.3)):
        for r, m in ((5.3, '#eef1ff|.25'), (4.75, cy), (4.35, '#4a3ad8|.3')): grid(lambda u, v: ((r+.26*cos(v*2*pi))*cos(pi*(u*1.3-.15)), 3.5+(r+.26*cos(v*2*pi))*sin(pi*(u*1.3-.15)), .32*sin(v*2*pi)), 64, 10, m, wu=False)
        glow((0, 3.8, .5), 7, '#3f9dff', 260); box((0, -.6, 0), (9.5, 1.0, 3), K, .25)
        for s in (-1, 1): box((s*4.9, .7, 0), (1.5, 2.2, 1.6), '#eef1ff|.25', .25, seg=3); box((s*4.9, .8, .84), (.8, 1.2, .08), pk, .03)
    with at((-10.6, -2.4, -5.2), .3, 1.15, 0, .06):
        lathe((0, 0, 0), [(.01, .6), (.8, .6), (1.15, 1.1), (1.35, 2.6), (1.25, 4.3), (.85, 5.7), (.35, 6.7), (.01, 7.0)], ['#f6f7ff|.22', '#ff3f6a|.25'], 32, fm=lambda i, j: 1 if j in (1, 5, 6) else 0); ball((0, 3.7, 1.18), (.55, .55, .2), '#ffc43a|.25', 20, 10); ball((0, 3.7, 1.26), (.4, .4, .2), '#2ff3ff|g', 18, 9)
        for i in range(3): a = i*2*pi/3+.5; box((1.35*cos(a), 1.1, 1.35*sin(a)), (1.2, 1.7, .22), '#ff3f6a|.25', .1, ry=-a)
        box((0, .3, 0), (3.6, .35, 3.6), K, .12); glow((0, .9, 0), 3, '#ff8a3a', 60)
    with at((10.4, -2.4, -4.6), -.5, 1.1):
        box((0, .5, 0), (2.6, 1.3, 2.4), '#eef1ff|.25', .25, seg=3); box((0, .6, 1.2), (1.8, .5, .08), cy, .03); tube(lambda t: (0, 1+2.0*t, 0), .28, K, 12, 6)
        with at((0, 3.9, .3), 0, 1, .75): lathe((0, 0, 0), [(.01, .05), (1.0, .2), (1.8, .75), (2.1, 1.25), (2.0, 1.28), (1.0, .32), (.01, .18)], ['#f6f7ff|.25', '#8a6bff|.3'], 36, fm=lambda i, j: int(j > 2)); tube(lambda t: (0, .1+1.5*t, 0), .06, '#ffffff|.3', 8, 5); ball((0, 1.7, 0), .2, pk, 12, 8); glow((0, 1.7, 0), 1.5, '#ff3fa8')
    with far():
        def planet(p, r, cs, rx=0, rz=0, rg=None):
            with at(p, 0, r, rx, rz):
                ball((0, 0, 0), 1, cs, 48, 36, fm=lambda i, j: (0, 0, 1, 1, 1, 0, 2, 3, 3, 1, 1, 0, 0, 2, 2, 2, 1, 3)[j//2] % len(cs))
                if rg:
                    for a, b, m in rg: lathe((0, 0, 0), [(a, -.01), (a, .01), (b, .01), (b, -.01)], m, 72)
        planet((-30, 15, -62), 9.5, ['#ff8a4a|.6', '#ffb46a|.6', '#ff6f6a|.6', '#ffd08a|.6'], .35, .35, ((1.35, 1.72, '#ffd9a0|.5'), (1.78, 2.05, '#ff9ac0|.5')))
        planet((31, 20, -70), 6, ['#3fe0c8|.6', '#58f0d0|.6', '#2fc0d8|.6'], .2, -.3); planet((40, 2, -55), 3.6, ['#c08aff|.6', '#a86aff|.6'], 0, .2); planet((6, 26, -90), 2.8, ['#ffe9a8|.6', '#ffdc80|.6'])
        for i in range(26): a, r = Q.uniform(0, 6.28), Q.uniform(18, 46); ball((r*cos(a), Q.uniform(-16, 9), -14-abs(r*sin(a))), (Q.uniform(.5, 1.7), Q.uniform(.4, 1.3), Q.uniform(.5, 1.5)), ['#6a5ac8|.9', '#5546b0|.9', '#7f70dc|.9'][i % 3], 9, 6, d=lump, smooth=False)
    return dict(sky=(.36, .34, .95), skyE=.6, sunE=1.6, sunC=(.9, .85, 1))

def ice():
    SN, IC = '#f6faff|.8', ['#8fdcff|.06', '#a8e6ff|.06', '#7accff|.06']
    rim((0, 0, 0), 9.4, SN, 1.2, 15, .24, .4, .03, 3); rock((0, 0, 0), 9.4, 8, ['#7f93e0|.6', '#6f80d4|.6', '#93a8ee|.6'], .03, 3, 34)
    ring((0, 0, 1.2), .01, 6.0, .03, IC, 48, lambda i, j: (i//4) % 3); ring((0, 0, 1.2), 6.0, 6.7, .2, SN, 72, h=.2); ring((0, 0, 1.2), 5.1, 5.3, .045, '#ffffff|.3'); ring((0, 0, 1.2), 1.2, 1.35, .045, '#ffffff|.3', 36)
    for i in range(6):
        with at((0, .045, 1.2), i*pi/3):
            box((0, 0, 2.6), (.2, .03, 4.4), '#ffffff|.3', .01)
            for z, l in ((2.0, .9), (3.1, 1.15), (4.1, .7)): [box((s*l*.36, 0, z+l*.36), (.16, .03, l), '#ffffff|.3', .01, ry=s*pi/4) for s in (-1, 1)]
    def pine(p, s, seed=0):
        with at(p, seed, s):
            tube(lambda t: (0, 1.2*t, 0), .24, '#8a5638|.85', 10, 4)
            for j, (r, y) in enumerate(((1.55, .8), (1.25, 1.75), (.92, 2.65), (.58, 3.45))):
                lathe((0, y, 0), [(.01, 0), (r*.8, .0), (r, -.1), (r*.55, .75), (.05, 1.45)], '#2aa58a|.8' if j % 2 else '#229178|.8', 18); rim((0, y+.62, 0), r*.66, SN, .42, 6, .05, .06, seed=j+seed, nu=36); lathe((0, y+.6, 0), [(r*.68, 0), (r*.4, .42), (.04, .9)], SN, 18)
    for x, z, s in ((-7.4, -2.6, 1.25), (-8.3, .6, .85), (-5.3, -5.6, 1.05), (7.6, -2.4, 1.15), (8.3, .9, .9), (5.6, -5.5, 1.0), (-8.2, 3.9, .6), (8.1, 4.1, .62)): pine((x, 0, z), s, x)
    def crystal(p, s, cs, seed=0):
        Q = random.Random(seed)
        for i in range(6):
            a = i*1.05+seed; h = s*(2.2 if i == 0 else Q.uniform(.8, 1.5)); k = 0 if i == 0 else .38
            with at((p[0]+(.45*s*cos(a) if i else 0), p[1], p[2]+(.45*s*sin(a) if i else 0)), 0, 1, k*sin(a), -k*cos(a)): lathe((0, 0, 0), [(.01, -.2), (.3*s, -.2), (.38*s, h*.72), (.01, h)], cs[i % len(cs)], 6, smooth=False)
        glow((p[0], p[1]+s*.9, p[2]), s*2.4, '#5ac8ff', 30*s)
    crystal((-6.9, 0, 5.6), .75, ['#6ad8ff|.08', '#9a8cff|.08', '#b8f0ff|.08'], 1); crystal((7.0, 0, 5.7), .8, ['#b08cff|.08', '#6ad8ff|.08', '#e0c8ff|.08'], 2); crystal((-3.3, 0, -6.6), .95, ['#6ad8ff|.08', '#b08cff|.08'], 3); crystal((3.5, 0, -6.7), .9, ['#9a8cff|.08', '#8fe8ff|.08'], 4)
    # 冰雪城堡
    WL, WB, RF, GD = '#d3e2ff|.35', '#a4bcff|.35', '#4a62f0|.3', '#ffc83a|.3'
    with at((0, -.4, -13.2), 0, 1.22):
        isle((0, 0, 0), 6.0, 7, SN, ('#7f93e0|.6', '#6f80d4|.6'), 5)
        def tower(x, z, r, h, rf, flag=True):
            lathe((x, 0, z), [(.01, 0), (r*1.12, 0), (r*1.12, .4), (r, .6), (r, h), (r*1.22, h+.25), (r*1.22, h+.65), (.01, h+.65)], [WL, WB], 28, fm=lambda i, j: 1 if j in (1, 2, 5, 6) else 0)
            lathe((x, h+.6, z), [(.01, 0), (r*1.34, 0), (r*1.36, .12), (r*.72, r*1.3), (r*.3, r*2.5), (.02, r*3.6)], rf, 28); rim((x, h+.6+r*1.35, z), r*.68, SN, .5, 7, .05, .05, seed=x, nu=42); lathe((x, h+.6+r*1.33, z), [(r*.72, 0), (r*.3, r*1.2), (.02, r*2.3)], SN, 20); ball((x, h+.7+r*3.6, z), .15, GD, 10, 7)
            for a in (-.5, .5): ball((x+r*sin(a), h*.68, z+r*cos(a)), (.2, .36, .2), '#ffd86a|g', 12, 8)
        tower(0, -1.6, 1.45, 6.6, '#7a4df0|.3'); tower(-3.4, 0, 1.0, 4.4, RF); tower(3.4, 0, 1.0, 4.4, RF); tower(-1.75, .6, .72, 5.2, '#ff6fa8|.3'); tower(1.75, .6, .72, 5.2, '#ff6fa8|.3')
        box((0, 1.5, .9), (6.2, 3.0, 1.2), WL, .1)
        for i in range(8): box((-2.7+.77*i, 3.2, 1.3), (.42, .5, .42), WB, .06)
        ball((0, 1.1, 1.5), (1.0, 1.7, .18), GD, 26, 12); ball((0, 1.05, 1.56), (.82, 1.5, .18), '#6a4a2e|.6', 24, 12); glow((0, 1.4, 3.0), 3, '#ffcf80', 60)
    with at((5.0, 0, 7.3), -.35, .8):   # 雪人
        ball((0, .7, 0), (.95, .85, .95), SN, 22, 13); ball((0, 1.85, 0), (.68, .62, .68), SN, 20, 12); lathe((0, 1.28, 0), [(.5, 0), (.62, .05), (.66, .16), (.6, .26), (.5, .28)], '#ff3f5c|.6', 24); tube(lambda t: (.1, 1.85-.02*t, .6+.5*t), lambda t: .1*(1-t*.8), '#ff8a2a|.5', 8, 6)
        for s in (-1, 1): ball((s*.22, 2.02, .6), .075, '#1d1a3a|.2', 8, 6)
        for y in (.55, .95): ball((0, y, .9), .08, '#1d1a3a|.2', 8, 6)
        lathe((0, 2.38, 0), [(.01, 0), (.75, 0), (.75, .08), (.46, .1), (.44, .7), (.01, .74)], ['#3a2f8a|.5', '#ff3f5c|.5'], 24, fm=lambda i, j: int(j == 3 and False))
    with far():
        for c, r, h in (((-26, 2, -34), 6, 8), ((25, 6, -42), 7, 9), ((-14, 12, -70), 7, 9), ((46, 1, -48), 6, 8), ((-48, 9, -60), 8, 10)):
            isle(c, r, h, SN, ('#7f93e0|.7', '#6f80d4|.7', '#93a8ee|.7'), c[0])
            for k, (x, z, s) in enumerate(((-.35, 0, 1.5), (.3, .2, 1.2), (.05, -.4, 1.7), (.62, -.1, .8))): pine((c[0]+x*r, c[1], c[2]+z*r), s, k)
            crystal((c[0]-r*.05, c[1], c[2]+r*.55), 1.3, ['#6ad8ff|.08', '#b08cff|.08'], int(r))
    return dict(sky=(.62, .72, 1), skyE=.85, sunE=2.4, sunC=(1, .86, .84))

if __name__ == '__main__':
    n, out = sys.argv[1:3]; size = int(sys.argv[3]) if len(sys.argv) > 3 else 1024; spp = int(sys.argv[4]) if len(sys.argv) > 4 else 8
    kit.sc.render.threads_mode = 'FIXED'; kit.sc.render.threads = int(os.environ.get('TH', 4)); finish(out, n, size, spp, **globals()[n]())
