#!/usr/bin/env python3
"""
One-off import of WKND Fly pages: source EDS (xwalk) .plain.html -> DA HTML -> DA -> preview.
Not served: tools/importer/ is in .hlxignore.

Usage:
  python tools/importer/pages-to-da.py [--dry-run] [--out DIR] [page ...]
  page = source path without extension, e.g. index, en/destinations/france (default: all PAGES)

The DA token is read from ~/.aem/da-token.json (or DA_TOKEN) and is never written anywhere.
--dry-run writes the DA HTML to --out (default ./import-out) instead of uploading.
"""
import json
import os
import re
import sys
import urllib.request
import uuid
from copy import deepcopy
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from lxml import html
from lxml.html import builder as E

ORG, REPO = 'milandevnath-aem', 'wknd-fly-da'
SRC = 'https://wknd-fly.adobedemosystem.com'
UA = 'wknd-fly-importer/1.0'  # default Python-urllib UA is refused (403)
FORMS = 'https://main--aem-forms--harshal759.aem.page/forms/wknd-fly-forms/'

# Not migrated on purpose: en/checkout-revamp (source test page, excluded from DA, D40).
PAGES = [
    'index',
    'en/destinations', 'en/special-offers', 'en/travel-info', 'en/wknd-club',
    *[f'en/destinations/{d}' for d in (
        'mexico', 'france', 'india', 'jamaica', 'japan', 'netherlands', 'poland',
        'united-arab-emirates', 'united-kingdom', 'united-states', 'chicago', 'las-vegas',
        'los-angeles')],
    'en/destinations/europian-destination', 'en/destinations/adrenaline-rush',
    'en/destinations/culinary-passport',
    'en/sign-in', 'en/registration', 'en/checkout', 'en/confirmation', 'en/flights',
    'en/baggage-and-travel-fees', 'en/covid-19-requirements',
    'en/destinations/united-states/us-travel-req', 'en/terms-and-conditions', 'en/search',
]
# The source shows "No flights found" on these articles (its flights block has no destination).
ARTICLES = {'europian-destination', 'adrenaline-rush', 'culinary-passport'}
# Source form blocks -> Form (variant) + published AEM form name (Task 5, D26).
FORM_BLOCKS = {
    'join-us': ('join-us', 'join-us'),
    'sign-in': ('sign-in', 'sign-in'),
    'user-registration': ('registration', 'create-account'),
    'checkout': ('checkout', 'checkout'),
}
SPLITS = {'60,40': 'split-60-40', '40,60': 'split-40-60'}


def fetch(url):
    with urllib.request.urlopen(url, timeout=30) as r:
        return r.read().decode('utf-8')


def map_url(href):
    if not href:
        return href
    if href.startswith(SRC):
        href = href[len(SRC):] or '/'
    m = re.match(r'^/content/wknd-(?:fly|sky)/language-masters/en(/[^?#]*)?(\.html)?$', href)
    if m:
        return re.sub(r'\.html$', '', '/en' + (m.group(1) or ''))
    return href


def block(name, rows):
    """DA block: <div class="name"><div><div>cell</div>...</div>...</div>."""
    el = E.DIV(E.CLASS(name))
    for row in rows:
        r = E.DIV()
        for cell in row:
            c = E.DIV()
            if isinstance(cell, str):
                c.text = cell
            elif cell is not None and cell.tag == 'div' and not cell.get('class'):
                c.text = cell.text  # unwrap cell_content()/wrap() holders
                c.extend(list(cell))
            elif cell is not None:
                c.append(cell)
            r.append(c)
        el.append(r)
    return el


def wrap(*children):
    """Several elements in one cell."""
    d = E.DIV()
    for ch in children:
        if ch is not None:
            d.append(ch)
    return d


def cell_content(cell):
    """A source cell as one element to put in a DA cell (children moved into a div)."""
    d = E.DIV()
    d.text = cell.text
    for ch in list(cell):
        d.append(ch)
    return d


def clean(root, page_url):
    """Pictures -> plain img (absolute src, no query), drop ids, map links."""
    for pic in list(root.iter('picture')):
        img = pic.find('.//img')
        if img is None:
            pic.getparent().remove(pic)
            continue
        src = urljoin(page_url, img.get('src')).split('?')[0]
        new = E.IMG(src=src, alt=img.get('alt') or '')
        pic.getparent().replace(pic, new)
    for el in root.iter():
        if not isinstance(el.tag, str):
            continue
        el.attrib.pop('id', None)
        if el.tag == 'a':
            el.set('href', map_url(el.get('href')))
            el.attrib.pop('title', None)
    return root


