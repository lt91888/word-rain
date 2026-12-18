#!/bin/sh
# 打飞牛 fnOS 应用包：产出 wordrain.fpk
# 依赖：fnOS 官方打包工具 fnpack（https://developer.fnnos.com）
set -e

cd "$(dirname "$0")"

# 游戏本体同步进 www
cp index.html fpk/app/www/index.html

# 版本号从 manifest 读出来，方便核对
VER=$(grep -E '^version' fpk/manifest | awk '{print $3}')
echo "building wordrain $VER ..."

fnpack build -d ./fpk

ls -lh ./*.fpk
