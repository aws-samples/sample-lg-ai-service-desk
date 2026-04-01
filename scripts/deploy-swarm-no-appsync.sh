#!/bin/bash

# Deploy Swarm multi-agent (AppSync disabled) - Fast mode
echo "Deploying Swarm multi-agent (AppSync disabled) - Fast mode"

cd "$(dirname "$0")/../cdk"

npx cdk deploy \
  --context agentMode=swarm_multi \
  --context appSyncMode=disabled

echo "Deployment completed: Swarm multi-agent (AppSync disabled)"
echo "Configuration: Agent Mode: swarm_multi, AppSync Mode: disabled"