"""
Database initialization script.
- When USE_SQLITE=true (default): creates sqlite:///./ifrs9_data.db in the backend
  directory and all tables. No MySQL required.
- When USE_SQLITE=false: creates the MySQL database ifrs9_validation if it does
  not exist, then creates all tables.
- Seeds sample validation runs if the table is empty.
Run from the backend directory:
  python init_db.py
  or
  python manage.py initdb
"""
import sys
from datetime import date, datetime, timedelta

# Ensure backend root is on path
sys.path.insert(0, ".")

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session
from app.config import settings
from app.database import engine, Base, SessionLocal
from app.models import validation_models  # noqa: F401 - register models with Base
from app.models.validation_models import ValidationRun, ValidationStatus


def create_mysql_database_if_not_exists():
    """Create MySQL database ifrs9_validation if it does not exist. No-op when USE_SQLITE=true."""
    if settings.USE_SQLITE:
        return
    db_name = settings.DB_NAME
    url_without_db = (
        f"mysql+pymysql://{settings.DB_USER}:{settings.DB_PASSWORD}"
        f"@{settings.DB_HOST}:{settings.DB_PORT}/"
    )
    try:
        server_engine = create_engine(url_without_db, isolation_level="AUTOCOMMIT")
        with server_engine.connect() as conn:
            conn.execute(text(f"CREATE DATABASE IF NOT EXISTS `{db_name}`"))
        server_engine.dispose()
        print(f"Database '{db_name}' is ready.")
    except Exception as e:
        print(f"Warning: Could not ensure database exists: {e}")
        print("If using MySQL, create it manually: CREATE DATABASE IF NOT EXISTS ifrs9_validation;")


def seed_validation_runs():
    """Seed sample validation runs if the table is empty."""
    db = SessionLocal()
    try:
        count = db.query(ValidationRun).count()
        if count > 0:
            print(f"Validation runs table already has {count} row(s). Skipping seed.")
            return
        today = date.today()
        samples = [
            ValidationRun(
                run_date=today,
                fic_mis_date=today,
                run_key=1,
                validation_status=ValidationStatus.PASS,
                total_exceptions=0,
                created_by="system",
                created_date=datetime.utcnow()
            ),
            ValidationRun(
                run_date=today - timedelta(days=1),
                fic_mis_date=today - timedelta(days=1),
                run_key=1,
                validation_status=ValidationStatus.PASS,
                total_exceptions=2,
                created_by="system",
                created_date=datetime.utcnow() - timedelta(days=1)
            ),
            ValidationRun(
                run_date=today - timedelta(days=7),
                fic_mis_date=today - timedelta(days=7),
                run_key=1,
                validation_status=ValidationStatus.WARNING,
                total_exceptions=5,
                created_by="system",
                created_date=datetime.utcnow() - timedelta(days=7)
            ),
            ValidationRun(
                run_date=today - timedelta(days=14),
                fic_mis_date=today - timedelta(days=14),
                run_key=1,
                validation_status=ValidationStatus.PASS,
                total_exceptions=0,
                created_by="system",
                created_date=datetime.utcnow() - timedelta(days=14)
            ),
            ValidationRun(
                run_date=today - timedelta(days=21),
                fic_mis_date=today - timedelta(days=21),
                run_key=1,
                validation_status=ValidationStatus.FAIL,
                total_exceptions=12,
                created_by="system",
                created_date=datetime.utcnow() - timedelta(days=21)
            ),
        ]
        for run in samples:
            db.add(run)
        db.commit()
        print(f"Seeded {len(samples)} validation runs.")
    except Exception as e:
        db.rollback()
        print(f"Warning: Could not seed validation runs: {e}")
    finally:
        db.close()


def init_db():
    """Create database (if MySQL) and all tables. Seed validation runs if empty."""
    if settings.USE_SQLITE:
        print("Using SQLite: ifrs9_data.db")
    create_mysql_database_if_not_exists()
    Base.metadata.create_all(bind=engine)
    print("Database tables created successfully.")
    seed_validation_runs()


if __name__ == "__main__":
    init_db()
