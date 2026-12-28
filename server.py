import os
import json
import time
import mimetypes
import threading
import urllib.request
import urllib.error

from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parent
API_KEY = os.environ.get("METEOFRANCE_API_KEY")
PORT = 8000

BASE_URL = "https://public-api.meteofrance.fr/public/DPVigilance/v1"

ROUTES = {
    "/api/vigilance": (
        "/cartevigilance/encours",
        "application/json"
    ),
    "/api/vigilance/bulletin": (
        "/textesvigilance/encours",
        "application/json"
    ),
    "/api/vigilance/carte-aujourdhui": (
        "/vignettenationale-J/encours",
        "image/png"
    ),
    "/api/vigilance/carte-demain": (
        "/vignettenationale-J1/encours",
        "image/png"
    )
}

CACHE = {}
CACHE_LOCK = threading.Lock()
CACHE_DURATION = 180


class NoRedirect(urllib.request.HTTPRedirectHandler):

    def redirect_request(self, *args, **kwargs):
        return None


OPENER = urllib.request.build_opener(NoRedirect())


class ClimoraHandler(BaseHTTPRequestHandler):

    def send_content(self, status, content_type, content):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()

        if self.command != "HEAD":
            self.wfile.write(content)

    def send_json_error(self, status, message):
        content = json.dumps(
            {"error": message},
            ensure_ascii=False
        ).encode("utf-8")

        self.send_content(
            status,
            "application/json; charset=utf-8",
            content
        )

    def serve_api(self, path):

        if not API_KEY:
            self.send_json_error(
                503,
                "Service Météo-France non configuré."
            )
            return

        endpoint, content_type = ROUTES[path]

        try:
            with CACHE_LOCK:
                cached = CACHE.get(path)

                if cached and time.time() - cached[0] < CACHE_DURATION:
                    content = cached[1]

                else:
                    request = urllib.request.Request(
                        BASE_URL + endpoint,
                        headers={
                            "apikey": API_KEY,
                            "Accept": content_type
                        }
                    )

                    with OPENER.open(request, timeout=20) as response:
                        content = response.read(6000001)

                    if len(content) > 6000000:
                        raise ValueError("Réponse trop volumineuse")

                    if content_type == "application/json":
                        json.loads(content)

                    elif content_type == "image/png":
                        if not content.startswith(b"\x89PNG\r\n\x1a\n"):
                            raise ValueError("Image invalide")

                    CACHE[path] = (time.time(), content)

            self.send_content(200, content_type, content)

        except urllib.error.HTTPError as error:

            if error.code == 404:
                self.send_json_error(
                    404,
                    "Ce produit de vigilance est indisponible."
                )
            else:
                self.send_json_error(
                    502,
                    "Météo-France est temporairement indisponible."
                )

        except Exception:
            self.send_json_error(
                502,
                "Impossible de récupérer les données."
            )

    def serve_static(self, path):

        if path in ("/", "/index.html"):
            file = ROOT / "index.html"

        elif path in ("/manifest.webmanifest", "/sw.js"):
            file = ROOT / path.lstrip("/")

        elif path.startswith("/assets/"):

            file = (ROOT / path.lstrip("/")).resolve()

            try:
                file.relative_to(ROOT / "assets")
            except ValueError:
                self.send_error(404)
                return

            allowed = {
                ".css", ".js", ".json", ".png",
                ".jpg", ".jpeg", ".webp", ".svg", ".ico"
            }

            if file.suffix.lower() not in allowed:
                self.send_error(404)
                return

        else:
            self.send_error(404)
            return

        if not file.is_file():
            self.send_error(404)
            return

        content_type = mimetypes.guess_type(file.name)[0]
        if file.suffix == ".webmanifest":
            content_type = "application/manifest+json"

        self.send_content(
            200,
            content_type or "application/octet-stream",
            file.read_bytes()
        )

    def do_GET(self):

        path = unquote(urlsplit(self.path).path)

        if path in ROUTES:
            self.serve_api(path)
        else:
            self.serve_static(path)

    def do_HEAD(self):
        path = unquote(urlsplit(self.path).path)

        if path in ROUTES:
            self.send_error(405)
        else:
            self.serve_static(path)


if __name__ == "__main__":

    print("CLIMORA — Serveur sécurisé")
    print("Port :", PORT)

    if API_KEY:
        print("Clé Météo-France détectée.")
    else:
        print("Attention : clé API absente.")

    server = ThreadingHTTPServer(
        ("0.0.0.0", PORT),
        ClimoraHandler
    )

    server.serve_forever()
