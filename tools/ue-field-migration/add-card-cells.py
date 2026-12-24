"""Add the four layout-C cells (all NA) to every 2-cell card of a DA page.

Usage: python add-card-cells.py <in.html> <out.html>
Only inserts text; the rest of the file stays byte for byte (checked before writing).
Get and put the page with the DA source API (admin.da.live/source/<org>/<repo><path>.html).
"""
import re
import sys

NA = '<div><p>NA</p></div>' * 4
TAG = re.compile(r'<div\b[^>]*>|</div>')


def end_of_div(s, i):
    """Index just after the </div> matching the <div at i."""
    depth = 0
    for m in TAG.finditer(s, i):
        depth += 1 if m.group().startswith('<div') else -1
        if depth == 0:
            return m.end()
    raise ValueError(f'unclosed div at {i}')


def children(s, start, end):
    """(start, end) of each direct child div between start and end."""
    i = s.index('>', start) + 1
    out = []
    while True:
        j = s.find('<div', i, end)
        if j < 0:
            return out
        k = end_of_div(s, j)
        out.append((j, k))
        i = k


def add_cells(s):
    inserts = []
    for m in re.finditer(r'<div class="cards[ "]', s):
        for row_start, row_end in children(s, m.start(), end_of_div(s, m.start())):
            if len(children(s, row_start, row_end)) == 2:
                inserts.append(row_end - len('</div>'))
    for at in reversed(inserts):
        s = s[:at] + NA + s[at:]
    return s, len(inserts)


if __name__ == '__main__':
    src = open(sys.argv[1], encoding='utf-8').read()
    out, n = add_cells(src)
    assert out.replace(NA, '') == src, 'unexpected change'
    assert add_cells(out)[1] == 0, 'not idempotent'
    open(sys.argv[2], 'w', encoding='utf-8', newline='').write(out)
    print(f'{n} cards updated')
