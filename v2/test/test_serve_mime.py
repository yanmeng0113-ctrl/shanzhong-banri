import importlib.util
from functools import partial
from http.client import HTTPConnection
from threading import Thread
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('game_test_server', Path(__file__).with_name('serve.py'))
server = importlib.util.module_from_spec(spec)
spec.loader.exec_module(server)

class MimeTest(unittest.TestCase):
    def test_webp_mime_is_registered_on_server(self):
        self.assertEqual(server.QuietHandler.extensions_map.get('.webp'), 'image/webp')

    def test_webp_response_uses_image_mime(self):
        root = Path(__file__).resolve().parent.parent
        with server.TestServer(('127.0.0.1', 0), partial(server.QuietHandler, directory=str(root))) as httpd:
            thread = Thread(target=httpd.serve_forever, daemon=True)
            thread.start()
            try:
                connection = HTTPConnection('127.0.0.1', httpd.server_port, timeout=5)
                connection.request('HEAD', '/assets/map_foot.webp')
                response = connection.getresponse()
                self.assertEqual(response.status, 200)
                self.assertEqual(response.getheader('Content-Type'), 'image/webp')
                connection.close()
            finally:
                httpd.shutdown()
                thread.join()

if __name__ == '__main__':
    unittest.main()
