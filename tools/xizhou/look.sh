#!/bin/sh
# 快速看手工场地：不开浏览器，几秒一张，同一批并行跑（最多三张）。用法：tools/xizhou/look.sh 名字 --x= --z= --dist= [--tilt --heading --ch --night=1 --lod=] [// 名字 …]。图存 shots/look-名字.png
out=${TMPDIR:-/tmp}/xzlook; mkdir -p "$out"
npx esbuild tools/site.ts --bundle --platform=node --format=esm --outfile="$out/site.mjs" --log-level=error || exit 1
k=0; a=
run() { n=$1; shift; node "$out/site.mjs" --site=xizhou --w=1300 --h=720 --ss=1 --out="shots/look-$n.png" "$@" & k=$((k+1)); [ $k -ge 3 ] && { wait; k=0; }; }
while [ $# -gt 0 ]; do if [ "$1" = // ]; then run $a; a=; else a="$a $1"; fi; shift; done
[ -n "$a" ] && run $a; wait
