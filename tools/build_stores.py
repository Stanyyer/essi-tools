#!/usr/bin/env python3
"""
Empaquetador de ESSI Tools para tiendas y uso local.

Genera tres paquetes ZIP limpios sin modificar el manifest.json fuente:
  - essi-tools-v<ver>-chrome-edge.zip  (Chrome Web Store y Microsoft Edge Add-ons; manifest en raiz, sin localhost/file://)
  - essi-tools-v<ver>-firefox.zip      (Mozilla Add-ons / AMO; manifest en raiz, background.scripts y gecko data_collection_permissions)
  - essi-tools-v<ver>-local.zip        (Instalacion manual descomprimida con soporte para el simulador local)
"""

import copy
import json
import os
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST_BASE = os.path.dirname(ROOT)

INCLUDE_FILES = [
    'background.js',
    'popup.html',
    'popup.js',
    'manual.html',
    'manual.css',
    'manual.js',
    'ntfy.html',
    'favicon.ico',
]
INCLUDE_DIRS = ['modules', 'data', 'icons', '_locales']
DEV_ORIGINS = (
    'http://localhost/*',
    'http://127.0.0.1/*',
    'file:///*simulador-sgss-v4.html*',
    'file:///*',
)


def strip_dev_matches(manifest):
    m = copy.deepcopy(manifest)
    for cs in m.get('content_scripts', []):
        cs['matches'] = [x for x in cs.get('matches', []) if x not in DEV_ORIGINS]
    for war in m.get('web_accessible_resources', []):
        war['matches'] = [x for x in war.get('matches', []) if x not in DEV_ORIGINS]
    return m


def make_store_chromium_manifest(base_manifest):
    return strip_dev_matches(base_manifest)


def make_firefox_manifest(base_manifest):
    m = strip_dev_matches(base_manifest)
    # Firefox MV3 admite background.scripts para compatibilidad amplia
    m['background'] = {'scripts': ['background.js']}
    # Obligatorio en AMO desde noviembre de 2025 (Firefox 140+)
    m['browser_specific_settings'] = {
        'gecko': {
            'id': 'essi-tools@stanyyer.github.io',
            'strict_min_version': '140.0',
            'data_collection_permissions': {
                'required': ['none']
            }
        }
    }
    return m


def write_zip(zip_path, manifest_obj, prefix=''):
    if os.path.exists(zip_path):
        os.remove(zip_path)
    manifest_bytes = (json.dumps(manifest_obj, indent=2, ensure_ascii=False) + '\n').encode('utf-8')
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        zf.writestr(prefix + 'manifest.json', manifest_bytes)
        for fn in INCLUDE_FILES:
            fp = os.path.join(ROOT, fn)
            if not os.path.exists(fp):
                raise FileNotFoundError(f'Archivo requerido faltante: {fp}')
            zf.write(fp, arcname=prefix + fn)
        for d in INCLUDE_DIRS:
            dp = os.path.join(ROOT, d)
            for cur_root, _, files in os.walk(dp):
                for fn in sorted(files):
                    fp = os.path.join(cur_root, fn)
                    rel = os.path.relpath(fp, ROOT).replace('\\', '/')
                    zf.write(fp, arcname=prefix + rel)


def verify_zip(zip_path, prefix=''):
    with zipfile.ZipFile(zip_path, 'r') as zf:
        names = zf.namelist()
        m_name = prefix + 'manifest.json'
        assert m_name in names, f'Falta {m_name} en {zip_path}'
        manifest = json.loads(zf.read(m_name).decode('utf-8'))
        for fn in INCLUDE_FILES:
            assert (prefix + fn) in names, f'Falta {prefix + fn} en {zip_path}'
        def_loc = manifest.get('default_locale')
        if def_loc:
            loc_file = f'{prefix}_locales/{def_loc}/messages.json'
            assert loc_file in names, f'Falta {loc_file} en {zip_path}'
        return len(names), os.path.getsize(zip_path), manifest


def main():
    with open(os.path.join(ROOT, 'manifest.json'), 'r', encoding='utf-8') as f:
        base_manifest = json.load(f)
    ver = base_manifest['version']
    out_dir = os.path.join(DIST_BASE, f'dist-v{ver}')
    os.makedirs(out_dir, exist_ok=True)

    targets = [
        (f'essi-tools-v{ver}-chrome-edge.zip', make_store_chromium_manifest(base_manifest), ''),
        (f'essi-tools-v{ver}-firefox.zip', make_firefox_manifest(base_manifest), ''),
        (f'essi-tools-v{ver}-local.zip', copy.deepcopy(base_manifest), 'essi-tools/'),
    ]

    for filename, m_obj, prefix in targets:
        zp = os.path.join(out_dir, filename)
        write_zip(zp, m_obj, prefix)
        count, size, parsed = verify_zip(zp, prefix)
        bg = parsed.get('background', {})
        gecko = parsed.get('browser_specific_settings', {}).get('gecko', {})
        extra = f'gecko={gecko.get("id")}' if gecko else f'bg={list(bg.keys())}'
        sample_matches = parsed['content_scripts'][0]['matches']
        print(f'[OK] {filename} | {count} archivos | {size/1024:.1f} KB | {extra} | matches0={sample_matches}')


if __name__ == '__main__':
    main()
