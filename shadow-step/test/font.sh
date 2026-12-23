cd "$(dirname "$0")/.."
cat index.html js/*.js > test/.chars
python -m fontTools.subset "C:/tmp/shadow-jua.ttf" --text-file=test/.chars --unicodes=U+0020-007E --flavor=woff2 --output-file=assets/jua.woff2
rm test/.chars
