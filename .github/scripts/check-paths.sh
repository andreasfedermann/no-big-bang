#!/bin/sh
# Fails if a tracked file or folder name is not printable ASCII (ADR 1).
# Paths are read NUL-separated, so git does not quote or escape them.
set -eu
bad=$(git ls-files -z | perl -0 -ne 'chomp; print "$_\n" if /[^\x20-\x7e]/')
if [ -n "$bad" ]; then
  printf 'Paths must be printable ASCII (ADR 1):\n%s\n' "$bad" >&2
  exit 1
fi
echo "All tracked paths are printable ASCII."
