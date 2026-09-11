import urllib.request, json, urllib.error

data = json.dumps({"username": "Desperado", "password": "Admin1234!"}).encode()
url = "http://localhost:3000/api/token/"

try:
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})
    resp = urllib.request.urlopen(req, timeout=10)
    body = resp.read().decode()
    print(f"SUCCESS: HTTP {resp.getcode()}")
    print(f"BODY: {body[:500]}")
except urllib.error.HTTPError as e:
    print(f"HTTP ERROR {e.code}")
    try:
        body = e.read().decode("utf-8", errors="replace")
        print(f"RESPONSE BODY: {body[:1000]}")
    except Exception as re:
        print(f"Could not read body: {re}")
    for k, v in e.headers.items():
        print(f"  {k}: {v}")
except Exception as e:
    print(f"ERROR: {e}")