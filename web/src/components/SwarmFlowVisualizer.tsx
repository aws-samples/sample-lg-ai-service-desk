import React from 'react';
import type { ChatMessage } from '../types/events';

interface Props {
  transitions: ChatMessage[];
}

export const SwarmFlowVisualizer: React.FC<Props> = ({ transitions }) => {
  // 最新のノードを取得
  const currentNode = transitions.length > 0 ? transitions[transitions.length - 1].metadata?.toNode : null;

  return (
    <div className="space-y-4">
      {transitions.length === 0 ? (
        <p className="text-gray-500 text-center py-8">Waiting for Swarm execution...</p>
      ) : (
        <div className="space-y-2">
          {transitions.map((transition, index) => (
            <div key={index} className="flex items-center gap-2">
              {/* 遷移元 */}
              {transition.metadata?.fromNode && (
                <>
                  <div className="px-3 py-2 bg-gray-100 rounded text-sm">{transition.metadata.fromNode}</div>
                  <span className="text-gray-400">→</span>
                </>
              )}

              {/* 遷移先（現在のノードはハイライト） */}
              <div
                className={`px-3 py-2 rounded text-sm font-medium ${
                  transition.metadata?.toNode === currentNode
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 text-gray-700'
                }`}
              >
                {transition.metadata?.toNode}
                {transition.metadata?.toNode === currentNode && ' ●'}
              </div>

              {/* タイムスタンプ */}
              <span className="text-xs text-gray-400 ml-auto">
                {new Date(transition.timestamp).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
