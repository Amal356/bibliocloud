import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./catalog.db")
JWT_SECRET = os.getenv("JWT_SECRET", "")
NOTIFICATION_URL = os.getenv("NOTIFICATION_URL", "http://localhost:3003")
INTERNAL_TOKEN = os.getenv("INTERNAL_TOKEN", "")
LOAN_DAYS = int(os.getenv("LOAN_DAYS", "14"))
