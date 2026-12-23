#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
cargo test --locked
# Avoid putting a developer's home directory or checkout path in the binary.
export RUSTFLAGS="${RUSTFLAGS:-} --remap-path-prefix=${CARGO_HOME:-$HOME/.cargo}=/cargo --remap-path-prefix=$PWD=/sentinel-atlas"
cargo build --lib --target wasm32-unknown-unknown --release --locked
cp target/wasm32-unknown-unknown/release/sentinel_atlas.wasm dist/atlas.wasm
