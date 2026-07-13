"""
QMAP Database Migration Script
===============================
Use this to transfer ALL database data + media files to another VM.

How to use:
  STEP 1 (on this machine): python migrate_data.py --export
  STEP 2: Copy the generated 'qmap_data_export' folder to the new VM
  STEP 3 (on new VM):       python migrate_data.py --import

"""

import os
import sys
import shutil
import json
import zipfile
from datetime import datetime
from pathlib import Path

# -- Config -----------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent
EXPORT_DIR = BASE_DIR / "qmap_data_export"
MEDIA_SRC = BASE_DIR / "media"
DB_FILE = BASE_DIR / "db.sqlite3"

FIXTURE_FILE = EXPORT_DIR / "db_fixture.json"
MEDIA_ZIP = EXPORT_DIR / "media_files.zip"
METADATA_FILE = EXPORT_DIR / "metadata.json"


def run_django(cmd):
    """Run a Django manage.py command and return (returncode, stdout, stderr)."""
    import subprocess, shlex
    manage_py = BASE_DIR / "manage.py"
    # Use list form to handle spaces in paths correctly
    full_cmd = [sys.executable, str(manage_py)] + shlex.split(cmd)
    result = subprocess.run(
        full_cmd, capture_output=True, text=True, cwd=BASE_DIR
    )
    return result.returncode, result.stdout, result.stderr


def check_django():
    """Verify Django is importable."""
    try:
        os.environ.setdefault("DJANGO_SETTINGS_MODULE", "qmap_backend.settings")
        import django
        django.setup()
        return True
    except ImportError:
        return False


def get_db_engine():
    """Return the active database engine name from Django settings."""
    try:
        from django.conf import settings
        return settings.DATABASES['default']['ENGINE']
    except Exception:
        return "unknown"


def get_db_name():
    """Return the active database name from Django settings."""
    try:
        from django.conf import settings
        return str(settings.DATABASES['default'].get('NAME', '?'))
    except Exception:
        return "unknown"


# -- Export -----------------------------------------------------------------


def do_export():
    """Export database using Django dumpdata + package media files."""
    if not DB_FILE.exists():
        print(f"[ERROR] Database not found at: {DB_FILE}")
        sys.exit(1)

    EXPORT_DIR.mkdir(parents=True, exist_ok=True)

    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print("")
    print("=" * 60)
    print(f"  QMAP Data Export - {timestamp}")
    print("=" * 60)
    print("")

    # -- Method 1: Try Django dumpdata (best) -------------------------------
    if check_django():
        print("[1/3] Using Django dumpdata to export database...")
        apps = [
            "auth",
            "authtoken",
            "accounts",
            "context_audit",
            "admin",
            "contenttypes",
            "sessions",
        ]
        app_string = " ".join(apps)
        rc, out, err = run_django(
            f"dumpdata --natural-primary --natural-foreign --indent 2 {app_string}"
        )

        if rc == 0 and out.strip():
            FIXTURE_FILE.write_text(out, encoding="utf-8")
            fixture_size = len(out)
            print(f"  [OK] Exported {fixture_size:,} bytes to {FIXTURE_FILE.name}")
        else:
            print(f"  [FAIL] Django dumpdata failed (rc={rc})")
            if err:
                print(f"    stderr: {err[:500]}")
            print("  -> Falling back to direct SQLite copy...")
            shutil.copy2(DB_FILE, EXPORT_DIR / "db.sqlite3")
            print(f"  [OK] Copied SQLite file ({DB_FILE.stat().st_size:,} bytes)")
    else:
        print("[1/3] Django not available -- copying raw SQLite file instead...")
        shutil.copy2(DB_FILE, EXPORT_DIR / "db.sqlite3")
        print(f"  [OK] Copied ({DB_FILE.stat().st_size:,} bytes)")

    # -- Package media files -------------------------------------------------
    print("")
    print("[2/3] Packaging media files...")
    if MEDIA_SRC.exists() and any(MEDIA_SRC.iterdir()):
        with zipfile.ZipFile(MEDIA_ZIP, "w", zipfile.ZIP_DEFLATED) as zf:
            for fpath in MEDIA_SRC.rglob("*"):
                if fpath.is_file():
                    arcname = str(fpath.relative_to(MEDIA_SRC))
                    zf.write(fpath, arcname)
        media_count = len(zipfile.ZipFile(MEDIA_ZIP).namelist())
        print(f"  [OK] Packaged {media_count} files -> {MEDIA_ZIP.name}")
    else:
        print("  (no media files found -- skipping)")

    # -- Write metadata ------------------------------------------------------
    metadata = {
        "export_date": timestamp,
        "db_file": str(DB_FILE.name),
        "db_size_bytes": DB_FILE.stat().st_size,
        "django_used": check_django(),
        "media_included": MEDIA_ZIP.exists(),
        "instructions": (
            "Copy this entire folder to the new VM, then run: "
            "python migrate_data.py --import"
        ),
    }
    METADATA_FILE.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    print("")
    print("=" * 60)
    print(f"  Export complete! Folder: {EXPORT_DIR}")
    print("=" * 60)
    print("")
    print("Next steps:")
    print(f"  1. Copy the entire '{EXPORT_DIR.name}' folder to your new VM")
    print("  2. Run this same script on the new VM:")
    print(f"     python migrate_data.py --import")
    print("")


