#!/usr/bin/env python3
"""Generate data/settlements_ancient.js: attested ancient places for the 476 map.

Run manually, never at build or runtime. GeoNames records modern places, so it
cannot name a late antique village. This tool reads the Pleiades gazetteer of
ancient places instead, keeps settlements whose located name was in use in the
target year, assigns each to a county with the same raster the engine builds
(tools/settlement_import.py), and lists the best-connected places first.

The generated script appends those places after a county's curated settlements
with fill: true. It skips a place the curated list already names or sites, and
stops at the number of slots the county can reveal.

Data: Pleiades (https://pleiades.stoa.org), CC BY 3.0, read from the numbered
release named by RELEASE. The attribution must stay in the generated file
header, docs/README.md and docs/MODDING.md.

Usage:
  python tools/ancient_settlement_import.py            # download if needed, write
  python tools/ancient_settlement_import.py --list     # also print every county

Tables cache in tools/pleiades_cache/ (gitignored, re-fetchable).
"""

import argparse
import collections
import csv
import json
import math
import os
import re
import sys
import unicodedata
import urllib.request

import settlement_import as base

RELEASE = 'v4.1'
TABLE_URL = ('https://raw.githubusercontent.com/isawnyu/pleiades.datasets/'
             + RELEASE + '/data/gis/%s.csv')
TABLES = ('places', 'names', 'places_place_types', 'connections')
CACHE_DIR = os.path.join(base.ROOT, 'tools', 'pleiades_cache')
EXPANSION_JS = os.path.join(base.ROOT, 'data', 'geography_expansion.js')
OUT_JS = os.path.join(base.ROOT, 'data', 'settlements_ancient.js')

YEAR = 476
BOOKMARK = '476'
LAYOUT = '476_wider_v2'
PER_COUNTY = 8          # the engine's maximum slots
COAST_PX = 3            # a port may sit just past the simplified coastline
SAME_PLACE_DEG = 0.08  # two records this close are one place

TOWN_TYPES = {'settlement', 'urban', 'city', 'town', 'village', 'colony', 'polis'}
MINOR_TYPES = {'station', 'port', 'fort', 'fort-2', 'vicus', 'settlement-modern'}
LANGUAGES = {'la': 0, '': 0, 'grc': 1, 'grc-latn': 1}

# Not a usable village name: uncertain or bracketed readings, milestones and
# road-book phrases, and bare common nouns.
BAD_NAME = re.compile(
    r"[^A-Za-z -]|\b(Ad|In|Sub|Contra|Phrourion|Inter|Trans|Super|Ab|Fl|Flumen|Fluvio|Fluvius|"
    r"Fanum|Villa|Statio|Mutatio|Mansio|Fines|Mons|Monte|Insula|Promunturium|"
    r"[Pp]otamos|Limen|Akra|Templum|Lacus|et|or|of|the)\b|\b[IVXL]+\b")
COMMON_NOUNS = {
    'Aquae', 'Augusta', 'Augustae', 'Castellum', 'Castra', 'Colonia', 'Fossa',
    'Horrea', 'Municipium', 'Portus', 'Praesidium', 'Praetorium', 'Salinae',
    'Tabernae', 'Thermae', 'Turris', 'Vicus', 'Caput', 'Centum', 'Pontes',
    'Ponte', 'Burgus', 'Metropolis', 'Emporion', 'Emporium', 'Phrourion',
    'Pyrgos', 'Kome', 'Polis', 'Chorion', 'Stabulum', 'Stabula', 'Speluncae'}
