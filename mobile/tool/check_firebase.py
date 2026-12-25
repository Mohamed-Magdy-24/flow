#!/usr/bin/env python3
"""Fail CI when Firebase Android config is missing or for another app."""
import json
import pathlib
import re
import sys

root = pathlib.Path(__file__).resolve().parents[2]
config_path = root / "mobile/android/app/google-services.json"
gradle_path = root / "mobile/android/app/build.gradle.kts"

if not config_path.is_file():
    sys.exit("Firebase check failed: mobile/android/app/google-services.json is missing")

config = json.loads(config_path.read_text())
packages = [
    client.get("client_info", {}).get("android_client_info", {}).get("package_name")
    for client in config.get("client", [])
]
match = re.search(r'applicationId\s*=\s*"([^"]+)"', gradle_path.read_text())
if not match:
    sys.exit("Firebase check failed: applicationId not found in build.gradle.kts")
application_id = match.group(1)
if application_id not in packages:
    sys.exit(
        f"Firebase check failed: google-services packages {packages} "
        f"do not include applicationId {application_id}"
    )
project = config.get("project_info", {}).get("project_id", "unknown")
print(f"Firebase OK: project {project}, package {application_id}")
