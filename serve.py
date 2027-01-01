"""Yerel gelistirme sunucusu: python3 serve.py  ->  http://localhost:5173"""
import http.server, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
    def log_message(self, fmt, *args):
        if args and str(args[1]) >= "400":
            super().log_message(fmt, *args)

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # varsayilan 5, paralel modul isteklerinde baglanti dusuruyor

print("http://localhost:5173")
Server(("127.0.0.1", 5173), Handler).serve_forever()
