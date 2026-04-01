import React from 'react';
import { PiArrowClockwise, PiArrowLeft, PiCircleFill } from 'react-icons/pi';
import { useNavigate } from 'react-router-dom';
import { useAppSyncEvents } from '../hooks/useAppSyncEvents';
import useQuestion from '../hooks/useQuestion';
import type { ChatMessage, GraphNode } from '../types/events';

interface AgentViewerProps {
  onBack?: () => void;
}

const AgentViewer: React.FC<AgentViewerProps> = ({ onBack }) => {
  const navigate = useNavigate();
  const { messages, graphNodes, isConnected, error, resetEvents } = useAppSyncEvents();
  const { resetSession } = useQuestion();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigate('/');
    }
  };

  const handleReset = () => {
    if (window.confirm('セッションをリセットしますか？会話履歴とエージェント遷移履歴がクリアされます。')) {
      resetSession();
      resetEvents();
    }
  };

  return (
    <div className="h-screen w-screen bg-gray-50 flex flex-col">
      {/* ヘッダー */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={handleBack}
            className="flex items-center gap-2 px-3 py-2 text-gray-700 hover:bg-gray-100 rounded-md"
          >
            <PiArrowLeft className="text-xl" />
            戻る
          </button>
          <h1 className="text-2xl font-bold text-gray-800">エージェント動作ビューアー</h1>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={handleReset}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white hover:bg-red-700 rounded-md transition-colors"
          >
            <PiArrowClockwise className="text-xl" />
            セッションリセット
          </button>
          <div className="flex items-center gap-2">
            <PiCircleFill className={isConnected ? 'text-sm text-green-500' : 'text-sm text-red-500'} />
            <span className="text-sm text-gray-600">
              {isConnected ? '接続中' : '切断'}
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 mx-6 mt-4">
          <p className="text-red-700">{error}</p>
        </div>
      )}

      {/* メインコンテンツ */}
      <div className="flex-1 flex overflow-hidden">
        {/* 左側: グラフビュー */}
        <div className="w-1/3 border-r border-gray-200 bg-white p-6 overflow-y-auto">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">エージェント遷移履歴</h2>
          <AgentGraph nodes={graphNodes} />
        </div>

        {/* 右側: チャットビュー */}
        <div className="flex-1 bg-gray-50 p-6 overflow-y-auto">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">会話履歴</h2>
          <ChatView messages={messages} />
        </div>
      </div>
    </div>
  );
};

// グラフコンポーネント
const AgentGraph: React.FC<{ nodes: GraphNode[] }> = ({ nodes }) => {
  const getAgentDisplayName = (name: string) => {
    const nameMap: Record<string, string> = {
      reception: '総合受付',
      certificate: '証明書発行',
      inquiry: '問い合わせ回答',
    };
    return nameMap[name.toLowerCase()] || name;
  };

  if (nodes.length === 0) {
    return (
      <div className="text-center text-gray-500 py-8">
        エージェントの遷移を待っています...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {nodes.map((node, index) => (
        <div key={node.id} className="relative">
          {/* 接続線 */}
          {index > 0 && (
            <div className="absolute left-6 -top-4 w-0.5 h-4 bg-blue-300" />
          )}
          
          {/* ノード */}
          <div
            className={
              node.isActive
                ? 'flex items-center gap-3 p-4 rounded-lg border-2 transition-all bg-blue-50 border-blue-500 shadow-md'
                : 'flex items-center gap-3 p-4 rounded-lg border-2 transition-all bg-white border-gray-200'
            }
          >
            <div
              className={
                node.isActive
                  ? 'w-12 h-12 rounded-full flex items-center justify-center font-bold text-white bg-blue-500'
                  : 'w-12 h-12 rounded-full flex items-center justify-center font-bold text-white bg-gray-400'
              }
            >
              {node.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1">
              <div className="font-semibold text-gray-800">{getAgentDisplayName(node.name)}</div>
              <div className="text-xs text-gray-500">
                {new Date(node.timestamp * 1000).toLocaleTimeString('ja-JP')}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

// チャットコンポーネント
const ChatView: React.FC<{ messages: ChatMessage[] }> = ({ messages }) => {
  if (messages.length === 0) {
    return (
      <div className="text-center text-gray-500 py-8">
        メッセージを待っています...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {messages.map((message) => (
        <ChatBubble key={message.id} message={message} />
      ))}
    </div>
  );
};

// チャットバブルコンポーネント
const ChatBubble: React.FC<{ message: ChatMessage }> = ({ message }) => {
  const getAgentDisplayName = (name: string) => {
    const nameMap: Record<string, string> = {
      reception: '総合受付',
      certificate: '証明書発行',
      inquiry: '問い合わせ回答',
    };
    return nameMap[name.toLowerCase()] || name;
  };

  const getAgentColorClass = (agentName: string) => {
    const colors: Record<string, string> = {
      reception: 'w-10 h-10 rounded-full flex items-center justify-center font-bold text-white flex-shrink-0 bg-green-500',
      certificate: 'w-10 h-10 rounded-full flex items-center justify-center font-bold text-white flex-shrink-0 bg-blue-500',
      inquiry: 'w-10 h-10 rounded-full flex items-center justify-center font-bold text-white flex-shrink-0 bg-purple-500',
      default: 'w-10 h-10 rounded-full flex items-center justify-center font-bold text-white flex-shrink-0 bg-gray-500',
    };
    return colors[agentName.toLowerCase()] || colors.default;
  };

  const getMessageStyleClass = (type: string) => {
    switch (type) {
      case 'transition':
        return 'p-3 rounded-lg border bg-yellow-50 border-yellow-200 text-yellow-800 max-w-2xl';
      case 'tool_use':
        return 'p-3 rounded-lg border bg-blue-50 border-blue-200 text-blue-800 max-w-2xl';
      case 'tool_result':
        return 'p-3 rounded-lg border bg-green-50 border-green-200 text-green-800 max-w-2xl';
      default:
        return 'p-3 rounded-lg border bg-gray-50 border-gray-200 text-gray-800 max-w-2xl';
    }
  };

  return (
    <div className="flex gap-3 items-start">
      {/* アバター */}
      <div className={getAgentColorClass(message.agentName)}>
        {message.agentName.charAt(0).toUpperCase()}
      </div>

      {/* メッセージ */}
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-semibold text-gray-800">{getAgentDisplayName(message.agentName)}</span>
          <span className="text-xs text-gray-500">
            {new Date(message.timestamp * 1000).toLocaleTimeString('ja-JP')}
          </span>
        </div>
        <div className={getMessageStyleClass(message.type)}>
          <p className="whitespace-pre-wrap">{message.content}</p>
          
          {/* メタデータ表示（デバッグ用） */}
          {message.metadata && Object.keys(message.metadata).length > 0 && (
            <details className="mt-2 text-xs opacity-70">
              <summary className="cursor-pointer">詳細</summary>
              <pre className="mt-1 p-2 bg-white/50 rounded overflow-x-auto">
                {JSON.stringify(message.metadata, null, 2)}
              </pre>
            </details>
          )}
        </div>
      </div>
    </div>
  );
};

export default AgentViewer;
