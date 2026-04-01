import React from 'react';

interface Props {
  outputs: Record<string, string>;
}

export const AgentOutputViewer: React.FC<Props> = ({ outputs }) => {
  const agentNames = Object.keys(outputs);

  return (
    <div className="space-y-4">
      {agentNames.length === 0 ? (
        <p className="text-gray-500 text-center py-8">No agent outputs yet...</p>
      ) : (
        agentNames.map((agentName) => (
          <div key={agentName} className="border rounded-lg p-4">
            {/* エージェント名 */}
            <div className="flex items-center gap-2 mb-2">
              <span className="font-semibold text-gray-700">{agentName}</span>
              <span className="text-xs text-gray-400 uppercase">agent</span>
            </div>

            {/* 出力テキスト */}
            <div className="bg-gray-50 rounded p-3 text-sm text-gray-800 whitespace-pre-wrap max-h-64 overflow-y-auto">
              {outputs[agentName] || '(No output)'}
            </div>
          </div>
        ))
      )}
    </div>
  );
};
