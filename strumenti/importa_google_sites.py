#!/usr/bin/env python3
"""Importa le pagine Google Sites di overnext (HTML scaricato in ../originale) in Markdown per Eleventy.
Non inventa testo: copia testi, immagini, link ed embed esistenti. Uso: python3 strumenti/importa_google_sites.py"""
import re, html, json, os, io, subprocess, hashlib, urllib.parse, urllib.request
from bs4 import BeautifulSoup, NavigableString, Tag
from PIL import Image

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIG = os.path.join(BASE, '..', 'originale')
SRC = os.path.join(BASE, 'src')
PFX = '/view/manuele-cesarini-overnext/'
PAGES = ['home','sigillo-meteo-pg','museo-civico-di-scheggia-e-pascelupo','24124-40-apple-macintosh','speedtest',
         'astrophoton','applespace','iphonegraphy','grotta-di-monte-cucco-a-360','amici-help-desk','chi-sono']
report = {}

def unwrap(u):
    if not u: return u
    if u.startswith('https://www.google.com/url?'):
        u = urllib.parse.parse_qs(urllib.parse.urlparse(u).query).get('q', [u])[0]
    if u.startswith(PFX) or u.startswith('https://sites.google.com' + PFX):
        slug = u.split(PFX, 1)[1].strip('/')
        return '/' if slug in ('', 'home') else f'/{slug}/'
    if re.match(r'https?://(it-it\.|www\.)?facebook\.com/Overnext/?$', u): return 'https://www.facebook.com/overnext'
    return u

def esc(t):
    t = t.replace('\\', '\\\\')
    for c in '*_[]`<>':
        t = t.replace(c, '\\' + c)
    return t

def inline(node):
    out = []
    for ch in node.children:
        if isinstance(ch, NavigableString):
            out.append(esc(str(ch)))
            continue
        if not isinstance(ch, Tag): continue
        if ch.get('aria-hidden') == 'true' or 'CjVfdc' in (ch.get('class') or []) and not ch.get_text(strip=True): continue
        if ch.name == 'br': out.append('  \n'); continue
        inner = inline(ch)
        st = (ch.get('style') or '').replace(' ', '')
        if ch.name == 'a':
            href = unwrap(ch.get('href'))
            if not href or href.startswith('#'): out.append(inner); continue
            if inner.strip(): out.append(f'[{inner.strip()}]({href})')
            continue
        bold = ch.name in ('b','strong') or re.search(r'font-weight:(700|800|900|bold)', st)
        ital = ch.name in ('i','em') or 'font-style:italic' in st
        if inner.strip() and (bold or ital):
            lead = inner[:len(inner)-len(inner.lstrip())]; trail = inner[len(inner.rstrip()):]
            core = inner.strip()
            if bold: core = f'**{core}**'
            if ital: core = f'*{core}*'
            out.append(lead + core + trail)
        else:
            out.append(inner)
    s = ''.join(out)
    s = re.sub(r'\*\*\*\*', '', s)
    return s

def text_tile(t):
    lines = []
    for el in t.find_all(['p','h1','h2','h3','h4','h5','h6','li'], recursive=True):
        if el.find_parent(['li']) and el.name != 'li': continue
        # testo del titolo: Google mette il testo dentro span dopo il widget "copia link"
        for w in el.select('div.CjVfdc div.PPhIP'): w.decompose()
        txt = inline(el).strip()
        if not txt: continue
        if el.name == 'h1': lines.append('## ' + txt)
        elif el.name == 'h2': lines.append('### ' + txt)
        elif el.name in ('h3','h4','h5','h6'): lines.append('#### ' + txt)
        elif el.name == 'li':
            lines.append(('1. ' if el.find_parent('ol') else '- ') + txt); continue
        else: lines.append(txt)
    return '\n\n'.join(lines)

def get_img(url, slug, n):
    url = html.unescape(url).strip('\'"')
    os.makedirs(os.path.join(SRC, 'img', slug), exist_ok=True)
    data = subprocess.run(['curl','-sfL','--max-time','60','-A','Mozilla/5.0',url],capture_output=True,check=True).stdout
    im = Image.open(io.BytesIO(data))
    alpha = im.mode in ('RGBA','LA','P') and (im.mode != 'P' or 'transparency' in im.info)
    if alpha:
        a = im.convert('RGBA').getchannel('A').getextrema()
        alpha = a[0] < 250  # trasparenza usata davvero
    if max(im.size) > 1600: im.thumbnail((1600,1600))
    name = f'{n:02d}'
    if alpha:
        p = os.path.join(SRC,'img',slug,name+'.png'); im.save(p, optimize=True)
    else:
        p = os.path.join(SRC,'img',slug,name+'.jpg'); im.convert('RGB').save(p, quality=82, optimize=True, progressive=True)
    return '/' + os.path.relpath(p, SRC).replace(os.sep,'/'), im.size

