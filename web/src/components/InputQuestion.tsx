import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    FaEllipsis,
    FaPaperPlane
} from 'react-icons/fa6';
import useTranscribeStreaming from '../hooks/useTranscribeStreaming';
import ButtonIcon from './ButtonIcon';

const REGION = import.meta.env.VITE_APP_REGION!;

type Props = {
  className?: string;
  content: string;
  transcribeLanguageCode?: string;
  disabled?: boolean;
  onChange: (s: string) => void;
  onSend: (content: string) => void;
};

const InputQuestion: React.FC<Props> = (props) => {
  const { t } = useTranslation();
  const disabledSend = useMemo(() => {
    return props.content === '' || props.disabled;
  }, [props.content, props.disabled]);

  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const listener = (e: DocumentEventMap['keypress']) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();

        if (!disabledSend) {
          props.onSend(props.content);
        }
      }
    };
    const element = inputRef.current;
    element?.addEventListener('keypress', listener);

    return () => {
      element?.removeEventListener('keypress', listener);
    };
  });

  const { transcripts, recording, startRecording, stopRecording } =
    useTranscribeStreaming({
      languageCode: props.transcribeLanguageCode ?? '',
      region: REGION,
    });

  const [transcript, setTranscript] = useState('');

  useEffect(() => {
    for (const t of transcripts) {
      if (!t.isPartial) {
        // Requirement 1: 確定結果を送信
        props.onSend(t.transcripts.join(' '));
        setTranscript('');
        // マイクは useTranscribeStreaming 内で自動停止される
      } else {
        setTranscript(t.transcripts.join(' '));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcripts]);

  // 外部からの録音開始・停止イベントをリッスン
  useEffect(() => {
    const handleStartRecording = () => {
      if (!recording && (props.transcribeLanguageCode ?? '') !== '') {
        startRecording();
      }
    };

    const handleStopRecording = () => {
      if (recording) {
        stopRecording();
      }
    };

    window.addEventListener('startRecording', handleStartRecording);
    window.addEventListener('stopRecording', handleStopRecording);
    
    return () => {
      window.removeEventListener('startRecording', handleStartRecording);
      window.removeEventListener('stopRecording', handleStopRecording);
    };
  }, [recording, props.transcribeLanguageCode, startRecording, stopRecording]);

  return (
    <div className={`${props.className ?? ''} relative`}>
      <div className="border-primary/50 flex h-20 items-center justify-between rounded-3xl border-2 bg-white">
        {recording ? (
          <div className="flex w-full items-end mx-5">
            {transcript === '' ? (
              <>
                {t('message.transcribing')}
                <FaEllipsis className="text-primary ml-1  animate-bounce" />
              </>
            ) : (
              <div>{transcript}</div>
            )}
          </div>
        ) : (
          <input
            ref={inputRef}
            type="text"
            className="h-full w-full outline-none mx-5"
            placeholder={t('inputPlaceholder')}
            value={props.content}
            onChange={(e) => {
              props.onChange(e.target.value);
            }}
          />
        )}

        <ButtonIcon
          className="mx-5"
          disabled={disabledSend}
          square
          onClick={() => {
            props.onSend(props.content);
          }}>
          <FaPaperPlane />
        </ButtonIcon>
      </div>
    </div>
  );
};

export default InputQuestion;
