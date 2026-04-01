import { useState } from 'react';
import { PollyClient, SynthesizeSpeechCommand, VoiceId } from '@aws-sdk/client-polly';
import { fetchAuthSession } from 'aws-amplify/auth';

const usePolly = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);

  const speak = async (text: string, languageCode: string) => {
    if (isPlaying) {
      audio?.pause();
      setIsPlaying(false);
      return;
    }

    try {
      const session = await fetchAuthSession();
      const pollyClient = new PollyClient({
        region: import.meta.env.VITE_APP_REGION,
        credentials: session.credentials,
      });

      // Voice mapping for different languages
      const voiceMap: Record<string, VoiceId> = {
        'ja': VoiceId.Takumi,
        'en': VoiceId.Joanna,
        'ko': VoiceId.Seoyeon,
        'zh': VoiceId.Zhiyu,
      };

      const voiceId = voiceMap[languageCode] || voiceMap['en'];
      const cleanText = text.replace(/<[^>]*>/g, '');

      const command = new SynthesizeSpeechCommand({
        Text: cleanText,
        OutputFormat: 'mp3',
        VoiceId: voiceId,
        Engine: 'neural',
      });

      const response = await pollyClient.send(command);
      
      if (!response.AudioStream) {
        throw new Error('No audio stream received from Polly');
      }

      // Convert the audio stream to a blob
      const audioBytes = await response.AudioStream.transformToByteArray();
      const audioBlob = new Blob([new Uint8Array(audioBytes)], { type: 'audio/mpeg' });
      const audioUrl = URL.createObjectURL(audioBlob);
      
      const newAudio = new Audio(audioUrl);
      setAudio(newAudio);
      setIsPlaying(true);

      newAudio.onended = () => {
        setIsPlaying(false);
        URL.revokeObjectURL(audioUrl);
      };

      await newAudio.play();
    } catch (error) {
      console.error('Polly error:', error);
      setIsPlaying(false);
    }
  };

  return { speak, isPlaying };
};

export default usePolly;