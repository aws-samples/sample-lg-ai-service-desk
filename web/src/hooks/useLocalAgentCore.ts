import { useCallback } from 'react';
import { AgentCoreRequest, StrandsContentBlock, StrandsMessage } from '../types/agentcore';
import { StrandsStreamProcessor } from '../utils/strandsUtils';

const localApiUrl = import.meta.env.VITE_APP_LOCAL_API_URL || 'http://localhost:8080';
const debugMode = import.meta.env.VITE_APP_DEBUG === 'true';

const useLocalAgentCore = () => {
  const questionStream = useCallback(async function* (
    content: string,
    sessionId: string,
    conversationHistory: Array<{role: 'user' | 'assistant'; content: Array<{text: string}>}> = []
  ): AsyncGenerator<any, void, unknown> {
    console.log('[Local API] Sending request to:', `${localApiUrl}/invocations`);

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
      userId: `local-user-${sessionId}`,
      model: {
        type: 'bedrock',
        modelId: 'us.anthropic.claude-haiku-4-5-20251001-v1:0',
        region: 'us-east-1',
      },
    };

    if (debugMode) {
      console.log('[Local API] Request payload:', JSON.stringify(agentCoreRequest, null, 2));
    }

    // Make fetch request to local API
    let response;
    try {
      response = await fetch(`${localApiUrl}/invocations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-amzn-bedrock-agentcore-runtime-session-id': sessionId,
        },
        body: JSON.stringify(agentCoreRequest),
      });
      
      if (debugMode) {
        console.log('[Local API] Response status:', response.status);
      }
    } catch (error) {
      console.error('[Local API] Fetch error:', error);
      throw new Error(`Failed to connect to local API at ${localApiUrl}/invocations. Make sure the server is running.`);
    }

    if (!response.ok) {
      throw new Error(`Local API error: ${response.status} ${response.statusText}`);
    }

    if (!response.body) {
      throw new Error('Response body is null');
    }

    // Process streaming response
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    const processor = new StrandsStreamProcessor();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        
        if (done) {
          break;
        }

        const chunkText = decoder.decode(value, { stream: true });
        buffer += chunkText;

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.trim()) {
            const processed = processor.processEvent(line);
            if (processed) {
              // Yield the processed result (includes text, trace, and metadata)
              yield processed as any;
            }
          }
        }
      }

      // Process remaining buffer
      if (buffer.trim()) {
        const processed = processor.processEvent(buffer);
        if (processed) {
          yield processed as any;
        }
      }
    } finally {
      reader.releaseLock();
    }
  }, []);

  const isAgentCoreEnabled = () => {
    return true; // Always enabled for local development
  };

  return {
    questionStream,
    isAgentCoreEnabled,
  };
};

export default useLocalAgentCore;
