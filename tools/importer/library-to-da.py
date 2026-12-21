#!/usr/bin/env python3
"""
Block library for DA: one example doc per block at /docs/library/blocks/<block>, the
/docs/library/blocks sheet, and the site config "library" sheet that points DA's
Library panel at it. Not served: tools/importer/ is in .hlxignore.

Usage: python tools/importer/library-to-da.py [--dry-run]
"""
import importlib.util
import json
import sys
import urllib.request
import uuid
from pathlib import Path

spec = importlib.util.spec_from_file_location('pages', Path(__file__).with_name('pages-to-da.py'))
pages = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pages)
ORG, REPO, UA = pages.ORG, pages.REPO, pages.UA
CONTENT = f'https://content.da.live/{ORG}/{REPO}/docs/library/blocks'
MEDIA = 'https://wknd-fly.adobedemosystem.com/en/destinations/'
IMG = {
    'plane': 'https://wknd-fly.adobedemosystem.com/media_1987e15bd58fccd4ec8035d0b5a754d8048e0c673.jpg',
    'a': MEDIA + 'media_1728ed246492fc54f3520ec2d067fbf09d2c8ac0c.jpg',
    'b': MEDIA + 'media_1e42aa79d2eed98d021e4a023ed40fdad8f7d8636.jpg',
    'c': MEDIA + 'media_1fb8f687bdede4e2e0224caa67cdc829e17f4f690.jpg',
}
FORMS = pages.FORMS


def img(k):
    return f'<img src="{IMG[k]}" alt="">'


def blk(name, *rows):
    cells = ''.join('<div>' + ''.join(f'<div>{c}</div>' for c in r) + '</div>' for r in rows)
    return f'<div class="{name}">{cells}</div>'


def meta(name, description):
    return blk('library-metadata', ['name', name], ['description', description])


def doc(*items):
    """Each item = one block + its library-metadata, in its own section."""
    body = ''.join(f'<div>{i}</div>' for i in items)
    return f'<body><header></header><main>{body}</main><footer></footer></body>'


TEXT = '<h2>Heading</h2><p>Short text for the block.</p>'
BLOCKS = {
    'hero': doc(
        blk('hero left short', [img('plane')], ['<h1>Experience the Journey of a Lifetime</h1>'
                                                '<p>Join us as we take you to destinations beyond your wildest dreams</p>'])
        + meta('Hero (left, short)', 'Text box on the left, 500px tall (home page).'),
        blk('hero right', [img('a')], ['<h1>See the world with WKND Club</h1>'])
        + meta('Hero (right)', 'Text box on the right.'),
    ),
    'cards': doc(
        blk('cards', *[[img(k), f'<h4>Card {k.upper()}</h4><p>Short text for the card.</p>'
                        '<p><a href="/en/destinations">Read more</a></p>'] for k in 'abc'])
        + meta('Cards', 'Image on top, text and link below. One row per card.'),
        blk('cards icons', *[[img(k), f'<h4>Benefit {k.upper()}</h4>'] for k in 'abc'])
        + meta('Cards (icons)', 'Small image (icon) and a title, as on WKND Club.'),
    ),
    'columns': doc(
        blk('columns', [img('a'), img('b'), img('c')])
        + meta('Columns', 'One cell per column (here: three images).'),
        blk('columns offer', [img('b'), img('c'), '<p><strong>From $129</strong></p><h2>Mexico</h2>'
                              '<p>Short offer text.</p><p><strong><a href="/en/destinations/mexico">Book Trip</a></strong></p>'])
        + meta('Columns (offer)', 'Two images and an offer text (price, title, text, bold link = button).'),
    ),
    'structured-teaser': doc(
        blk('structured-teaser', ['<p><a href="/data/promotions/fragment-one">/data/promotions/fragment-one</a></p>'])
        + meta('Structured Teaser', 'Promotion from structured content: link to a /data/promotions/ doc.'),
    ),
    'flight-search': doc(
        blk('flight-search', [''])
        + blk('section-metadata', ['style', 'dark'])
        + meta('Flight Search', 'From/To/date search; results on /en/flights. Use with section style dark.'),
    ),
    'flights': doc(
        blk('flights', ['destination', 'mexico'])
        + meta('Flights', 'Flight cards. Row "destination" = country, city or airport codes; '
                          'omit it on /en/destinations/<x> pages or on the search results page.'),
    ),
    'form': doc(*[
        blk(f'form {v}', [f'<a href="{FORMS}{f}">{FORMS}{f}</a>']) + meta(f'Form ({v})', d)
        for v, f, d in [
            ('join-us', 'join-us', 'WKND Club join form (grey panel).'),
            ('sign-in', 'sign-in', 'Sign-in form (centred card).'),
            ('registration', 'create-account', 'Create-account form (wide).'),
            ('checkout', 'checkout', 'Checkout form (card panels); put Trip Summary before it.'),
        ]]),
    'trip-summary': doc(
        blk('trip-summary', [''])
        + meta('Trip Summary', 'Selected flights and trip total (checkout, confirmation).'),
    ),
    'search': doc(
        blk('search', [''])
        + meta('Search', 'Site search over /query-index.json.'),
    ),
    'accordion': doc(
        blk('accordion', ['Question one', '<p>Answer one.</p>'], ['Question two', '<p>Answer two.</p>'])
        + meta('Accordion', 'One row per item: label | content.'),
    ),
    'table': doc(
        blk('table', ['Fee', 'Price'], ['Checked bag', '$30'], ['Seat selection', '$15'])
        + meta('Table', 'First row is the header; add variant "no-header" to drop it.'),
    ),
    'quote': doc(
        blk('quote', ['<p>The journey of a lifetime starts with a weekend.</p>'], ['<p><em>WKND Fly</em></p>'])
        + meta('Quote', 'Row 1 quotation, row 2 attribution (italic = cite).'),
    ),
    'embed': doc(
        blk('embed', ['<a href="https://www.youtube.com/watch?v=dQw4w9WgXcQ">https://www.youtube.com/watch?v=dQw4w9WgXcQ</a>'])
        + meta('Embed', 'Link to YouTube, Vimeo or Twitter; add an image for a click-to-play placeholder.'),
    ),
    'video': doc(
        blk('video', ['<a href="https://www.youtube.com/watch?v=dQw4w9WgXcQ">https://www.youtube.com/watch?v=dQw4w9WgXcQ</a>'])
        + meta('Video', 'Link to a video (YouTube, Vimeo or an .mp4); variant "autoplay".'),
    ),
}
TITLES = {'structured-teaser': 'Structured Teaser', 'flight-search': 'Flight Search',
          'trip-summary': 'Trip Summary'}


