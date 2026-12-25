cd "$(dirname "$0")/.."
bad=0
for f in index.html style.css assets/jua.woff2 js/*.js; do
  a=$(sha256sum < $f); b=$(curl -s "$1/$([ $f = index.html ] || echo $f)" | sha256sum)
  [ "$a" = "$b" ] || { echo "differs $f"; bad=1; }
done
[ $bad = 0 ] && echo "files match"
