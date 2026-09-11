import urllib.request, json, urllib.error

# Шаг 1: POST /api/token/ через Next.js proxy
data = json.dumps({"username": "Desperado", "password": "Admin1234!"}).encode()
req = urllib.request.Request(
    "http://localhost:3000/api/token/",
    data=data,
    headers={"Content-Type": "application/json"}
)
try:
    resp = urllib.request.urlopen(req, timeout=10)
    body = json.loads(resp.read().decode())
    access = body.get("access", "")
    print(f"STEP 1 - Login: HTTP {resp.getcode()} | access={access[:30]}...")

    # Шаг 2: GET /api/me/ с токеном
    req2 = urllib.request.Request(
        "http://localhost:3000/api/me/",
        headers={"Authorization": f"Bearer {access}"}
    )
    resp2 = urllib.request.urlopen(req2, timeout=10)
    me = json.loads(resp2.read().decode())
    print(f"STEP 2 - /me/: HTTP {resp2.getcode()} | username={me.get('username')} | is_superuser={me.get('is_superuser')}")

    # Шаг 3: GET /api/residents/
    req3 = urllib.request.Request(
        "http://localhost:3000/api/residents/",
        headers={"Authorization": f"Bearer {access}"}
    )
    resp3 = urllib.request.urlopen(req3, timeout=10)
    residents = json.loads(resp3.read().decode())
    count = len(residents) if isinstance(residents, list) else residents.get("count", "?")
    print(f"STEP 3 - /residents/: HTTP {resp3.getcode()} | count={count}")

except urllib.error.HTTPError as e:
    body = e.read().decode("utf-8", errors="replace")
    print(f"HTTP ERROR {e.code}: {body[:300]}")
except Exception as e:
    print(f"ERROR: {e}")