# Canva で つくった 絵（白い 背景に ならべた 1まいの 画像）を、アプリ用に 切り分けて ならべ直す。
#   python3 pitari/tools/kiriwake.py <もとの PNG の フォルダ>
# できるもの：pitari/img/ の jobs・pals・fairy・mon1〜20・tre1〜4・bld（背景が 透明の WebP）と bg1〜20・town・world・world2
import sys, os
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img')
os.makedirs(OUT, exist_ok=True)

def cutout(im, work_w):
    """白い 背景を 透明に する（ふちから つながって いる 白だけ）"""
    im = im.convert('RGB')
    h = round(im.height * work_w / im.width)
    im = im.resize((work_w, h), Image.LANCZOS)
    big = Image.new('RGB', (work_w + 4, h + 4), (255, 255, 255))
    big.paste(im, (2, 2))
    key = (255, 0, 255)
    ImageDraw.floodfill(big, (0, 0), key, thresh=60)
    a = np.array(big)[2:-2, 2:-2]
    bg = (a[:, :, 0] == 255) & (a[:, :, 1] == 0) & (a[:, :, 2] == 255)
    alpha = Image.fromarray(np.where(bg, 0, 255).astype('uint8'))
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    out = im.convert('RGBA'); out.putalpha(alpha)
    return out

def runs(mask1d, n, min_gap=6):
    """中身の ある ところを n こに 分ける"""
    xs = np.where(mask1d)[0]
    if len(xs) == 0: return None
    segs = []; s = xs[0]; prev = xs[0]
    for x in xs[1:]:
        if x - prev > min_gap: segs.append([s, prev]); s = x
        prev = x
    segs.append([s, prev])
    while len(segs) > n:   # いちばん せまい すきまを つなぐ
        gaps = [segs[i + 1][0] - segs[i][1] for i in range(len(segs) - 1)]
        i = int(np.argmin(gaps)); segs[i][1] = segs[i + 1][1]; del segs[i + 1]
    if len(segs) != n:
        L = len(mask1d); return [[round(i * L / n), round((i + 1) * L / n) - 1] for i in range(n)]
    return segs

