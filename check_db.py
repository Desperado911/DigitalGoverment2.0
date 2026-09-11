import sqlite3
db = r'C:\desperado\CODE\DigitalGoverment2.0-main\db.sqlite3'
conn = sqlite3.connect(db)
cur = conn.cursor()

# Все таблицы
cur.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
print("=== Tables ===")
tables = [t[0] for t in cur.fetchall()]
for t in tables:
    print(t)

# Пользователи
print("")
user_tables = [t for t in tables if 'user' in t.lower() or 'account' in t.lower() or 'auth' in t.lower()]
print(f"=== User-like tables: {user_tables} ===")
for ut in user_tables:
    try:
        cur.execute(f"SELECT * FROM {ut} LIMIT 5")
        cols = [d[0] for d in cur.description]
        print(f"\n--- {ut} ---")
        print(" | ".join(cols))
        for row in cur.fetchall():
            print(" | ".join(str(x)[:30] for x in row))
    except Exception as e:
        print(f"Error: {e}")
conn.close()
