"""Build src/data/agendas.json from the "Agendas" sheet of the cheat sheet in Battle/.

Run:  python3 scripts/build_agenda_data.py
Needs: pip install openpyxl
"""
import json
import re
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
CHEAT = ROOT / 'Battle' / "TI_4 Evernoob_s Super Cheat Sheet 1.6.xlsx"
OUT = ROOT / 'src' / 'data' / 'agendas.json'
TYPOS = {'Representatative': 'Representative', 'Intelectual': 'Intellectual', 'Comittee': 'Committee'}


def clean(v):
    if v is None:
        return ''
    v = str(v).strip()
    return '' if v == '-' else v


def main():
    wb = openpyxl.load_workbook(CHEAT, read_only=True, data_only=True)
    agendas = []
    for row in wb['Agendas'].iter_rows(values_only=True):
        row = list(row) + [None] * 6
        name, kind, elect, for_text, against, notes = (clean(c) for c in row[:6])
        if kind not in ('Law', 'Directive') or not name:
            continue
        if 'Removed with PoK' in name:
            continue
        name = re.sub(r'\s+', ' ', name)
        for wrong, right in TYPOS.items():
            name = name.replace(wrong, right)
        # One row has its whole effect in the "elected" column.
        if len(elect) > 60 and not for_text:
            for_text, elect = elect, ''
        agendas.append({
            'id': re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-'),
            'name': name,
            'type': kind,
            'elect': elect,
            'for': for_text,
            'against': against,
            'notes': notes,
        })
    agendas.sort(key=lambda a: a['name'])
    OUT.write_text(json.dumps({'agendas': agendas}, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    laws = sum(a['type'] == 'Law' for a in agendas)
    print(f'Wrote {len(agendas)} agendas ({laws} laws) to {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
