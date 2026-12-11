import os
from flask import Flask, jsonify, send_from_directory, request
from flask_cors import CORS

from backend.config import Config, BASE_DIR
from backend.database import db
from backend.routes.auth_routes import auth_bp
from backend.routes.student_routes import student_bp
from backend.routes.teacher_routes import teacher_bp
from backend.routes.admin_routes import admin_bp
from backend.routes.plagiarism_routes import plagiarism_bp
from backend.routes.common_routes import common_bp
from backend.routes.module_routes import module_bp
from backend.seed_data import seed_database
from backend.services.academic_service import AcademicService

FRONTEND_DIR = os.path.abspath(os.path.join(BASE_DIR, '..', 'frontend'))
LEGACY_DIR = os.path.abspath(os.path.join(BASE_DIR, '..', 'legacy_backup'))

def create_app(config_class=Config):
    app = Flask(__name__, static_folder=None)
    app.config.from_object(config_class)

    # Enable CORS for development
    CORS(app, supports_credentials=True)

    # Initialize Database
    db.init_app(app)

    # Ensure upload directories exist
    os.makedirs(Config.ASSIGNMENT_UPLOADS, exist_ok=True)
    os.makedirs(Config.SUBMISSION_UPLOADS, exist_ok=True)
    os.makedirs(Config.MATERIAL_UPLOADS, exist_ok=True)
    os.makedirs(Config.AVATAR_UPLOADS, exist_ok=True)

    # Register Blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(student_bp)
    app.register_blueprint(teacher_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(plagiarism_bp)
    app.register_blueprint(common_bp)
    app.register_blueprint(module_bp)

    # Initialize tables, seed demo data if empty, and apply safe schema migrations
    with app.app_context():
        db.create_all()
        AcademicService.ensure_academic_schema()
        seed_database()

    # Serve static frontend & SPA entry point
    @app.route('/', defaults={'path': ''})
    @app.route('/<path:path>')
    def serve_frontend(path):
        if path.startswith('api/'):
            return jsonify({'error': 'API endpoint not found'}), 404

        # Route to serve uploads (e.g. avatars)
        if path.startswith('uploads/'):
            upload_rel = path[8:]
            return send_from_directory(Config.UPLOAD_FOLDER, upload_rel)

        # Route to legacy app backup if requested
        if path.startswith('legacy'):
            legacy_file = path[6:].lstrip('/')
            if not legacy_file:
                legacy_file = 'index.html'
            if os.path.exists(os.path.join(LEGACY_DIR, legacy_file)):
                return send_from_directory(LEGACY_DIR, legacy_file)
            return send_from_directory(LEGACY_DIR, 'index.html')

        # Check if file exists in frontend
        full_path = os.path.join(FRONTEND_DIR, path)
        if path and os.path.exists(full_path) and os.path.isfile(full_path):
            return send_from_directory(FRONTEND_DIR, path)

        # Fallback to SPA index.html
        return send_from_directory(FRONTEND_DIR, 'index.html')

    @app.after_request
    def add_no_cache_headers(response):
        if request.path.startswith('/js/') or request.path.startswith('/css/') or request.path.endswith('.html') or request.path == '/':
            response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
            response.headers['Pragma'] = 'no-cache'
            response.headers['Expires'] = '0'
        return response

    @app.errorhandler(404)
    def not_found(e):
        if request.path.startswith('/api/'):
            return jsonify({'error': 'Resource not found'}), 404
        return send_from_directory(FRONTEND_DIR, 'index.html')

    @app.errorhandler(500)
    def server_error(e):
        return jsonify({'error': 'Internal server error'}), 500

    return app

if __name__ == '__main__':
    app = create_app()
    print("==================================================")
    print(" CampusSphere AI — One Platform. Complete Campus Management.")
    print(" Server running on http://127.0.0.1:5000")
    print(" Legacy Portal backup available at http://127.0.0.1:5000/legacy")
    print("==================================================")
    app.run(host='0.0.0.0', port=5000, debug=True)
