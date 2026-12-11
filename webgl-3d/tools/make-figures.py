"""
Baut die Figuren für die Kamerafahrten als GLB (Hauttextur, Haare, Skikleidung, Skelett).

Grundlage: Blender als Python-Modul (pip install bpy) mit der Erweiterung MPFB (MakeHuman Plugin For Blender, von
extensions.blender.org) und dem entpackten Paket „makehuman_system_assets_cc0" (files.makehumancommunity.org, CC0).
Figuren, die damit entstehen, sind frei verwendbar (CC0).

Aufruf (in webgl-3d/, mit dem Python, in dem bpy installiert ist):
    python tools/make-figures.py -- <Ordner des Asset-Pakets> public/figures [name …]
Ohne Namen werden alle Einträge aus tools/figures.json gebaut (je Figur ein eigener Prozess).

Skikleidung gibt es im Paket nicht. Sie entsteht hier aus dem Körper selbst (`ski` in figures.json): die Flächen von
Rumpf und Armen bzw. Becken und Beinen werden kopiert, nach außen aufgeblasen, geglättet und mit Steppwülsten versehen –
die Gewichte des Skeletts wandern dabei mit. Der Körper darunter wird entfernt (sonst sticht er beim Bewegen durch).
"""
import bpy, sys, os, json, importlib, struct, subprocess, math
A = sys.argv[sys.argv.index('--') + 1:]
PACK, OUTDIR, NAMES = A[0], A[1], A[2:]
HERE = os.path.dirname(os.path.abspath(__file__))
ALL = json.load(open(os.path.join(HERE, 'figures.json')))
if len(NAMES) != 1:
    for n in (NAMES or list(ALL)):
        r = subprocess.run([sys.executable, os.path.abspath(__file__), '--', PACK, OUTDIR, n], capture_output=True, text=True)
        print(n, [l for l in r.stdout.splitlines() if l.startswith('SIZE')] or r.stderr[-600:])
    sys.exit(0)
NAME = NAMES[0]; CFG = ALL[NAME]
if CFG.get('like'): CFG = {**ALL[CFG['like']], **CFG}          # z. B. die Frisuren der Spielfigur: derselbe Körper, nur das Haar wird ausgegeben
OUT = os.path.join(OUTDIR, NAME + '.glb')

import addon_utils, bmesh
import numpy as np
from mathutils import Vector
if not any('mpfb' in a.module for a in bpy.context.preferences.addons): addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
sv = lambda n: importlib.import_module('bl_ext.user_default.mpfb.services.' + n)
HumanService = sv('humanservice').HumanService
TargetService = sv('targetservice').TargetService
macro = TargetService.get_default_macro_info_dict()
for k, v in CFG.get('macro', {}).items():
    if isinstance(v, dict): macro[k].update(v)
    else: macro[k] = v
base = HumanService.create_human(scale=0.1, macro_detail_dict=macro)
TargetService.bake_targets(base)
rig = HumanService.add_builtin_rig(base, CFG.get('rig', 'game_engine'))
p = lambda *a: os.path.join(PACK, *a)
HumanService.set_character_skin(p('skins', CFG['skin'], CFG['skin'] + '.mhmat'), base, skin_type='GAMEENGINE')
def add(kind, name, typ):
    return HumanService.add_mhclo_asset(p(kind, name, name + '.mhclo'), base, asset_type=typ, subdiv_levels=0, material_type='GAMEENGINE')
add('eyes', 'low-poly', 'Eyes'); add('eyebrows', CFG.get('brows', 'eyebrow001'), 'Eyebrows'); add('eyelashes', 'eyelashes01', 'Eyelashes')
add('teeth', 'teeth_base', 'Teeth')
_before = set(bpy.data.objects)
if CFG.get('hair'): add('hair', CFG['hair'], 'Hair')
HAIR_OBS = [o for o in bpy.data.objects if o not in _before]
for c in CFG.get('clothes', []): add('clothes', c, 'Clothes')

