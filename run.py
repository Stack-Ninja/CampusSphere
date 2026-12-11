#!/usr/bin/env python
"""
CampusSphere AI — Startup Launcher
Project: CampusSphere AI
Tagline: One Platform. Complete Campus Management.
"""
import os
import sys

# Ensure project root is in python path
ROOT_DIR = os.path.abspath(os.path.dirname(__file__))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.app import create_app

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app = create_app()
    print("=" * 65)
    print(" CampusSphere AI -- One Platform. Complete Campus Management.")
    print("=" * 65)
    print(f" * Server running on: http://127.0.0.1:{port}")
    print(f" * Student Portal:    http://127.0.0.1:{port}/#login (Role: Student)")
    print(f" * Teacher Portal:    http://127.0.0.1:{port}/#login (Role: Teacher)")
    print(f" * Admin Portal:      http://127.0.0.1:{port}/#login (Role: Admin)")
    print(f" * Legacy Backup:     http://127.0.0.1:{port}/legacy")
    print("=" * 65)
    print(" Demo Accounts:")
    print("   - Student:  CS202601 / student123")
    print("   - Teacher:  prof_sharma / teacher123")
    print("   - Admin:    admin / admin123")
    print("=" * 65)
    app.run(host='0.0.0.0', port=port, debug=False)
