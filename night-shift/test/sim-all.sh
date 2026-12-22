cd "$(dirname "$0")/.."
D=$(mktemp -d)
for s in 1 2 3 4 5 6; do node test/sim.mjs "${1:-300}" $s > $D/$s 2>&1 & done
wait
cat $D/*
rm -r $D
