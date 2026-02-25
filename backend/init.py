import sqlite3

# Database Setup (SQLite)
def init_db():
    conn = sqlite3.connect("zahi_pos.db")
    cursor = conn.cursor()
    # Create a simple users table for testing
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE,
            password TEXT
        )
    """)
    # Insert a default admin if not exists
    cursor.execute("INSERT OR IGNORE INTO users (username, password) VALUES (?, ?)", ("admin", "1234"))
    conn.commit()
    conn.close()