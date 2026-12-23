#!/bin/bash
cd "$(dirname "$0")/.."
out=${1:?out}; rm -rf "$out"; mkdir -p "$out"
for i in 0 1 2 3 4 5 6 7; do
  node test/morph.mjs drop $((i*1250+1)) 1250 $([ $((i%2)) = 1 ] && echo 0.04 || echo 0) > "$out/drop$i.json" &
done
for i in 0 1 2; do
  node test/morph.mjs play $((i*24+1)) 24 0 > "$out/play$i.json" &
  node test/morph.mjs play $((i*24+1)) 24 0.04 > "$out/lag$i.json" &
done
wait
cat "$out"/*.json | cut -c1-900
