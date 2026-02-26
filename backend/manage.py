"""
Django-style manage.py for IFRS9 Validation Pack Backend
Supports: python manage.py runserver
"""
import sys
import argparse

def check_dependencies():
    """Check if required dependencies are installed"""
    missing = []
    try:
        import uvicorn
    except ImportError:
        missing.append("uvicorn")
    
    try:
        from app.config import settings
    except ImportError:
        missing.append("app module")
    
    if missing:
        print("=" * 60)
        print("ERROR: Missing required dependencies!")
        print("=" * 60)
        print("\nPlease install dependencies first:")
        print("\n  pip install -r requirements.txt")
        print("\nOr install core packages:")
        print("\n  pip install fastapi uvicorn[standard] sqlalchemy pymysql python-dotenv pydantic pydantic-settings")
        print("\nMake sure your virtual environment is activated!")
        print("=" * 60)
        sys.exit(1)

def runserver(host=None, port=None, reload=True):
    """Run the FastAPI development server"""
    # Check dependencies first
    check_dependencies()
    
    import uvicorn
    from app.config import settings
    
    host = host or settings.API_HOST
    port = port or settings.API_PORT
    
    print("=" * 50)
    print("IFRS9 Validation Pack - Starting Server")
    print("=" * 50)
    print(f"Server running on: http://{host}:{port}")
    print(f"API Documentation: http://{host}:{port}/docs")
    print(f"Health Check: http://{host}:{port}/health")
    print("=" * 50)
    print("Press Ctrl+C to stop the server")
    print("=" * 50)
    print()
    
    uvicorn.run(
        "app.main:app",
        host=host,
        port=port,
        reload=reload
    )

def init_db():
    """Initialize database tables"""
    check_dependencies()
    print("Initializing database...")
    from init_db import init_db as init
    init()
    print("Database initialized successfully!")

def install_deps():
    """Install dependencies"""
    import subprocess
    print("Installing dependencies...")
    print("This may take a few minutes...")
    print(f"Using Python: {sys.executable}")
    print()
    
    # First upgrade pip
    try:
        print("Upgrading pip...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "--upgrade", "pip"], 
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except:
        pass
    
    # Install requirements
    try:
        print("Installing from requirements.txt...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "-r", "requirements.txt"])
        print("\n[SUCCESS] Dependencies installed successfully!")
        print("\nYou can now run: python manage.py runserver")
    except subprocess.CalledProcessError:
        print("\n[WARNING] Failed to install from requirements.txt")
        print("Trying to install core packages...")
        try:
            core_packages = [
                "fastapi", "uvicorn[standard]", "sqlalchemy", "pymysql", 
                "python-dotenv", "pydantic", "pydantic-settings"
            ]
            subprocess.check_call([sys.executable, "-m", "pip", "install"] + core_packages)
            print("\n[SUCCESS] Core packages installed successfully!")
            print("\nYou can now run: python manage.py runserver")
        except subprocess.CalledProcessError:
            print("\n[ERROR] Failed to install dependencies")
            print("\nPlease run manually:")
            print(f"  {sys.executable} -m pip install -r requirements.txt")
            sys.exit(1)

def main():
    parser = argparse.ArgumentParser(
        description='IFRS9 Validation Pack Management',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python manage.py runserver          # Start server on default port 8000
  python manage.py runserver --port 8080  # Start server on port 8080
  python manage.py runserver --noreload   # Start without auto-reload
  python manage.py initdb              # Initialize database tables
  python manage.py install             # Install dependencies
        """
    )
    subparsers = parser.add_subparsers(dest='command', help='Available commands')
    
    # runserver command
    runserver_parser = subparsers.add_parser('runserver', help='Run the development server')
    runserver_parser.add_argument('--host', type=str, default=None, help='Host to bind to (default: 0.0.0.0)')
    runserver_parser.add_argument('--port', type=int, default=None, help='Port to bind to (default: 8000)')
    runserver_parser.add_argument('--noreload', action='store_true', help='Disable auto-reload')
    
    # initdb command
    initdb_parser = subparsers.add_parser('initdb', help='Initialize database tables')
    
    # install command
    install_parser = subparsers.add_parser('install', help='Install dependencies')
    
    args = parser.parse_args()
    
    if args.command == 'runserver':
        runserver(
            host=args.host,
            port=args.port,
            reload=not args.noreload
        )
    elif args.command == 'initdb':
        init_db()
    elif args.command == 'install':
        install_deps()
    else:
        parser.print_help()
        sys.exit(1)

if __name__ == "__main__":
    main()
