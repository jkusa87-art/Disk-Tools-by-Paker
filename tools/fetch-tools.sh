#!/bin/sh
# Pobiera smartctl do wersji Linux oraz kod źródłowy smartmontools dołączany do wydania (GPL).
set -e
root="$(cd "$(dirname "$0")/.." && pwd)"
command -v smartctl >/dev/null 2>&1 || [ -x /usr/sbin/smartctl ] || { sudo apt-get update && sudo apt-get install -y smartmontools; }
mkdir -p "$root/desktop/vendor/linux" "$root/smartmontools-src"
cp "$(command -v smartctl || echo /usr/sbin/smartctl)" "$root/desktop/vendor/linux/smartctl"
# źródła obu dołączanych wersji: 7.4 (Ubuntu, Linux) i 7.5 (Windows)
for v in 7.4 7.5; do
  tag="RELEASE_$(echo "$v" | tr . _)"
  if [ -n "$CI" ]; then
    gh release download "$tag" -R smartmontools/smartmontools -p "smartmontools-$v.tar.gz" -D "$root/smartmontools-src" --clobber
  fi
done