def yt_thumb(vid):
    os.makedirs(os.path.join(SRC,'img','youtube'), exist_ok=True)
    p = os.path.join(SRC,'img','youtube',vid+'.jpg')
    if not os.path.exists(p):
        for q in ('maxresdefault','hqdefault'):
            try:
                d = subprocess.run(['curl','-sfL','--max-time','30',f'https://i.ytimg.com/vi/{vid}/{q}.jpg'],capture_output=True,check=True).stdout
                open(p,'wb').write(d); break
            except Exception: pass
    return f'/img/youtube/{vid}.jpg'

def code_embed(code, slug, ctx):
    t = re.search(r'<title>(.*?)</title>', code, re.S)
    m = re.search(r'theta360\.com/s/(\w+)', code)
    if m:
        ctx['theta'] += 1
        return f'{{% foto360 "{m.group(1)}", {ctx["theta"]} %}}'
    if 'meteoproject.it' in code:
        u = re.search(r'src=["\']([^"\']+)', code).group(1).replace('http://', 'https://')
        return f'{{% esterno "{u}", "Stazione meteo di Sigillo (PG) – meteoproject.it", 900 %}}'
    if 'openspeedtest' in code:
        return '{% esterno "https://openspeedtest.com/speedtest", "Speed test – OpenSpeedtest.com", 560 %}'
    if t:
        name = re.sub(r'[^a-z0-9]+','-', t.group(1).lower()).strip('-')
        os.makedirs(os.path.join(SRC,'giochi'), exist_ok=True)
        open(os.path.join(SRC,'giochi',name+'.html'),'w',encoding='utf-8').write(code)
        return f'{{% gioco "{name}", "{t.group(1)}" %}}'
    report.setdefault(slug,[]).append('embed sconosciuto: '+code[:80])
    return ''

def tile(t, slug, ctx):
    parts = []
    for img in t.find_all('img'):
        src = img.get('src') or ''
        if 'googleusercontent' not in src and 'sitesv-images' not in src: continue
        if img.find_parent(class_='RNpQXe'): continue
        ctx['img'] += 1
        path, size = get_img(src, slug, ctx['img'])
        alt = img.get('alt') or img.get('aria-label') or ''
        md = f'![{esc(alt)}]({path})'
        a = img.find_parent('a')
        if a and a.get('href') and not a['href'].startswith('#'): md = f'[{md}]({unwrap(a["href"])})'
        parts.append(md)
    for a in t.select('a.RNpQXe'):
        href = unwrap(a.get('href'));
        lab = 'Instagram' if 'instagram' in href else 'Facebook'
        parts.append(f'[{lab} – {href.split("/")[3] or href}]({href})')
    for a in t.select('a.FKF6mc'):
        txt = a.get_text(' ', strip=True); href = unwrap(a.get('href'))
        if txt and href and not href.startswith('#'):
            parts.append(f'<a class="btn" href="{html.escape(href)}">{html.escape(txt)}</a>')
    for d in t.find_all(attrs={'data-code': True}):
        parts.append(code_embed(html.unescape(d['data-code']), slug, ctx))
    for d in t.find_all(attrs={'data-url': True}):
        u = d['data-url']
        if 'atari-embeds' in u or u.startswith('/view'): continue
        parts.append(f'{{% esterno "{u}", "{u.split("//")[1].strip("/")}", 600 %}}')
    for f in t.find_all('iframe'):
        src = f.get('src') or ''
        m = re.search(r'youtube\.com/embed/([\w-]+)', src)
        if m:
            title = (f.get('aria-label') or '').replace('YouTube Video, ','')
            yt_thumb(m.group(1))
            parts.append(f'{{% youtube "{m.group(1)}", "{title.replace(chr(34), "")}" %}}')
    tx = t.select_one('div.tyJCtd')
    if t.select('a.FKF6mc') and any(a.get_text(strip=True) for a in t.select('a.FKF6mc')): tx = None
    if tx and not t.find('img') and not t.find(attrs={'data-code':True}) and not t.find('iframe'):
        s = text_tile(tx)
        if s: parts.append(s)
    return '\n\n'.join(p for p in parts if p)

