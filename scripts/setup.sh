#!/usr/bin/env bash
set -e

WORKSPACE_PATH="$1"

echo "Create a virtual environment"
python3 -m venv ~/zephyrproject/.venv

echo "Activate it virtual enviroment  ~/zephyrproject/.venv/bin/activate"
source ~/zephyrproject/.venv/bin/activate

echo "Install zephyr package packages package"
pip install -r $WORKSPACE_PATH/workflow/requirements.txt
# west init ~/zephyrproject
# cd ~/zephyrproject
# west sdk install
# cd $1
# Remove build directory if it exists
if [ -d "$WORKSPACE_PATH/build" ]; then
    echo "Removing existing build directory: $WORKSPACE_PATH/build"
    rm -rf "$WORKSPACE_PATH/build"
fi

echo "✅ All compilers and tools installed!"
