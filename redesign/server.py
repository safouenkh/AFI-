"""Local read-only development server, not intended for public deployment."""
import argparse
import base64
import json
import re
import sys
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))
import catalog  # noqa: E402
from local_http import StaticHandler  # noqa: E402

GIS = ROOT.parent / 'gis' / 'public'
EMPTY_TILE = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==')
TILE = re.compile(r'/gis-assets/_vendor/tile\.openstreetmap\.org/\d{1,2}/\d{1,7}/\d{1,7}\.png')


def dalila_origin():
    """Origin of the Dalila chat API, read from <meta name="dalila-api"> in index.html (single source of truth).
    The bubble (dalila-bulle.js) calls this API; the CSP allows it and nothing else."""
    html = (ROOT / 'public' / 'index.html').read_text(encoding='utf-8')
    m = re.search(r'<meta name="dalila-api" content="(https?://[A-Za-z0-9.:\[\]-]+)/', html)
    return m.group(1) if m else ''


DALILA = dalila_origin()


def carte_origin():
    """Origin of the interactive lot map shown next to the Dalila chat (<meta name="carte-afi"> in index.html)."""
    html = (ROOT / 'public' / 'index.html').read_text(encoding='utf-8')
    m = re.search(r'<meta name="carte-afi" content="(https?://[A-Za-z0-9.:\[\]-]+)/', html)
    return m.group(1) if m else ''


CARTE = carte_origin()


class Handler(StaticHandler):
    # img-src : la mascotte de Dalila est servie par l'API de Dalila (même origine que connect-src)
    # frame-src : seulement la carte des lots, pilotée par la bulle (dalila-pont.js côté carte)
    # media-src blob: : la réponse lue à voix haute par la bulle (audio construit dans la page, jamais d'URL externe)
    csp = ("default-src 'self'; script-src 'self'; style-src 'self'; media-src 'self' blob:; "
           f"img-src 'self' data:{(' ' + DALILA) if DALILA else ''}; "
           f"frame-src {CARTE if CARTE else chr(39) + 'none' + chr(39)}; "
           f"connect-src 'self'{(' ' + DALILA) if DALILA else ''}; font-src 'self'; object-src 'none'; base-uri 'none'; "
           "form-action 'none'; frame-ancestors 'none'; worker-src 'none'; manifest-src 'self'")
    long_cache_prefixes = ('/animation/', '/gis-assets/_vendor/')
    # Micro autorisé pour la page elle-même seulement : la bulle Dalila transcrit la question parlée (après accord)
    permissions_policy = 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()'

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / 'public'), **kwargs)

    def json_response(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False, allow_nan=False).encode('utf-8')
        self.send_body(body, status)

    def do_POST(self):
        self.drain_small_body()
        self.json_response({'erreur': 'Démonstration en lecture seule'}, 405)

    do_PUT = do_PATCH = do_DELETE = do_POST

    def do_HEAD(self):
        if urlsplit(self.path).path.startswith('/api/'):
            return self.json_response({'erreur': 'Méthode non prise en charge'}, 405)
        return self.serve_static(head=True)

    def do_GET(self):
        url = urlsplit(self.path)
        path = url.path
        if path.startswith('/api/'):
            return self.api(path, url.query)
        return self.serve_static()

    def api(self, path, query):
        try:
            if path == '/api/terrains':
                return self.json_response(catalog.find_lots(parse_qs(query, keep_blank_values=True, max_num_fields=20)))
            if path == '/api/zones':
                return self.json_response({'elements': catalog.get_zones(), 'provenance': catalog.PROVENANCE})
            if path.startswith('/api/terrain/'):
                return self.json_response({'element': catalog.get_lot(path.rsplit('/', 1)[-1]), 'provenance': catalog.PROVENANCE})
            if path.startswith('/api/geometrie/'):
                return self.json_response(catalog.get_geometry(path.rsplit('/', 1)[-1]))
            return self.json_response({'erreur': 'Ressource inconnue'}, 404)
        except ValueError as exc:
            return self.json_response({'erreur': str(exc)}, 400)
        except KeyError:
            return self.json_response({'erreur': 'Ressource inconnue'}, 404)
        except Exception:  # never leak a traceback or drop the connection
            self.log_error('Erreur interne sur %s', path)
            return self.json_response({'erreur': 'Erreur interne'}, 500)

    def serve_static(self, head=False):
        path = urlsplit(self.path).path
        if path.startswith('/gis-assets/'):
            if TILE.fullmatch(path) and not (GIS / path[len('/gis-assets/'):]).is_file():
                return self.send_body(EMPTY_TILE, 200, 'image/png', cache='public, max-age=604800')
            self.directory = str(GIS)
            self.path = path[len('/gis-assets'):]
        return super().do_HEAD() if head else super().do_GET()

    def cache_policy(self):
        # self.path has been rewritten for /gis-assets/ requests; vendor files are versioned.
        if self.directory == str(GIS) and self.path.startswith('/_vendor/'):
            return 'public, max-age=604800'
        return super().cache_policy()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8002)
    args = parser.parse_args()
    httpd = ThreadingHTTPServer(('127.0.0.1', args.port), Handler)
    print(f'Refonte locale AFI : http://127.0.0.1:{args.port}/', flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        httpd.server_close()
