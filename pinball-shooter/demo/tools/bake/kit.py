import math
import bpy
import bmesh
from mathutils import Vector

TILT = math.acos(1864 / 1920)
KZ = math.tan(TILT)
REF_Z = 9
CUR = [None]
MATS = {}


def use(name):
    c = bpy.data.collections.get(name)
    if not c:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    CUR[0] = c
    return c


def srgb(h):
    if not isinstance(h, str):
        return (*h, 1)
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v], 1)


def mat(name, base='#808080', metal=0, rough=0.4, coat=0, emit=None, power=0, trans=0, bump=0, glow=False, scale=0.3, stretch=None, aniso=0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(base)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.08
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['Anisotropic'].default_value = aniso
    if emit:
        b.inputs['Emission Color'].default_value = srgb(emit)
        b.inputs['Emission Strength'].default_value = power
    if glow:
        lw = nt.nodes.new('ShaderNodeLayerWeight')
        lw.inputs['Blend'].default_value = 0.35
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.inputs['From Max'].default_value = 0.6
        mr.inputs['To Min'].default_value = power
        mr.inputs['To Max'].default_value = power * 0.25
        nt.links.new(lw.outputs['Facing'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], b.inputs['Emission Strength'])
    if bump:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping')
        nz = nt.nodes.new('ShaderNodeTexNoise')
        bp = nt.nodes.new('ShaderNodeBump')
        rr = nt.nodes.new('ShaderNodeMapRange')
        mp.inputs['Scale'].default_value = stretch or (1, 1, 1)
        nz.inputs['Scale'].default_value = scale
        nz.inputs['Detail'].default_value = 5
        bp.inputs['Strength'].default_value = bump
        bp.inputs['Distance'].default_value = 1.0
        rr.inputs['To Min'].default_value = max(0.05, rough - 0.12)
        rr.inputs['To Max'].default_value = min(1, rough + 0.14)
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
        nt.links.new(nz.outputs[0], bp.inputs['Height'])
        nt.links.new(nz.outputs[0], rr.inputs['Value'])
        nt.links.new(rr.outputs['Result'], b.inputs['Roughness'])
        nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    MATS[name] = m
    return m


def image_mat(name, path, rough=0.42, coat=0.1):
    m = mat(name, rough=rough, coat=coat)
    nt = m.node_tree
    im = nt.nodes.new('ShaderNodeTexImage')
    im.image = bpy.data.images.load(path)
    nt.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.22
    nt.links.new(im.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def link(name, data, m, bevel=0, seg=3, parent=None):
    o = bpy.data.objects.new(name, data)
    CUR[0].objects.link(o)
    if m and hasattr(data, 'materials'):
        data.materials.append(m)
    if bevel:
        md = o.modifiers.new('b', 'BEVEL')
        md.width = bevel
        md.segments = seg
        md.limit_method = 'ANGLE'
        md.angle_limit = math.radians(32)
        md.harden_normals = True
    if parent:
        o.parent = parent
    return o


def finish(bm, name, m, bevel=0, smooth=True, parent=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(32))
    return link(name, me, m, bevel, parent=parent)


def prism(pts, z0, z1, m, bevel=1.0, name='prism', parent=None):
    bm = bmesh.new()
    vs = [bm.verts.new((x, -y, z0)) for x, y in pts]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in r['geom']:
        if isinstance(v, bmesh.types.BMVert):
            v.co.z = z1
    return finish(bm, name, m, bevel, parent=parent)


def box(x0, y0, x1, y1, z0, z1, m, bevel=1.0, parent=None):
    return prism([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1, m, bevel, 'box', parent)


def arc(cx, cy, r, a0, a1, n=64):
    return [(cx + math.cos(a0 + (a1 - a0) * i / n) * r, cy + math.sin(a0 + (a1 - a0) * i / n) * r) for i in range(n + 1)]


def ring_pts(cx, cy, r0, r1, a0, a1, n=96):
    return arc(cx, cy, r1, a0, a1, n) + arc(cx, cy, r0, a1, a0, n)


def lathe(x, y, prof, m, n=64, bevel=0, parent=None, name='lathe'):
    bm = bmesh.new()
    rows = []
    for r, z in prof:
        if r < 1e-4:
            rows.append([bm.verts.new((x, -y, z))])
        else:
            rows.append([bm.verts.new((x + math.cos(i / n * math.tau) * r, -y + math.sin(i / n * math.tau) * r, z)) for i in range(n)])
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            u = []
            for v in q:
                if v not in u:
                    u.append(v)
            if len(u) > 2:
                bm.faces.new(u)
    return finish(bm, name, m, bevel, parent=parent)


def cyl(x, y, r, z0, z1, m, bevel=0.8, n=64, parent=None):
    b = min(bevel, r * 0.4, abs(z1 - z0) * 0.45)
    return lathe(x, y, [(0, z0), (r, z0), (r, z1 - b), (r - b * 0.3, z1 - b * 0.3), (r - b, z1), (0, z1)], m, n, parent=parent)


def ring(x, y, r, w, z, m, n=96, parent=None):
    k = 14
    return lathe(x, y, [(r + math.cos(i / k * math.tau) * w, z + math.sin(i / k * math.tau) * w) for i in range(k + 1)], m, n, parent=parent)


def band(x, y, r0, r1, z0, z1, m, bevel=0.7, n=96, parent=None):
    b = bevel
    return lathe(x, y, [(r0, z0), (r1, z0), (r1, z1 - b), (r1 - b, z1), (r0 + b, z1), (r0, z1 - b), (r0, z0)], m, n, parent=parent)


def round_path(pts, rad, n=8):
    out = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        va, vc = Vector(a) - Vector(b), Vector(c) - Vector(b)
        k = min(rad, va.length * 0.49, vc.length * 0.49)
        p, q = Vector(b) + va.normalized() * k, Vector(b) + vc.normalized() * k
        for i in range(n + 1):
            t = i / n
            out.append(tuple(p * (1 - t) ** 2 + Vector(b) * 2 * t * (1 - t) + q * t * t))
    out.append(pts[-1])
    return out


def tube(pts, r, z, m, rad=0, closed=False, parent=None):
    if rad:
        pts = round_path(pts, rad)
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 6
    cu.use_fill_caps = True
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (q[0], -q[1], q[2] if len(q) > 2 else z, 1)
    sp.use_cyclic_u = closed
    sp.use_smooth = True
    return link('tube', cu, m, parent=parent)


def strip(pts, w, z0, z1, m, side=1, bevel=0.6):
    off = []
    for i, p in enumerate(pts):
        a, b = Vector(pts[max(0, i - 1)]), Vector(pts[min(len(pts) - 1, i + 1)])
        d = (b - a).normalized()
        off.append((p[0] - d.y * w * side, p[1] + d.x * w * side))
    return prism(list(pts) + off[::-1], z0, z1, m, bevel, 'strip')


def gear(x, y, r, z0, z1, m, n=14, rot=0, hub=None, bevel=0.5, holes=5, parent=None):
    pts = []
    for i in range(n):
        for k, rr in ((-0.36, 0.82), (-0.2, 1), (0.2, 1), (0.36, 0.82)):
            a = (i + k) / n * math.tau + rot
            pts.append((x + math.cos(a) * r * rr, y + math.sin(a) * r * rr))
    prism(pts, z0, z1, m, bevel, 'gear', parent)
    dark = mat('recess', '#07090B', 0.2, 0.7)
    if holes:
        for i in range(holes):
            a = i / holes * math.tau + rot
            cyl(x + math.cos(a) * r * 0.48, y + math.sin(a) * r * 0.48, r * 0.15, z1 - 0.2, z1 + 0.05, dark, 0, 20, parent)
    cyl(x, y, r * 0.24, z1, z1 + max(1, r * 0.12), hub or mat('steel'), 0.6, 24, parent)


def screw(x, y, z, r=3, m=None, rot=0.6, parent=None):
    m = m or mat('screw', '#C9CED4', 1, 0.24)
    lathe(x, y, [(r, z), (r, z + r * 0.18), (r * 0.8, z + r * 0.45), (r * 0.4, z + r * 0.6), (0, z + r * 0.64)], m, 28, parent=parent)
    dark = mat('recess', '#07090B', 0.2, 0.7)
    for k in (0, math.pi / 2):
        c, s = math.cos(rot + k), math.sin(rot + k)
        q = [(x + c * u * r * 0.55 - s * v * r * 0.11, y + s * u * r * 0.55 + c * v * r * 0.11) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        prism(q, z + r * 0.3, z + r * 0.67, dark, 0, 'slot', parent)


def rivet(x, y, z, r=1.8, m=None, parent=None):
    lathe(x, y, [(r, z), (r * 0.92, z + r * 0.35), (r * 0.6, z + r * 0.62), (0, z + r * 0.75)], m or mat('steel'), 20, parent=parent)


def lens(x, y, r, z, col, power, rim=True, parent=None, name=None):
    m = mat(name or f'lens{col}{power}', col, 0, 0.12, 1, col, power, glow=True)
    lathe(x, y, [(r, z), (r * 0.95, z + r * 0.22), (r * 0.7, z + r * 0.45), (r * 0.35, z + r * 0.56), (0, z + r * 0.6)], m, 36, parent=parent)
    if rim:
        band(x, y, r, r * 1.28 + 0.6, z - 0.5, z + r * 0.25 + 0.3, mat('brass'), 0.3, 36, parent)


FONTS = {}


def text(x, y, z, s, size, m, h=0.6, align='CENTER', rot=0, font='C:/Windows/Fonts/impact.ttf', parent=None):
    if font not in FONTS:
        FONTS[font] = bpy.data.fonts.load(font)
    cu = bpy.data.curves.new('text', 'FONT')
    cu.body = s
    cu.font = FONTS[font]
    cu.size = size * 1.25
    cu.extrude = h
    cu.bevel_depth = 0.15
    cu.align_x = align
    cu.align_y = 'CENTER'
    o = link('text', cu, m, parent=parent)
    o.location = (x, -y, z)
    o.rotation_euler = (0, 0, -rot)
    return o


def hazard(x0, y0, x1, y1, z0, z1, parent=None, step=11):
    box(x0, y0, x1, y1, z0, z1, mat('black', '#101214', 0.1, 0.35, 0.4), 0.8, parent)
    h = y1 - y0 - 1.6
    k = x0 + 1.5
    while k + step * 0.5 + h * 0.8 < x1 - 1:
        q = [(k, y1 - 0.8), (k + h * 0.8, y0 + 0.8), (k + h * 0.8 + step * 0.5, y0 + 0.8), (k + step * 0.5, y1 - 0.8)]
        prism(q, z1, z1 + 0.35, mat('yellow', '#E9A81C', 0, 0.35, 0.6), 0, 'haz', parent)
        k += step


def empty(name):
    o = bpy.data.objects.new(name, None)
    CUR[0].objects.link(o)
    return o


def setup(samples=96, transparent=False, W=540, H=960, res=2):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    pr = bpy.context.preferences.addons['cycles'].preferences
    pr.compute_device_type = 'OPTIX'
    pr.get_devices()
    for d in pr.devices:
        d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 8
    sc.cycles.sample_clamp_indirect = 6
    sc.render.film_transparent = transparent
    sc.render.resolution_x = W * res
    sc.render.resolution_y = round(H * res * math.cos(TILT))
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    sc.render.image_settings.compression = 20
    sc.render.use_persistent_data = True
    sc.view_settings.view_transform = 'Filmic'
    sc.view_settings.look = 'High Contrast'
    sc.view_settings.exposure = 0.55
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.sensor_fit = 'HORIZONTAL'
    cam.ortho_scale = W
    cam.clip_end = 5000
    co = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(co)
    co.rotation_euler = (TILT, 0, 0)
    d = 2000
    co.location = (W / 2, -H / 2 - math.sin(TILT) * d, REF_Z + math.cos(TILT) * d)
    sc.camera = co
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (0.42, 0.5, 0.62, 1)
    bg.inputs[1].default_value = 0.26
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = 2.6
    sun.angle = 0.16
    sun.color = (1, 0.93, 0.82)
    so = bpy.data.objects.new('sun', sun)
    sc.collection.objects.link(so)
    so.rotation_euler = Vector((-0.55, 0.7, 1.15)).to_track_quat('Z', 'Y').to_euler()

    def soft(x, y, z, w, h, rx, ry, power, col):
        me = bpy.data.meshes.new('soft')
        me.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
        m = bpy.data.materials.new('soft')
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        e = nt.nodes.new('ShaderNodeEmission')
        e.inputs[0].default_value = (*col, 1)
        e.inputs[1].default_value = power
        o = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(e.outputs[0], o.inputs[0])
        me.materials.append(m)
        ob = bpy.data.objects.new('soft', me)
        sc.collection.objects.link(ob)
        ob.location = (x, y, z)
        ob.rotation_euler = (rx, ry, 0)
        ob.visible_camera = False
    soft(-500, 60, 620, 500, 900, 0, -0.9, 3.2, (1, 0.9, 0.76))
    soft(980, -500, 560, 260, 1100, 0, 0.95, 2.0, (0.6, 0.78, 1))
    soft(270, 700, 760, 900, 240, 0.7, 0, 3.0, (1, 0.95, 0.88))
    for k in range(4):
        soft(270, 60 - k * 330, 1500, 620, 90, 0, 0, 1.3, (1, 0.96, 0.9))


def catcher(z=0):
    me = bpy.data.meshes.new('catch')
    me.from_pydata([(-200, 200, z), (800, 200, z), (800, -1200, z), (-200, -1200, z)], [], [(0, 1, 2, 3)])
    o = link('catch', me, None)
    o.is_shadow_catcher = True
    return o


def wipe():
    for c in list(bpy.data.collections):
        for o in list(c.objects):
            bpy.data.objects.remove(o)
    for d in (bpy.data.meshes, bpy.data.curves):
        for m in list(d):
            if not m.users:
                d.remove(m)


def region(b, W=540, H=960):
    r = bpy.context.scene.render
    r.use_border = bool(b)
    r.use_crop_to_border = False
    if b:
        r.border_min_x, r.border_max_x = max(0, b[0] / W), min(1, b[2] / W)
        r.border_min_y, r.border_max_y = max(0, 1 - b[3] / H), min(1, 1 - b[1] / H)


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
