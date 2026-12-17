#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

app="HTTP404.app"
contents="$app/Contents"
resources="$contents/Resources"

mkdir -p "$contents/MacOS" "$resources"
cp Info.plist "$contents/"
cp server.mjs package.json "$resources/"
cp -R server web "$resources/"
swiftc -O mac/*.swift -o "$contents/MacOS/HTTP404"
codesign --force --sign - "$app"
