#!/bin/bash
set -eu
cd "$(dirname "$0")"
app="HTTP404.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp Info.plist "$app/Contents/"
cp server.mjs "$app/Contents/Resources/"
mkdir -p "$app/Contents/Resources/web"
cp web/*.js web/*.html web/*.css "$app/Contents/Resources/web/"
swiftc -O Controller.swift -o "$app/Contents/MacOS/HTTP404"
codesign --force --sign - "$app"
