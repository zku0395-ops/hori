# ロボタンの 立体を つくる Blender の 命令文
# 形と色は katakana/index.html の Robotan（SVG・200×230）に 合わせている。
# 動かし方:
#   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python katakana/tools/make_robotan.py
# できるもの: katakana/robotan.glb
import math
import os

import bmesh
import bpy

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "robotan.glb")

# ---- 場面を 空に する ----
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection


# ---- SVG の 座標 → Blender の 座標（100px = 1m、正面は -Y） ----
def X(x):
    return (x - 100) / 100.0


def Z(y):
    return (230 - y) / 100.0


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(name, hex_color, rough=0.45, emit=0.0):
    h = hex_color.lstrip("#")
    rgb = [srgb_to_linear(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = 0.0
    if emit > 0:
        bsdf.inputs["Emission Color"].default_value = (*rgb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit
    return m


M_BODY = material("みずいろ", "#7dd3fc")
M_BLUE = material("あお", "#38bdf8")
M_FACE = material("かおの いた", "#f0f9ff")
M_PANEL = material("むねの いた", "#e0f2fe")
M_DARK = material("め", "#0c4a6e", rough=0.25)
M_WHITE = material("しろ", "#ffffff", rough=0.2)
M_CHEEK = material("ほっぺ", "#fda4af")
M_HAND = material("て", "#fbbf24")
M_LEG = material("あし", "#94a3b8")
M_SHOE = material("くつ", "#64748b")
M_STEM = material("アンテナの ぼう", "#475569")
M_LAMP_O = material("オレンジの ランプ", "#f59e0b", emit=1.5)
M_LAMP_G = material("みどりの ランプ", "#22c55e", emit=1.0)


def finish(obj, mat, smooth=True):
    obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def rbox(name, cx, cz, w, h, depth, r, mat, cy=0.0, rim=0.03):
    """正面から 見て 角の まるい 四角（w×h・角の半径 r）を、おく行き depth の 立体に する。"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= w
        v.co.y *= depth
        v.co.z *= h
    r = min(r, 0.49 * min(w, h))
    edges = [e for e in bm.edges
             if abs(e.verts[0].co.x - e.verts[1].co.x) < 1e-6
             and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
    bmesh.ops.bevel(bm, geom=edges, offset=r, offset_type='OFFSET',
                    segments=12, profile=0.5, affect='EDGES')
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = (cx, cy, cz)
    col.objects.link(obj)
    finish(obj, mat)
    if rim > 0:
        bev = obj.modifiers.new("ふちの まるみ", 'BEVEL')
        bev.width = min(rim, depth * 0.45)
        bev.segments = 4
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(40)
        wn = obj.modifiers.new("ひかりの むき", 'WEIGHTED_NORMAL')
        wn.keep_sharp = False
    return obj


def ball(name, cx, cy, cz, r, mat, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=32, ring_count=16,
                                         location=(cx, cy, cz))
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    return finish(obj, mat)


def tube(name, cx, cy, cz, r, length, mat, axis='X'):
    rot = (0, math.pi / 2, 0) if axis == 'X' else (0, 0, 0)
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=length, vertices=32,
                                        location=(cx, cy, cz), rotation=rot)
    obj = bpy.context.object
    obj.name = name
    finish(obj, mat)
    wn = obj.modifiers.new("ひかりの むき", 'WEIGHTED_NORMAL')
    return obj


# ---- あし と くつ ----
for side, sx in (("ひだり", -1), ("みぎ", 1)):
    rbox(f"あし（{side}）", sx * 0.18, Z(203), 0.20, 0.22, 0.20, 0.06, M_LEG)
    rbox("base_shoe_" + ("L" if sx < 0 else "R"), sx * 0.19, Z(215), 0.34, 0.14, 0.42, 0.07, M_SHOE, cy=-0.07)

# ---- からだ ----
BODY_D = 0.60
rbox("からだ", 0, Z(159), 0.80, 0.74, BODY_D, 0.20, M_BODY, rim=0.06)
rbox("むねの いた", 0, Z(158), 0.48, 0.36, 0.06, 0.10, M_PANEL, cy=-BODY_D / 2, rim=0.012)
ball("base_lamp_G", X(90), -BODY_D / 2 - 0.03, Z(158), 0.05, M_LAMP_G, scale=(1, 0.5, 1))
ball("base_lamp_O", X(110), -BODY_D / 2 - 0.03, Z(158), 0.05, M_LAMP_O, scale=(1, 0.5, 1))

# ---- うで と て ----
for side, sx in (("ひだり", -1), ("みぎ", 1)):
    tube(f"うで（{side}）", sx * 0.53, 0, Z(143), 0.07, 0.34, M_BLUE)
    ball(f"て（{side}）", sx * 0.71, 0, Z(143), 0.10, M_HAND)

# ---- あたま ----
HEAD_D = 0.90
HEAD_Z = Z(74)
rbox("あたま", 0, HEAD_Z, 1.20, 0.92, HEAD_D, 0.30, M_BODY, rim=0.08)
rbox("かおの いた", 0, HEAD_Z, 0.92, 0.64, 0.06, 0.20, M_FACE, cy=-HEAD_D / 2, rim=0.012)
FACE_Y = -HEAD_D / 2 - 0.03   # かおの いたの 表面

# ---- みみ ----
for side, sx in (("ひだり", -1), ("みぎ", 1)):
    rbox(f"みみ（{side}）", sx * 0.66, Z(75), 0.16, 0.34, 0.34, 0.07, M_BLUE)

# ---- め・ほっぺ・くち ----
for side, sx in (("ひだり", -1), ("みぎ", 1)):
    ex = sx * 0.22
    ball(f"め（{side}）", ex, FACE_Y, Z(70), 0.09, M_DARK, scale=(1, 0.3, 1))
    ball(f"めの ひかり（{side}）", ex + 0.03, FACE_Y - 0.022, Z(67), 0.03, M_WHITE, scale=(1, 0.4, 1))
    ball(f"ほっぺ（{side}）", sx * 0.36, FACE_Y, Z(88), 0.07, M_CHEEK, scale=(1, 0.15, 1))

# くち：SVG の「M88 88 q12 9 24 0」（にっこりの 線）
cu = bpy.data.curves.new("くちの 線", 'CURVE')
cu.dimensions = '3D'
cu.bevel_depth = 0.02
cu.bevel_resolution = 4
cu.use_fill_caps = True
sp = cu.splines.new('POLY')
N = 16
sp.points.add(N)
for i in range(N + 1):
    t = i / N
    x = 88 + 24 * t
    y = 88 + 2 * (1 - t) * t * 9
    sp.points[i].co = (X(x), FACE_Y - 0.005, Z(y), 1.0)
tmp = bpy.data.objects.new("くち（線）", cu)
col.objects.link(tmp)
dg = bpy.context.evaluated_depsgraph_get()
me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
bpy.data.objects.remove(tmp)
mouth = bpy.data.objects.new("くち", me)
col.objects.link(mouth)
finish(mouth, M_DARK)

# ---- アンテナ ----
tube("アンテナの ぼう", 0, 0, (Z(30) + Z(12)) / 2, 0.02, Z(12) - Z(30) + 0.06, M_STEM, axis='Z')
ball("base_antenna_ball", 0, 0, Z(10), 0.07, M_LAMP_O)

# =====================================================================
#  ごほうびの かざり（8つ）。名前は wear_○○。見せる・かくすは ページの がわで きめる。
#   boots をつけたら base_shoe_* を、heart なら base_lamp_* を、star なら base_antenna_ball を かくす。
# =====================================================================
M_RED = material("あか", "#ef4444")
M_HEART = material("ハート", "#f43f5e", rough=0.3)
M_STAR = material("ほし", "#facc15", rough=0.3, emit=0.6)
M_GOLD = material("かんむり", "#facc15", rough=0.3)
M_GLASS = material("めがね", "#1e293b", rough=0.3)
M_PINK = material("リボン", "#f472b6")
M_PINK_D = material("リボンの むすびめ", "#be185d")
M_TIE = material("ちょうネクタイ", "#2563eb")
M_TIE_D = material("ネクタイの むすびめ", "#1e3a8a")


def slab(name, verts, thick, mat, rim=0.008):
    """verts（3Dの 点の ならび）で かこんだ 形に、あつみを つける。"""
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    bm.faces.new(vs)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    col.objects.link(obj)
    finish(obj, mat)
    so = obj.modifiers.new("あつみ", 'SOLIDIFY')
    so.thickness = thick
    so.offset = 0.0
    if rim > 0:
        bev = obj.modifiers.new("ふちの まるみ", 'BEVEL')
        bev.width = rim
        bev.segments = 3
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(40)
        obj.modifiers.new("ひかりの むき", 'WEIGHTED_NORMAL')
    return obj


# マント：かたから あしもとへ ひろがる。下ほど うしろへ はなれる。
yt, yb = BODY_D / 2 + 0.03, BODY_D / 2 + 0.22
slab("wear_cape", [(X(62), yt, Z(128)), (X(34), yb, Z(222)), (X(166), yb, Z(222)), (X(138), yt, Z(128))],
     0.035, M_RED, rim=0.012)

# くつ（あか）
for side, sx in (("L", -1), ("R", 1)):
    rbox("wear_boots_" + side, sx * 0.19, Z(215), 0.34, 0.14, 0.42, 0.07, M_RED, cy=-0.07)

# ハート（むねの ランプの かわり）
hs, hz, hy = 0.0075, 0.7275, -BODY_D / 2 - 0.045
heart = []
for i in range(48):
    t = 2 * math.pi * i / 48
    hx = 16 * math.sin(t) ** 3
    hv = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
    heart.append((hx * hs, hy, hz + hv * hs))
slab("wear_heart", heart, 0.04, M_HEART, rim=0.012)

# ほし（アンテナの たまの かわり）
star = []
for i in range(10):
    a = math.pi * i / 5
    rr = 0.13 if i % 2 == 0 else 0.055
    star.append((rr * math.sin(a), 0.0, Z(10) + rr * math.cos(a)))
slab("wear_star", star, 0.06, M_STAR, rim=0.012)

# めがね
GY = FACE_Y - 0.04
for side, sx in (("L", -1), ("R", 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.15, minor_radius=0.018,
                                     major_segments=48, minor_segments=10,
                                     location=(sx * 0.22, GY, Z(70)), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object
    o.name = "wear_glasses_" + side
    finish(o, M_GLASS)
tube("wear_glasses_bridge", 0, GY, Z(70), 0.016, 0.15, M_GLASS)

# リボン（あたまの みぎうえ）
RY = -HEAD_D / 2 - 0.035
slab("wear_ribbon_L", [(X(130), RY, Z(34)), (X(116), RY, Z(20)), (X(116), RY, Z(46))], 0.05, M_PINK)
slab("wear_ribbon_R", [(X(130), RY, Z(34)), (X(144), RY, Z(46)), (X(144), RY, Z(20))], 0.05, M_PINK)
ball("wear_ribbon_knot", X(130), RY - 0.01, Z(33), 0.05, M_PINK_D)

# ちょうネクタイ（くびの まえ）
TY, TZ = -BODY_D / 2 - 0.05, 1.01
slab("wear_bowtie_L", [(0, TY, TZ), (-0.16, TY, TZ + 0.09), (-0.16, TY, TZ - 0.09)], 0.05, M_TIE)
slab("wear_bowtie_R", [(0, TY, TZ), (0.16, TY, TZ - 0.09), (0.16, TY, TZ + 0.09)], 0.05, M_TIE)
ball("wear_bowtie_knot", 0, TY - 0.01, TZ, 0.04, M_TIE_D)

# かんむり（あたまの 上に のる わ。とがりは 8つ）
bm = bmesh.new()
CR, CZ0, CPEAK, CVAL = 0.34, Z(28) - 0.03, 2.25, 2.09
bot, top = [], []
for i in range(16):
    a = 2 * math.pi * i / 16
    px, py = CR * math.sin(a), -CR * math.cos(a)
    bot.append(bm.verts.new((px, py, CZ0)))
    top.append(bm.verts.new((px, py, CPEAK if i % 2 == 0 else CVAL)))
for i in range(16):
    j = (i + 1) % 16
    bm.faces.new([bot[i], bot[j], top[j], top[i]])
me = bpy.data.meshes.new("wear_crown")
bm.to_mesh(me)
bm.free()
crown = bpy.data.objects.new("wear_crown", me)
col.objects.link(crown)
finish(crown, M_GOLD, smooth=False)
so = crown.modifiers.new("あつみ", 'SOLIDIFY')
so.thickness = 0.035
so.offset = 0.0

# ---- 書き出し ----
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True,
                          use_selection=False, export_yup=True)
print("できました:", OUT, os.path.getsize(OUT), "bytes")
