#!/usr/bin/env bash
set -e

WORKSPACE_PATH="$1"
NEW_CFG="$2"

# Set auto tune status
export AUTO_TUNESTATUS=TRUE

# Set auto tune stage
export AUTO_TUNESTAGE=1

# Set current timestamp
export AUTO_TUNE_TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")
export AUTO_TUNE_EPOCH=$(date +%s)

echo "🕐 Auto-tune timestamp: $AUTO_TUNE_TIMESTAMP"
echo "⏰ Auto-tune epoch: $AUTO_TUNE_EPOCH"

echo "Activate it virtual enviroment  ~/.venv/bin/activate"
source ~/zephyrproject/.venv/bin/activate

echo "Reconfiguring the input configuration..."
python3 $WORKSPACE_PATH/app/cfg/scripts/generateInputCfg.py $WORKSPACE_PATH/app/cfg/template/InputCfg_template.h.j2 $WORKSPACE_PATH/app/cfg/inputCfg.h $NEW_CFG

echo "✅ Reconfigured input successfully"
