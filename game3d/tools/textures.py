# 產生角色貼圖：上半是杯身圖案，下方 1/4 是色票。用法：python textures.py 輸出資料夾
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
out = sys.argv[1]; N = 1024; rng = np.random.default_rng(7)
# 色票順序要和 build_character.py 的 SW 一致
NAMES = ['foam','straw','stripe','limb','shoe','sole','eye','white','cheek','mouth','tongue','pearl','label','lace','hand','rim']
ROUGH = [.55,.25,.25,.5,.38,.6,.06,.3,.7,.5,.4,.1,.42,.6,.5,.2]
def h(c): return np.array([int(c[i:i+2],16) for i in (1,3,5)], float)
FL = {
 'brown':  dict(top='#ffd58a',bot='#f07a16',syrup='#7a2c08',limb='#f58a24',shoe='#ff1f4b',straw='#ff1f4b'),
 'taro':   dict(top='#d3a8ff',bot='#7a2ff5',syrup='#4812b8',limb='#8b43ff',shoe='#ffb800',straw='#ffb800'),
 'matcha': dict(top='#d2f56a',bot='#3fb50f',syrup='#1f7a08',limb='#5ccc18',shoe='#ff6a00',straw='#ff6a00'),
 'berry':  dict(top='#ffa8c6',bot='#ff1f6e',syrup='#b8003f',limb='#ff3f86',shoe='#00b4d8',straw='#00b4d8'),
}
H = N*3//4
yy = np.linspace(0,1,H)[:,None]; xx = np.linspace(0,1,N,endpoint=False)[None,:]
# 黑糖掛壁：從上往下流的條紋，左右要能接起來
f = sum(a*np.sin(2*np.pi*(k*xx+p)+w*yy*2) for a,k,p,w in [(.5,5,.1,1.3),(.35,9,.6,-1.7),(.25,14,.3,2.2)])
f += .25*np.sin(2*np.pi*(3*xx)+yy*9)
length = .62+.28*np.sin(2*np.pi*(7*xx+.2))*np.sin(2*np.pi*(2*xx+.4))
st = 1/(1+np.exp(-(f-.42)*9)) * np.clip((length-yy)*5+.5,0,1)
for name,c in FL.items():
    g = np.clip(yy*1.15-.05,0,1); g = g*g*(3-2*g)
    img = h(c['top'])*(1-g[...,None]) + h(c['bot'])*g[...,None]
    img = np.broadcast_to(img,(H,N,3)).copy()
    img = img*(1-.85*st[...,None]) + h(c['syrup'])*.85*st[...,None]
    im = Image.new('RGB',(N,N)); im.paste(Image.fromarray(img.clip(0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.5)),(0,0))
    sw = dict(foam='#fffaf0',straw=c['straw'],stripe='#ffffff',limb=c['limb'],shoe=c['shoe'],sole='#ffffff',eye='#1d1220',white='#ffffff',
              cheek='#ff7d86',mouth='#7c1f2e',tongue='#ff7f86',pearl='#2b1410',label='#fff4e0',lace='#ffffff',hand='#fffaf0',rim='#ffffff')
    d = ImageDraw.Draw(im)
    for i,n in enumerate(NAMES): d.rectangle([i*64,H,i*64+63,N-1],fill=sw[n])
    im.save(f'{out}/skin_{name}.webp',quality=92)
r = np.full((N,N),int(.2*255),'uint8')
for i,v in enumerate(ROUGH): r[H:,i*64:i*64+64] = int(v*255)
z = np.zeros_like(r); Image.fromarray(np.dstack([z,r,z])).resize((256,256),0).save(f'{out}/skin_rough.webp',lossless=True)
# 地板花紋（灰階，乘在底色上）
S=512
def tile(fn,name):
    im=Image.new('L',(S*2,S*2),255); d=ImageDraw.Draw(im); fn(d,S*2); im.resize((S,S),Image.LANCZOS).save(f'{out}/{name}.webp',quality=90)
def dots(d,s):
    q=s//4
    for i in range(5):
        for j in range(5):
            x=i*q; y=j*q; r=q*.17 if (i+j)%2==0 else q*.09
            d.ellipse([x-r,y-r,x+r,y+r],fill=196)
def chev(d,s):
    q=s//2
    for k in range(-1,3):
        y=k*q; d.polygon([(0,y),(s//2,y+q//2),(s,y),(s,y+q//2),(s//2,y+q),(0,y+q//2)],fill=204)
tile(dots,'pat_dots'); tile(chev,'pat_chev')
