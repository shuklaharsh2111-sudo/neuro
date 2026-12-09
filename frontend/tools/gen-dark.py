#!/usr/bin/env python3
"""Generates src/styles/dark.generated.css from the app's light stylesheets.
Run:  python3 tools/gen-dark.py
Every hard-coded light colour (backgrounds, borders, dark text) gets a dark
counterpart scoped under html[data-theme='dark']. Brand/accent colours are kept."""
import re, colorsys, pathlib

SRC = pathlib.Path('src')
FILES = ['App.css'] + sorted(f'styles/{p.name}' for p in (SRC / 'styles').glob('*.css')
                              if p.name not in ('dark.generated.css', 'theme.css', 'hr-recruit.css'))
OUT = SRC / 'styles' / 'dark.generated.css'
SCOPE = "html[data-theme='dark']"

HEX = re.compile(r'#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b')
RGBA = re.compile(r'rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)')

def parse(tok):
    if tok.startswith('#'):
        h = tok[1:]
        if len(h) == 3: h = ''.join(c * 2 for c in h)
        r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1.0
        return r, g, b, a
    m = RGBA.match(tok)
    return int(m[1]), int(m[2]), int(m[3]), float(m[4]) if m[4] is not None else 1.0

def hls(c):
    r, g, b, _ = c
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    return h, l, s

def out(h, l, s, a):
    r, g, b = (round(x * 255) for x in colorsys.hls_to_rgb(h, max(0, min(1, l)), max(0, min(1, s))))
    return f'rgba({r}, {g}, {b}, {a:g})' if a < 1 else f'#{r:02x}{g:02x}{b:02x}'

def map_bg(c):
    h, l, s = hls(c)
    if l <= 0.8: return None                      # brand / accent colour: keep
    if s < 0.1: h, s = 0.62, 0.22                 # neutral surfaces get a faint blue tint
    return out(h, 0.12 + (1 - l) * 0.55, s * 0.55, c[3])

def map_border(c, tok):
    h, l, s = hls(c)
    if c[3] < 1 and c[:3] == (0, 0, 0): return f'rgba(255, 255, 255, {c[3]:g})'
    if l <= 0.8: return None
    return out(h, 0.2 + (1 - l) * 0.45, s * 0.5, c[3])

def map_text(c):
    h, l, s = hls(c)
    if l >= 0.9: return None                      # white-ish text sits on brand fills: keep
    if s < 0.25:                                  # neutral greys / near-black
        if l > 0.75: return None
        return out(h, 0.93 - 0.5 * l, s, c[3])
    if l < 0.5:                                   # saturated dark accent text
        return out(h, 0.72, min(1, s * 0.9), c[3])
    return None

def swap(value, fn):
    changed = False
    def rep(m):
        nonlocal changed
        new = fn(parse(m[0]), m[0])
        if new: changed = True; return new
        return m[0]
    v = RGBA.sub(rep, value)
    v = HEX.sub(rep, v)
    return v, changed

def has_brand_bg(decls):
    for p, v in decls:
        if p in ('background', 'background-color'):
            for m in list(HEX.finditer(v)) + list(RGBA.finditer(v)):
                c = parse(m[0])
                if c[3] > 0.5 and hls(c)[1] <= 0.8 and hls(c)[2] > 0.2: return True
    return False

def convert(decls):
    out_decls = []
    skip_text = has_brand_bg(decls)
    for p, v in decls:
        if p in ('background', 'background-color'):
            nv, ch = swap(v, lambda c, t: map_bg(c))
        elif p == 'border' or p.startswith('border-') and 'radius' not in p and 'collapse' not in p \
                and 'spacing' not in p or p in ('outline', 'outline-color'):
            nv, ch = swap(v, map_border)
        elif p == 'color' and not skip_text:
            nv, ch = swap(v, lambda c, t: map_text(c))
        else:
            continue
        if ch: out_decls.append((p, nv))
    return out_decls

def split_top(s, sep):
    parts, depth, cur = [], 0, ''
    for ch in s:
        if ch in '([': depth += 1
        elif ch in ')]': depth -= 1
        if ch == sep and depth == 0: parts.append(cur); cur = ''
        else: cur += ch
    if cur.strip(): parts.append(cur)
    return parts

def prefix(sel):
    sel = sel.strip()
    if not sel or sel.startswith(':root') or sel in ('html',): return None
    if sel.startswith('body'): return f'{SCOPE} {sel}'
    return f'{SCOPE} {sel}'

def walk(css, emit, indent=''):
    i, n = 0, len(css)
    while i < n:
        j = css.find('{', i)
        if j == -1: break
        head = css[i:j].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            depth += {'{': 1, '}': -1}.get(css[k], 0); k += 1
        body = css[j + 1:k - 1]
        if head.startswith('@media') or head.startswith('@supports'):
            sub = []
            walk(body, sub.append, indent + '  ')
            if sub: emit(f'{head} {{\n' + '\n'.join(sub) + '\n}')
        elif head.startswith('@'):
            pass                                   # keyframes, font-face...
        else:
            decls = []
            for d in split_top(body, ';'):
                if ':' in d:
                    p, v = d.split(':', 1)
                    decls.append((p.strip().lower(), v.strip()))
            new = convert(decls)
            sels = [prefix(s) for s in split_top(head, ',')]
            sels = [s for s in sels if s]
            if new and sels:
                emit(indent + ',\n'.join(sels) + ' {\n' + ''.join(f'{indent}  {p}: {v};\n' for p, v in new) + indent + '}')
        i = k

chunks = ['/* AUTO-GENERATED by tools/gen-dark.py - do not edit by hand.\n   Dark counterparts of every hard-coded light colour in the app stylesheets. */']
for f in FILES:
    css = re.sub(r'/\*.*?\*/', '', (SRC / f).read_text(encoding='utf-8'), flags=re.S).replace('\r', '')
    block = []
    walk(css, block.append)
    chunks.append(f'\n/* ---- {f} ---- */\n' + '\n'.join(block))
OUT.write_text('\n'.join(chunks) + '\n', encoding='utf-8')
print('wrote', OUT, OUT.stat().st_size, 'bytes')
