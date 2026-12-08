"""Build data/districts.js: TRREB-style district layer for the maps (index-map.js).

TRREB does not publish its district boundaries as open data, so each of the City's 158
neighbourhoods is assigned to the TRREB district (C01-C15, E01-E11, W01-W10) and TRREB
community it falls in, and the district outlines are drawn by merging those neighbourhood
shapes. Outlines are therefore approximate where TRREB's lines don't follow the City's.
Fix an assignment in DISTRICT below and re-run.

Usage:
    python scripts/build_districts.py --raw <download-folder with hoods.geojson>
"""
import argparse
import json
import os
from collections import defaultdict
from datetime import date

from shapely.geometry import mapping, shape
from shapely.ops import unary_union

# City neighbourhood id -> (TRREB district, TRREB community). Communities use TRREB's
# pre-2022 names where the City has since split or renamed a neighbourhood.
DISTRICT = {
    # Central
    78: ("C01", "Kensington-Chinatown"), 79: ("C01", "University"), 80: ("C01", "Palmerston-Little Italy"),
    81: ("C01", "Trinity-Bellwoods"), 83: ("C01", "Dufferin Grove"), 84: ("C01", "Little Portugal"),
    162: ("C01", "Niagara"), 163: ("C01", "Niagara"), 164: ("C01", "Waterfront Communities C1"),
    165: ("C01", "Waterfront Communities C1"), 169: ("C01", "Bay Street Corridor"), 170: ("C01", "Bay Street Corridor"),
    94: ("C02", "Wychwood"), 95: ("C02", "Annex"), 96: ("C02", "Casa Loma"), 97: ("C02", "Yonge-St. Clair"),
    100: ("C03", "Yonge-Eglinton"), 101: ("C03", "Forest Hill South"), 106: ("C03", "Humewood-Cedarvale"),
    107: ("C03", "Oakwood Village"),
    32: ("C04", "Englemount-Lawrence"), 39: ("C04", "Bedford Park-Nortown"), 102: ("C04", "Forest Hill North"),
    103: ("C04", "Lawrence Park South"), 105: ("C04", "Lawrence Park North"),
    33: ("C06", "Clanton Park"), 34: ("C06", "Bathurst Manor"),
    35: ("C07", "Westminster-Branson"), 36: ("C07", "Newtonbrook West"), 37: ("C07", "Willowdale West"),
    38: ("C07", "Lansing-Westgate"),
    71: ("C08", "Cabbagetown-South St. James Town"), 72: ("C08", "Regent Park"), 73: ("C08", "Moss Park"),
    74: ("C08", "North St. James Town"), 166: ("C08", "Waterfront Communities C8"),
    167: ("C08", "Church-Yonge Corridor"), 168: ("C08", "Church-Yonge Corridor"),
    98: ("C09", "Rosedale-Moore Park"),
    99: ("C10", "Mount Pleasant East"), 173: ("C10", "Mount Pleasant West"), 174: ("C10", "Mount Pleasant West"),
    44: ("C11", "Flemingdon Park"), 55: ("C11", "Thorncliffe Park"), 56: ("C11", "Leaside"),
    40: ("C12", "St. Andrew-Windfields"), 41: ("C12", "Bridle Path-Sunnybrook-York Mills"),
    42: ("C13", "Banbury-Don Mills"), 43: ("C13", "Victoria Village"), 149: ("C13", "Parkwoods-Donalda"),
    150: ("C13", "Parkwoods-Donalda"),
    50: ("C14", "Newtonbrook East"), 151: ("C14", "Willowdale East"), 152: ("C14", "Willowdale East"),
    153: ("C14", "Willowdale East"),
    46: ("C15", "Pleasant View"), 47: ("C15", "Don Valley Village"), 48: ("C15", "Hillcrest Village"),
    49: ("C15", "Bayview Woods-Steeles"), 52: ("C15", "Bayview Village"), 53: ("C15", "Henry Farm"),
    # East
    65: ("E01", "Greenwood-Coxwell"), 68: ("E01", "North Riverdale"), 69: ("E01", "Blake-Jones"),
    70: ("E01", "South Riverdale"),
    62: ("E02", "East End-Danforth"), 63: ("E02", "The Beaches"), 64: ("E02", "Woodbine Corridor"),
    54: ("E03", "O'Connor-Parkview"), 57: ("E03", "Broadview North"), 58: ("E03", "East York"),
    59: ("E03", "Danforth Village-East York"), 60: ("E03", "Woodbine-Lumsden"), 61: ("E03", "Crescent Town"),
    66: ("E03", "Danforth"), 67: ("E03", "Playter Estates-Danforth"),
    119: ("E04", "Wexford-Maryvale"), 120: ("E04", "Clairlea-Birchmount"), 124: ("E04", "Kennedy Park"),
    125: ("E04", "Ionview"), 126: ("E04", "Dorset Park"),
    116: ("E05", "Steeles"), 118: ("E05", "Tam O'Shanter-Sullivan"), 147: ("E05", "L'Amoreaux"),
    148: ("E05", "L'Amoreaux"),
    121: ("E06", "Oakridge"), 122: ("E06", "Birchcliffe-Cliffside"),
    128: ("E07", "Agincourt South-Malvern West"), 129: ("E07", "Agincourt North"), 130: ("E07", "Milliken"),
    123: ("E08", "Cliffcrest"), 138: ("E08", "Eglinton East"), 139: ("E08", "Scarborough Village"),
    140: ("E08", "Guildwood"),
    135: ("E09", "Morningside"), 141: ("E09", "Woburn"), 142: ("E09", "Woburn"), 156: ("E09", "Bendale"),
    157: ("E09", "Bendale"),
    133: ("E10", "Centennial Scarborough"), 134: ("E10", "Highland Creek"), 136: ("E10", "West Hill"),
    143: ("E10", "Rouge E10"),
    144: ("E11", "Rouge E11"), 145: ("E11", "Malvern"), 146: ("E11", "Malvern"),
    # West
    85: ("W01", "South Parkdale"), 86: ("W01", "Roncesvalles"), 87: ("W01", "High Park-Swansea"),
    88: ("W02", "High Park North"), 89: ("W02", "Runnymede-Bloor West Village"), 90: ("W02", "Junction Area"),
    114: ("W02", "Lambton Baby Point"), 171: ("W02", "Dovercourt-Wallace Emerson-Junction"),
    172: ("W02", "Dovercourt-Wallace Emerson-Junction"),
    91: ("W03", "Weston-Pellam Park"), 92: ("W03", "Corso Italia-Davenport"), 109: ("W03", "Caledonia-Fairbank"),
    110: ("W03", "Keelesdale-Eglinton West"), 111: ("W03", "Rockcliffe-Smythe"),
    23: ("W04", "Pelmo Park-Humberlea"), 28: ("W04", "Rustic"), 29: ("W04", "Maple Leaf"),
    30: ("W04", "Brookhaven-Amesbury"), 31: ("W04", "Yorkdale-Glen Park"), 108: ("W04", "Briar Hill-Belgravia"),
    112: ("W04", "Beechborough-Greenbrook"), 113: ("W04", "Weston"), 115: ("W04", "Mount Dennis"),
    21: ("W05", "Humber Summit"), 22: ("W05", "Humbermede"), 24: ("W05", "Black Creek"),
    25: ("W05", "Glenfield-Jane Heights"), 27: ("W05", "York University Heights"),
    154: ("W05", "Downsview-Roding-CFB"), 155: ("W05", "Downsview-Roding-CFB"),
    18: ("W06", "New Toronto"), 19: ("W06", "Long Branch"), 20: ("W06", "Alderwood"), 160: ("W06", "Mimico"),
    161: ("W06", "Mimico"),
    16: ("W07", "Stonegate-Queensway"),
    9: ("W08", "Edenbridge-Humber Valley"), 10: ("W08", "Princess-Rosethorn"),
    11: ("W08", "Eringate-Centennial-West Deane"), 12: ("W08", "Markland Wood"), 13: ("W08", "Etobicoke West Mall"),
    15: ("W08", "Kingsway South"), 158: ("W08", "Islington-City Centre West"),
    159: ("W08", "Islington-City Centre West"),
    6: ("W09", "Kingsview Village-The Westway"), 7: ("W09", "Willowridge-Martingrove-Richview"),
    8: ("W09", "Humber Heights"),
    1: ("W10", "West Humber-Clairville"), 2: ("W10", "Mount Olive-Silverstone-Jamestown"),
    3: ("W10", "Thistletown-Beaumond Heights"), 4: ("W10", "Rexdale-Kipling"), 5: ("W10", "Elms-Old Rexdale"),
}