# -- Import -----------------------------------------------------------------


def do_import():
    """Import database from exported fixture + restore media."""
    if not EXPORT_DIR.exists():
        print(f"[ERROR] Export folder not found at: {EXPORT_DIR}")
        print("Make sure to copy the 'qmap_data_export' folder to this machine first.")
        sys.exit(1)

    print("")
    print("=" * 60)
    print(f"  QMAP Data Import")
    print("=" * 60)
    print("")

    # -- Restore media files -------------------------------------------------
    if MEDIA_ZIP.exists():
        print("[1/3] Restoring media files...")
        if MEDIA_SRC.exists():
            shutil.rmtree(MEDIA_SRC)
        MEDIA_SRC.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(MEDIA_ZIP, "r") as zf:
            zf.extractall(MEDIA_SRC)
        media_count = len(zipfile.ZipFile(MEDIA_ZIP).namelist())
        print(f"  [OK] Restored {media_count} files to media/")
    else:
        print("[1/3] No media archive found -- skipping")

    # -- Detect database engine ----------------------------------------------
    has_django = check_django()
    if has_django:
        db_engine = get_db_engine()
        db_name = get_db_name()
        print(f"  Active DB engine: {db_engine}")
        print(f"  Database name/ file: {db_name}")

        if 'sqlite' in db_engine:
            db_exists = DB_FILE.exists()
            db_size = DB_FILE.stat().st_size if db_exists else 0
            print(f"  SQLite file exists={db_exists}, size={db_size:,} bytes)")
        print("")
    else:
        db_engine = "unknown"
        print("  (Django not detected -- cannot determine DB engine)")
        print("")

    # -- Import data ----------------------------------------------------------
    print(f"[2/3] Importing data...")

    fixture_path = FIXTURE_FILE
    raw_db_path = EXPORT_DIR / "db.sqlite3"

    if fixture_path.exists():
        # Use Django loaddata
        if has_django:
            print("  Using Django loaddata (DB-agnostic -- works with SQLite or MSSQL)...")
            rc, out, err = run_django(f"loaddata {fixture_path}")

            if rc == 0:
                print(f"  [OK] Data imported successfully via Django loaddata")
                if out.strip():
                    print(f"    {out.strip()}")
            else:
                print(f"  [FAIL] Django loaddata failed (rc={rc})")
                if err:
                    print(f"    stderr: {err[:500]}")

                if 'mssql' in db_engine:
                    print("")
                    print("  MSSQL import failed. Common causes:")
                    print("    - Database 'QMAP_RBF_DB' does not exist on the server")
                    print("    - ODBC Driver 17 for SQL Server not installed")
                    print("    - Server not reachable from this network")
                    print("    - Firewall blocking port 1433")
                    print("")
                    print("  Fix the issue, then retry:")
                    print("    python migrate_data.py --import")
                    print("")
                    print("  To verify connection first:")
                    print("    python migrate_data.py --test-mssql")
                    sys.exit(1)
                else:
                    print("  -> Falling back to raw SQLite copy...")
                    if raw_db_path.exists():
                        shutil.copy2(raw_db_path, DB_FILE)
                        print(f"  [OK] Replaced with exported db.sqlite3")
                    else:
                        print(f"  [FAIL] No fallback db.sqlite3 available")
                        sys.exit(1)
        else:
            # No Django - use raw file
            print("  Django not available -- using raw SQLite file...")
            if raw_db_path.exists():
                shutil.copy2(raw_db_path, DB_FILE)
                print(f"  [OK] Replaced db.sqlite3 ({raw_db_path.stat().st_size:,} bytes)")
            else:
                print(f"  [FAIL] No exported db.sqlite3 found at {raw_db_path}")
                sys.exit(1)
    elif raw_db_path.exists():
        print("  No Django fixture found -- using raw SQLite file directly...")
        shutil.copy2(raw_db_path, DB_FILE)
        print(f"  [OK] Copied db.sqlite3 ({raw_db_path.stat().st_size:,} bytes)")
    else:
        print(f"  [FAIL] No data sources found in {EXPORT_DIR}")
        print(f"    Expected either: {fixture_path.name} or db.sqlite3")
        sys.exit(1)

    # -- Run migrations (ensure schema is up to date) ------------------------
    print("")
    print("[3/3] Running Django migrations to ensure schema is current...")
    if check_django():
        rc, out, err = run_django("migrate --run-syncdb")
        if rc == 0:
            print("  [OK] Migrations applied successfully")
        else:
            print(f"  [WARN] Migrations had issues (rc={rc})")
            if err:
                print(f"    {err[:300]}")
            print("  (the database may still work -- check manually)")
    else:
        print("  [WARN] Django not available -- skip migrations")

    print("")
    print("=" * 60)
    print(f"  Import complete!")
    print("=" * 60)
    print("")
    print("You should now be able to start the backend:")
    print("  python manage.py runserver")
    print("")
    if 'mssql' in db_engine:
        print("Note: Make sure .env has DB_ENGINE=mssql and correct")
        print("      MSSQL connection details before starting the server.")
    print("(Passwords, auth tokens, and all data are preserved)")
    print("")


