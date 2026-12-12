#!/bin/bash
set -eu
cd "$(dirname "$0")"
ip=$(ifconfig | awk '$1=="inet" && $2 ~ /^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/ {print $2; exit}')
if [ -z "$ip" ]; then echo "Connect to Wi-Fi and try again."; exit 1; fi
echo "iPhone Safari: http://$ip:8765/"
echo "Keep this window open. Press Control-C to stop."
exec python3 -m http.server 8765 --bind "$ip" --directory public
