"""
Baut eine Figur für die Kamerafahrten als GLB (Haut-, Haar- und Kleidungstexturen, Skelett).

Grundlage: Blender als Python-Modul (pip install bpy) mit der Erweiterung MPFB (MakeHuman Plugin For Blender) und dem
Paket „makehuman_system_assets" (CC0). Figuren, die damit entstehen, sind frei verwendbar (CC0).

Aufruf (in webgl-3d/, mit dem Python, in dem bpy installiert ist):
    python tools/make-figures.py -- <Ordner des entpackten Asset-Pakets> public/figures/<name>.glb "$(python3 -c "import json;print(json.dumps(json.load(open('tools/figures.json'))['<name>']))")"
Die Einstellungen je Figur stehen in tools/figures.json (Körper `macro`, Haut, Haare, Kleidung, Umfärben `recolor`, Bart `stubble`).
"""
import bpy, sys, os, json, importlib
A = sys.argv[sys.argv.index('--') + 1:]
PACK, OUT, CFG = A[0], A[1], json.loads(A[2])
import addon_utils
print('prefs', [a.module for a in bpy.context.preferences.addons if 'mpfb' in a.module])
if not any('mpfb' in a.module for a in bpy.context.preferences.addons): addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
sv = lambda n: importlib.import_module('bl_ext.user_default.mpfb.services.' + n)
HumanService = sv('humanservice').HumanService
TargetService = sv('targetservice').TargetService
macro = TargetService.get_default_macro_info_dict()
print('macro', macro)
for k, v in CFG.get('macro', {}).items():
    if isinstance(v, dict): macro[k].update(v)
    else: macro[k] = v
base = HumanService.create_human(scale=0.1, macro_detail_dict=macro)
TargetService.bake_targets(base)
rig = HumanService.add_builtin_rig(base, CFG.get('rig', 'game_engine'))
p = lambda *a: os.path.join(PACK, *a)
HumanService.set_character_skin(p('skins', CFG['skin'], CFG['skin'] + '.mhmat'), base, skin_type='GAMEENGINE')
def add(kind, name, typ):
    o = HumanService.add_mhclo_asset(p(kind, name, name + '.mhclo'), base, asset_type=typ, subdiv_levels=0, material_type='GAMEENGINE')
    print('added', kind, name, o)
    return o
add('eyes', 'low-poly', 'Eyes'); add('eyebrows', CFG.get('brows', 'eyebrow001'), 'Eyebrows'); add('eyelashes', 'eyelashes01', 'Eyelashes')
add('teeth', 'teeth_base', 'Teeth')
if CFG.get('hair'): add('hair', CFG['hair'], 'Hair')
for c in CFG.get('clothes', []): add('clothes', c, 'Clothes')
import numpy as np
def recolor(im, rules):
    # Regeln der Reihe nach, die erste passende gewinnt; Masken aus dem ORIGINAL. box = [x0, y0, x1, y1], y von oben.
    w, h = im.size; px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4); rgb = px[:, :, :3].copy()
    mx = rgb.max(2); mn = rgb.min(2); sat = (mx - mn) / np.maximum(mx, 1e-4); lum = rgb @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    xs = (np.arange(w) + 0.5) / w; ys = 1 - (np.arange(h) + 0.5) / h; X, Y = np.meshgrid(xs, ys)
    done = mx <= 0.03
    out = px[:, :, :3]
    for rule in rules:
        kind, col, gain = rule[:3]
        if kind == 'grey': m = sat < 0.25
        elif kind == 'blue': m = (b > r * 1.12) & (b > g * 1.02)
        elif kind == 'red': m = (r > g * 1.25) & (r > b * 1.1)
        elif kind == 'nearred':
            m = (r > g * 1.25) & (r > b * 1.1) & (mx > 0.03); k = max(2, w // 90)
            for ax in (0, 1):
                acc = m.copy()
                for d in range(1, k + 1): acc |= np.roll(m, d, ax) | np.roll(m, -d, ax)
                m = acc
        else: m = np.ones_like(done)
        if len(rule) > 3: x0, y0, x1, y1 = rule[3]; m = m & (X >= x0) & (X <= x1) & (Y >= y0) & (Y <= y1)
        m = m & ~done; done |= m
        out[m] = np.clip(lum[m, None] * gain * np.array(col, dtype=np.float32)[None, :], 0, 1)
    im.pixels.foreach_set(px.ravel()); im.update(); print('recolored', im.name)
def stubble(im, k):
    w, h = im.size; px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4); rgb = px[:, :, :3]
    xs = (np.arange(w) + 0.5) / w; ys = 1 - (np.arange(h) + 0.5) / h; X, Y = np.meshgrid(xs, ys)
    sm = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1)
    m = sm(0.882, 0.9, X) * (1 - sm(0.985, 1.0, X)) * (1 - sm(0.085, 0.15, np.abs(Y - 0.5)))
    lips = (rgb[:, :, 0] > rgb[:, :, 1] * 1.38) & (X > 0.895) & (X < 0.935)
    m[lips] = 0
    rng = np.random.default_rng(7); n = 0.75 + 0.5 * rng.random((h, w), dtype=np.float32)
    f = 1 - k * m * n
    rgb *= f[:, :, None] * np.array([1.0, 1.0, 1.04], dtype=np.float32)[None, None, :] ** (m[:, :, None])
    im.pixels.foreach_set(np.clip(px, 0, 1).ravel()); im.update(); print('stubble', im.name)
if CFG.get('stubble'):
    for im in bpy.data.images:
        if 'skinned' in im.name or 'skin' in im.name and 'diffuse' in im.name: stubble(im, CFG['stubble'])
for name, rules in CFG.get('recolor', {}).items():
    for im in bpy.data.images:
        if im.name.startswith(name): recolor(im, rules)
for im in bpy.data.images:
    if im.size[0] > CFG.get('tex', 1024): im.scale(CFG.get('tex', 1024), CFG.get('tex', 1024))
for o in bpy.data.objects: print('OBJ', o.type, o.name, [m.type for m in o.modifiers] if o.type == 'MESH' else '', len(o.data.vertices) if o.type == 'MESH' else '')
if rig: print('BONES', [b.name for b in rig.data.bones])
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_image_format='WEBP', export_image_quality=82,
    export_yup=True, export_animations=False, export_skins=True, export_morph=False)
import struct
b = open(OUT, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); rest = b[20 + n:]
for m in j['materials']:
    cut = any(k in m['name'] for k in ('eyebrow', 'eyelash', 'hair', 'short0', 'long0', 'bob0', 'braid', 'ponytail', 'afro'))
    m['alphaMode'] = 'MASK' if cut else 'OPAQUE'
    if cut: m['alphaCutoff'] = 0.35
    else: m.pop('alphaCutoff', None)
    m['doubleSided'] = True
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(OUT, 'wb').write(b[:8] + struct.pack('<I', 12 + 8 + len(js) + len(rest)) + struct.pack('<I', len(js)) + b'JSON' + js + rest)
print('SIZE', os.path.getsize(OUT))
