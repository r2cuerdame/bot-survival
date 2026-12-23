#!/bin/bash
cd "$(dirname "$0")/.."
out=${1:?out}; mkdir -p "$out"; rm -f "$out"/game*.json
for i in 0 1 2 3; do
  node test/morph-game.mjs $((i*9+1)) 9 0 ${2:-400} > "$out/game0_$i.json" &
  node test/morph-game.mjs $((i*9+1)) 9 0.04 ${2:-400} > "$out/game40_$i.json" &
done
wait
cat "$out"/game*.json | cut -c1-900
