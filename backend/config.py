import os
import secrets

BASE_DIR = os.path.abspath(os.path.dirname(__file__))


def _load_dotenv(env_path):
    """Load key=value pairs from a local .env file without extra dependencies."""
    if not os.path.exists(env_path):
        return
    try:
        with open(env_path, 'r', encoding='utf-8') as env_file:
            for raw_line in env_file:
                line = raw_line.strip()
                if not line or line.startswith('#') or '=' not in line:
                    continue
                key, value = line.split('=', 1)
                key = key.strip()
                value = value.strip().strip('"').strip("'")
                if key and key not in os.environ:
                    os.environ[key] = value
    except OSError:
        pass


_load_dotenv(os.path.abspath(os.path.join(BASE_DIR, '..', '.env')))


class Config:
    # Use SECRET_KEY from environment; fall back to an ephemeral cryptographic key for local dev
    SECRET_KEY = os.environ.get('SECRET_KEY') or secrets.token_hex(32)
    SQLALCHEMY_DATABASE_URI = os.environ.get('DATABASE_URL', f"sqlite:///{os.path.join(BASE_DIR, 'campussphere.db')}")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # File storage paths
    UPLOAD_FOLDER = os.path.join(BASE_DIR, 'uploads')
    ASSIGNMENT_UPLOADS = os.path.join(UPLOAD_FOLDER, 'assignments')
    SUBMISSION_UPLOADS = os.path.join(UPLOAD_FOLDER, 'submissions')
    MATERIAL_UPLOADS = os.path.join(UPLOAD_FOLDER, 'materials')
    AVATAR_UPLOADS = os.path.join(UPLOAD_FOLDER, 'avatars')
    
    # Upload constraints
    MAX_CONTENT_LENGTH = 32 * 1024 * 1024  # 32 MB
    MAX_AVATAR_SIZE = 5 * 1024 * 1024      # 5 MB for profile photos
    ALLOWED_EXTENSIONS = {'pdf', 'docx', 'doc', 'txt', 'png', 'jpg', 'jpeg', 'zip', 'py', 'c', 'cpp', 'java', 'js', 'html', 'css', 'json', 'csv', 'md'}
    ALLOWED_IMAGE_EXTENSIONS = {'jpg', 'jpeg', 'png', 'webp'}
    
    # Attendance settings
    ATTENDANCE_SHORTAGE_THRESHOLD = 75.0  # Percentage below which alert is triggered
    
    # Disable cache for rapid development updates
    SEND_FILE_MAX_AGE_DEFAULT = 0
