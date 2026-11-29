"""Shared hardening for the three loopback-only development servers.

Provides:
- Host header allow-list (blocks DNS-rebinding pages from reading local data);
- a consistent set of security headers and an anonymous Server header;
- gzip for compressible responses (also works around local HTTP filters that
  intermittently truncate large uncompressed transfers on ports 8000-8005);
- static file serving without directory listings, with revalidation caching.

This is defence in depth for a local demo, not a production web server.
"""
import email.utils
import gzip
import os
import re
import threading
from http.server import SimpleHTTPRequestHandler
from io import BytesIO

ALLOWED_HOSTS = frozenset({'127.0.0.1', 'localhost', '[::1]'})
COMPRESSIBLE = re.compile(r'^(?:text/|application/(?:javascript|x-javascript|json|xml|geo\+json|manifest\+json)|image/svg\+xml)')
_GZIP_PART = re.compile(r'\s*gzip\s*(?:;\s*q\s*=\s*(?:0?\.\d*[1-9]\d*|1(?:\.0*)?))?\s*')
_GZIP_CACHE = {}
_GZIP_LOCK = threading.Lock()
_GZIP_CACHE_LIMIT = 64


def accepts_gzip(header):
    """True when the Accept-Encoding header allows gzip with a non-zero q value."""
    return any(_GZIP_PART.fullmatch(part) for part in (header or '').lower().split(','))


def host_allowed(header):
    host = (header or '').strip().lower()
    if not host:
        return False
    if host.startswith('['):
        name = host.split(']', 1)[0] + ']'
    else:
        name = host.rsplit(':', 1)[0]
    return name in ALLOWED_HOSTS


def _gzip_file(path, stat):
    key = (path, stat.st_mtime_ns, stat.st_size)
    with _GZIP_LOCK:
        body = _GZIP_CACHE.get(key)
    if body is None:
        with open(path, 'rb') as handle:
            body = gzip.compress(handle.read(), compresslevel=6, mtime=0)
        with _GZIP_LOCK:
            if len(_GZIP_CACHE) >= _GZIP_CACHE_LIMIT:
                _GZIP_CACHE.pop(next(iter(_GZIP_CACHE)))
            _GZIP_CACHE[key] = body
    return body


class SecureMixin:
    """Mix into a BaseHTTPRequestHandler subclass (place it first in the bases)."""
    server_version = 'AFI-local'
    sys_version = ''
    csp = "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    frame_options = 'DENY'          # None only for a page whose CSP frame-ancestors names its allowed parents
    permissions_policy = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'

    def parse_request(self):
        self._static_response = False
        if not super().parse_request():
            return False
        if not host_allowed(self.headers.get('Host')):
            self.send_error(421, 'Misdirected Request', 'Host not allowed for this local server')
            return False
        return True

    def send_response(self, code, message=None):
        self._cache_control_sent = False
        super().send_response(code, message)

    def send_header(self, keyword, value):
        if keyword.lower() == 'cache-control':
            self._cache_control_sent = True
        super().send_header(keyword, value)

    def end_headers(self):
        if not getattr(self, '_cache_control_sent', False):
            self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Security-Policy', self.csp)
        self.send_header('X-Content-Type-Options', 'nosniff')
        if self.frame_options:
            self.send_header('X-Frame-Options', self.frame_options)
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        self.send_header('Permissions-Policy', self.permissions_policy)
        super().end_headers()

    def send_body(self, body, status=200, content_type='application/json; charset=utf-8', cache='no-store'):
        """Send a complete in-memory response, gzip-compressed when worthwhile."""
        compress = len(body) >= 1024 and COMPRESSIBLE.match(content_type) and accepts_gzip(self.headers.get('Accept-Encoding'))
        if compress:
            body = gzip.compress(body, compresslevel=6, mtime=0)
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        if compress:
            self.send_header('Content-Encoding', 'gzip')
        self.send_header('Vary', 'Accept-Encoding')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', cache)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def drain_small_body(self):
        """Read a small declared body so Windows delivers the reply before closing."""
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if 0 < length <= 65536:
                self.connection.settimeout(2)
                self.rfile.read(length)
        except (ValueError, OSError):
            pass


class StaticHandler(SecureMixin, SimpleHTTPRequestHandler):
    """Static files: no directory listing, gzip, Last-Modified revalidation."""
    long_cache_prefixes = ()

    def cache_policy(self):
        path = self.path.split('?', 1)[0]
        if any(path.startswith(prefix) for prefix in self.long_cache_prefixes):
            return 'public, max-age=604800'
        return 'no-cache'

    def list_directory(self, path):
        self.send_error(404, 'File not found')
        return None

    def send_head(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path):
            index = os.path.join(path, 'index.html')
            if not os.path.isfile(index):
                self.send_error(404, 'File not found')
                return None
            if not self.path.split('?', 1)[0].endswith('/'):
                return super().send_head()  # standard trailing-slash redirect
            path = index
        content_type = self.guess_type(path)
        if not (os.path.isfile(path) and COMPRESSIBLE.match(content_type) and accepts_gzip(self.headers.get('Accept-Encoding'))):
            return super().send_head()
        try:
            stat = os.stat(path)
            if stat.st_size < 1024:
                return super().send_head()
            since = self.headers.get('If-Modified-Since')
            if since and not self.headers.get('If-None-Match'):
                try:
                    if int(stat.st_mtime) <= email.utils.parsedate_to_datetime(since).timestamp():
                        self.send_response(304)
                        self.send_header('Vary', 'Accept-Encoding')
                        self.send_header('Cache-Control', self.cache_policy())
                        self.end_headers()
                        return None
                except (TypeError, ValueError, OverflowError, IndexError):
                    pass
            body = _gzip_file(path, stat)
        except OSError:
            self.send_error(404, 'File not found')
            return None
        self.send_response(200)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Encoding', 'gzip')
        self.send_header('Vary', 'Accept-Encoding')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Last-Modified', self.date_time_string(stat.st_mtime))
        self.end_headers()
        return BytesIO(body)

    def end_headers(self):
        # SimpleHTTPRequestHandler file responses: allow cheap revalidation.
        if not getattr(self, '_cache_control_sent', False) and getattr(self, '_static_response', False):
            self.send_header('Cache-Control', self.cache_policy())
        super().end_headers()

    def do_GET(self):
        self._static_response = True
        return super().do_GET()

    def do_HEAD(self):
        self._static_response = True
        return super().do_HEAD()

    def send_error(self, code, message=None, explain=None):
        self._static_response = False
        super().send_error(code, message, explain)