lin = lambda c: [(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c]      # sRGB -> linear
def pixels(im):
    w, h = im.size; return w, h, np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
def grid(w, h):
    xs = (np.arange(w) + 0.5) / w; ys = 1 - (np.arange(h) + 0.5) / h; return np.meshgrid(xs, ys)
sm = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1)

def recolor(im, rules):
    # Regeln der Reihe nach, die erste passende gewinnt; Masken aus dem ORIGINAL. box = [x0, y0, x1, y1], y von oben.
    w, h, px = pixels(im); rgb = px[:, :, :3].copy()
    mx = rgb.max(2); lum = rgb @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]; X, Y = grid(w, h)
    done = mx <= 0.03; out = px[:, :, :3]
    for rule in rules:
        kind, col, gain = rule[:3]
        if kind == 'blue': m = (b > r * 1.12) & (b > g * 1.02)
        elif kind == 'red': m = (r > g * 1.25) & (r > b * 1.1)
        else: m = np.ones_like(done)
        if len(rule) > 3: x0, y0, x1, y1 = rule[3]; m = m & (X >= x0) & (X <= x1) & (Y >= y0) & (Y <= y1)
        m = m & ~done; done |= m
        if gain == 'norm': gain = 0.8 / max(0.02, float(lum[m].mean())) if m.any() else 1.0      # auf mittlere Helligkeit bringen (Haare: die Vorlagen sind verschieden dunkel)
        out[m] = np.clip(lum[m, None] * gain * np.array(col, dtype=np.float32)[None, :], 0, 1)
    im.pixels.foreach_set(px.ravel()); im.update()

def beard(im, kind, k, col):
    """Bart in die Hauttextur malen. Das Gesicht liegt gedreht in der Textur: x 0,83 Augen … 0,91 Mund … 0,97 Kinn, Mitte y 0,5."""
    w, h, px = pixels(im); rgb = px[:, :, :3]; X, Y = grid(w, h); dy = np.abs(Y - 0.5)
    if kind == 'mustache': m = sm(0.878, 0.886, X) * (1 - sm(0.9, 0.906, X)) * (1 - sm(0.034, 0.05, dy))
    else:
        m = sm(0.882, 0.9, X) * (1 - sm(0.985, 1.0, X)) * (1 - sm(0.085, 0.15, dy))
        if kind == 'full': m = np.maximum(m, sm(0.875, 0.895, X) * (1 - sm(0.985, 1.0, X)) * (1 - sm(0.13, 0.19, dy)) * sm(0.03, 0.06, dy + (X - 0.875) * 2))
    lips = (rgb[:, :, 0] > rgb[:, :, 1] * 1.38) & (X > 0.895) & (X < 0.935)
    m[lips] = 0
    n = 0.7 + 0.6 * np.random.default_rng(7).random((h, w), dtype=np.float32)
    a = np.clip(k * m * n, 0, 1)[:, :, None]
    lum = (rgb @ np.array([0.3, 0.59, 0.11], dtype=np.float32))[:, :, None]
    rgb[:] = rgb * (1 - a) + (0.35 + 0.9 * lum) * np.array(col, dtype=np.float32)[None, None, :] * a
    im.pixels.foreach_set(np.clip(px, 0, 1).ravel()); im.update()

def tint(im, col):
    w, h, px = pixels(im); px[:, :, :3] *= np.array(col, dtype=np.float32)[None, None, :]
    im.pixels.foreach_set(np.clip(px, 0, 1).ravel()); im.update()

for im in bpy.data.images:
    skin = 'skinned' in im.name
    if skin and CFG.get('skinTint'): tint(im, CFG['skinTint'])
    if skin and CFG.get('beard'): beard(im, CFG['beard'], CFG.get('beardK', 0.5), CFG.get('hairCol', [0.2, 0.14, 0.1]))
    if CFG.get('hair') and im.name.startswith(CFG['hair']) and CFG.get('hairCol'): recolor(im, [['any', CFG['hairCol'], 'norm']])
    if im.name.startswith('eyebrow') and CFG.get('hairCol'): recolor(im, [['any', CFG['hairCol'], 3.0]])
