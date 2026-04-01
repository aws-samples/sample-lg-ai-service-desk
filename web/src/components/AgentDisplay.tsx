import React from 'react';

interface AgentDisplayProps {
  currentAgent: string;
}

interface AgentInfo {
  name: string;
  icon: string;
  color: string;
}

const AgentDisplay: React.FC<AgentDisplayProps> = ({ currentAgent }) => {
  const getAgentInfo = (agentName: string): AgentInfo => {
    switch (agentName) {
      case 'reception':
        return {
          name: '総合窓口',
          icon: '🏢',
          color: 'bg-blue-500'
        };
      case 'certificate':
        return {
          name: '証明書発行担当',
          icon: '📄',
          color: 'bg-green-500'
        };
      case 'inquiry':
        return {
          name: '問い合わせ担当',
          icon: '💬',
          color: 'bg-purple-500'
        };
      default:
        return {
          name: currentAgent,
          icon: '👤',
          color: 'bg-gray-500'
        };
    }
  };

  const agentInfo = getAgentInfo(currentAgent);

  return (
    <div className={`flex items-center space-x-2 px-3 py-2 rounded-full shadow-lg text-white ${agentInfo.color}`}>
      <span className="text-lg">{agentInfo.icon}</span>
      <span className="text-sm font-medium">{agentInfo.name}</span>
    </div>
  );
};

export default AgentDisplay;
