#!/bin/bash

# Validate deployment configuration
echo "=== Deployment Configuration Validator ==="

# Check if we're in the right directory
if [ ! -f "cdk/cdk.json" ]; then
    echo "❌ Error: Please run this script from the project root directory"
    exit 1
fi

# Check runtime directories
echo "📁 Checking runtime directories..."
if [ -d "runtime" ]; then
    echo "✅ Main runtime directory exists"
else
    echo "❌ Main runtime directory missing"
fi

if [ -d "runtime-single" ]; then
    echo "✅ Single runtime directory exists"
else
    echo "❌ Single runtime directory missing"
fi

# Check deployment scripts
echo "📜 Checking deployment scripts..."
scripts=(
    "scripts/deploy-inquiry-only.sh"
    "scripts/deploy-swarm-no-appsync.sh"
    "scripts/deploy-inquiry-with-appsync.sh"
    "scripts/deploy-swarm-full.sh"
)

for script in "${scripts[@]}"; do
    if [ -f "$script" ] && [ -x "$script" ]; then
        echo "✅ $script exists and is executable"
    else
        echo "❌ $script missing or not executable"
    fi
done

# Check CDK directory
echo "🏗️  Checking CDK setup..."
if [ -f "cdk/package.json" ]; then
    echo "✅ CDK package.json exists"
else
    echo "❌ CDK package.json missing"
fi

if [ -d "cdk/node_modules" ]; then
    echo "✅ CDK dependencies installed"
else
    echo "⚠️  CDK dependencies not installed (run 'cd cdk && npm install')"
fi

# Check environment files
echo "🔧 Checking environment configuration..."
if [ -f "runtime/.env.example" ]; then
    echo "✅ Main runtime .env.example exists"
else
    echo "❌ Main runtime .env.example missing"
fi

if [ -f "runtime-single/.env.example" ]; then
    echo "✅ Single runtime .env.example exists"
else
    echo "❌ Single runtime .env.example missing"
fi

echo ""
echo "=== Deployment Modes Available ==="
echo "1. Inquiry Only (No AppSync)  - Fastest      : ./scripts/deploy-inquiry-only.sh"
echo "2. Swarm Multi (No AppSync)   - Fast         : ./scripts/deploy-swarm-no-appsync.sh"
echo "3. Inquiry Only (AppSync)     - Medium       : ./scripts/deploy-inquiry-with-appsync.sh"
echo "4. Swarm Multi (AppSync)      - Full Features: ./scripts/deploy-swarm-full.sh"
echo ""
echo "✅ Validation complete!"