for name, rules in CFG.get('recolor', {}).items():
    for im in bpy.data.images:
        if im.name.startswith(name): recolor(im, rules)

# ===== SKIKLEIDUNG aus dem Körper =====
_mats = {}
def flat_mat(name, col, rough=0.8):
    if name in _mats: return _mats[name]
    m = _mats[name] = bpy.data.materials.new(name); m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*lin(col), 1); bsdf.inputs['Roughness'].default_value = rough
    return m

def ski_wear(S):
    gi = {g.name: g.index for g in base.vertex_groups}; gn = {i: n for n, i in gi.items()}
    bones = {b.name: rig.matrix_world @ b.head_local for b in rig.data.bones}
    skip = {gi[n] for n in ('HelperGeometry', 'JointCubes') if n in gi}
    isbone = set(bones)
    def dom_of(bm):
        dl = bm.verts.layers.deform.verify(); out = {}
        for v in bm.verts:
            dv = v[dl]; best = None; bw = 0.0; helper = False
            for g, wt in dv.items():
                if g in skip and wt > 0: helper = True
                n = gn.get(g)
                if n in isbone and wt > bw: best, bw = n, wt
            out[v.index] = None if helper else best
        return out
    zp, zn = bones['pelvis'].z, bones['neck_01'].z
    TORSO = ('spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r')
    ARM = ('upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r')
    hem = zp - 0.07
    LOW = ('pelvis', 'thigh_l', 'thigh_r')
    COLLAR = [0.05]                              # Kragenhöhe über dem Halsansatz (Jacke: Stehkragen; Pullover flacher)
    def is_jacket(d, co): return d in TORSO or d in ARM or (d in LOW and co.z > hem - 0.012) or (d == 'neck_01' and co.z < zn + COLLAR[0])
    SLV = [0.12]; HEMUP = [0.0]             # T-Shirt und Hemd enden etwas höher als die Jacken (sonst sitzen sie wie ein Body)
    # T-Shirt / Hemd: Rumpf ohne Kragen, Ärmel bis `SLV` Meter den Oberarm hinunter (danach gerade abgeschnitten)
    def is_tee(d, co): return (d in TORSO or d == 'neck_01' or (d in LOW and co.z > hem + HEMUP[0] - 0.012) or (d and d.startswith('upperarm') and arm_s(d, co) < SLV[0] + 0.04))
    def is_skin(d, co): return d in ARM or (d in TORSO and co.z > zn - 0.13) or d == 'neck_01'      # nackte Arme und Halsausschnitt unter T-Shirt und Hemd
    def arm_s(d, co): a = bones['upperarm_' + d[-1]]; return (co - a).dot((bones['lowerarm_' + d[-1]] - a).normalized())
    # Weste: Rumpf und Kragen samt einem Stück Oberarm – der Armausschnitt wird danach als gerade Ebene geschnitten (`trim`)
    def is_vest(d, co): return is_jacket(d, co) and (d not in ARM or (d.startswith('upperarm') and arm_s(d, co) < 0.06))
    VEST_TRIM = [(bones['upperarm_' + q] + Vector((0.012 * sg, 0, 0)), Vector((sg, 0, -0.28)).normalized()) for q, sg in (('l', 1 if bones['upperarm_l'].x > 0 else -1), ('r', 1 if bones['upperarm_r'].x > 0 else -1))]
    def is_pants(d, co): return d == 'pelvis' or (d and d[:-2] in ('thigh', 'calf') and co.z > 0.1)
    def is_boot(d, co): return bool(d) and (d[:-2] in ('foot', 'ball') or (d[:-2] == 'calf' and co.z < 0.25))
    def is_glove(d, co): return bool(d) and d[:-2].split('_')[0] in ('hand', 'index', 'middle', 'pinky', 'ring', 'thumb')
    covered = set()
    if S.get('flatChest') is not None:           # Brust des Körpers vor dem Einkleiden einebnen – sonst zeichnet jedes Oberteil Brustmuskeln bzw. Busen nach
        # Was vor der Linie des Brustbeins liegt (plus `flatChest` Meter Spielraum), wird auf sie zurückgedrückt; nur zu glätten
        # reichte nicht (60 Durchgänge ließen noch 8 mm Brustmuskel stehen).
        bm = bmesh.new(); bm.from_mesh(base.data); bm.verts.ensure_lookup_table(); dom = dom_of(bm)
        z0, z1 = zn - 0.3, zn - 0.04
        vs = [v for v in bm.verts if dom[v.index] and dom[v.index] not in ARM and z0 < v.co.z < z1 and abs(v.co.x) < 0.19 and v.co.y < 0]
        mid = sorted((v.co.z, v.co.y) for v in vs if abs(v.co.x) < 0.02)
        def stern(z):
            near = [y for zz, y in mid if abs(zz - z) < 0.025]; return max(near) if near else None
        for v in vs:
            ys = stern(v.co.z)
            if ys is None: continue
            lim = ys - S['flatChest'] * float(sm(z0, z0 + 0.06, v.co.z)) * (1 - float(sm(z1 - 0.06, z1, v.co.z)))
            if v.co.y < lim: v.co.y = lim + (v.co.y - lim) * 0.12
        for _ in range(12): bmesh.ops.smooth_vert(bm, verts=vs, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(base.data); bm.free()
    def shell(name, pick, grow, mats, cuts=0, smooth=3, puff=None, facemat=None, snap=None, floor=None, hull=False, cutz=None, trim=None, opened=0, neck=None):
        ob = base.copy(); ob.data = base.data.copy(); ob.name = name; bpy.context.scene.collection.objects.link(ob)
        for md in list(ob.modifiers):
            if md.type != 'ARMATURE': ob.modifiers.remove(md)
        bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table(); dom = dom_of(bm)
        keep = {v.index for v in bm.verts if pick(dom[v.index], v.co)}
        covered.update(keep)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(v.index in keep for v in f.verts)], context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        for co, no, *rad in trim or []:                   # glatter Schnitt (Armausschnitt der Weste): alles jenseits der Ebene fällt weg
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, dist=0.0005)
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if (f.calc_center_median() - co).dot(no) > 0 and f.calc_center_median().z > co.z - 0.16 and f.calc_center_median().x * co.x > 0
                                         and (not rad or ((f.calc_center_median() - co) - no * (f.calc_center_median() - co).dot(no)).length < rad[0])], context='FACES')
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        if trim: bm.verts.index_update(); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
        if snap:
            for v in bm.verts:
                if v.is_boundary and v.co.z < snap[1] + 0.07: v.co.z = snap[1]
        if cuts: bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True, smooth=0.6)
        bm.normal_update(); dom2 = dom_of(bm)
        for v in bm.verts: v.co += v.normal * grow(dom2[v.index], v.co)
        edge = [v for v in bm.verts if not v.is_boundary]
        for _ in range(smooth): bmesh.ops.smooth_vert(bm, verts=edge, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.normal_update()
        if puff:
            for v in bm.verts: v.co += v.normal * puff(dom2[v.index], v.co)
            bm.normal_update()
        if snap:                                    # Saum nach Aufblasen und Glätten wieder gerade ziehen (sonst franst er aus)
            for v in bm.verts:
                if v.is_boundary and v.co.z < snap[1] + 0.09: v.co.z = snap[1] - 0.004
            bm.normal_update()
        if hull:                                    # Stiefel: je Seite die Hülle um Fuß und Knöchel – Zehen verschwinden
            for sgn in (-1, 1):
                vs = [v for v in bm.verts if v.co.x * sgn > 0]
                r = bmesh.ops.convex_hull(bm, input=vs, use_existing_faces=False)
                bmesh.ops.delete(bm, geom=[e for e in r['geom_interior'] + r['geom_unused'] if isinstance(e, bmesh.types.BMVert)], context='VERTS')
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z > 0.9 and f.calc_center_median().z > 0.2], context='FACES')
            bm.normal_update()
        if neck:                                    # runder Halsausschnitt (T-Shirt, Hemd): schräge Ebene, vorn tiefer – kein Kragen
            co, no = neck
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, dist=0.0005)
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if (f.calc_center_median() - co).dot(no) > 0], context='FACES')
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        if opened:                                  # offenes Hemd: vorn ein gerader Streifen heraus – zwei lose Vorderteile
            for sg in (-1, 1): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(sg * opened, 0, 0), plane_no=(1, 0, 0), dist=0.0005)
            bm.normal_update()
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.calc_center_median().x) < opened and f.normal.y < 0 and f.calc_center_median().y < 0], context='FACES')
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        if neck or opened: bm.verts.index_update(); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table(); bm.normal_update()
        if floor is not None:
            for v in bm.verts: v.co.z = max(v.co.z, floor)
        ob.data.materials.clear()
        for m in mats: ob.data.materials.append(m)
        if cutz is not None:                        # gerader Schnitt (Passe): danach liegen die Farbflächen an einer sauberen Kante
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, cutz), plane_no=(0, 0, 1), dist=0.0005)
            bm.verts.index_update(); bm.verts.ensure_lookup_table(); bm.normal_update(); dom2 = dom_of(bm)
        if facemat:
            for f in bm.faces: f.material_index = facemat(f, dom2)
        for f in bm.faces: f.smooth = not hull
        bm.to_mesh(ob.data); bm.free()
        if name[4:] in S.get('strip', []): bpy.data.objects.remove(ob, do_unlink=True); return None      # nur den Körper darunter entfernen (Spielfigur: Handschuhe und Schuhe kommen aus dem Spiel)
        return ob
    # Steppwülste: Wulst je `per` Meter, scharfe Naht dazwischen. An den Armen zählt die Strecke längs des Arms.
    Q = [S.get('quilt', 1.0)]
    def roll(t, per, amp): return Q[0] * amp * (abs(math.sin(math.pi * t / per)) ** 0.6 - 0.5)
    PER = S.get('per', 0.085)                    # Abstand der Steppnähte
    def arm_t(d, co):
        a = bones['upperarm_' + d[-1]]; b = bones['hand_' + d[-1]]; ax = (b - a).normalized(); return (co - a).dot(ax)
    def j_puff(d, co):
        if d in ARM: return roll(arm_t(d, co), PER, 0.011)
        if d == 'neck_01': return 0.0
        return roll(co.z - zp, PER, 0.012)
    GR = [0.036, 0.027, 0.017]; PLAIN = [False]; zch = bones['spine_03'].z
    def j_grow(d, co):
        if d in ARM: return GR[1]
        if d == 'neck_01': return GR[2]
        # `waist`: zwischen Hüfte und Brust zusätzlich auffüllen – die Jacke fällt gerade, statt jede Körperform nachzuzeichnen
        return GR[0] + (0 if PLAIN[0] else S.get('waist', 0)) * float(sm(0.0, 0.3, (co.z - zp) / (zch - zp))) * (1 - float(sm(0.75, 1.15, (co.z - zp) / (zch - zp))))
    jm = [flat_mat('ski_jacket', S['jacket'], 0.78), flat_mat('ski_trim', S.get('trim', [0.12, 0.13, 0.15]), 0.6), flat_mat('ski_band', S.get('band', [0.93, 0.94, 0.95]), 0.7)]
    if S.get('blocks'):                          # Spielfigur: Ärmel und Passe (oberhalb der Brustlinie) als eigene Flächen – das Spiel färbt sie je Outfit
        jm += [flat_mat('ski_sleeve', [0.6, 0.6, 0.6], 0.78), flat_mat('ski_yoke', [0.7, 0.7, 0.7], 0.78), flat_mat('ski_cap', [0.65, 0.65, 0.65], 0.78)]
    zy = zn - S.get('yokeDrop', 0.085)            # Passe: Linie über der Brust
    print('BONES', round(zp, 3), round(bones['spine_03'].z, 3), round(zn, 3), [round(c, 3) for c in bones['upperarm_l']], [round(c, 3) for c in bones['lowerarm_l']])
    zc = bones['spine_03'].z + 0.115
    def j_face(f, dom2):
        k = j_face0(f, dom2)
        if k == 0 and S.get('blocks'):
            c = f.calc_center_median(); arm = any(dom2[v.index] in ARM for v in f.verts)
            if c.z > zy: return 5 if arm else 4
            if arm: return 3
        return k
    def j_face0(f, dom2):
        c = f.calc_center_median(); n = f.normal
        if PLAIN[0]:                                # grobe Varianten (Pullover, Rennanzug): nur Kragen und Bündchen, kein Saumband
            ds = [dom2[v.index] for v in f.verts]
            if all(d == 'neck_01' for d in ds) and c.z > zn + 0.03: return 1
            if all(d in ARM for d in ds) and arm_t(ds[0], c) > (bones['hand_l'] - bones['upperarm_l']).length - 0.045: return 1
            return 0
        if abs(c.x) < 0.0075 and n.y < -0.25 and c.z < zn + 0.02: return 1                      # Reißverschluss vorn
        ds = [dom2[v.index] for v in f.verts]
        if all(d == 'neck_01' for d in ds) and c.z > zn + 0.03: return 1                         # Kragenrand
        if S.get('band') and c.z < hem + 0.03 and not any(d in ARM for d in ds): return 2   # Brustband: ein ganzer Wulst, Ränder liegen in den Nähten
        if all(d in ARM for d in ds):
            t = arm_t(ds[0], c); L = (bones['hand_l'] - bones['upperarm_l']).length
            if t > L - 0.035: return 1                                                           # Ärmelbund
        return 0
    CUT = zy if S.get('blocks') else None
    shell('ski_jacket', is_jacket, j_grow, jm, cuts=1, smooth=S.get('smooth', 16), puff=j_puff, facemat=j_face, snap=(LOW, hem), cutz=CUT)
    # Weitere Oberteile im selben Modell (Spielfigur: glatte Jacke, Pullover, Rennanzug) – das Spiel zeigt je Outfit eines
    for nm, v in S.get('tops', {}).items():
        Q[0] = v.get('quilt', 0); GR[:] = v['grow']; PLAIN[0] = v.get('plain', True); COLLAR[0] = v.get('collar', 0.05); SLV[0] = v.get('sleeve', 0.12); HEMUP[0] = v.get('hemUp', 0)
        tr = VEST_TRIM if v.get('vest') else None
        if v.get('tee'):
            tr = []
            for q in 'lr':
                ax = (bones['lowerarm_' + q] - bones['upperarm_' + q]).normalized(); tr.append((bones['upperarm_' + q] + ax * SLV[0], ax, 0.11))
        shell(nm, is_vest if v.get('vest') else is_tee if v.get('tee') else is_jacket, j_grow, jm, cuts=v.get('cuts', 0), smooth=v.get('smooth', 16), puff=j_puff, facemat=j_face,
              snap=(LOW, hem + HEMUP[0]), cutz=CUT, trim=tr, opened=v.get('open', 0),
              neck=(Vector((0, bones['neck_01'].y, zn - v['neck'])), Vector((0, -0.28, 1)).normalized()) if v.get('neck') is not None else None)
    COLLAR[0] = 0.05
    if S.get('skin'): shell('ski_skin', is_skin, lambda d, co: 0.0008, [flat_mat('ski_skin', [0.8, 0.62, 0.5], 0.6)], cuts=0, smooth=0)
    pm = [flat_mat('ski_pants', S.get('pants', [0.13, 0.14, 0.17]), 0.82)]
    under = lambda co: 1 - S.get('tuck', 0) * float(sm(hem - 0.04, hem + 0.015, co.z))      # unter dem Oberteil liegt die Hose eng an (sonst sticht sie durch dünne Oberteile)
    shell('ski_pants', is_pants, lambda d, co: (0.028 + 0.016 * (1 - float(sm(0.2, 0.5, co.z)))) * under(co), pm, cuts=0, smooth=5)
    if S.get('tights'): shell('ski_tights', is_pants, lambda d, co: S['tights'] * under(co), pm, cuts=0, smooth=3)
    bm_ = [flat_mat('ski_boot', S.get('boot', [0.16, 0.17, 0.19]), 0.5)]
    shell('ski_boot', is_boot, lambda d, co: 0.03, bm_, cuts=0, smooth=3, floor=0.0, hull=True)
    gm = [flat_mat('ski_glove', S.get('glove', [0.1, 0.1, 0.11]), 0.7)]
    shell('ski_glove', is_glove, lambda d, co: 0.0045, gm, cuts=0, smooth=1)
    # Körper unter der Kleidung entfernen (Hals und Kopf bleiben)
    bm = bmesh.new(); bm.from_mesh(base.data); bm.verts.ensure_lookup_table(); dom = dom_of(bm)
    # der Nacken bleibt bis ein Stück unter den Kragenrand stehen – sonst sieht man von schräg oben zwischen Hals und Kragen ins Jackeninnere
    gone = {v.index for v in bm.verts if v.index in covered and not (dom[v.index] == 'neck_01') and not (v.co.z > zn - 0.045 and abs(v.co.x) < 0.09)}
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v.index in gone for v in f.verts)], context='FACES')
    bm.to_mesh(base.data); bm.free()