def sheet(rows):
    return json.dumps({':type': 'sheet', 'total': len(rows), 'limit': len(rows), 'offset': 0,
                       'data': rows})


def put(path, body, ctype, tok, field='data'):
    b = uuid.uuid4().hex
    disp = f'form-data; name="{field}"' + ('; filename="x"' if field == 'data' else '')
    data = (f'--{b}\r\nContent-Disposition: {disp}\r\nContent-Type: {ctype}\r\n\r\n{body}\r\n'
            f'--{b}--\r\n').encode('utf-8')
    req = urllib.request.Request(path, data=data, method='PUT' if field == 'data' else 'POST', headers={
        'Authorization': f'Bearer {tok}', 'User-Agent': UA,
        'Content-Type': f'multipart/form-data; boundary={b}'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.status


def main(argv):
    dry = '--dry-run' in argv
    index = [{'name': TITLES.get(k, k.title()), 'path': f'{CONTENT}/{k}'} for k in BLOCKS]
    config = {
        ':names': ['library'], ':version': 3, ':type': 'multi-sheet',
        'library': {'total': 1, 'limit': 1, 'offset': 0, 'data': [
            {'title': 'Blocks', 'path': f'{CONTENT}.json', 'format': '', 'ref': '', 'icon': '',
             'experience': ''}]},
    }
    if dry:
        print(json.dumps(index, indent=1))
        print(json.dumps(config, indent=1))
        return
    tok = pages.token()
    src = f'https://admin.da.live/source/{ORG}/{REPO}'
    for k, html in BLOCKS.items():
        print('put', put(f'{src}/docs/library/blocks/{k}.html', html, 'text/html', tok), k)
        print('preview', *pages.preview(f'/docs/library/blocks/{k}', tok), k)
    print('put', put(f'{src}/docs/library/blocks.json', sheet(index), 'application/json', tok), 'blocks.json')
    print('config', put(f'https://admin.da.live/config/{ORG}/{REPO}/', json.dumps(config),
                        'application/json', tok, field='config'))


if __name__ == '__main__':
    main(sys.argv[1:])
