#!/usr/bin/env python3
"""
Publicador automático para Microsoft Edge Add-ons (Publish API v1.1).

Variables de entorno requeridas:
  - EDGE_PRODUCT_ID : GUID del producto en Partner Center (Extension overview)
  - EDGE_CLIENT_ID  : Client ID de la página Publish API en Partner Center
  - EDGE_API_KEY    : API Key de la página Publish API (vence cada 72 días)

Uso:
  python tools/publish_edge.py path/to/essi-tools-vX.Y.Z-chrome-edge.zip "Notas de versión"
"""

from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.request

API_BASE = "https://api.addons.microsoftedge.microsoft.com/v1/products"


def _req(url: str, headers: dict[str, str], data: bytes | None = None, method: str = "GET"):
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    return urllib.request.urlopen(req, timeout=120)


def _extract_op_id(location: str) -> str:
    return location.rstrip("/").split("/")[-1]


def _poll(url: str, headers: dict[str, str], label: str, timeout_s: int = 180) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        with _req(url, headers=headers, method="GET") as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        status = payload.get("status", "")
        print(f"[{label}] status={status}")
        if status == "Succeeded":
            return
        if status == "Failed":
            raise RuntimeError(f"{label} falló: {payload}")
        time.sleep(5)
    raise TimeoutError(f"{label} no terminó en {timeout_s}s")


def main() -> int:
    if len(sys.argv) < 2:
        print("Uso: python tools/publish_edge.py <ruta_zip> [notas]", file=sys.stderr)
        return 2

    zip_path = sys.argv[1]
    notes = sys.argv[2] if len(sys.argv) >= 3 else "Actualización publicada desde GitHub Actions."

    product_id = os.environ.get("EDGE_PRODUCT_ID", "").strip()
    client_id = os.environ.get("EDGE_CLIENT_ID", "").strip()
    api_key = os.environ.get("EDGE_API_KEY", "").strip()

    if not (product_id and client_id and api_key):
        print("[SKIP] Faltan secrets EDGE_PRODUCT_ID / EDGE_CLIENT_ID / EDGE_API_KEY; se omite publicación en Edge.")
        return 0

    if not os.path.isfile(zip_path):
        print(f"[FAIL] No existe el paquete: {zip_path}", file=sys.stderr)
        return 1

    auth_headers = {
        "Authorization": f"ApiKey {api_key}",
        "X-ClientID": client_id,
    }
    base = f"{API_BASE}/{product_id}/submissions"

    with open(zip_path, "rb") as f:
        zip_bytes = f.read()

    print(f"[EDGE] Subiendo {zip_path} ({len(zip_bytes) / 1024:.1f} KB)...")
    try:
        upload_headers = {**auth_headers, "Content-Type": "application/zip"}
        with _req(f"{base}/draft/package", headers=upload_headers, data=zip_bytes, method="POST") as resp:
            loc = resp.headers.get("Location", "")
        if not loc:
            print("[FAIL] Respuesta de subida sin encabezado Location.", file=sys.stderr)
            return 1
        op_id = _extract_op_id(loc)
        _poll(f"{base}/draft/package/operations/{op_id}", auth_headers, "UPLOAD")

        print("[EDGE] Enviando borrador a revisión...")
        pub_headers = {**auth_headers, "Content-Type": "application/json"}
        body = json.dumps({"notes": notes}).encode("utf-8")
        with _req(base, headers=pub_headers, data=body, method="POST") as resp:
            pub_loc = resp.headers.get("Location", "")
        if pub_loc:
            pub_op_id = _extract_op_id(pub_loc)
            _poll(f"{base}/operations/{pub_op_id}", auth_headers, "PUBLISH")

        print("[OK] Paquete enviado correctamente a Microsoft Edge Add-ons.")
        return 0
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        print(f"[FAIL] Error HTTP {exc.code} de Edge API: {detail}", file=sys.stderr)
        return 1
    except Exception as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
