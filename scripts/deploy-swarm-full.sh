#!/bin/bash

# Deploy Swarm multi-agent (AppSync enabled) - Full features (default)
echo "Deploying Swarm multi-agent (AppSync enabled) - Full features (default)"

cd "$(dirname "$0")/../cdk"

npx cdk deploy \
  --context agentMode=swarm_multi \
  --context appSyncMode=enabled

echo "Deployment completed: Swarm multi-agent (AppSync enabled)"
echo "Configuration: Agent Mode: swarm_multi, AppSync Mode: enabled"