# -- MSSQL connection test ---------------------------------------------------


def do_test_mssql():
    """Test MSSQL connection without importing any data."""
    print("")
    print("=" * 60)
    print("  Testing MSSQL Connection")
    print("=" * 60)
    print("")

    if not check_django():
        print("[FAIL] Django not available. Cannot test connection.")
        sys.exit(1)

    db_engine = get_db_engine()
    if 'mssql' not in db_engine:
        print(f"[WARN] Current DB engine is '{db_engine}', not MSSQL.")
        print("  Set DB_ENGINE=mssql in backend/.env and try again.")
        print("")
        print("  Or run: python manage.py check --database default")
        sys.exit(1)

    print(f"  Engine: {db_engine}")
    print(f"  Database: {get_db_name()}")
    print("")
    print("  Attempting connection...")
    print("")

    rc, out, err = run_django("check --database default")
    if rc == 0:
        print("  [OK] MSSQL connection successful!")
        print("")
        print("  Database is reachable. You can now run:")
        print("    python migrate_data.py --import")
    else:
        print("  [FAIL] Could not connect to MSSQL.")
        if err:
            print(f"  Error: {err[:500]}")
        print("")
        print("  Troubleshooting:")
        print("    1. Is 'ODBC Driver 17 for SQL Server' installed on this machine?")
        print("    2. Can you reach ltc-cdp-prod-sql.database.windows.net:1433?")
        print("    3. Does the database 'QMAP_RBF_DB' exist?")
        print("    4. Check DB_USER / DB_PASSWORD in backend/.env")

    print("")


# -- Main -------------------------------------------------------------------


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        print("Usage:")
        print("  python migrate_data.py --export        (on source machine)")
        print("  python migrate_data.py --import        (on target machine)")
        print("  python migrate_data.py --test-mssql    (verify MSSQL connection)")
        print()
        return

    mode = sys.argv[1].lower()

    if mode in ("--export", "-e", "export"):
        do_export()
    elif mode in ("--import", "-i", "import"):
        do_import()
    elif mode in ("--test-mssql", "-t", "test-mssql"):
        do_test_mssql()
    else:
        print(f"Unknown option: {mode}")
        print("Use: --export or --import or --test-mssql")
        sys.exit(1)


if __name__ == "__main__":
    main()
