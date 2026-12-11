import os
import hashlib
import re
from werkzeug.utils import secure_filename
from backend.config import Config

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in Config.ALLOWED_EXTENSIONS

def calculate_sha256(file_path):
    sha256 = hashlib.sha256()
    with open(file_path, 'rb') as f:
        while chunk := f.read(8192):
            sha256.update(chunk)
    return sha256.hexdigest()

def extract_text_from_file(file_path, filename):
    ext = filename.rsplit('.', 1)[1].lower() if '.' in filename else ''
    
    # 1. Plain text files
    if ext in {'txt', 'py', 'c', 'cpp', 'java', 'js', 'html', 'css', 'json', 'csv', 'md'}:
        try:
            with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                return f.read()
        except Exception:
            return ""
            
    # 2. PDF files using pdfplumber
    elif ext == 'pdf':
        try:
            import pdfplumber
            extracted = []
            with pdfplumber.open(file_path) as pdf:
                for page in pdf.pages:
                    text = page.extract_text()
                    if text:
                        extracted.append(text)
            return "\n".join(extracted).strip()
        except Exception as e:
            print(f"pdfplumber extraction error: {e}")
            try:
                # Fallback to pdfminer directly
                from pdfminer.high_level import extract_text
                return extract_text(file_path).strip()
            except Exception as e2:
                print(f"pdfminer fallback extraction error: {e2}")
                return ""
                
    # 3. Word DOCX files (using raw zip extraction if python-docx isn't present)
    elif ext in {'docx', 'doc'}:
        try:
            import zipfile
            import xml.etree.ElementTree as ET
            with zipfile.ZipFile(file_path) as z:
                xml_content = z.read('word/document.xml')
                tree = ET.fromstring(xml_content)
                namespaces = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
                texts = [node.text for node in tree.findall('.//w:t', namespaces) if node.text]
                return " ".join(texts).strip()
        except Exception as e:
            print(f"DOCX extraction error: {e}")
            return ""
            
    # 4. Images (handled via OCR pipeline in AI engine)
    elif ext in {'png', 'jpg', 'jpeg'}:
        return "[IMAGE_ATTACHMENT]"
        
    return ""

def clean_extracted_text(text):
    if not text:
        return ""
    # Remove excessive blank lines and spaces
    cleaned = re.sub(r'\s+', ' ', text).strip()
    return cleaned