if CFG.get('ski'): ski_wear(CFG['ski'])

if CFG.get('only') == 'hair':
    # nur das Haar als festes Netz (ohne Skelett) – das Spiel hängt es an den Kopfknochen der Spielfigur
    for o in HAIR_OBS:
        bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers): o.modifiers.remove(md)
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw; o.vertex_groups.clear()
    for o in list(bpy.data.objects):
        if o not in HAIR_OBS: bpy.data.objects.remove(o, do_unlink=True)
for im in bpy.data.images:
    if im.size[0] > CFG.get('tex', 1024): im.scale(CFG.get('tex', 1024), CFG.get('tex', 1024))
os.makedirs(OUTDIR, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_image_format='WEBP', export_image_quality=82,
    export_yup=True, export_animations=False, export_skins=True, export_morph=False)
# Der Export markiert jedes Material als durchsichtig – das ergibt Löcher im Gesicht. Nur Haare, Brauen und Wimpern
# brauchen den Ausschnitt nach der Textur.
b = open(OUT, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); rest = b[20 + n:]
for m in j['materials']:
    cut = any(k in m['name'] for k in ('eyebrow', 'eyelash', 'hair', 'short0', 'long0', 'bob0', 'braid', 'ponytail', 'afro'))
    m['alphaMode'] = 'MASK' if cut else 'OPAQUE'
    if cut: m['alphaCutoff'] = 0.35
    else: m.pop('alphaCutoff', None)
    m['doubleSided'] = True
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(OUT, 'wb').write(b[:8] + struct.pack('<I', 12 + 8 + len(js) + len(rest)) + struct.pack('<I', len(js)) + b'JSON' + js + rest)
print('SIZE', NAME, os.path.getsize(OUT), 'tris', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
