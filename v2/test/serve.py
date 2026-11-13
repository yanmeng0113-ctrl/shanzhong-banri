"""Serve v2 locally for regression tests without filling an unattended log pipe."""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class TestServer(ThreadingHTTPServer):
    request_queue_size = 128


class QuietHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.webp': 'image/webp'}

    def log_message(self, format, *args):
        pass


def main():
    parser = ArgumentParser(description='Serve the local game for testing.')
    parser.add_argument('--port', type=int, default=18940)
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    handler = partial(QuietHandler, directory=str(root))
    with TestServer(('127.0.0.1', args.port), handler) as server:
        print(f'Local test server: http://127.0.0.1:{args.port}/', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