def rounded(geom):
    m = mapping(geom)
    polys = m["coordinates"] if m["type"] == "MultiPolygon" else [m["coordinates"]]
    return [[[[round(x, 5), round(y, 5)] for x, y in ring] for ring in poly] for poly in polys]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", required=True)
    a = ap.parse_args()
    gj = json.load(open(os.path.join(a.raw, "hoods.geojson"), encoding="utf-8"))
    shapes, seen = defaultdict(list), set()
    for f in gj["features"]:
        p = f["properties"]
        hid = int(p.get("AREA_SHORT_CODE") or p.get("AREA_S_CD") or p.get("area_short_code"))
        seen.add(hid)
        if hid not in DISTRICT:
            raise SystemExit(f"Neighbourhood {hid} ({p.get('AREA_NAME')}) has no district: add it to DISTRICT")
        shapes[DISTRICT[hid][0]].append(shape(f["geometry"]).buffer(0))
    missing = set(DISTRICT) - seen
    if missing or len(seen) != 158:
        raise SystemExit(f"Expected 158 City neighbourhoods; got {len(seen)}. Unknown ids in DISTRICT: {sorted(missing)}")
    out, labels = {}, {}
    for d, parts in sorted(shapes.items()):
        g = unary_union([s.buffer(0.0002) for s in parts]).buffer(-0.0002).simplify(0.0002, preserve_topology=True)
        out[d] = rounded(g)
        c = g.representative_point()
        labels[d] = [round(c.y, 5), round(c.x, 5)]
    hood = {str(k): {"d": v[0], "c": v[1]} for k, v in sorted(DISTRICT.items())}
    path = os.path.join(os.path.dirname(__file__), "..", "data", "districts.js")
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write("// GENERATED by scripts/build_districts.py. Do not edit by hand; fix DISTRICT there and re-run.\n")
        fh.write("// TRREB-style districts drawn from City of Toronto neighbourhood shapes (approximate; TRREB publishes no boundary file).\n")
        fh.write(f"window.DISTRICTS_META = {json.dumps({'built': date.today().isoformat(), 'districts': len(out)})};\n")
        fh.write(f"window.HOOD_DISTRICT = {json.dumps(hood, separators=(',', ':'))};\n")
        fh.write(f"window.DISTRICT_LABELS = {json.dumps(labels, separators=(',', ':'))};\n")
        fh.write(f"window.DISTRICTS = {json.dumps(out, separators=(',', ':'))};\n")
    print(f"Wrote {len(out)} districts for {len(seen)} neighbourhoods -> {os.path.normpath(path)} ({os.path.getsize(path)//1024} KB)")


if __name__ == "__main__":
    main()
