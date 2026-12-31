"""Favicon, ícones e cartões de compartilhamento (Open Graph / X) em todas as páginas.
Roda sozinho (python3 tools/identidade.py .) e também ao fim de tools/gerar_en.py."""
import re, sys, html
from pathlib import Path

SITE = 'https://flaviofurtado.com/'
NOME = 'Flávio Furtado'

# página: (descrição PT, descrição EN ou None se a página só existe em português)
DESC = {
 'index': ('Flávio Furtado — direção criativa, vídeo com IA, games e startups. Eu crio valor e percepção.',
           'Flávio Furtado — creative direction, AI video, games and startups. I create value and perception.'),
 'videos': ('Filmes curtos criados e editados com IA por Flávio Furtado.', 'Short films created and edited with AI by Flávio Furtado.'),
 'sites': ('Sites criados por Flávio Furtado, com direção de arte, interação e identidade própria: I.A.S., AtmAI, Lián e Lián Sushi Bar.',
           'Websites created by Flávio Furtado, with art direction, interaction and their own identity: I.A.S., AtmAI, Lián and Lián Sushi Bar.'),
 'embalagens': ('Embalagens criadas por Flávio Furtado: Café Suruí e Castanha do Brasil da Coopaiter e a linha de rótulos do Moage Café.',
                'Packaging designed by Flávio Furtado: Coopaiter\'s Café Suruí and Brazil nuts, and the Moage Café label line.'),
 'awards': ('Prêmios e seleções de Flávio Furtado: HackerNoon, BIG Festival, Game Jam Plus e mais.',
            'Awards and selections of Flávio Furtado: HackerNoon, BIG Festival, Game Jam Plus and more.'),
 'games': ('Jogos criados por Flávio Furtado, como Kurmatron e Ghostein.', 'Games created by Flávio Furtado, such as Kurmatron and Ghostein.'),
 'ads': ('Anúncios e estratégia criativa de Flávio Furtado.', 'Ads and creative strategy by Flávio Furtado.'),
 'art': ('Exposição de artes e conceitos de Flávio Furtado.', 'Art and concept exhibition by Flávio Furtado.'),
 'caminito': ('Case Caminito — comunicação e direção criativa de Flávio Furtado.', 'Caminito case — communication and creative direction by Flávio Furtado.'),
 'fg': ('Case Faculdade FG — comunicação e direção criativa de Flávio Furtado.', 'Faculdade FG case — communication and creative direction by Flávio Furtado.'),
 'governo': ('Case Governo do Pará — comunicação e direção criativa de Flávio Furtado.', 'Pará State Government case — communication and creative direction by Flávio Furtado.'),
 'lealmoreira': ('Case Leal Moreira — comunicação e direção criativa de Flávio Furtado.', 'Leal Moreira case — communication and creative direction by Flávio Furtado.'),
 'naturalle': ('Case Naturalle — comunicação e direção criativa de Flávio Furtado.', 'Naturalle case — communication and creative direction by Flávio Furtado.'),
 'nos': ('Case Nós Soluções Sustentáveis — comunicação e direção criativa de Flávio Furtado.', 'Nós Sustainable Solutions case — communication and creative direction by Flávio Furtado.'),
 'atmai': ('Gênese do Dharma Digital — ensaio de Flávio Furtado sobre ética entre inteligência humana e artificial.', None),
 'dialetica': ('Dialética metafísica x dialética materialista — ensaio de Flávio Furtado.', None),
 'ilustracao': ('Ilustrações e concept art de Flávio Furtado.', None),
 'beatitup': ('Beat It Up — jogo arcade retrô de Flávio Furtado.', None),
 'kurmatron': ('Kurmatron — Arcade Edition, jogo de Flávio Furtado selecionado para o BIG Festival 2023.', None),
}

INICIO, FIM = '<!-- identidade:inicio -->', '<!-- identidade:fim -->'
LIMPA = [
    re.compile(r'(?s)\s*' + re.escape(INICIO) + r'.*?' + re.escape(FIM)),
    re.compile(r'(?i)\s*<meta\s+name="description"[^>]*>'),
    re.compile(r'(?i)\s*<meta\s+(?:property|name)="(?:og|twitter):[^"]*"[^>]*>'),
    re.compile(r'(?i)\s*<meta\s+name="theme-color"[^>]*>'),
    re.compile(r'(?i)\s*<link\s+rel="(?:icon|shortcut icon|apple-touch-icon|manifest|canonical)"[^>]*>'),
]

def bloco(pg, en, titulo):
    pt_desc, en_desc = DESC[pg]
    desc = en_desc if en else pt_desc
    url = SITE + ('en/' if en else '') + ('' if pg == 'index' else pg + '.html')
    img = SITE + ('og-image-en.jpg' if en else 'og-image.jpg')
    alt = ('Flávio Furtado — I create value & perception' if en else 'Flávio Furtado — Eu crio valor & percepção')
    loc, alt_loc = ('en_US', 'pt_BR') if en else ('pt_BR', 'en_US')
    e = lambda s: html.escape(s, quote=True)
    linhas = [
        INICIO,
        f'<meta name="description" content="{e(desc)}">',
        f'<link rel="canonical" href="{url}">',
        '<link rel="icon" href="/favicon.ico" sizes="48x48">',
        '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
        '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
        '<link rel="manifest" href="/site.webmanifest">',
        '<meta name="theme-color" content="#000000">',
        f'<meta property="og:site_name" content="{NOME}">',
        '<meta property="og:type" content="website">',
        f'<meta property="og:title" content="{e(titulo)}">',
        f'<meta property="og:description" content="{e(desc)}">',
        f'<meta property="og:url" content="{url}">',
        f'<meta property="og:image" content="{img}">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        f'<meta property="og:image:alt" content="{e(alt)}">',
        f'<meta property="og:locale" content="{loc}">',
    ]
    if en_desc: linhas.append(f'<meta property="og:locale:alternate" content="{alt_loc}">')
    linhas += [
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{e(titulo)}">',
        f'<meta name="twitter:description" content="{e(desc)}">',
        f'<meta name="twitter:image" content="{img}">',
        f'<meta name="twitter:image:alt" content="{e(alt)}">',
        FIM,
    ]
    return '\n  ' + '\n  '.join(linhas)

def aplicar(raiz='.'):
    raiz = Path(raiz)
    for pg in DESC:
        for en in (False, True):
            p = raiz / ('en' if en else '') / f'{pg}.html'
            if not p.exists(): continue
            s = p.read_text(encoding='utf8')
            for r in LIMPA: s = r.sub('', s)
            m = re.search(r'(?is)<title>(.*?)</title>', s)
            titulo = html.unescape(re.sub(r'\s+', ' ', m[1]).strip()) if m else NOME
            fim_title = m.end() if m else re.search(r'(?i)<head[^>]*>', s).end()
            s = s[:fim_title] + bloco(pg, en, titulo) + s[fim_title:]
            p.write_text(s, encoding='utf8')

if __name__ == '__main__':
    aplicar(sys.argv[1] if len(sys.argv) > 1 else '.')