def rows_of(b):
    return [r for r in b if isinstance(r.tag, str)]


def cells_of(r):
    return [c for c in r if isinstance(c.tag, str)]


def text(el):
    return (el.text_content() if el is not None else '').strip()


def demote_h1(el):
    """Only the page title is an h1: headings inside blocks become h2."""
    for h in el.iter('h1'):
        h.tag = 'h2'
    return el


def bold_link(body):
    for a in body.iter('a'):
        if a.getparent().tag != 'strong':
            s = E.STRONG()
            a.addprevious(s)
            s.append(a)


def card_rows(b):
    out, flags = [], set()
    for r in rows_of(b):
        c = cells_of(r)
        img = c[0] if c else None
        body = c[1] if len(c) > 1 else None
        has_img = img is not None and img.find('.//img') is not None
        if not has_img and not text(body):
            continue
        f = {text(x) for x in c[2:5]}
        flags |= f
        body = demote_h1(cell_content(body))
        if 'cta-button' in f:
            bold_link(body)
        out.append((cell_content(img) if has_img else None, body))
    return out, flags


def convert_section(sec, page, warn):
    """Returns (elements, styles) for one source section."""
    meta = {}
    for sm in sec.xpath('./div[contains(@class,"section-metadata")]'):
        for r in rows_of(sm):
            c = cells_of(r)
            if len(c) == 2:
                meta[text(c[0])] = text(c[1])
        sec.remove(sm)
    styles = []
    if 'bg-light' in meta.get('style', ''):
        styles.append('light')
    if meta.get('sec-alignment') == 'center':
        styles.append('center')
    if meta.get('sec-item-widths') in SPLITS:
        styles.append(SPLITS[meta['sec-item-widths']])

    kids = [k for k in sec if isinstance(k.tag, str)]

    # Offer row (source: two images + one card, widths 20,20,60) -> Columns (offer).
    if 'fly-img' in meta.get('sec-custom-styles', ''):
        imgs = [k.find('.//img') for k in kids if k.tag == 'p' and k.find('.//img') is not None]
        cards = [k for k in kids if k.get('class') == 'cards']
        rows, _ = card_rows(cards[0])
        body = rows[0][1]
        for h in body.iter('h5'):
            h.tag = 'p'
        return [block('columns offer', [[*imgs, body]])], styles

    out = []
    for k in kids:
        cls = (k.get('class') or '').split()
        name = cls[0] if cls else None
        if name is None:
            out.append(k)
        elif name == 'hero':
            rs = rows_of(k)
            flags = {text(r) for r in rs[2:]}
            v = ['hero']
            v += ['right'] if 'image-background-text-right' in flags else ['left']
            if '500px' in flags:
                v.append('short')
            out.append(block(' '.join(v), [[cell_content(cells_of(rs[0])[0])],
                                           [cell_content(cells_of(rs[1])[0])]]))
        elif name == 'cards':
            rows, flags = card_rows(k)
            if rows and all(img is None for img, _ in rows):
                for _, body in rows:  # text-only "card" -> default content
                    out.extend(list(body))
            elif rows:
                n = 'cards icons' if 'icon-cards' in flags else 'cards'
                out.append(block(n, [[img, body] for img, body in rows]))
        elif name == 'columns':
            out.append(block('columns', [[demote_h1(cell_content(c)) for c in cells_of(r)]
                                         for r in rows_of(k)]))
        elif name == 'content-fragment':
            a = k.find('.//a')
            path = '/data/promotions/' + a.get('href').rstrip('/').split('/')[-1]
            out.append(block('structured-teaser', [[E.P(E.A(path, href=path))]]))
        elif name == 'flight-search':
            out.append(block('flight-search', [['']]))
            styles.append('dark')
        elif name == 'flights':
            if page.split('/')[-1] in ARTICLES:
                warn.append('flights block dropped (article)')
            else:
                out.append(block('flights', [['']]))
        elif name in FORM_BLOCKS:
            variant, form = FORM_BLOCKS[name]
            if name == 'checkout':
                out.append(block('trip-summary', [['']]))
            url = FORMS + form
            out.append(block(f'form {variant}', [[E.A(url, href=url)]]))
        elif name == 'confirmation':
            out.append(block('trip-summary', [['']]))
            warn.append('confirmation -> trip-summary (booking data not wired)')
        elif name == 'search':
            out.append(block('search', [['']]))
        else:
            warn.append(f'unknown block kept as-is: {name}')
            out.append(k)
    return out, styles


