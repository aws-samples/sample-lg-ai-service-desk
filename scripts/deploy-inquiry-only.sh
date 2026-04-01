#!/bin/bash

# Deploy INQUIRY agent only (AppSync disabled) - Fastest mode
echo "Deploying INQUIRY agent only (AppSync disabled) - Fastest mode"

cd "$(dirname "$0")/../cdk"

npx cdk deploy \
  --context agentMode=inquiry_only \
  --context appSyncMode=disabled \
  --context runtimePath=../runtime-single

echo "Deployment completed: INQUIRY only (AppSync disabled)"
echo "Configuration: Agent Mode: inquiry_only, AppSync Mode: disabled"