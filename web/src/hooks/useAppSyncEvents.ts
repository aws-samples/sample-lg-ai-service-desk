import { events } from 'aws-amplify/data';
import { useCallback, useEffect, useState } from 'react';
import type { AgentEvent, ChatMessage, GraphNode } from '../types/events';

export const useAppSyncEvents = (sessionId?: string) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [graphNodes, setGraphNodes] = useState<GraphNode[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processedEventIds, setProcessedEventIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!import.meta.env.VITE_APP_APPSYNC_EVENTS_HTTP_ENDPOINT) {
      setError('AppSync Events APIが設定されていません');
      return;
    }

    let channel: { subscribe: (callbacks: { next: (data: unknown) => void; error: (err: Error) => void }) => void; close: () => void } | null = null;

    const connectToEvents = async () => {
      try {
        // AppSync Eventsチャンネルに接続（ワイルドカードで全セッション監視）
        channel = await events.connect('/logs/*');
        
        setIsConnected(true);
        setError(null);

        console.log('AppSync Events 接続成功: /logs/*');

        // イベントを購読
        channel.subscribe({
          next: (data: unknown) => {
            try {
              console.log('受信したイベント:', data);
              
              // AppSync Eventsのデータ構造: { id, type, event }
              const wrappedData = data as { id: string; type: string; event: AgentEvent };
              const event = wrappedData.event;
              
              if (!event) {
                console.warn('イベントデータが空です:', data);
                return;
              }
              
              // セッションIDでフィルタリング（指定されている場合）
              if (sessionId && event.sessionId !== sessionId) {
                console.log(`セッションIDフィルタリング: ${event.sessionId} !== ${sessionId}`);
                return;
              }

              // ユニークなイベントIDを生成（重複チェック用）
              const nodeName = 'nodeName' in event ? event.nodeName : '';
              const toolName = 'toolName' in event ? event.toolName : '';
              const eventId = `${event.sessionId}-${event.eventType}-${event.timestamp}-${nodeName}-${toolName}`;
              
              // 既に処理済みのイベントはスキップ
              if (processedEventIds.has(eventId)) {
                console.log('重複イベントをスキップ:', eventId);
                return;
              }

              console.log('処理するイベント:', event);

              // 処理済みとしてマーク
              setProcessedEventIds((prev) => new Set(prev).add(eventId));

              // チャットメッセージに変換
              const baseId = `${event.sessionId}-${event.timestamp}`;
              let message: ChatMessage | null = null;

              switch (event.eventType) {
                case 'node_transition':
                  // fromNodeがnull（初回起動）または同じエージェントへの遷移は表示しない
                  if (event.toNode && event.fromNode && event.fromNode !== event.toNode) {
                    message = {
                      id: `${baseId}-transition-${event.fromNode}-${event.toNode}`,
                      agentName: event.toNode,
                      type: 'transition',
                      content: `${event.fromNode} → ${event.toNode}に切り替わりました`,
                      timestamp: event.timestamp,
                      metadata: { fromNode: event.fromNode, toNode: event.toNode },
                    };
                  }
                  break;

                case 'tool_use':
                  message = {
                    id: `${baseId}-tool-use-${event.toolName}`,
                    agentName: event.nodeName || 'unknown',
                    type: 'tool_use',
                    content: event.toolName === 'handoff_to_agent' 
                      ? `${event.toolInput?.agent_name || 'unknown'}に引き継ぎます: ${event.toolInput?.message || ''}`
                      : `ツール「${event.toolName}」を使用`,
                    timestamp: event.timestamp,
                    metadata: { toolName: event.toolName, toolInput: event.toolInput },
                  };
                  break;

                case 'tool_result':
                  message = {
                    id: `${baseId}-tool-result-${event.toolName}`,
                    agentName: event.nodeName || 'unknown',
                    type: 'tool_result',
                    content: event.toolResult || '',
                    timestamp: event.timestamp,
                    metadata: { toolName: event.toolName },
                  };
                  break;
              }

              if (message) {
                console.log('メッセージ追加:', message);
                setMessages((prevMessages) => {
                  // 同じIDのメッセージが既に存在する場合はスキップ
                  if (prevMessages.some((m) => m.id === message!.id)) {
                    console.log('重複メッセージをスキップ:', message!.id);
                    return prevMessages;
                  }
                  return [...prevMessages, message!];
                });
              }

              // グラフノードを更新
              if (event.eventType === 'node_transition' && event.toNode) {
                setGraphNodes((prevNodes) => {
                  const existingNode = prevNodes.find((n) => n.name === event.toNode);
                  
                  // 全ノードを非アクティブに
                  const updated = prevNodes.map((n) => ({ ...n, isActive: false }));
                  
                  if (existingNode) {
                    // 既存ノードを更新
                    return updated.map((n) =>
                      n.name === event.toNode
                        ? { ...n, timestamp: event.timestamp, isActive: true }
                        : n
                    );
                  } else {
                    // 新規ノードを追加
                    return [
                      ...updated,
                      {
                        id: `${event.toNode}-${event.timestamp}`,
                        name: event.toNode,
                        timestamp: event.timestamp,
                        isActive: true,
                      },
                    ];
                  }
                });
              }
            } catch (err) {
              console.error('イベント処理エラー:', err);
            }
          },
          error: (err: Error) => {
            console.error('AppSync Events エラー:', err);
            setError(err.message || 'イベント受信エラー');
            setIsConnected(false);
          },
        });
      } catch (err: unknown) {
        console.error('AppSync Events 接続エラー:', err);
        const errorMessage = err instanceof Error ? err.message : '接続エラー';
        setError(errorMessage);
        setIsConnected(false);
      }
    };

    connectToEvents();

    return () => {
      if (channel) {
        channel.close();
      }
    };
  }, [processedEventIds, sessionId]);

  const resetEvents = useCallback(() => {
    setMessages([]);
    setGraphNodes([]);
    setProcessedEventIds(new Set());
  }, []);

  return {
    messages,
    graphNodes,
    isConnected,
    error,
    resetEvents,
  };
};
