"""Local read-only replay. No upstream network or form storage."""
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import argparse
import base64
import json
import re
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))
from local_http import StaticHandler  # noqa: E402

DATA = {p.stem: json.loads(p.read_text(encoding='utf-8')) for p in (ROOT / 'data').glob('*.json')}
ENCODED = {}  # serialise each dataset once
TILE = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAABFUlEQVR4nO3BMQEAAADCoPVP7WsIoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAeAMBPAABPO1TCQAAAABJRU5ErkJggg==')
ZONE_ID = re.compile(r'\d{1,32}')
MISSING_GEOMETRY = {'type': 'FeatureCollection', 'features': [], 'local_capture_missing': True}


def dataset(name, fallback):
    if name not in DATA:
        return json.dumps(fallback, ensure_ascii=False).encode()
    if name not in ENCODED:
        ENCODED[name] = json.dumps(DATA[name], ensure_ascii=False).encode()
    return ENCODED[name]


def dalila_parents():
    """Origins allowed to show this map in a frame next to the Dalila chat, read from
    <meta name="dalila-parents"> in index.html (single source, also read by dalila-pont.js). Never a wildcard."""
    html = (ROOT / 'public' / 'index.html').read_text(encoding='utf-8')
    m = re.search(r'<meta name="dalila-parents" content="([^"]*)"', html)
    return [o for o in (m.group(1).split() if m else []) if re.fullmatch(r'https?://[A-Za-z0-9.:\[\]-]+', o)]


PARENTS = dalila_parents()
_ANCETRES = ' '.join(PARENTS) if PARENTS else "'none'"


class Handler(StaticHandler):
    csp = ("default-src 'self' data: blob:; script-src 'self'; style-src 'self' 'unsafe-inline' data:; "
           f"img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors {_ANCETRES}; "
           "form-action 'none'; object-src 'none'; base-uri 'self'")
    frame_options = None if PARENTS else 'DENY'      # CSP frame-ancestors names the allowed parents
    # The map offers a "locate me" control, so geolocation stays available to this origin only.
    permissions_policy = 'camera=(), microphone=(), geolocation=(self), payment=(), usb=()'
    long_cache_prefixes = ('/_vendor/', '/plugins/', '/bootstrap/')

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT / 'public'), **kw)

    def payload(self, data, status=200, mime='application/json; charset=utf-8', cache='no-store'):
        body = data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False).encode()
        self.send_body(body, status, mime, cache)

    def do_POST(self):
        self.drain_small_body()
        self.payload({'error': 'Read-only local demo. No submission accepted.'}, 405)

    do_PUT = do_PATCH = do_DELETE = do_POST

    def do_GET(self):
        p = urlsplit(self.path)
        zone = parse_qs(p.query, max_num_fields=20).get('zone_id', [''])[0]
        zone = zone if ZONE_ID.fullmatch(zone) else ''
        if p.path == '/apps-lots.php':
            return self.payload(dataset('zones', []))
        if p.path == '/data/lots.php':
            return self.payload(dataset('plots', []))
        if p.path == '/data/lots_kml.php':
            return self.payload(dataset('geometry_' + zone, MISSING_GEOMETRY) if zone else MISSING_GEOMETRY)
        if p.path == '/data/zone-commodites.php':
            return self.payload(dataset('amenities_' + zone, []) if zone else [])
        if p.path == '/liste.php':
            self.path = '/list.html'
            return super().do_GET()
        if p.path.startswith(('/_vendor/tile.openstreetmap.org/', '/offline-satellite/')) and not (ROOT / 'public' / p.path.lstrip('/')).is_file():
            return self.payload(TILE, mime='image/png', cache='public, max-age=604800')
        return super().do_GET()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8000)
    args = parser.parse_args()
    server = ThreadingHTTPServer(('127.0.0.1', args.port), Handler)
    print(f'Local AFI demo: http://127.0.0.1:{args.port}/', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
