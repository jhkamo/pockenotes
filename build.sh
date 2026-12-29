set -e
cd "$(dirname "$0")"
O=${1:-extension}; rm -rf "$O"; mkdir -p "$O/katex/fonts" "$O/icons"
cp static/*.* "$O"/ && cp icons/16.png icons/48.png icons/128.png "$O/icons/"
cp node_modules/katex/dist/fonts/*.woff2 "$O/katex/fonts/"
sed -E 's/,url\([^)]*\.woff\) format\("woff"\)//g; s/,url\([^)]*\.ttf\) format\("truetype"\)//g' node_modules/katex/dist/katex.min.css > "$O/katex/katex.min.css"
for f in app background content offscreen sources; do npx esbuild src/$f.js --bundle --minify-whitespace --minify-syntax --target=chrome116 --charset=utf8 --outfile="$O/$f.js" --log-level=warning; done
npx esbuild src/selection.js --bundle --format=iife --global-name=__pockenotesSel --footer:js='__pockenotesSel.default' --target=chrome116 --charset=utf8 --outfile="$O/selection.js" --log-level=warning
node licenses.mjs "$O/THIRD_PARTY_LICENSES.txt" >/dev/null
