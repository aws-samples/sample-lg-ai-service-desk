// Agent Core types
export interface Model {
  modelId: string;
  region: string;
}

export interface UnrecordedMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  trace?: string;
  extraData?: any[];
  llmType?: string;
  metadata?: any;
}

export interface StrandsContentBlock {
  text?: string;
  image?: {
    format?: string;
    source: { bytes: string };
  };
  document?: {
    format?: string;
    name?: string;
    source: { bytes: string };
  };
  video?: {
    format?: string;
    source: { bytes: string };
  };
}

export interface StrandsMessage {
  role: 'user' | 'assistant';
  content: StrandsContentBlock[];
}

export interface AgentCoreRequest {
  messages: StrandsMessage[];
  systemPrompt: string;
  prompt: StrandsContentBlock[];
  userId?: string;
  model: {
    type: 'bedrock';
    modelId: string;
    region: string;
  };
}

export interface StrandsStreamEvent {
  messageStart?: {
    role?: string;
    metadata?: {
      currentAgent?: string;
    };
  };
  contentBlockStart?: {
    start: {
      text?: string;
      toolUse?: { name: string };
    };
  };
  contentBlockDelta?: {
    delta: {
      text?: string;
      toolUse?: { input: string };
      reasoningContent?: { text: string };
    };
  };
  contentBlockStop?: any;
  messageStop?: any;
  metadata?: any;
  agentHandoff?: {
    from: string;
    to: string;
    message?: string;
  };
  internalServerException?: { message: string };
  modelStreamErrorException?: { message: string };
  serviceUnavailableException?: { message: string };
  throttlingException?: { message: string };
  validationException?: { message: string };
  redactContent?: {
    redactAssistantContentMessage?: string;
  };
}

export type StrandsRole = 'user' | 'assistant';
export type UploadedFileType = any;
