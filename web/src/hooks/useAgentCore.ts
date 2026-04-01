import {
  BedrockAgentCoreClient,
  InvokeAgentRuntimeCommand,
} from '@aws-sdk/client-bedrock-agentcore';
import { fromCognitoIdentityPool } from '@aws-sdk/credential-provider-cognito-identity';
import { fetchAuthSession } from 'aws-amplify/auth';
import { useCallback } from 'react';
import { AgentCoreRequest, StrandsContentBlock, StrandsMessage } from '../types/agentcore';
import { getRegionFromArn } from '../utils/arnUtils';
import { StrandsStreamProcessor } from '../utils/strandsUtils';
import useLocalAgentCore from './useLocalAgentCore';

// Get environment variables
const region = import.meta.env.VITE_APP_REGION as string;
const modelRegion = import.meta.env.VITE_APP_MODEL_REGION as string;
const identityPoolId = import.meta.env.VITE_APP_IDENTITY_POOL_ID as string;
const userPoolId = import.meta.env.VITE_APP_USER_POOL_ID as string;
const agentCoreRuntimeArn = import.meta.env.VITE_APP_AGENT_CORE_RUNTIME_ARN as string;
const useLocalApi = import.meta.env.VITE_APP_USE_LOCAL_API === 'true';

const useAgentCore = () => {
  // Use local API if enabled
  if (useLocalApi) {
    return useLocalAgentCore();
  }

  const questionStream = useCallback(async function* (
    content: string,
    sessionId: string,
    conversationHistory: Array<{role: 'user' | 'assistant'; content: Array<{text: string}>}> = []
  ): AsyncGenerator<any, void, unknown> {
    console.log('[AgentCore] Using remote AgentCore mode');
    
    if (!agentCoreRuntimeArn) {
      throw new Error('Agent Core Runtime ARN not configured');
    }

    // Generate a proper sessionId for Agent Core (minimum 33 characters)
    const agentCoreSessionId = sessionId.length >= 33 
      ? sessionId 
      : `${sessionId}-${Date.now()}-${Math.random().toString(36).substring(2)}`.substring(0, 64);

    // Get auth session for both token and identityId
    const authSession = await fetchAuthSession();
    const token = authSession.tokens?.idToken?.toString();
    if (!token) {
      throw new Error('User is not authenticated');
    }
    const identityId = authSession.identityId || '';

    const clientRegion = getRegionFromArn(agentCoreRuntimeArn) || region;

    const providerName = `cognito-idp.${region}.amazonaws.com/${userPoolId}`;

    // Create the BedrockAgentCore client
    const client = new BedrockAgentCoreClient({
      region: clientRegion,
      credentials: fromCognitoIdentityPool({
        clientConfig: { region },
        identityPoolId,
        logins: {
          [providerName]: token,
        },
      }),
    });

    // Create the request with conversation history
    const promptBlocks: StrandsContentBlock[] = [{ text: content }];
    const strandsMessages: StrandsMessage[] = conversationHistory.map(msg => ({
      role: msg.role,
      content: msg.content.map(c => ({ text: c.text }))
    }));
    
    const agentCoreRequest: AgentCoreRequest = {
      messages: strandsMessages,
      systemPrompt: 'You are a helpful assistant.',
      prompt: promptBlocks,
      userId: identityId,
      model: {
        type: 'bedrock',
        modelId: 'us.anthropic.claude-haiku-4-5-20251001-v1:0',
        region: modelRegion,
      },
    };

    const command = new InvokeAgentRuntimeCommand({
      agentRuntimeArn: agentCoreRuntimeArn,
      runtimeSessionId: agentCoreSessionId,
      qualifier: 'DEFAULT',
      payload: JSON.stringify(agentCoreRequest),
    });

    const response = await client.send(command);
    const responseWithStream = response as unknown as {
      response?: ReadableStream<Uint8Array> | AsyncIterable<Uint8Array>;
    };

    if (responseWithStream.response) {
      const stream = responseWithStream.response;
      const processor = new StrandsStreamProcessor();
      let buffer = '';

      if (Symbol.asyncIterator in stream) {
        for await (const chunk of stream as AsyncIterable<Uint8Array>) {
          const chunkText = new TextDecoder('utf-8').decode(chunk);
          buffer += chunkText;

          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.trim()) {
              let processedText = line;
              if (line.startsWith('data: ')) {
                processedText = line.substring(6);
              }

              if (processedText.trim()) {
                const processed = processor.processEvent(processedText);
                if (processed) {
                  yield processed as any;
                }
              }
            }
          }
        }

        // Process remaining buffer
        if (buffer.trim()) {
          let processedText = buffer;
          if (buffer.startsWith('data: ')) {
            processedText = buffer.substring(6);
          }
          if (processedText.trim()) {
            const processed = processor.processEvent(processedText);
            if (processed) {
              yield processed as unknown;
            }
          }
        }
      }
    }
  }, []);

  const isAgentCoreEnabled = () => {
    return !!agentCoreRuntimeArn;
  };

  return {
    questionStream,
    isAgentCoreEnabled,
  };
};

export default useAgentCore;
