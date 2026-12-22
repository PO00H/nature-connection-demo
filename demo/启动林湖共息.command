#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  printf '%s\n' '需要 Python 3，请安装后再运行。'
  exit 1
fi
exec python3 -B ./启动湖畔_v022.py
