#!/usr/bin/env bash
set -e

# Script: patcher.sh
# Description: Runs setup, reconfigure, and patch increment process
# Usage: ./patcher.sh <workspace_path> <branch_name> <config_value>
# Example: ./patcher.sh /path/to/workspace R2544 5

# Check if all required arguments are provided
if [ $# -ne 3 ]; then
    echo "Usage: $0 <workspace_path> <branch_name> <config_value>"
    echo "  workspace_path: Path to the workspace directory"
    echo "  branch_name: Name of the git branch"
    echo "  config_value: Configuration value for reconfigure.sh"
    echo ""
    echo "Example:"
    echo "  $0 /path/to/workspace R2544 5"
    exit 1
fi

WORKSPACE_PATH="$1"
BRANCH_NAME="$2"
CONFIG_VALUE="$3"

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🚀 Starting patch process..."
echo "Workspace Path: $WORKSPACE_PATH"
echo "Branch Name: $BRANCH_NAME" 
echo "Config Value: $CONFIG_VALUE"
echo "Script Directory: $SCRIPT_DIR"
echo ""

# Step 1: check Branch
echo "🔍 Step 1: Validating branch..."
if [ "$BRANCH_NAME" = "main" ]; then
    echo "❌ Error: Cannot run on main branch"
    exit 1
else
    # Change to workspace directory for all git operations
    echo "📂 Changing to workspace directory: $WORKSPACE_PATH"
    cd "$WORKSPACE_PATH"
    
    # Check if branch exists (locally or remotely)
    if git show-ref --verify --quiet "refs/heads/$BRANCH_NAME" || git show-ref --verify --quiet "refs/remotes/origin/$BRANCH_NAME"; then
        echo "✅ Branch '$BRANCH_NAME' exists and is valid"

        # Reset any uncommitted changes
        echo "🔄 Resetting any uncommitted changes..."
        git reset --hard HEAD
        echo "✅ Reset completed"
        
        # Checkout to the specified branch
        echo "🔀 Checking out to branch '$BRANCH_NAME'..."
        if git show-ref --verify --quiet "refs/heads/$BRANCH_NAME"; then
            # Local branch exists, checkout directly
            git checkout "$BRANCH_NAME"
        else
            # Remote branch exists, create local tracking branch
            git checkout -b "$BRANCH_NAME" "origin/$BRANCH_NAME"
        fi
        echo "✅ Successfully checked out to branch '$BRANCH_NAME'"
        
        # Pull latest changes
        echo "⬇️ Pulling latest changes..."
        git pull origin "$BRANCH_NAME"
        echo "✅ Branch updated with latest changes"
        
    else
        echo "❌ Error: Branch '$BRANCH_NAME' does not exist locally or remotely"
        echo "Available local branches:"
        git branch --list
        echo "Available remote branches:"
        git branch -r --list
        exit 1
    fi
    
    # Change back to script directory
    echo "📂 Returning to script directory: $SCRIPT_DIR"
    cd "$SCRIPT_DIR"
fi

# Step 2: Run setup.sh
echo "📦 Step 1: Running setup.sh..."
if [ -f "$SCRIPT_DIR/setup.sh" ]; then
    bash "$SCRIPT_DIR/setup.sh" "$WORKSPACE_PATH" "$BRANCH_NAME"
    echo "✅ Setup completed successfully"
else
    echo "❌ Error: setup.sh not found in $SCRIPT_DIR"
    exit 1
fi

echo ""

# Step 3: Run reconfigure.sh
echo "🔧 Step 2: Running reconfigure.sh..."
if [ -z "$CONFIG_VALUE" ]; then
    echo "❌ Error: config_value is required for reconfigure.sh"
    echo "Usage: $0 <workspace_path> <branch_name> <config_value>"
    exit 1
fi

if [ -f "$SCRIPT_DIR/reconfigure.sh" ]; then
    bash "$SCRIPT_DIR/reconfigure.sh" "$WORKSPACE_PATH" "$CONFIG_VALUE"
    echo "✅ Reconfigure completed successfully"
else
    echo "❌ Error: reconfigure.sh not found in $SCRIPT_DIR"
    exit 1
fi

echo ""

# Step 4: Activate virtual environment and increment patch
echo "🔄 Step 3: Incrementing patch version..."
echo "Activate it virtual enviroment  ~/.venv/bin/activate"
source ~/zephyrproject/.venv/bin/activate

echo "incrementing patch"
python3 $WORKSPACE_PATH/app/cfg/scripts/incrementPatch.py $WORKSPACE_PATH/app/cfg/template/cfg_template.h.j2 $WORKSPACE_PATH/app/cfg/buildCfg.h $WORKSPACE_PATH/app/cfg/buildCfg.h

# Step 5: Git operations in workspace directory
echo "📂 Step 4: Git operations - changing to workspace directory"
cd "$WORKSPACE_PATH"

# Add, commit and push the changes
echo "📝 Adding configuration files to git..."
git add app/cfg/*.h

echo "💾 Committing patch increment..."
git commit -m "Incrementing patch"

echo "⬆️ Pushing changes to remote repository..."
git push

echo "📂 Returning to script directory"
cd "$SCRIPT_DIR"

echo ""
echo "🎉 Patch process completed successfully!"
echo "All steps have been executed:"
echo "  ✅ Setup"
echo "  ✅ Reconfigure (config value: $CONFIG_VALUE)"
echo "  ✅ Patch increment"
echo "  ✅ Git operations (add, commit, push)"
echo ""
echo "✅ New patch release created and pushed to repository"
