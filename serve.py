"""Zero-dependency HTTP server with gzip compression for the web dictionary."""

import argparse
import gzip
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
import posixpath
import urllib.parse

WEB_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "web")
COMPRESSIBLE_EXTS = {".json", ".js", ".mjs", ".css", ".html", ".svg", ".txt", ".csv"}


class GzipDictionaryHandler(SimpleHTTPRequestHandler):
    """Serve static files from web/ with transparent gzip for text/JSON assets."""

    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".csv": "text/csv; charset=utf-8",
    }

    def translate_path(self, path: str) -> str:
        clean_path = urllib.parse.urlparse(path).path
        clean_path = posixpath.normpath(urllib.parse.unquote(clean_path))
        parts = [p for p in clean_path.split("/") if p and p not in (".", "..")]
        return os.path.join(WEB_DIR, *parts)

    def do_GET(self) -> None:
        fs_path = self.translate_path(self.path)
        if os.path.isdir(fs_path):
            index_path = os.path.join(fs_path, "index.html")
            if os.path.isfile(index_path):
                fs_path = index_path
            else:
                super().do_GET()
                return

        if not os.path.isfile(fs_path):
            self.send_error(HTTPStatus.NOT_FOUND, "File not found")
            return

        _, ext = os.path.splitext(fs_path.lower())
        accept_encoding = self.headers.get("Accept-Encoding", "")
        use_gzip = "gzip" in accept_encoding and ext in COMPRESSIBLE_EXTS

        with open(fs_path, "rb") as f_in:
            raw_bytes = f_in.read()

        body = gzip.compress(raw_bytes, compresslevel=6) if use_gzip else raw_bytes
        ctype = self.guess_type(fs_path)

        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        if use_gzip:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(body)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Serve the Devanagari Pashto Dictionary web app."
    )
    parser.add_argument(
        "--host",
        default="127.0.0.1",
        help="Bind host (default: 127.0.0.1).",
    )
    parser.add_argument(
        "--port",
        type=int,
        default=8000,
        help="Bind port (default: 8000).",
    )
    args = parser.parse_args()

    server = ThreadingHTTPServer((args.host, args.port), GzipDictionaryHandler)
    print(
        "Serving Devanagari Pashto Dictionary at http://%s:%d"
        % (args.host, args.port)
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
