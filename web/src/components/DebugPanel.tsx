import React from 'react';
import { useParams } from 'react-router-dom';
import { useAppSyncEvents } from '../hooks/useAppSyncEvents';
import { AgentOutputViewer } from './AgentOutputViewer';
import { SwarmFlowVisualizer } from './SwarmFlowVisualizer';

export const DebugPanel: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { messages, graphNodes, isConnected, error } = useAppSyncEvents(sessionId || '');

  // メッセージから遷移イベントを抽出
  const nodeTransitions = messages.filter((m) => m.type === 'transition');
  
  // グラフノードから最新出力を取得（簡易版）
  const latestOutputs = graphNodes.reduce(
    (acc, node) => {
      acc[node.name] = node.isActive ? 'Active' : 'Inactive';
      return acc;
    },
    {} as Record<string, string>
  );

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* ヘッダー */}
      <header className="bg-white border-b px-6 py-4">
        <h1 className="text-2xl font-bold text-gray-800">🔍 Swarm Debug Panel</h1>
        <div className="flex items-center gap-4 mt-2">
          <span className="text-sm text-gray-600">
            Session: <code className="bg-gray-100 px-2 py-1 rounded">{sessionId || 'N/A'}</code>
          </span>
          <span className={`text-sm ${isConnected ? 'text-green-600' : 'text-red-600'}`}>
            {isConnected ? '● Connected' : '○ Disconnected'}
          </span>
        </div>
        {error && (
          <div className="mt-2 text-sm text-red-600 bg-red-50 px-3 py-2 rounded">
            Error: {error}
          </div>
        )}
      </header>

      {/* メインコンテンツ */}
      <div className="flex-1 grid grid-cols-2 gap-4 p-4 overflow-hidden">
        {/* 左カラム: Swarmフロー */}
        <div className="bg-white rounded-lg shadow p-4 overflow-auto">
          <h2 className="text-lg font-semibold mb-4">Swarm Flow</h2>
          <SwarmFlowVisualizer transitions={nodeTransitions} />
        </div>

        {/* 右カラム: エージェント出力 */}
        <div className="bg-white rounded-lg shadow p-4 overflow-auto">
          <h2 className="text-lg font-semibold mb-4">Agent Outputs</h2>
          <AgentOutputViewer outputs={latestOutputs} />
        </div>
      </div>
    </div>
  );
};
