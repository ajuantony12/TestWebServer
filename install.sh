#!/bin/bash

# Install script for Viser Autotune Web Server
echo "🚀 Installing Viser Autotune Web Server..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    echo "Visit: https://nodejs.org/"
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -c2- | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 14 ]; then
    echo "❌ Node.js version 14 or higher is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Navigate to webserver directory
cd "$(dirname "$0")"

echo "📦 Installing dependencies..."
echo "   - express (web framework)"
echo "   - multer (file upload)"
echo "   - cors (cross-origin requests)"
echo "   - helmet (security headers)"
echo "   - body-parser (request parsing)"
echo "   - fs-extra (file system utilities)"
echo "   - axios (HTTP client for internal requests)"

npm install

if [ $? -eq 0 ]; then
    echo "✅ Dependencies installed successfully!"
    echo ""
    echo "🎉 Installation complete!"
    echo "📋 New features:"
    echo "   - Internal HTTP request chaining"
    echo "   - Server-side workflow orchestration"
    echo "   - Enhanced test result processing"
    echo ""
    echo "To start the server:"
    echo "  npm start                    # Production mode"
    echo "  npm run dev                  # Development mode"
    echo ""
    echo "Server will be available at: http://localhost:3000"
else
    echo "❌ Failed to install dependencies"
    exit 1
fi