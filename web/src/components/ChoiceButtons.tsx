import React from 'react';

interface ChoiceButtonsProps {
  choices: string[];
  onChoiceClick: (choice: string) => void;
}

const ChoiceButtons: React.FC<ChoiceButtonsProps> = ({ choices, onChoiceClick }) => {
  return (
    <div className="flex flex-col gap-2 w-full">
      {choices.map((choice, index) => (
        <button
          key={index}
          onClick={() => onChoiceClick(choice)}
          className="px-4 py-3 bg-primary/90 text-white rounded-lg hover:bg-primary transition-colors text-base shadow-md"
        >
          {choice}
        </button>
      ))}
    </div>
  );
};

export default ChoiceButtons;