def leaf_tiles(col):
    return [t for t in col.select('div.jXK9ad') if not t.select('div.jXK9ad') and t.find_parent('div', class_='JNdkSc') is col]

def render_row(row, slug, ctx):
    cols = [c for c in row.select('div.JNdkSc') if c.find_parent('div', class_='LS81yb') is row]
    rendered = []
    for c in cols:
        inner_rows = [r for r in c.select('div.LS81yb') if r.find_parent('div', class_='JNdkSc') is c]
        if inner_rows:
            body = '\n\n'.join(filter(None, (render_row(r, slug, ctx) for r in inner_rows)))
        else:
            body = '\n\n'.join(filter(None, (tile(t, slug, ctx) for t in leaf_tiles(c))))
        if body.strip(): rendered.append(body)
    if not rendered: return ''
    if len(rendered) == 1: return rendered[0]
    out = [f'<div class="riga n{len(rendered)}">', '']
    for r in rendered:
        out += ['<div class="col">', '', r, '', '</div>', '']
    out.append('</div>')
    return '\n'.join(out)

def convert(slug):
    # gli URL delle immagini di Google Sites scadono in pochi minuti: si riscarica la pagina subito prima
    dest = os.path.join(ORIG, slug + '.html')
    subprocess.run(['curl','-sfL','-A','Mozilla/5.0','-o',dest,f'https://sites.google.com{PFX}{slug}'],check=True)
    raw = open(dest, encoding='utf-8').read()
    s = BeautifulSoup(raw, 'lxml')
    title = s.title.string.replace('OVERNEXT - ', '').strip() if s.title else slug
    desc = (s.find('meta', attrs={'property':'og:description'}) or {}).get('content', '').strip()
    ctx = {'img': 0, 'theta': 0}
    secs = s.find_all('section')
    hero = None; hero_lines = []; body = []
    for i, sec in enumerate(secs):
        txt = sec.get_text(' ', strip=True)
        if "l'arte è l'azione che stupisce" in txt and 'manuele@overnext.biz' in txt: continue
        bg = sec.find(style=re.compile('background-image'))
        if i == 0 and bg:
            u = re.search(r'url\(([^)]+)\)', bg['style']).group(1)
            ctx['img'] += 1
            hero, _ = get_img(u, slug, ctx['img'])
            hero_lines = [inline(p).strip() for p in sec.find_all(['h1','h2','h3','p']) if inline(p).strip()]
            continue
        rows = [r for r in sec.select('div.LS81yb') if not r.find_parent('div', class_='JNdkSc')]
        parts = [render_row(r, slug, ctx) for r in rows]
        parts = [p for p in parts if p.strip()]
        if parts: body.append('\n\n'.join(parts))
    fm = {'title': title, 'descrizione': desc.replace('\n',' ').strip(), 'hero': hero,
          'hero_testo': hero_lines, 'origine': f'https://sites.google.com{PFX}{slug}', 'layout': 'pagina.njk',
          'permalink': f'/{slug}/'}
    # correzioni confermate da Manuele (29/11/2026)
    fm['hero_testo'] = [h.replace('ELECTROSYSEM','ELECTROSYSTEM').replace('http://www.esygsa.com','https://www.esygsa.com') for h in fm['hero_testo']]
    FIX = [('ELECTROSYSEM','ELECTROSYSTEM'),('http://www.esygsa.com','https://www.esygsa.com'),('#iPhonegrapy]','#iPhonegraphy]'),('attrezzi persenti','attrezzi presenti'),('la Richo Theta','la Ricoh Theta')]
    for a_, b_ in FIX: body = [x.replace(a_, b_) for x in body]
    body = [b.replace('ELECTROSYSEM','ELECTROSYSTEM').replace('http://www.esygsa.com','https://www.esygsa.com') for b in body]
    md = '---\n' + json.dumps(fm, ensure_ascii=False, indent=1) + '\n---\n\n' + '\n\n<hr class="sez">\n\n'.join(body) + '\n'
    return md, ctx

if __name__ == '__main__':
    summary = {}
    os.makedirs(os.path.join(SRC, 'pagine'), exist_ok=True)
    os.makedirs(os.path.join(BASE, 'archivio'), exist_ok=True)
    for slug in PAGES:
        md, ctx = convert(slug)
        dest = os.path.join(BASE, 'archivio', 'home-originale.md') if slug == 'home' else os.path.join(SRC, 'pagine', slug + '.md')
        open(dest, 'w', encoding='utf-8').write(md)
        summary[slug] = ctx
        print(slug, ctx)
    print('avvisi', report)
