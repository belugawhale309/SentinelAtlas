"""Build a deterministic, portable developer archive from an explicit file list."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "dist" / "SentinelAtlas-Rust.zip"
INCLUDE = (
    "AGENTS.md", "LICENSE", "data/publishers.txt", "dist/.nojekyll",
    ".github/workflows/verify.yml", ".github/workflows/live.yml",
    "scripts/live.py", "scripts/alert.py", "tests/test_live.py", "dist/live.js",
    "dist/defend.js", "dist/defence-guide.md",
    "scripts/check.sh", "scripts/validate.py",
    ".gitignore", "Cargo.lock", "Cargo.toml", "README.md", "scripts/build.sh",
    "scripts/package.py", "src/lib.rs", "src/main.rs", "tests/engine.mjs",
    "dist/analysis.js", "dist/app.css", "dist/app.js", "dist/atlas.wasm",
    "dist/charts.js", "dist/core.js", "dist/incidents.json", "dist/index.html",
    "dist/network.js", "dist/assets/icons.svg", "dist/assets/mark.svg",
    "dist/assets/earth.json", "dist/assets/notices.txt", "dist/assets/inter.woff2",
    "dist/assets/space-grotesk.woff2", "dist/assets/ibm-plex-mono.woff2",
)

def main():
    target = OUTPUT.with_suffix(".tmp")
    with ZipFile(target, "w", compression=ZIP_DEFLATED) as bundle:
        for name in INCLUDE:
            source = ROOT / name
            if not source.is_file() or source.is_symlink():
                raise ValueError("Invalid release input " + name)
            info = ZipInfo("SentinelAtlas/" + name, date_time=(2026, 12, 23, 0, 0, 0))
            info.create_system = 3
            info.external_attr = (0o100755 if name.endswith(".sh") else 0o100644) << 16
            bundle.writestr(info, source.read_bytes(), compress_type=ZIP_DEFLATED)
    with ZipFile(target) as bundle:
        if bundle.testzip() or len(bundle.namelist()) != len(INCLUDE):
            raise ValueError("Archive verification failed")
    target.replace(OUTPUT)
    print(f"Verified {OUTPUT.name}, {len(INCLUDE)} files, {OUTPUT.stat().st_size:,} bytes")

if __name__ == "__main__":
    main()