def place(sheet, piece, cx, cy, cell, pad, bottom):
    a = np.array(piece)[:, :, 3] > 40
    ys, xs = np.where(a)
    piece = piece.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    room = cell - pad * 2
    sc = min(room / piece.width, room / piece.height)
    piece = piece.resize((max(1, round(piece.width * sc)), max(1, round(piece.height * sc))), Image.LANCZOS)
    x = cx * cell + (cell - piece.width) // 2
    y = cy * cell + (cell - pad - piece.height if bottom else (cell - piece.height) // 2)
    sheet.alpha_composite(piece, (x, y))

def components(mask):
    """つながって いる かたまりに 番号を つける（小さく した 絵で しらべる）"""
    h, w = mask.shape
    lab = np.zeros((h, w), dtype=np.int32); n = 0
    for sy in range(h):
        for sx in range(w):
            if mask[sy, sx] and not lab[sy, sx]:
                n += 1; lab[sy, sx] = n; st = [(sy, sx)]
                while st:
                    y, x = st.pop()
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        if True:
                            yy, xx = y + dy, x + dx
                            if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                                lab[yy, xx] = n; st.append((yy, xx))
    return lab, n

def row_sheet(name, n, cell, work_w=1800):
    im = cutout(Image.open(os.path.join(SRC, name + '.png')), work_w)
    K = 2
    small = np.array(im.getchannel('A').resize((im.width // K, im.height // K), Image.BILINEAR)) > 128
    for _ in range(8):
        lab, cnt = components(small)
        info = []
        for i in range(1, cnt + 1):
            ys, xs = np.where(lab == i)
            info.append([i, len(ys), xs.mean(), ys.mean(), xs.min(), xs.max()])
        big = [t for t in info if t[1] > small.sum() * 0.03]
        if len(big) >= n: break
        # となりと くっついて いる ときは、いちばん ほそい ところで 切る
        t = max(big, key=lambda t: t[5] - t[4])
        w = t[5] - t[4]; x0 = t[4] + int(w * 0.25); x1 = t[5] - int(w * 0.25)
        prof = (lab[:, x0:x1] == t[0]).sum(axis=0)
        cut = x0 + int(np.argmin(prof))
        small[:, cut - 1:cut + 2] &= ~(lab[:, cut - 1:cut + 2] == t[0])
    info.sort(key=lambda t: -t[1])
    main = sorted(info[:n], key=lambda t: t[2])
    owner = {m[0]: k for k, m in enumerate(main)}
    pts = []
    for m in main:
        ys, xs = np.where(lab == m[0]); pts.append(np.stack([xs[::7], ys[::7]], axis=1).astype(np.float32))
    for t in info[n:]:      # 小さな かけら（光・はね など）は、いちばん ちかい 絵に つける。はなれた ごみは すてる
        d = [float(np.sqrt(((q - np.array([t[2], t[3]], dtype=np.float32)) ** 2).sum(axis=1).min())) for q in pts]
        k = int(np.argmin(d))
        if t[1] < 40 and d[k] > 25: continue
        owner[t[0]] = k
    own = np.full(lab.shape, -1, dtype=np.int32)
    for i, k in owner.items(): own[lab == i] = k
    # ふちの うすい ところも 入るように、番号を 少し ひろげる
    own_img = Image.fromarray((own + 1).astype('uint8'))
    grown = np.array(own_img.filter(ImageFilter.MaxFilter(5)))
    own = np.where(own >= 0, own + 1, grown)
    own_big = np.array(Image.fromarray(own.astype('uint8')).resize(im.size, Image.NEAREST))
    arr = np.array(im)
    sheet = Image.new('RGBA', (cell * n, cell), (0, 0, 0, 0))
    for k in range(n):
        part = arr.copy(); part[:, :, 3] = np.where(own_big == k + 1, part[:, :, 3], 0)
        place(sheet, Image.fromarray(part), k, 0, cell, 8, True)
    sheet.save(os.path.join(OUT, name + '.webp'), quality=86, method=6)
    print(name, sheet.size, cnt, [m[1] for m in main])

def grid_sheet(src, out, cols, rows, cell, work_w=1500):
    im = cutout(Image.open(os.path.join(SRC, src + '.png')), work_w)
    a = np.array(im)[:, :, 3] > 40
    rsegs = runs(a.any(axis=1), rows, min_gap=3)
    sheet = Image.new('RGBA', (cell * cols, cell * rows), (0, 0, 0, 0))
    for r, (y0, y1) in enumerate(rsegs):
        csegs = runs(a[y0:y1 + 1].any(axis=0), cols, min_gap=3)
        for c, (x0, x1) in enumerate(csegs):
            place(sheet, im.crop((x0, y0, x1 + 1, y1 + 1)), c, r, cell, 6, False)
    sheet.save(os.path.join(OUT, out + '.webp'), quality=86, method=6)
    print(out, sheet.size)

ONLY = sys.argv[2:]          # 名前を つけると、その 絵だけ 作り直す（例：… jobs pals world）
def want(n): return not ONLY or n in ONLY

def jobs_sheet():
    """しゅじんこう：男の子 5人（jobs_m）と 女の子 5人（jobs_f）を、2だんの 1まいに する"""
    row_sheet('jobs_m', 5, 400); row_sheet('jobs_f', 5, 400)
    a = Image.open(os.path.join(OUT, 'jobs_m.webp')); b = Image.open(os.path.join(OUT, 'jobs_f.webp'))
    sheet = Image.new('RGBA', (a.width, a.height * 2), (0, 0, 0, 0)); sheet.paste(a, (0, 0)); sheet.paste(b, (0, a.height))
    sheet.save(os.path.join(OUT, 'jobs.webp'), quality=86, method=6)
    os.remove(os.path.join(OUT, 'jobs_m.webp')); os.remove(os.path.join(OUT, 'jobs_f.webp'))

if want('jobs'): jobs_sheet()
if want('pals'): row_sheet('pals', 3, 400)
if want('fairy'): row_sheet('fairy', 3, 300)
for i in range(1, 21):
    if want('mon%d' % i): row_sheet('mon%d' % i, 5, 360)
if want('tre1'): grid_sheet('treasure1', 'tre1', 5, 5, 160)
if want('tre2'): grid_sheet('treasure2', 'tre2', 5, 5, 160)
if want('tre3'): grid_sheet('treasure3', 'tre3', 5, 5, 160)
if want('tre4'): grid_sheet('treasure4', 'tre4', 5, 5, 160)
if want('bld'): grid_sheet('buildings', 'bld', 4, 3, 240)
for n in ['bg%d' % i for i in range(1, 21)] + ['town']:
    if not want(n): continue
    im = Image.open(os.path.join(SRC, n + '.png')).convert('RGB').resize((1366, 768), Image.LANCZOS)
    im.save(os.path.join(OUT, n + '.webp'), quality=80, method=6)
if want('world'):
    Image.open(os.path.join(SRC, 'worldmap.png')).convert('RGB').resize((1920, 1080), Image.LANCZOS).save(os.path.join(OUT, 'world.webp'), quality=82)
if want('world2'):
    Image.open(os.path.join(SRC, 'worldmap2.png')).convert('RGB').resize((1920, 1080), Image.LANCZOS).save(os.path.join(OUT, 'world2.webp'), quality=82)
print('ok')
