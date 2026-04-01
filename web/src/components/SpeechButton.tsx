import React from 'react';
import { PiSpeakerHigh, PiSpeakerSlash } from 'react-icons/pi';
import ButtonIcon from './ButtonIcon';

interface SpeechButtonProps {
  isPlaying: boolean;
  onClick: () => void;
  disabled?: boolean;
}

const SpeechButton: React.FC<SpeechButtonProps> = ({ isPlaying, onClick, disabled }) => {
  return (
    <ButtonIcon
      onClick={onClick}
      disabled={disabled}
      className="bg-primary text-white hover:bg-primary/80"
    >
      {isPlaying ? <PiSpeakerSlash /> : <PiSpeakerHigh />}
    </ButtonIcon>
  );
};

export default SpeechButton;