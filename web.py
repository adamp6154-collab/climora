import json
import time
import threading
import urllib.request
import urllib.error

from flask import Flask, Response, request, send_file, abort
from server import ROOT, API_KEY, ROUTES, BASE_URL, NoRedirect

app = Flask(__name__, static_folder=None)
cache = {}
locks = {route: threading.Lock() for route in ROUTES}

@app.after_request
def security_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(self), camera=(), microphone=()"
    return response

def root_file(name, mime):
    target = (ROOT / name).resolve()
    if target.parent != ROOT or not target.is_file():
        abort(404)
    return send_file(target, mimetype=mime)

@app.get("/")
@app.get("/index.html")
def index():
    return root_file("index.html", "text/html")

@app.get("/manifest.webmanifest")
def manifest():
    return root_file("manifest.webmanifest", "application/manifest+json")

@app.get("/sw.js")
def service_worker():
    return root_file("sw.js", "application/javascript")

@app.get("/assets/<path:name>")
def assets(name):
    target = (ROOT / "assets" / name).resolve()

    try:
        relative = target.relative_to(ROOT / "assets")
    except ValueError:
        abort(404)

    allowed = {".css",".js",".json",".png",".jpg",".jpeg",".webp",".svg",".ico"}

    if any(part.startswith(".") for part in relative.parts):
        abort(404)

    if not target.is_file() or target.suffix.lower() not in allowed:
        abort(404)

    return send_file(target)

@app.get("/healthz")
def health():
    return {"status": "ok"}

@app.get("/api/vigilance")
@app.get("/api/vigilance/<product>")
def vigilance(product=None):
    path = request.path

    if path not in ROUTES:
        abort(404)

    if request.method != "GET":
        abort(405)

    if not API_KEY:
        return {"error": "Service Météo-France non configuré."}, 503

    with locks[path]:
        saved = cache.get(path)

        if saved and saved[0] > time.monotonic():
            return Response(saved[3], status=saved[1], content_type=saved[2])

        endpoint, mime = ROUTES[path]

        try:
            req = urllib.request.Request(
                BASE_URL + endpoint,
                headers={"apikey": API_KEY, "Accept": mime}
            )

            opener = urllib.request.build_opener(NoRedirect())

            with opener.open(req, timeout=15) as result:
                data = result.read(6000001)

            if len(data) > 6000000:
                raise ValueError("Réponse trop volumineuse")

            if mime == "application/json":
                json.loads(data)
            elif mime == "image/png" and not data.startswith(b"\x89PNG\r\n\x1a\n"):
                raise ValueError("Image invalide")

            status = 200
            duration = 180

        except urllib.error.HTTPError as error:
            status = 404 if error.code == 404 else 502
            error.close()
            mime = "application/json"
            data = json.dumps({"error": "Produit de vigilance indisponible."}).encode()
            duration = 30

        except Exception:
            status = 502
            mime = "application/json"
            data = json.dumps({"error": "Service temporairement indisponible."}).encode()
            duration = 30

        cache[path] = (time.monotonic()+duration, status, mime, data)
        return Response(data, status=status, content_type=mime)
