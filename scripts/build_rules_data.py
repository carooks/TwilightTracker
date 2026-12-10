"""Build src/data/rules.json, the searchable rules used by the rulebook viewer.

Sources:
  - public/ti-rules.pdf: the Living Rules Reference glossary (numbered topics 1-89+)
  - public/rules-clarifications.pdf: Discordant Stars clarifications

Run:  python3 scripts/build_rules_data.py
Needs: pip install pdfplumber
"""
import json
import re
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parent.parent
RULES_PDF = ROOT / 'public' / 'ti-rules.pdf'
DS_PDF = ROOT / 'public' / 'rules-clarifications.pdf'
EXTRA = ROOT / 'scripts' / 'data' / 'extra_rules.json'
OUT = ROOT / 'src' / 'data' / 'rules.json'

TRIPLE = re.compile(r'(.)\1\1')


def is_stylised(word):
    """Card-art lettering is printed in overlapping layers: "TTTEEECCC" or "RReesseeaarrcchh"."""
    if re.search(r'([A-Z])\1\1', word):
        return True
    w = re.sub(r'[^\w]', '', word)
    return len(w) >= 4 and len(w) % 2 == 0 and all(w[i] == w[i + 1] for i in range(0, len(w), 2))


def is_diagram_noise(line):
    """Labels scattered over a diagram come out as runs of one- and two-letter fragments."""
    tokens = line.split()
    if len(tokens) < 4:
        return False
    short = sum(1 for t in tokens if len(t.strip('•().,')) <= 2 and not t.isdigit())
    return short / len(tokens) > 0.5


def column_lines(pdf_path, first_page=0, last_page=None):
    """Read a two-column PDF left column first, dropping the stylised card-art text ("IIINNNFFF")."""
    lines = []
    with pdfplumber.open(pdf_path) as pdf:
        pages = pdf.pages[first_page:last_page]
        for page in pages:
            w = page.width
            # Card illustrations use bold/semibold Myriad or tiny type. Rule numbers are regular Myriad at 6.4pt.
            page = page.filter(lambda o: o.get('object_type') != 'char' or (
                o.get('size', 0) >= 6.2
                and not re.search(r'Myriad.*(Bold|Semibold|It)', o.get('fontname', ''))))
            for x0, x1 in ((0, w / 2), (w / 2, w)):
                text = page.crop((x0, 30, x1, page.height - 30)).extract_text(x_tolerance=1.5) or ''
                for line in text.split('\n'):
                    # Drop stylised words ("TTTEEECCCHHH") that sit inside an otherwise normal line.
                    line = ' '.join(t for t in line.replace('✦', ' ').split() if not is_stylised(t)).strip()
                    if not line:
                        continue
                    if len(TRIPLE.findall(line)) * 3 > len(line) * 0.4 or is_diagram_noise(line):
                        continue
                    lines.append(line)
    return lines


def is_title(line):
    return bool(re.fullmatch(r"[A-Z0-9][A-Z0-9 ,’'\-/&().]+", line)) and any(c.isalpha() for c in line)


def tidy(text):
    text = text.replace('pagepage', 'page')
    # Join wrapped lines back into paragraphs; keep numbered rules and bullets on their own lines.
    out = []
    for line in text.split('\n'):
        starts_new = re.match(r'^(\d+\.\d+|•|- |STEP \d|NOTE:|RELATED TOPICS:|[A-Z][A-Z ’\'\-]{3,}$)', line)
        if out and not starts_new and not re.match(r'^[A-Z][A-Z ’\'\-]{3,}$', out[-1]):
            out[-1] += ' ' + line
        else:
            out.append(line)
    return '\n'.join(out)


def parse_glossary():
    lines = column_lines(RULES_PDF, first_page=3)
    topics = []
    expected = 1
    i = 0
    cur = None
    while i < len(lines):
        line = lines[i]
        nxt = lines[i + 1] if i + 1 < len(lines) else ''
        m = re.fullmatch(r'(\d{1,2})(?: \(([A-Z ]+)\))?', nxt)
        if is_title(line) and m and expected <= int(m.group(1)) <= expected + 2:
            num = int(m.group(1))
            title = line.title().replace("'S", "'s").replace('’S', '’s').replace('Pds', 'PDS')
            if m.group(2):
                title += f' ({m.group(2).lower()})'
            cur = {'id': f'rr-{num}', 'number': num, 'title': title, 'source': 'rr', 'lines': []}
            topics.append(cur)
            expected = num + 1
            i += 2
            continue
        if line.startswith('INDEX') and expected > 80:
            break
        if cur is not None and not re.fullmatch(r'\d{1,2}', line):
            cur['lines'].append(line)
        i += 1
    for t in topics:
        body = tidy('\n'.join(t.pop('lines')))
        related = re.search(r'RELATED TOPICS:\s*(.+?)(?:\n|$)', body, re.S)
        t['related'] = [r.strip() for r in related.group(1).split(',')] if related else []
        t['text'] = re.sub(r'\nRELATED TOPICS:.*', '', body, flags=re.S).strip()
    return topics


def parse_advanced_concepts():
    """Golden rules, timing and complete setup from the front pages."""
    heads = {'GOLDEN RULES': 'Golden Rules', 'TIMING': 'Timing', 'COMPLETE SETUP': 'Complete Setup'}
    entries, cur = [], None
    for line in column_lines(RULES_PDF, first_page=1, last_page=3):
        if line in heads:
            cur = {'id': 'rr-' + line.lower().replace(' ', '-'), 'title': heads[line], 'source': 'rr', 'related': [], 'lines': []}
            entries.append(cur)
        elif cur and line != 'ADVANCED CONCEPTS' and not re.fullmatch(r'\d{1,2}', line):
            cur['lines'].append(line)
    for e in entries:
        e['text'] = tidy('\n'.join(e.pop('lines')))
    return entries


def parse_ds_clarifications():
    lines = column_lines(DS_PDF)
    entries, cur = [], None
    for line in lines:
        if line.startswith('Special thanks'):
            break
        if line == 'DISCORDANT STARS':
            continue
        if is_title(line):
            cur = {'id': 'ds-' + re.sub(r'[^a-z0-9]+', '-', line.lower()).strip('-'), 'title': line.title().replace('’S', '’s'),
                   'source': 'ds', 'related': [], 'lines': []}
            entries.append(cur)
        elif cur:
            cur['lines'].append(line)
    for e in entries:
        e['text'] = ' '.join(e.pop('lines'))
        # Split into separate clarifications at sentence starts that name a card.
        e['text'] = re.sub(r'(?<=\.) (?=[A-Z][\w’\'\- ]+ (?:allows|is|are|may|still|and|only|does|cannot|confers|make|provide|removes|grant|resolves|can|must))', '\n\n', e['text'])
    return entries


def main():
    rr = parse_advanced_concepts() + parse_glossary()
    ds = parse_ds_clarifications()
    extra = json.loads(EXTRA.read_text(encoding='utf-8'))['rules'] if EXTRA.exists() else []
    OUT.write_text(json.dumps({'rules': rr + extra + ds}, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'Wrote {len(rr)} glossary topics, {len(extra)} extra and {len(ds)} DS clarifications to {OUT.relative_to(ROOT)}')
    missing = [n for n in range(1, max((t.get('number', 0) for t in rr), default=0) + 1) if n not in {t.get('number') for t in rr}]
    if missing:
        print('Missing topic numbers:', missing)


if __name__ == '__main__':
    main()
