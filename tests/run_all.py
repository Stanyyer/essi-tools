#!/usr/bin/env python3
"""
Ejecutor principal de pruebas automáticas para ESSI Tools.

Uso:
  python3 tests/run_all.py          # Ejecuta todas las verificaciones (JSON, sintaxis JS y Playwright)
  python3 tests/run_all.py --quick  # Solo verificaciones rápidas (JSON y sintaxis JS, sin abrir navegador)
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def check_json_and_manifest() -> bool:
    print("\n=== 1. Revisando manifest.json y archivos de datos ===")
    manifest_path = ROOT / "manifest.json"
    if not manifest_path.exists():
        print("[FAIL] No se encontró manifest.json en la raíz.")
        return False

    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except Exception as exc:
        print(f"[FAIL] manifest.json no es JSON válido: {exc}")
        return False

    ok = True
    version = manifest.get("version")
    if not version:
        print("[FAIL] manifest.json no tiene campo 'version'.")
        ok = False
    else:
        print(f"[PASS] manifest.json válido (versión {version})")

    # Verificar que los archivos referenciados en manifest.json existan
    refs: list[str] = []
    bg_sw = (manifest.get("background") or {}).get("service_worker")
    if bg_sw:
        refs.append(bg_sw)
    popup = (manifest.get("action") or {}).get("default_popup")
    if popup:
        refs.append(popup)
    for icon_path in (manifest.get("icons") or {}).values():
        refs.append(icon_path)
    for icon_path in ((manifest.get("action") or {}).get("default_icon") or {}).values():
        refs.append(icon_path)
    for cs in manifest.get("content_scripts") or []:
        refs.extend(cs.get("js") or [])
    for war in manifest.get("web_accessible_resources") or []:
        refs.extend(war.get("resources") or [])

    missing = sorted({r for r in refs if not (ROOT / r).exists()})
    if missing:
        print(f"[FAIL] Faltan archivos declarados en manifest.json: {missing}")
        ok = False
    else:
        print(f"[PASS] Todos los archivos de manifest.json existen ({len(set(refs))} rutas)")

    # Validar JSONs dentro de _locales/ si existe default_locale
    default_locale = manifest.get("default_locale")
    locales_dir = ROOT / "_locales"
    if default_locale:
        def_msg = locales_dir / default_locale / "messages.json"
        if not def_msg.exists():
            print(f"[FAIL] default_locale='{default_locale}' pero falta _locales/{default_locale}/messages.json")
            ok = False
        else:
            locale_files = sorted(locales_dir.glob("*/messages.json"))
            for lf in locale_files:
                try:
                    data = json.loads(lf.read_text(encoding="utf-8"))
                    if not isinstance(data, dict) or "extName" not in data or "extDescription" not in data:
                        print(f"[FAIL] _locales/{lf.parent.name}/messages.json sin claves extName/extDescription")
                        ok = False
                    else:
                        print(f"[PASS] _locales/{lf.parent.name}/messages.json válido")
                except Exception as exc:
                    print(f"[FAIL] _locales/{lf.parent.name}/messages.json inválido: {exc}")
                    ok = False

    # Validar JSONs dentro de data/
    data_files = sorted((ROOT / "data").glob("*.json"))
    for fp in data_files:
        try:
            json.loads(fp.read_text(encoding="utf-8"))
            print(f"[PASS] data/{fp.name} válido")
        except Exception as exc:
            print(f"[FAIL] data/{fp.name} tiene errores JSON: {exc}")
            ok = False

    return ok


def check_js_syntax() -> bool:
    print("\n=== 2. Revisando sintaxis JavaScript (node --check) ===")
    node_bin = shutil.which("node")
    if not node_bin:
        print("[FAIL] No se encontró 'node' instalado en este equipo.")
        print("       Instala Node.js desde https://nodejs.org/ para revisar sintaxis JS.")
        return False

    js_files = [
        ROOT / "background.js",
        ROOT / "popup.js",
        ROOT / "manual.js",
        *sorted((ROOT / "modules").glob("*.js")),
    ]
    ok = True
    for fp in js_files:
        if not fp.exists():
            print(f"[FAIL] Falta archivo esperado: {fp.relative_to(ROOT)}")
            ok = False
            continue
        res = subprocess.run(
            [node_bin, "--check", str(fp)],
            capture_output=True,
            text=True,
        )
        rel = fp.relative_to(ROOT).as_posix()
        if res.returncode == 0:
            print(f"[PASS] {rel}")
        else:
            print(f"[FAIL] {rel}\n{res.stderr.strip()}")
            ok = False
    return ok


def run_nlp_tests() -> bool:
    print("\n=== 3. Ejecutando pruebas NLP y seguridad clínica de Auto-Receta (Node) ===")
    node_bin = shutil.which("node")
    if not node_bin:
        print("[FAIL] No se encontró 'node' instalado en este equipo.")
        return False

    nlp_script = Path(__file__).resolve().parent / "test_nlp.js"
    if not nlp_script.exists():
        print("[FAIL] No se encontró tests/test_nlp.js.")
        return False

    res = subprocess.run([node_bin, str(nlp_script)], cwd=str(ROOT))
    return res.returncode == 0


def run_lab_nlp_tests() -> bool:
    print("\n=== 4. Ejecutando pruebas del parser compartido Lab <-> Imágenes (Node) ===")
    node_bin = shutil.which("node")
    if not node_bin:
        print("[FAIL] No se encontró 'node' instalado en este equipo.")
        return False

    lab_nlp_script = Path(__file__).resolve().parent / "test_lab_nlp.js"
    if not lab_nlp_script.exists():
        print("[FAIL] No se encontró tests/test_lab_nlp.js.")
        return False

    res = subprocess.run([node_bin, str(lab_nlp_script)], cwd=str(ROOT))
    return res.returncode == 0


def run_playwright_e2e() -> bool:
    print("\n=== 5. Ejecutando pruebas en navegador real (Playwright) ===")
    try:
        import playwright  # noqa: F401
    except ImportError:
        print("[FAIL] Playwright no está instalado en este Python.")
        print("       Ejecuta una sola vez:")
        print("         pip install playwright")
        print("         playwright install chromium")
        return False

    e2e_script = Path(__file__).resolve().parent / "e2e_essi_tools.py"
    res = subprocess.run([sys.executable, str(e2e_script)], cwd=str(ROOT))
    return res.returncode == 0


def main() -> int:
    quick = "--quick" in sys.argv[1:]
    results = [
        ("Manifest y JSON", check_json_and_manifest()),
        ("Sintaxis JS", check_js_syntax()),
        ("Pruebas NLP Auto-Receta", run_nlp_tests()),
        ("Pruebas NLP Lab/Imágenes", run_lab_nlp_tests()),
    ]
    if not quick:
        results.append(("Pruebas Playwright", run_playwright_e2e()))

    print("\n=== RESUMEN FINAL ===")
    all_ok = True
    for label, passed in results:
        tag = "[PASS]" if passed else "[FAIL]"
        print(f"{tag} {label}")
        if not passed:
            all_ok = False

    if all_ok:
        print("\nTodo salió en verde. Es seguro empaquetar o probar esta versión.")
        return 0
    print("\nHay al menos una verificación con fallo. Revisa los mensajes [FAIL] arriba.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
