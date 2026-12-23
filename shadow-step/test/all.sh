cd "$(dirname "$0")/.."
{
  for n in 1 2 3; do for m in free sideways depth still random; do echo $n $m; done; done
  for n in 1 2 3; do for k in 1 2 3 4; do echo $n rescue $k; done; done
} | xargs -P 8 -L 1 timeout 90 node test/solve.mjs | sort
