"""Gera en/*.html a partir das páginas em português e põe o seletor PT/EN nas duas versões.
Rode de novo sempre que mudar uma página em português."""
import re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); from traducao_en import T
R = Path(sys.argv[1]); EN = R / 'en'; EN.mkdir(exist_ok=True)
PAGES = "index videos sites embalagens awards games ads art caminito fg governo lealmoreira naturalle nos".split()
SITE = 'https://flaviofurtado.com/'
# Seletor discreto (outline) no canto superior direito, acima do menu; o menu da direita desce um pouco para abrir espaço.
CSS = ('<style id="lang-css">.lang-sw{position:fixed;right:2rem;top:1.5rem;z-index:10001;display:flex;gap:2px;mix-blend-mode:difference;'
       'font:900 10px/1 Inter,system-ui,sans-serif;letter-spacing:.3em}.lang-sw a{color:#fff;text-decoration:none;opacity:.55;padding:8px 7px 8px 10px;'
       'border:1px solid transparent;transition:opacity .2s}.lang-sw a[aria-current]{opacity:1;border-color:rgba(255,255,255,.6)}'
       '.lang-sw a:hover,.lang-sw a:focus-visible{opacity:1}.lang-sw a:focus-visible{outline:1px solid #fff;outline-offset:2px}'
       'header.fixed>nav,nav.fixed.top-0>div:last-child{margin-top:2.25rem}.fixed.top-8.right-12{top:6rem}'
       # Celular: as grades de 12 colunas com espaçamento largo alargavam a página além da tela (menu e seletor cortados à direita).
       # Fundo 3D (início e Ads) um pouco mais escuro, para não atrapalhar a leitura.
       '#canvas-container{opacity:.8}'
       '@media (max-width:767px){html{overflow-x:clip}.grid-cols-12{column-gap:0!important}'
       '.grid-half,.grid-narrow,.grid-offset-left,.grid-offset-right{grid-column:1/-1}}</style>')
TAG = re.compile(r'(?is)(<!--.*?-->|<script\b.*?</script>|<style\b.*?</style>|<[^>]+>)')
ATTR = re.compile(r'(\b(?:alt|aria-label|title|placeholder|content)=)(["\'])(.*?)\2', re.S)
PATH = re.compile(r'(\b(?:src|href|poster)=)(["\'])(.*?)\2', re.S)
def tr(s):
    k = re.sub(r'\s+', ' ', s).strip(); return s.replace(s.strip(), T[k]) if k in T and s.strip() == k else (T[k] if k in T else s)
def caminho(u):
    if not u or re.match(r'(?i)(https?:|mailto:|tel:|data:|#|//|\.\./|javascript:)', u): return u
    base = u.split('#')[0].split('?')[0]
    return u if base.endswith('.html') and base[:-5] in PAGES else '../' + u
def seletor(pg, en):
    pt_url, en_url = (f'../{pg}.html', f'{pg}.html') if en else (f'{pg}.html', f'en/{pg}.html')
    cur = lambda x: ' aria-current="true"' if x else ''
    return (f'<nav class="lang-sw" aria-label="Idioma / Language"><a href="{pt_url}" lang="pt-BR" hreflang="pt-BR"{cur(not en)}>PT</a>'
            f'<a href="{en_url}" lang="en" hreflang="en"{cur(en)}>EN</a></nav>')
def cabeca(s, pg, en):
    s = re.sub(r'\s*<style id="lang-css">.*?</style>|\s*<link rel="alternate" hreflang[^>]*>', '', s, flags=re.S)
    alt = (f'<link rel="alternate" hreflang="pt-BR" href="{SITE}{pg}.html"><link rel="alternate" hreflang="en" href="{SITE}en/{pg}.html">'
           f'<link rel="alternate" hreflang="x-default" href="{SITE}{pg}.html">')
    s = s.replace('</head>', alt + CSS + '</head>', 1)
    s = re.sub(r'\s*<nav class="lang-sw".*?</nav>', '', s, flags=re.S)
    i = s.rindex('</body>'); return s[:i] + seletor(pg, en) + s[i:]
falta = set()
for pg in PAGES:
    f = R / f'{pg}.html'; src = f.read_text(encoding='utf8')
    f.write_text(cabeca(src, pg, False), encoding='utf8')            # versão PT ganha o seletor
    out = []
    for part in TAG.split(cabeca(src, pg, True)):
        if not part: continue
        if part.startswith('<'):
            if re.match(r'(?is)<script', part):
                part = part.replace("'Ativar som'", "'Sound on'").replace("'Desativar som'", "'Sound off'")
            elif not re.match(r'(?is)<(style|!--)', part):
                part = ATTR.sub(lambda m: m[1] + m[2] + (T.get(m[3].strip(), m[3]).replace(m[2], '&quot;' if m[2] == '"' else '&#39;')) + m[2], part)
                part = PATH.sub(lambda m: m[1] + m[2] + caminho(m[3]) + m[2], part)
        else:
            k = re.sub(r'\s+', ' ', part).strip()
            if k in T: part = part.replace(part.strip(), T[k]) if part.strip() == k else re.sub(r'\S.*\S|\S', T[k], part, count=1, flags=re.S)
            elif re.search(r'[ãçéêóôáíú]', k): falta.add(k)
        out.append(part)
    s = ''.join(out)
    s = re.sub(r'<html([^>]*)\blang="[^"]*"', r'<html\1lang="en"', s, count=1)
    (EN / f'{pg}.html').write_text(s, encoding='utf8')
print('sem tradução:', sorted(falta))

# favicon, ícones e cartões de compartilhamento em todas as páginas (PT e EN)
import identidade
identidade.aplicar(R)
