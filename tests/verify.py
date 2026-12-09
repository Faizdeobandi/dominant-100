#!/usr/bin/env python3
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def fail(msg):
    print(f"FAIL: {msg}")
    sys.exit(1)

# Check required files
required = [
    "index.html", "manifest.json", "service-worker.js",
    "css/styles.css", "js/quests-data.js", "js/storage.js",
    "js/engine.js", "js/ui.js", "js/app.js",
    "assets/icon-192.png", "assets/icon-512.png", "assets/icon-maskable-512.png", "assets/splash.png",
    "README.md", ".github/workflows/deploy-pages.yml", ".github/workflows/build-android-apk.yml"
]
for rel in required:
    if not os.path.isfile(os.path.join(ROOT, rel)):
        fail(f"Missing required file: {rel}")

# Validate manifest.json
with open(os.path.join(ROOT, "manifest.json"), "r", encoding="utf-8") as f:
    manifest = json.load(f)
assert manifest["short_name"] == "DOMINANT 100", "Manifest short_name mismatch"
assert manifest["display"] == "standalone", "Manifest display must be standalone"

# Parse QUESTS and CATEGORIES from js/quests-data.js
with open(os.path.join(ROOT, "js/quests-data.js"), "r", encoding="utf-8") as f:
    qtext = f.read()

cat_match = re.search(r"export const CATEGORIES = (\[.*?\]);", qtext, re.S)
q_match = re.search(r"export const QUESTS = (\[.*?\]);", qtext, re.S)
if not cat_match or not q_match:
    fail("Could not parse CATEGORIES or QUESTS from js/quests-data.js")

categories = json.loads(cat_match.group(1))
quests = json.loads(q_match.group(1))

assert len(quests) == 100, f"Expected 100 quests, found {len(quests)}"
ids = [q["id"] for q in quests]
assert ids == list(range(1, 101)), "Quest IDs must be sequential 1..100"

expected_weights = {
    "batting": 20,
    "fast_bowling": 25,
    "fielding": 15,
    "fitness": 20,
    "cricket_iq": 10,
    "mentality": 10,
}
counts = {}
for q in quests:
    counts[q["category"]] = counts.get(q["category"], 0) + 1
    assert len(q["milestones"]) >= 1, f"Quest {q['id']} missing milestones"

assert counts == expected_weights, f"Category count mismatch: {counts} vs {expected_weights}"

# Verify combined milestones exist (e.g., Cover drive #14, Pull and hook #18)
q14 = quests[13]
assert q14["title"] == "Cover drive" and len(q14["milestones"]) == 2, "Cover drive must have 2 combined milestones"
q18 = quests[17]
assert q18["title"] == "Pull and hook" and len(q18["milestones"]) == 4, "Pull and hook must have 4 combined milestones"

# Verify fitness benchmarks exist (e.g., #61 10m acceleration)
q61 = quests[60]
assert "benchmark" in q61, "10m acceleration must include benchmark tracking"

print("PASS: All 100 quests, category weights (20+25+15+20+10+10=100), combined milestones, benchmarks, manifest, and files verified!")
