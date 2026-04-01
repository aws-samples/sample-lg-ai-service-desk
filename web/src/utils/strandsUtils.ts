/**
 * Utility functions for Strands stream processing
 */

import {
    StrandsStreamEvent,
} from '../types/agentcore';

/**
 * Content block types for state tracking
 */
type ContentBlockType = 'text' | 'toolUse' | 'reasoning' | null;

/**
 * Stateful stream processor for Strands events
 */
export class StrandsStreamProcessor {
  private currentContentBlockType: ContentBlockType = null;
  private toolUseBuffer: string = '';
  private currentAgent: string = 'reception'; // デフォルト値（messageStartで更新される）

  /**
   * Get agent display name
   */
  getAgentDisplayName(agentName: string): string {
    switch (agentName) {
      case 'reception':
        return '総合窓口';
      case 'certificate':
        return '証明書発行担当';
      case 'inquiry':
        return '問い合わせ担当';
      default:
        return agentName;
    }
  }

  /**
   * Get current agent
   */
  getCurrentAgent(): string {
    return this.currentAgent;
  }

  /**
   * Process a streaming event and return formatted content
   */
  processEvent(
    eventText: string
  ): { text: string; trace?: string; metadata?: any } | null {
    try {
      const parsedEvent = JSON.parse(eventText);
      const streamEvent = parsedEvent.event as StrandsStreamEvent;

      if (!streamEvent) return null;

      // Handle agent handoff event
      if (streamEvent.agentHandoff) {
        const { from, to } = streamEvent.agentHandoff;
        this.currentAgent = to;
        const fromDisplay = this.getAgentDisplayName(from);
        const toDisplay = this.getAgentDisplayName(to);
        return {
          text: '',
          trace: `🔄 ${fromDisplay} → ${toDisplay}`,
          metadata: { currentAgent: to }
        };
      }

      // Handle message start event
      if (streamEvent.messageStart) {
        this.reset();
        // Update current agent from metadata if available
        if (streamEvent.messageStart.metadata?.currentAgent) {
          this.currentAgent = streamEvent.messageStart.metadata.currentAgent;
          return {
            text: '',
            metadata: { currentAgent: this.currentAgent }
          };
        }
        return null;
      }

      // Handle content block start event
      if (streamEvent.contentBlockStart) {
        const start = streamEvent.contentBlockStart.start;

        if ('text' in start && start.text) {
          this.currentContentBlockType = 'text';
          return { text: start.text };
        } else if ('toolUse' in start && start.toolUse) {
          this.currentContentBlockType = 'toolUse';
          this.toolUseBuffer = '';
          
          // Check if this is a handoff_to_agent tool
          if (start.toolUse.name === 'handoff_to_agent') {
            return { text: '', trace: `\`\`\`${start.toolUse.name}\n` };
          }
          
          return { text: '', trace: `\`\`\`${start.toolUse.name}\n` };
        }
      }

      // Handle content block delta event (incremental updates)
      if (streamEvent.contentBlockDelta) {
        const delta = streamEvent.contentBlockDelta.delta;

        if (delta.text) {
          this.currentContentBlockType = 'text';
          return { text: delta.text };
        } else if (delta.toolUse) {
          this.currentContentBlockType = 'toolUse';
          this.toolUseBuffer += delta.toolUse.input;
          return { text: '', trace: delta.toolUse.input };
        } else if (delta.reasoningContent?.text) {
          this.currentContentBlockType = 'reasoning';
          return { text: '', trace: delta.reasoningContent.text };
        }
      }

      // Handle content block stop event
      if (streamEvent.contentBlockStop) {
        if (this.currentContentBlockType === 'text') {
          // Close the text block
          const result = { text: '\n' };
          this.currentContentBlockType = null;
          return result;
        } else if (this.currentContentBlockType === 'toolUse') {
          // Try to parse handoff information from tool use buffer
          try {
            const toolInput = JSON.parse(this.toolUseBuffer);
            if (toolInput.agent_name) {
              const toAgent = toolInput.agent_name;
              const fromAgent = this.currentAgent;
              this.currentAgent = toAgent;
              
              const fromDisplay = this.getAgentDisplayName(fromAgent);
              const toDisplay = this.getAgentDisplayName(toAgent);
              
              // Close the tool use block and add handoff notification
              const result = { 
                text: '', 
                trace: `\n\`\`\`\n🔄 ${fromDisplay} → ${toDisplay}`,
                metadata: { currentAgent: toAgent }
              };
              this.currentContentBlockType = null;
              this.toolUseBuffer = '';
              return result;
            }
          } catch (e) {
            // Not a valid JSON or not a handoff, just close the tool use block
          }
          
          // Close the tool use block
          const result = { text: '', trace: `\n\`\`\`\n` };
          this.currentContentBlockType = null;
          this.toolUseBuffer = '';
          return result;
        }
        this.currentContentBlockType = null;
        return null;
      }

      // Handle message stop event
      if (streamEvent.messageStop) {
        this.reset();
        return null;
      }

      // Handle metadata event
      if (streamEvent.metadata) {
        return {
          text: '',
          metadata: {
            usage: {
              inputTokens: streamEvent.metadata.usage.inputTokens,
              outputTokens: streamEvent.metadata.usage.outputTokens,
              totalTokens: streamEvent.metadata.usage.totalTokens,
              cacheReadInputTokens:
                streamEvent.metadata.usage.cacheReadInputTokens,
              cacheWriteInputTokens:
                streamEvent.metadata.usage.cacheWriteInputTokens,
            },
            currentAgent: this.currentAgent,
          },
        };
      }

      // Handle error events
      const errorEvent =
        streamEvent.internalServerException ||
        streamEvent.modelStreamErrorException ||
        streamEvent.serviceUnavailableException ||
        streamEvent.throttlingException ||
        streamEvent.validationException;

      if (errorEvent) {
        return {
          text: `Error: ${errorEvent.message || 'An error occurred'}`,
        };
      }

      // Handle redact content event
      if (streamEvent.redactContent) {
        if (streamEvent.redactContent.redactAssistantContentMessage) {
          return {
            text: streamEvent.redactContent.redactAssistantContentMessage,
          };
        }
        return null;
      }

      return null;
    } catch (error) {
      console.error('Error processing stream event:', error);
      return null;
    }
  }

  /**
   * Reset the processor state
   */
  reset(): void {
    this.currentContentBlockType = null;
    this.toolUseBuffer = '';
    // Don't reset currentAgent to maintain state across messages
  }
}
