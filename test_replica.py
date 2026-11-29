import unittest, json, threading, tempfile, urllib.request, urllib.error, sys
from pathlib import Path
import mirror, collect_gis
sys.path.insert(0,str(Path(__file__).parent/'gis'))
import server as gis
from http.server import ThreadingHTTPServer
class Tests(unittest.TestCase):
    def test_local_security_headers(self):
        for handler in (mirror.Handler, gis.Handler):
            with self.subTest(handler=handler):
                s=ThreadingHTTPServer(('127.0.0.1',0),handler)
                thread=threading.Thread(target=s.serve_forever,daemon=True);thread.start()
                try:
                    with urllib.request.urlopen('http://127.0.0.1:'+str(s.server_port)+'/') as response:
                        self.assertEqual(response.headers.get('X-Content-Type-Options'),'nosniff')
                        csp = response.headers.get('Content-Security-Policy','')
                        if handler is gis.Handler and gis.PARENTS:
                            # La carte s'affiche à côté de la bulle Dalila : seulement dans le site déclaré, jamais « * »
                            self.assertIn('frame-ancestors ' + ' '.join(gis.PARENTS) + ';', csp)
                            self.assertNotIn('*', csp.split('frame-ancestors ',1)[1].split(';',1)[0])
                            self.assertIsNone(response.headers.get('X-Frame-Options'))
                        else:
                            self.assertIn("frame-ancestors 'none'", csp)
                            self.assertEqual(response.headers.get('X-Frame-Options'), 'DENY')
                        self.assertEqual(response.headers.get('Referrer-Policy'),'no-referrer')
                        if handler is gis.Handler:
                            scripts = response.headers['Content-Security-Policy'].split('script-src ',1)[1].split(';',1)[0]
                            self.assertNotIn("'unsafe-inline'", scripts)
                            self.assertNotIn("'unsafe-eval'", scripts)
                finally:
                    s.shutdown();s.server_close();thread.join()
    def test_gis_scripts_are_external_and_use_supported_jquery(self):
        from bs4 import BeautifulSoup
        for page in ('index.html','list.html'):
            html=(Path(__file__).parent/'gis'/'public'/page).read_text(encoding='utf-8')
            soup=BeautifulSoup(html,'html.parser')
            self.assertFalse([s for s in soup.find_all('script') if not s.get('src') and s.get_text().strip()])
            sources=[s.get('src','') for s in soup.find_all('script')]
            self.assertTrue(any('jquery-3.8.0.min.js' in src for src in sources))
            self.assertFalse(any('jquery-2.2.3.min.js' in src for src in sources))
            self.assertFalse(any('/bootstrap/js/bootstrap' in src for src in sources))
    def test_gis_search_controls_have_accessible_names(self):
        from bs4 import BeautifulSoup
        soup=BeautifulSoup((Path(__file__).parent/'gis'/'public'/'index.html').read_text(encoding='utf-8'),'html.parser')
        self.assertEqual(soup.html.get('lang'),'fr')
        self.assertNotIn('user-scalable=no',soup.find('meta',attrs={'name':'viewport'})['content'])
        for identifier in ('apps_SearchInput','range-superficie','range-prix'):
            self.assertIsNotNone(soup.find('label',attrs={'for':identifier}),identifier)
        for identifier in ('apps_BtnCancel','apps_BtnCancelFilter'):
            self.assertTrue(soup.find('button',id=identifier).get('aria-label'),identifier)
    def test_rewrite(self):
        original=b'<html><body><a href="/fr/nos-services/">Services</a><a href="https://afi.e-industrie.gov.tn/">GIS</a><a href="https://example.com/login">External</a><form action="https://www.afi.nat.tn/submit"><input type="email"><button>Send</button></form><script src="https://example.com/a.js"></script><img src="../wp-content/a.png"></body></html>'
        out=mirror.parse_html(original,'https://www.afi.nat.tn/fr/page-daccueil/').decode()
        for x in ('/fr/nos-services/','http://127.0.0.1:8001/','/_external?','/_disabled','disabled=','COPIE LOCALE NON OFFICIELLE','/fr/wp-content/a.png'):self.assertIn(x,out)
        self.assertNotIn('https://example.com/a.js',out)
    def test_css(self):
        self.assertIn('/wp-content/img/a.png',mirror.css_transform('a{background:url(../img/a.png)}','https://www.afi.nat.tn/wp-content/css/site.css'))
    def test_har_import_replay(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t);old=(mirror.STORE,mirror.MANIFEST);mirror.STORE=root;mirror.MANIFEST=root/'manifest.json'
            try:
                p=root/'test.har';p.write_text(json.dumps({'log':{'entries':[{'request':{'method':'GET','url':'https://www.afi.nat.tn/fr/page-daccueil/'},'response':{'status':200,'content':{'mimeType':'text/html','text':'<html><body>Example capture</body></html>'}}}]}}));mirror.import_har(p)
                self.check_server(mirror.Handler,[('/fr/page-daccueil/',200,b'Example capture'),('/unknown/',404,b'Resource not captured'),('/_coverage',200,b'1 institutional HTML pages captured')])
            finally:mirror.STORE,mirror.MANIFEST=old
    def check_server(self,handler,routes):
        s=ThreadingHTTPServer(('127.0.0.1',0),handler);thread=threading.Thread(target=s.serve_forever,daemon=True);thread.start();base='http://127.0.0.1:'+str(s.server_port)
        try:
            for path,status,needle in routes:
                try:r=urllib.request.urlopen(base+path,timeout=5)
                except urllib.error.HTTPError as e:r=e
                self.assertEqual(r.status,status);self.assertIn(needle,r.read())
            with self.assertRaises(urllib.error.HTTPError) as e:urllib.request.urlopen(urllib.request.Request(base+'/',data=b'test'),timeout=5)
            self.assertEqual(e.exception.code,405)
        finally:s.shutdown();s.server_close();thread.join()
    def test_gis_routes(self):
        self.check_server(gis.Handler,[('/',200,b'COPIE LOCALE NON OFFICIELLE'),('/apps-lots.php',200,b'ZONE_ID'),('/data/lots.php',200,b'LOT_ID'),('/data/lots_kml.php?zone_id=930607',200,b'MultiPolygon'),('/data/zone-commodites.php?zone_id=930607',200,b'COM_ID'),('/data/lots_kml.php?zone_id=0',200,b'local_capture_missing'),('/liste.php',200,b'html')])
    def test_data(self):
        z=gis.DATA['zones'];p=gis.DATA['plots'];self.assertEqual(len(z),47);self.assertEqual(len(p),720);self.assertEqual(len({str(x['LOT_ID']) for x in p}),720);self.assertTrue({str(x['ZONE_ID']) for x in p}<={str(x['ZONE_ID']) for x in z})
    def test_sanitize(self):
        d={'type':'FeatureCollection','features':[{'type':'Feature','geometry':None,'properties':{'LOT_ID':1,'PROMOTEUR':'private'}}]};self.assertEqual(collect_gis.sanitize_geo(d)['features'][0]['properties'],{'LOT_ID':1})
if __name__=='__main__':unittest.main(verbosity=2)
