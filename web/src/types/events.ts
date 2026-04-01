// AppSync Eventsのイベント型定義

export interface BaseEvent {
  eventType: string;
  sessionId: string;
  timestamp: number;
}

export interface NodeTransitionEvent extends BaseEvent {
  eventType: 'node_transition';
  fromNode: string | null;
  toNode: string;
}

export interface ToolUseEvent extends BaseEvent {
  eventType: 'tool_use';
  nodeName: string;
  toolName: string;
  toolInput: Record<string, any>;
}

export interface ToolResultEvent extends BaseEvent {
  eventType: 'tool_result';
  nodeName: string;
  toolName: string;
  toolResult: string;
}

export type AgentEvent = NodeTransitionEvent | ToolUseEvent | ToolResultEvent;

// チャット表示用のメッセージ型
export interface ChatMessage {
  id: string;
  agentName: string;
  type: 'transition' | 'tool_use' | 'tool_result';
  content: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

// グラフノード型
export interface GraphNode {
  id: string;
  name: string;
  timestamp: number;
  isActive: boolean;
}
