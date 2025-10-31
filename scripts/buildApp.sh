#!/usr/bin/env bash
set -e

WORKSPACE_PATH="$1"

# Set auto tune stage
export AUTO_TUNESTAGE=3

echo "Activate it virtual enviroment  ~/.venv/bin/activate"
source ~/zephyrproject/.venv/bin/activate

echo "Build application"
cd ~/zephyrproject/zephyr
west build -p always -build -d $WORKSPACE_PATH/build  -b b_u585i_iot02a $WORKSPACE_PATH/app
mv -f $WORKSPACE_PATH/build/zephyr/zephyr.elf $WORKSPACE_PATH/build/zephyr/viser-auto-tune.elf

cd $WORKSPACE_PATH



echo "✅ Build job finished!"
