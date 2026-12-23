#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python3 scripts/validate.py
python3 tests/test_live.py
cargo fmt --check
cargo clippy --all-targets --locked -- -D warnings
sh scripts/build.sh
for script in dist/*.js; do node --check "$script"; done
node --test tests/engine.mjs
python3 scripts/package.py
