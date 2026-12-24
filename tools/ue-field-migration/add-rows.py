"""Give a key/value block every row of its UE model, in model order (missing rows get the default).

Usage: python add-rows.py <block> <in.html> <out.html> key=default [key=default ...] [--insert] [--skip=N]
--skip=N: the first N rows have no key (form: the link row) and are left alone.
--label: rows with one cell get the model key as their first cell (hero: picture, text rows).
--url-text: in those rows, a link becomes its URL as plain text (UE drops link text on save).
Cells holding bare text get a <p>, so UE's `>p` selectors find the value.
--insert: if the page has no such block, add one (all defaults) before the page's metadata block.
Only inserts text; existing rows keep their values. Rows must already be in model order.
"""
import re
import sys

TAG = re.compile(r'<div\b[^>]*>|</div>')


def end_of_div(s, i):
    depth = 0
    for m in TAG.finditer(s, i):
        depth += 1 if m.group().startswith('<div') else -1
        if depth == 0:
            return m.end()
    raise ValueError(f'unclosed div at {i}')


def children(s, start, end):
    i = s.index('>', start) + 1
    out = []
    while (j := s.find('<div', i, end)) >= 0:
        out.append((j, end_of_div(s, j)))
        i = out[-1][1]
    return out


def key_of(s, row):
    cell = children(s, *row)[0]
    return re.sub(r'<[^>]+>', '', s[cell[0]:cell[1]]).strip().lower()


def row(k, v):
    return f'<div><div><p>{k}</p></div><div><p>{v}</p></div></div>'


def wrap_bare(s, start, end):
    """<div>text</div> -> <div><p>text</p></div> for each cell of each row in [start, end)."""
    part = re.sub(r'<div>([^<>]+)</div>', r'<div><p>\1</p></div>', s[start:end])
    return s[:start] + part + s[end:]


def add_rows(s, block, rows, insert=False, skip=0, url_text=False, label=False):
    starts = [m.start() for m in re.finditer(rf'<div class="{block}[ "]', s)]
    if not starts and insert:
        at = s.index('<div class="metadata"')
        return s[:at] + f'<div class="{block}">' + ''.join(row(k, v) for k, v in rows) + '</div>' + s[at:], 1
    keys = [k for k, _ in rows]
    for start in reversed(starts):
        if url_text and skip:
            lead_end = children(s, start, end_of_div(s, start))[skip - 1][1]
            lead = re.sub(r'<a href="(https?://[^"]+)"[^>]*>[^<]*</a>', r'<p>\1</p>', s[start:lead_end])
            s = s[:start] + lead + s[lead_end:]
        if label:
            for i, r in reversed(list(enumerate(children(s, start, end_of_div(s, start))[skip:]))):
                if len(children(s, *r)) == 1:
                    at = s.index('>', r[0]) + 1
                    s = s[:at] + f'<div><p>{keys[i]}</p></div>' + s[at:]
        first = children(s, start, end_of_div(s, start))[skip:]
        if first:
            s = wrap_bare(s, first[0][0], end_of_div(s, start))
        present = [key_of(s, r) for r in children(s, start, end_of_div(s, start))[skip:]]
        if present == ['']:  # empty placeholder block: replace its one empty row
            row_start, row_end = children(s, start, end_of_div(s, start))[0]
            s = s[:row_start] + ''.join(row(k, v) for k, v in rows) + s[row_end:]
            continue
        assert present == keys[:len(present)], f'rows out of model order: {present}'
        at = end_of_div(s, start) - len('</div>')
        s = s[:at] + ''.join(row(k, v) for k, v in rows[len(present):]) + s[at:]
    return s, len(starts)


if __name__ == '__main__':
    skip = int(next((a.split('=')[1] for a in sys.argv if a.startswith('--skip=')), 0))
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    name, src_path, out_path = args[:3]
    pairs = [tuple(a.split('=', 1)) for a in args[3:]]
    src = open(src_path, encoding='utf-8').read()
    url_text = '--url-text' in sys.argv
    label = '--label' in sys.argv
    out, n = add_rows(src, name, pairs, '--insert' in sys.argv, skip, url_text, label)
    assert add_rows(out, name, pairs, skip=skip, url_text=url_text, label=label)[0] == out, 'not idempotent'
    open(out_path, 'w', encoding='utf-8', newline='').write(out)
    print(f'{n} {name} block(s)')
