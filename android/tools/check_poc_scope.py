#!/usr/bin/env python3
"""Static scope checks for the read-only Android POC."""

from pathlib import Path
import xml.etree.ElementTree as ET

ANDROID = Path(__file__).resolve().parents[1]
ANDROID_NS = "{http://schemas.android.com/apk/res/android}"
FORBIDDEN_PERMISSIONS = {
    "android.permission.INTERNET",
    "android.permission.WRITE_EXTERNAL_STORAGE",
    "android.permission.MANAGE_EXTERNAL_STORAGE",
    "android.permission.DELETE_MEDIA_IMAGES",
    "android.permission.DELETE_MEDIA_VIDEO",
    "android.permission.DELETE_MEDIA_AUDIO",
}
FORBIDDEN_API_MARKERS = (
    "createDeleteRequest",
    "createTrashRequest",
    "IS_TRASHED",
    "MediaStore.createDelete",
    "MediaStore.createTrash",
)

manifests = [ANDROID / "app/src/main/AndroidManifest.xml"]
merged_candidates = [
    ANDROID / "app/build/intermediates/merged_manifest/debug/processDebugManifest/AndroidManifest.xml",
    ANDROID / "app/build/intermediates/merged_manifests/debug/processDebugManifest/AndroidManifest.xml",
    ANDROID / "app/build/intermediates/merged_manifest/debug/AndroidManifest.xml",
]
manifests.extend(path for path in merged_candidates if path.exists())

for manifest in manifests:
    root = ET.parse(manifest).getroot()
    for element in root.iter("uses-permission"):
        name = element.attrib.get(ANDROID_NS + "name", "")
        if name in FORBIDDEN_PERMISSIONS:
            raise SystemExit(f"Forbidden permission {name} in {manifest}")

source = "\n".join(
    path.read_text(encoding="utf-8")
    for path in (ANDROID / "app/src/main/java").rglob("*.kt")
)
for marker in FORBIDDEN_API_MARKERS:
    if marker in source:
        raise SystemExit(f"Forbidden delete/trash API marker: {marker}")

print(f"POC scope OK: {len(manifests)} manifest(s) checked; no network/write/delete permission or delete/trash API marker")
