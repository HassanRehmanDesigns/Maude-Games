"""Validate published static-site links, controls, and source-only file scope."""

from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
MEDIA = {'.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.avif', '.mp4', '.webm', '.mov', '.mp3', '.wav', '.ogg'}
PRIVATE_FILES = {'.pdf', '.docx', '.zip', '.exe', '.dll', '.bz2', '.psd', '.ai'}
SOURCE_LINKS = {'.html', '.css', '.js', '.json'}


class LocalLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in {'href', 'src'} and value:
                self.links.append(value)


def main():
    tracked = subprocess.check_output(['git', '-C', str(ROOT), 'ls-files', '-z']).decode().split('\0')
    errors = []
    pages = 0
    for name in filter(None, tracked):
        path = ROOT / name
        if path.suffix.lower() in MEDIA | PRIVATE_FILES or path.name == '.env' or path.name.startswith('.env.') and path.name != '.env.example':
            errors.append(f'Unexpected media or private file: {name}')
        if path.suffix.lower() == '.svg':
            if not name.startswith('docs/buttons/'):
                errors.append(f'Unexpected image asset: {name}')
            try:
                svg = ET.parse(path).getroot()
                if svg.tag != '{http://www.w3.org/2000/svg}svg' or not svg.get('viewBox'):
                    errors.append(f'Invalid SVG control: {name}')
                if svg.findall('.//{http://www.w3.org/2000/svg}image'):
                    errors.append(f'Embedded image in SVG control: {name}')
            except ET.ParseError:
                errors.append(f'Invalid SVG XML: {name}')
        if path.suffix.lower() not in {'.html', '.css', '.js'}:
            continue
        text = path.read_text(encoding='utf-8-sig')
        if re.search(r'data:(?:image|video|audio)/', text, re.I):
            errors.append(f'Embedded media found: {name}')
        if path.suffix.lower() != '.html':
            continue
        pages += 1
        parser = LocalLinks()
        parser.feed(text)
        for link in parser.links:
            parts = urlsplit(link)
            if parts.scheme or parts.netloc or not parts.path:
                continue
            value = unquote(parts.path)
            target = (ROOT / value.lstrip('/') if value.startswith('/') else path.parent / value).resolve()
            if not target.is_relative_to(ROOT):
                continue
            if target.suffix.lower() not in SOURCE_LINKS:
                continue
            if not target.is_file():
                errors.append(f'Missing source link in {name}: {link}')
    if errors:
        print('\n'.join(errors), file=sys.stderr)
        return 1
    print(f'Validated {pages} HTML pages, local source links, SVG controls, and source-only file scope.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