# Records whose dated name is modern, later than YEAR, long abandoned by then,
# or a temple, river or plain word rather than a village.
REJECTED = {
    'Iskenderun', 'Gaziantep', 'Tall Ahmar', 'Beer Sheva', 'Shahraban', 'Aghtamar',
    'Basra', 'Jurjan', 'Qirmisin', 'Karkh Firuz', 'Qadissiyya', 'Persepolis',
    'Avaris', 'Byzantium', 'Artemis', 'Delphinion', 'Athenaion', 'Halys',
    'Bestia Desolata', 'Jmr-t', 'Salinis', 'Spinis', 'Fossis', 'Caturicis',
    'Regiae', 'Pretorio', 'Ponte Aluti', 'Ponte vetere', 'Pontes Caldis',
    'Combusta', 'Rauraci', 'Boii', 'Batavi', 'Metalla', 'Radriani', 'Cardono'}
# Spellings corrected to the usual form of the same place.
CORRECTED = {
    'Sepinvm': 'Saepinum', 'Meuania': 'Mevania', 'Mediolanium': 'Mediolanum',
    'Ourbibentos': 'Urbiventus', 'Ashqelon': 'Ascalon', 'Nufar': 'Nippur',
    'Gobannio': 'Gobannium', 'Mamucio': 'Mamucium', 'Vernemeto': 'Vernemetum',
    'Bomio': 'Bovium', 'Nido': 'Nidum', 'Leucaro': 'Leucarum',
    'Derbentio': 'Derventio', 'Gabromago': 'Gabromagus', 'Condatis': 'Condate',
    'Viriodunum': 'Virodunum', 'Iciodoro': 'Iciodorum', 'Forum Clodi': 'Forum Clodii',
    'Forum Popili': 'Forum Popilii', 'Noiodounon Diablintum': 'Noviodunum Diablintum',
    'Hemesa': 'Emesa', 'Laudicia Scabiosa': 'Laodicea Scabiosa',
    'Germanikeia': 'Germanicia', 'Herdoniae': 'Herdonia', 'Auxoume': 'Aksum'}
# Road books often give the ablative of a place name.
LEADING_FORMS = {'Foro': 'Forum', 'Aquis': 'Aquae', 'Castris': 'Castra',
                 'Vico': 'Vicus', 'Portu': 'Portus', 'Castello': 'Castellum'}


def table(name, offline):
    path = os.path.join(CACHE_DIR, name + '.csv')
    if not os.path.exists(path):
        if offline:
            raise SystemExit('missing ' + path)
        os.makedirs(CACHE_DIR, exist_ok=True)
        print('downloading %s' % name, flush=True)
        urllib.request.urlretrieve(TABLE_URL % name, path + '.part')
        os.replace(path + '.part', path)
    return csv.DictReader(open(path, encoding='utf-8-sig', newline=''))


def year(value):
    try:
        return int(float(value))
    except ValueError:
        return None


def plain(text):
    """Latin letters only: macrons and accents are transliteration marks."""
    text = unicodedata.normalize('NFKD', text)
    return ''.join(c for c in text if not unicodedata.combining(c)).strip()


def usable(name):
    words = name.split()
    return (1 <= len(words) <= 2 and 3 <= len(name) <= 24 and name[0].isupper()
            and not BAD_NAME.search(name) and name not in COMMON_NOUNS)


def best_name(rows, title):
    """The name in use in YEAR, preferring the form the record is titled with
    (normally the nominative) and then Latin or unmarked forms."""
    titles = [plain(re.sub(r'[\[\]()*?]', '', part)) for part in title.split('/')]
    best = None
    for order, row in enumerate(rows):
        start, end = year(row['year_after_which']), year(row['year_before_which'])
        if start is None or end is None or not start <= YEAR <= end:
            continue
        if (row['name_type'] not in ('geographic', '')
                or row['association_certainty'] != 'certain'
                or row['transcription_completeness'] != 'complete'):
            continue
        language = LANGUAGES.get(row['language_tag'].lower())
        name = plain(row['romanized_form_1'])
        if language is None or not name:
            continue
        words = name.split()
        if len(words) == 2 and words[0] in LEADING_FORMS:
            name = LEADING_FORMS[words[0]] + ' ' + words[1]
        if name in REJECTED or not usable(name):
            continue
        rank = (0 if name in titles else 1, language, order)
        if best is None or rank < best[0]:
            best = (rank, name)
    return CORRECTED.get(best[1], best[1]) if best else None


