import urllib.request, json

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def http_error_302(self, req, fp, code, msg, hdrs):
        raise urllib.error.HTTPError(req.full_url, code, msg, hdrs, fp)
    def http_error_301(self, req, fp, code, msg, hdrs):
        raise urllib.error.HTTPError(req.full_url, code, msg, hdrs, fp)
    def http_error_308(self, req, fp, code, msg, hdrs):
        raise urllib.error.HTTPError(req.full_url, code, msg, hdrs, fp)

opener = urllib.request.build_opener(NoRedirect)
data = json.dumps({"username": "Desperado", "password": "Admin1234!"}).encode()

for url in ["http://localhost:3000/api/token/", "http://localhost:3000/api/token"]:
    try:
        req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})
        resp = opener.open(req, timeout=10)
        body = resp.read().decode()
        has_tokens = "access" in body and "refresh" in body
        print(f"SUCCESS {url}: HTTP {resp.getcode()} tokens_received={has_tokens}")
    except urllib.error.HTTPError as e:
        loc = e.headers.get("Location", "no-location")
        print(f"HTTP {e.code} {url} -> Location: {loc}")
    except Exception as e:
        print(f"ERROR {url}: {e}")