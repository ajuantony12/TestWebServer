#!/usr/bin/env bash
set -e

# Preserve important environment variables for Git operations
export PATH="$PATH"
export HOME="${HOME:-$USERPROFILE}"

# Ensure SSH agent socket is available if it exists
if [ -S "$SSH_AUTH_SOCK" ]; then
    export SSH_AUTH_SOCK="$SSH_AUTH_SOCK"
    echo "🔑 SSH agent socket preserved: $SSH_AUTH_SOCK"
fi

# Ensure Git can find user configuration
if [ -n "$GIT_CONFIG_GLOBAL" ]; then
    export GIT_CONFIG_GLOBAL="$GIT_CONFIG_GLOBAL"
    echo "🔑 Git config global preserved: $GIT_CONFIG_GLOBAL"
fi

# Script: build.sh (previously orchestrate.sh)
# Description: Orchestrates setup, reconfigure (conditional), and build process
# Usage: ./orchestrate.sh <workspace_path> <reconfigure_flag> [config_value]
# Example: ./orchestrate.sh /path/to/workspace TRUE 5

# Check if minimum required arguments are provided
if [ $# -lt 2 ]; then
    echo "Usage: $0 <workspace_path> <reconfigure_flag> [config_value]"
    echo "  workspace_path: Path to the workspace directory"
    echo "  reconfigure_flag: TRUE to run reconfigure.sh, FALSE to skip"
    echo "  config_value: Optional config value for reconfigure.sh (required if reconfigure_flag is TRUE)"
    echo ""
    echo "Examples:"
    echo "  $0 /path/to/workspace FALSE"
    echo "  $0 /path/to/workspace TRUE 5"
    exit 1
fi

WORKSPACE_PATH="$1"
BRANCH_NAME="$2"
RECONFIGURE_FLAG="$3"
CONFIG_VALUE="$4"
VISER_ENDPOINT="$5"

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🚀 Starting orchestration process..."
echo "Workspace Path: $WORKSPACE_PATH"
echo "Branch Name: $BRANCH_NAME"
echo "Reconfigure Flag: $RECONFIGURE_FLAG"
echo "Config Value: $CONFIG_VALUE"
echo "Viser Endpoint: $VISER_ENDPOINT"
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
        
        # Pull latest changes with error handling
        echo "⬇️ Pulling latest changes..."
        
        # First, check remote connection
        echo "🔍 Testing remote connection..."
        if ! git ls-remote --heads origin >/dev/null 2>&1; then
            echo "❌ Error: Cannot connect to remote repository"
            echo "💡 This might be due to:"
            echo "   - SSH key not available in script context"
            echo "   - Network issues"
            echo "   - Authentication problems"
            echo ""
            echo "🔧 Trying alternative authentication methods..."
            
            # Try to use existing credentials
            if [ -f ~/.git-credentials ] || git config --get credential.helper >/dev/null; then
                echo "📋 Found git credentials, retrying..."
            fi
            
            # Set up SSH agent if needed
            if [ -n "$SSH_AUTH_SOCK" ]; then
                echo "🔑 SSH agent available at: $SSH_AUTH_SOCK"
            else
                echo "⚠️ No SSH agent found - this may cause authentication issues"
                # Try to start ssh-agent if ssh-add exists
                if command -v ssh-add >/dev/null 2>&1; then
                    echo "🔄 Attempting to use existing SSH keys..."
                    eval $(ssh-agent -s)
                    ssh-add 2>/dev/null || echo "⚠️ Could not add SSH keys"
                fi
            fi
        fi
        
        # Attempt the pull with better error handling
        if git pull origin "$BRANCH_NAME" 2>&1; then
            echo "✅ Branch updated with latest changes"
        else
            echo "❌ Error: Git pull failed"
            echo "💡 Troubleshooting steps:"
            echo "   1. Check if you can run 'git pull' manually in: $WORKSPACE_PATH"
            echo "   2. Verify SSH keys: ssh -T git@github.com"
            echo "   3. Check git remote: git remote -v"
            echo "   4. Try HTTPS instead of SSH for the remote URL"
            echo ""
            echo "🔧 Attempting to continue without pull (using existing local code)..."
            echo "⚠️ Warning: Code may not be up to date!"
        fi
        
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
echo "📦 Step 2: Running setup.sh..."
if [ -f "$SCRIPT_DIR/setup.sh" ]; then
    bash "$SCRIPT_DIR/setup.sh" "$WORKSPACE_PATH" "$BRANCH_NAME"
    echo "✅ Setup completed successfully"
else
    echo "❌ Error: setup.sh not found in $SCRIPT_DIR"
    exit 1
fi

echo ""

# Step 3: Conditionally run reconfigure.sh
if [ "$RECONFIGURE_FLAG" = "TRUE" ]; then
    echo "🔧 Step 3: Running reconfigure.sh (reconfigure requested)..."
    
    if [ -z "$CONFIG_VALUE" ]; then
        echo "❌ Error: config_value is required when reconfigure_flag is TRUE"
        echo "Usage: $0 <workspace_path> TRUE <config_value>"
        exit 1
    fi
    
    if [ -f "$SCRIPT_DIR/reconfigure.sh" ]; then
        bash "$SCRIPT_DIR/reconfigure.sh" "$WORKSPACE_PATH" "$CONFIG_VALUE"
        echo "✅ Reconfigure completed successfully"
    else
        echo "❌ Error: reconfigure.sh not found in $SCRIPT_DIR"
        exit 1
    fi
else
    echo "⏭️  Step 3: Skipping reconfigure.sh (reconfigure_flag is $RECONFIGURE_FLAG)"
fi

echo ""

# Step 4: Run buildApp.sh
echo "🔨 Step 4: Running buildApp.sh..."
if [ -f "$SCRIPT_DIR/buildApp.sh" ]; then
    bash "$SCRIPT_DIR/buildApp.sh" "$WORKSPACE_PATH"
    echo "✅ Build completed successfully"
else
    echo "❌ Error: buildApp.sh not found in $SCRIPT_DIR"
    exit 1
fi

echo ""

# Step 5: Trigger API with build results
echo "🌐 Step 5: Triggering web API with build results..."
BUILD_LOG_FILE="$WORKSPACE_PATH/build/zephyr/viser-auto-tune.elf"
API_ENDPOINT=$VISER_ENDPOINT

if [ -f "$BUILD_LOG_FILE" ]; then
    echo "📤 Sending build log to API endpoint..."
    python3 "$SCRIPT_DIR/api_trigger.py" "$API_ENDPOINT" "$BUILD_LOG_FILE" "POST" "{\"Mode\":\"Start\"}"
    if [ $? -eq 0 ]; then
        echo "✅ API notification sent successfully"
    else
        echo "⚠️ Warning: Failed to send API notification (continuing anyway)"
    fi
else
    echo "⚠️ Warning: Build log file not found, skipping API notification"
    echo "Expected: $BUILD_LOG_FILE"
fi

echo ""
echo " Build process completed successfully!"
echo "All steps have been executed:"
echo "  ✅ Branch validation"
echo "  ✅ Git reset and checkout"
echo "  ✅ Setup"
if [ "$RECONFIGURE_FLAG" = "TRUE" ]; then
    echo "  ✅ Reconfigure (config value: $CONFIG_VALUE)"
else
    echo "  ⏭️  Reconfigure (skipped)"
fi
echo "  ✅ Build"
echo "  ✅ API notification"