def load_places(bounds, offline):
    types = collections.defaultdict(set)
    for row in table('places_place_types', offline):
        types[row['place_id']].add(row['place_type'])
    names = collections.defaultdict(list)
    for row in table('names', offline):
        names[row['place_id']].append(row)
    links = collections.Counter()
    for row in table('connections', offline):
        links[row['place_id']] += 1
        links[row['connects_to'].rsplit('/', 1)[-1]] += 1
    for row in table('places', offline):
        pid = row['id']
        kinds = types[pid]
        if (row['location_precision'] != 'precise' or 'unlocated' in kinds
                or not row['representative_latitude']):
            continue
        if not kinds & (TOWN_TYPES | MINOR_TYPES):
            continue
        name = best_name(names[pid], row['title'])
        if not name:
            continue
        score = (3 if kinds & TOWN_TYPES else 0) + 2 * math.log(1 + links[pid], 2)
        yield {'id': pid, 'name': name, 'score': score,
               'lon': float(row['representative_longitude']),
               'lat': float(row['representative_latitude'])}


def parse_additions(path):
    """Later county seeds, each limited to a radius (data/geography_expansion.js)."""
    text = open(path, encoding='utf-8').read()
    radius = re.search(r'seed\.maxRadiusKm = (\d+);', text)
    rows = [json.loads(m.group(0)) for m in
            re.finditer(r'^    (\{"id":.*?\})(?=,?$)', text, re.M)]
    if not rows or not radius:
        raise SystemExit('no county additions parsed from ' + path)
    return rows, int(radius.group(1))