def fix_heading_order(sections):
    """No skipped levels (a11y): each heading is at most one level below the one before.
    The source jumps h1 -> h4 (home cards, WKND Club icons)."""
    stack = []  # (source level, new level) of the open headings; siblings keep one level
    for sec in sections:
        for h in sec.iter('h1', 'h2', 'h3', 'h4', 'h5', 'h6'):
            n = int(h.tag[1])
            while stack and stack[-1][0] >= n:
                stack.pop()
            level = stack[-1][1] + 1 if stack else min(n, 2)
            stack.append((n, level))
            h.tag = f'h{level}'


def head_meta(page):
    url = f'{SRC}/' if page == 'index' else f'{SRC}/{page}'
    doc = html.fromstring(fetch(url))
    get = lambda sel: (doc.xpath(sel) or [''])[0].strip()  # noqa: E731
    meta = {
        'title': get('//title/text()'),
        'description': get('//meta[@name="description"]/@content'),
        'image': get('//meta[@property="og:image"]/@content').split('?')[0],
        'theme': 'wknd-fly-theme',
    }
    return {k: v for k, v in meta.items() if v}


def convert(page):
    page_url = f'{SRC}/{page}'
    src = fetch(f'{page_url}.plain.html')
    root = html.fragment_fromstring(f'<div>{src}</div>')
    clean(root, page_url)
    warn, sections = [], []
    for sec in [s for s in root if isinstance(s.tag, str)]:
        els, styles = convert_section(sec, page, warn)
        if not els:
            continue
        d = E.DIV()
        for el in els:
            d.append(el)
        if styles:
            d.append(block('section-metadata', [['style', ', '.join(dict.fromkeys(styles))]]))
        sections.append(d)
    fix_heading_order(sections)
    meta = head_meta(page)
    sections[-1].append(block('metadata', [[k, v] for k, v in meta.items()]))
    body = ''.join(html.tostring(s, encoding='unicode') for s in sections)
    return f'<body><header></header><main>{body}</main><footer></footer></body>', warn


def token():
    if os.environ.get('DA_TOKEN'):
        return os.environ['DA_TOKEN']
    return json.loads((Path.home() / '.aem/da-token.json').read_text())['access_token']


def put(path, body, tok):
    b = uuid.uuid4().hex
    data = (f'--{b}\r\nContent-Disposition: form-data; name="data"; filename="x.html"\r\n'
            f'Content-Type: text/html\r\n\r\n{body}\r\n--{b}--\r\n').encode('utf-8')
    req = urllib.request.Request(
        f'https://admin.da.live/source/{ORG}/{REPO}{path}', data=data, method='PUT',
        headers={'Authorization': f'Bearer {tok}', 'User-Agent': UA,
                 'Content-Type': f'multipart/form-data; boundary={b}'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.status


def preview(path, tok):
    req = urllib.request.Request(
        f'https://admin.hlx.page/preview/{ORG}/{REPO}/main{path}', method='POST',
        headers={'Authorization': f'Bearer {tok}', 'User-Agent': UA})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, ''
    except urllib.error.HTTPError as e:
        return e.code, e.headers.get('x-error', '')


def main(argv):
    dry = '--dry-run' in argv
    out = Path(argv[argv.index('--out') + 1]) if '--out' in argv else Path('import-out')
    pages = [a for i, a in enumerate(argv) if not a.startswith('--')
             and (i == 0 or argv[i - 1] != '--out')] or PAGES
    tok = None if dry else token()
    for page in pages:
        doc, warn = convert(page)
        path = f'/{page}'
        for w in warn:
            print(f'  ! {page}: {w}')
        if dry:
            f = out / f'{page}.html'
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(doc, encoding='utf-8', newline='\n')
            print('wrote', f)
            continue
        print('put', put(f'{path}.html', doc, tok), path)
        print('preview', *preview(path, tok), path)


if __name__ == '__main__':
    main(sys.argv[1:])
