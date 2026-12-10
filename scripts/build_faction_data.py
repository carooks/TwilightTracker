"""Build src/data/factions.json from the reference sheets in the repo.

Sources:
  - Battle/TI_4 Evernoob_s Super Cheat Sheet 1.6.xlsx, sheet "Factions" (base game + Prophecy of Kings)
  - public/discordant-stars.docx (Discordant Stars fan expansion)
  - scripts/data/thunders_edge_factions.json (Thunder's Edge + Keleres, hand-written summary)

Run:  python3 scripts/build_faction_data.py
Needs: pip install openpyxl python-docx
"""
import json
import re
from pathlib import Path

import docx
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
CHEAT = ROOT / 'Battle' / "TI_4 Evernoob_s Super Cheat Sheet 1.6.xlsx"
DS_DOC = ROOT / 'public' / 'discordant-stars.docx'
OUT = ROOT / 'src' / 'data' / 'factions.json'
TE_JSON = ROOT / 'scripts' / 'data' / 'thunders_edge_factions.json'

POK = {"Argent Flight", "Empyrean", "Mahact Gene-Sorcerers", "Naaz-Rokha Alliance", "Nomad", "Titans of Ul", "Vuil'raith Cabal"}

NO_THE = {"Sardakk N'orr"}

LABELS = {
    'Home System': 'homeSystem',
    'Faction Abilities': 'abilities',
    'Commodities': 'commodities',
    'Promissory Note': 'promissoryNote',
    'Starting Technologies': 'startingTech',
    'Faction Technologies': 'factionTech',
    'Flagship': 'flagship',
    'Mech': 'mech',
    'Agent': 'agent',
    'Commander': 'commander',
    'Hero': 'hero',
    'Starting Fleet': 'startingUnits',
    'Special Units': 'specialUnits',
}


def clean(text) -> str:
    if text is None:
        return ''
    s = str(text).replace('\r', '').strip()
    s = re.sub(r'[ \t]+', ' ', s)
    s = re.sub(r'\n{3,}', '\n\n', s)
    return s


def slug(name: str) -> str:
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def parse_cheat_sheet():
    wb = openpyxl.load_workbook(CHEAT, read_only=True, data_only=True)
    rows = list(wb['Factions'].iter_rows(values_only=True))
    factions = []
    current = {}
    last_label = {}
    for r in rows[2:]:
        r = list(r) + [None] * 6
        for col, (a, b) in enumerate([(0, 1), (3, 4)]):
            key, val = r[a], r[b]
            key_s = clean(key)
            if key_s.startswith('Revision') or key_s.startswith('Special thanks'):
                continue
            label = LABELS.get(key_s)
            if key_s and not label and val is None:
                faction = {'id': slug(key_s), 'name': key_s, 'source': 'pok' if key_s in POK else 'base'}
                factions.append(faction)
                current[col] = faction
                last_label[col] = None
            elif label and col in current:
                if val is not None:
                    value = clean(val)
                    if label == 'commodities':
                        try:
                            value = int(float(value))
                        except ValueError:
                            pass
                    prev = current[col].get(label)
                    current[col][label] = f"{prev}\n\n{value}" if prev else value
                last_label[col] = label
            elif not key_s and val is not None and col in current and last_label.get(col):
                lab = last_label[col]
                current[col][lab] = f"{current[col].get(lab, '')}\n\n{clean(val)}".strip()
    return factions


DS_SECTIONS = ['Abilities', 'Home System', 'Units', 'Technology', 'Expansion Cards', 'Starting Units', 'Additional Components']


def parse_discordant_stars():
    d = docx.Document(DS_DOC)
    factions = []
    cur = None
    section = None
    for p in d.paragraphs:
        text = clean(p.text)
        if not text:
            continue
        if p.style.name.startswith('Heading'):
            cur = {'id': 'ds-' + slug(text), 'name': text, 'source': 'ds', '_sections': {}}
            factions.append(cur)
            section = None
            continue
        if cur is None:
            continue
        if text in DS_SECTIONS:
            section = text
            continue
        m = re.match(r'Commodity Value:\s*(\d+)', text)
        if m:
            cur['commodities'] = int(m.group(1))
            continue
        for prefix, key in [('Promissory Note:', 'promissoryNote'), ('Agent:', 'agent'), ('Commander:', 'commander'),
                            ('Hero:', 'hero'), ('Mech:', 'mech'), ('Starting Tech:', 'startingTech'),
                            ('Breakthrough:', 'breakthrough')]:
            if text.startswith(prefix):
                cur[key] = text[len(prefix):].strip()
                section = key
                break
        else:
            if section in ('promissoryNote',):
                cur['promissoryNote'] += '\n' + text
                continue
            cur['_sections'].setdefault(section or 'Other', []).append(text)
    for f in factions:
        s = f.pop('_sections')
        if 'Abilities' in s:
            f['abilities'] = '\n\n'.join(s['Abilities'])
        if 'Home System' in s:
            f['homeSystem'] = '\n'.join(s['Home System'])
        units = s.get('Units', [])
        flag = [u for u in units if '- Flagship' in u.split('\n')[0]]
        if flag:
            f['flagship'] = '\n'.join(units[units.index(flag[0]):])
        if 'Technology' in s:
            f['factionTech'] = '\n\n'.join(s['Technology'])
        if 'Starting Units' in s:
            f['startingUnits'] = '\n'.join(s['Starting Units'])
        if 'Additional Components' in s:
            f['specialUnits'] = '\n\n'.join(s['Additional Components'])
    return factions


def main():
    base = parse_cheat_sheet()
    ds = [f for f in parse_discordant_stars() if f['name'] and 'draft' not in f['name'].lower()]
    for f in base + ds:
        f['name'] = f['name'].replace('\u2019', "'").replace('GLEdge', 'Gledge')
        # Match the names the app has always stored ("The Xxcha Kingdom"), so old games and stats still line up.
        if not f['name'].startswith('The ') and f['name'] not in NO_THE:
            f['name'] = 'The ' + f['name']
    te = json.loads(TE_JSON.read_text(encoding='utf-8'))['factions']
    def by_name(f):
        return re.sub(r'^the ', '', f['name'].lower())
    data = {'factions': sorted(base, key=by_name) + sorted(te, key=by_name) + sorted(ds, key=by_name)}
    OUT.write_text(json.dumps(data, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'Wrote {len(base)} base/PoK, {len(te)} Thunder\'s Edge and {len(ds)} Discordant Stars factions to {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