def build_seeds(counties, proj):
    seeds = []
    for idx, c in enumerate(counties):
        seeds.append({'idx': idx, 'id': c['id'], 'lon': c['lon'], 'lat': c['lat'],
                      'x': proj.x(c['lon']), 'y': proj.y(c['lat']),
                      'wasteland': c['wasteland']})
    return seeds


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--offline', action='store_true')
    ap.add_argument('--list', action='store_true', help='print every county')
    ap.add_argument('--out', default=OUT_JS)
    args = ap.parse_args()
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')

    bounds, land, seas = base.parse_bounds_and_land(base.MAP_DATA_JS)
    proj = base.Projection(bounds)
    seeds = build_seeds(base.parse_counties(base.COUNTIES_JS), proj)
    raster = base.Raster(bounds, land, seas, seeds)
    rows, radius_km = parse_additions(EXPANSION_JS)
    additions = []
    for row in rows:
        radius = radius_km * proj.scale / (111.32 * math.cos(math.radians(row['y'])))
        additions.append({'id': row['id'], 'x': proj.x(row['x']),
                          'y': proj.y(row['y']), 'r2': radius * radius})

    def owner(place):
        x, y = proj.x(place['lon']), proj.y(place['lat'])
        hit = None
        for ring in range(COAST_PX + 1):
            cells = []
            for dy in range(-ring, ring + 1):
                for dx in range(-ring, ring + 1):
                    if max(abs(dx), abs(dy)) == ring and raster.at(x + dx, y + dy):
                        cells.append((dx * dx + dy * dy, dy, dx))
            if cells:
                _, dy, dx = min(cells)
                hit = seeds[raster.at(x + dx, y + dy) - 1]
                break
        if not hit:
            return None
        best, dist = hit, (hit['x'] - x) ** 2 + (hit['y'] - y) ** 2
        for seed in additions:
            d = (seed['x'] - x) ** 2 + (seed['y'] - y) ** 2
            if d <= seed['r2'] and d < dist:
                best, dist = seed, d
        return None if best.get('wasteland') else best['id']

    counties = collections.defaultdict(list)
    total = 0
    for place in load_places(bounds, args.offline):
        pid = owner(place)
        if pid:
            counties[pid].append(place)
            total += 1
    print('places in settled counties: %d' % total)

    chosen = {}
    for pid in sorted(counties):
        kept = []
        for place in sorted(counties[pid], key=lambda p: (-p['score'], p['name'], p['id'])):
            if len(kept) == PER_COUNTY:
                break
            if any(base.norm_name(place['name']) == base.norm_name(k['name'])
                   or (abs(place['lon'] - k['lon']) < SAME_PLACE_DEG
                       and abs(place['lat'] - k['lat']) < SAME_PLACE_DEG) for k in kept):
                continue
            kept.append(place)
        chosen[pid] = kept
        if args.list:
            print('%s: %s' % (pid, ', '.join(k['name'] for k in kept)))
    count = sum(len(v) for v in chosen.values())
    print('counties: %d, places kept: %d' % (len(chosen), count))

    def number(value):
        return ('%.4f' % value).rstrip('0').rstrip('.')

    out = []
    out.append('FB.bookmarkSources.stage(' + json.dumps({
        'source': 'data/settlements_ancient.js', 'bookmarks': [BOOKMARK],
        'catalogs': ['settlementSites', 'settlementLayouts'], 'shared': []},
        separators=(',', ':')) + ', function (FBDATA) {')
    out.append('''/* =========================================================================
   Fallowborn - ANCIENT SETTLEMENT SITES (generated)
   =========================================================================
   GENERATED FILE: do not hand-edit. Produced by
   tools/ancient_settlement_import.py from Pleiades, a gazetteer of ancient
   places (https://pleiades.stoa.org), release ''' + RELEASE + ''', CC BY 3.0
   (https://creativecommons.org/licenses/by/3.0/). Places were filtered to
   names in use in ''' + str(YEAR) + ''', simplified to plain Latin letters and assigned to
   the game's counties.

   Each row is [Pleiades id, name, longitude, latitude], best connected first.
   Rows join a county's curated settlements with fill: true: they replace the
   generated name and location of a slot without revealing it early. A place
   the curated list already names or sites is skipped. */''')
    out.append("'use strict';")
    out.append('var PLACES = {')
    body = []
    for pid in sorted(chosen):
        body.append('  %s:[%s]' % (pid, ','.join(
            '[%s,%s,%s,%s]' % (k['id'], base.js_escape(k['name']), number(k['lon']),
                               number(k['lat'])) for k in chosen[pid])))
    out.append(',\n'.join(body))
    out.append('};')
    out.append('''var SLOTS = %d, NEAR = %s;
var layout = FBDATA.settlementLayouts['%s'], sites = FBDATA.settlementSites;
if (!layout) throw new Error('Missing settlement layout for ancient places: %s');
Object.keys(PLACES).forEach(function (pid) {
  var rows = layout[pid];
  /* A county the date leaves without curated settlements stays as authored. */
  if (!rows || !rows.length) return;
  PLACES[pid].forEach(function (place) {
    if (rows.length >= SLOTS) return;
    var known = rows.some(function (row) {
      var site = sites[row.site];
      return row.name.toLowerCase() === place[1].toLowerCase() ||
        !!site && Math.abs(site.x - place[2]) < NEAR && Math.abs(site.y - place[3]) < NEAR;
    });
    if (known) return;
    var id = 'pleiades_' + place[0];
    sites[id] = { x:place[2], y:place[3] };
    rows.push({ site:id, name:place[1], kind:'village', fill:true });
  });
});
});''' % (PER_COUNTY, SAME_PLACE_DEG, LAYOUT, LAYOUT))
    with open(args.out, 'w', encoding='utf-8', newline='\n') as handle:
        handle.write('\n'.join(out) + '\n')
    print('wrote ' + args.out)


if __name__ == '__main__':
    main()
