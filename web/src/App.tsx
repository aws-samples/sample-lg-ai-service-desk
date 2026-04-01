import React, { useCallback, useEffect, useState } from 'react';

import { Color4, Vector3 } from '@babylonjs/core';
import { produce } from 'immer';
import { Engine, Scene } from 'react-babylonjs';
import { useTranslation } from 'react-i18next';
import { FaMicrophone, FaMicrophoneSlash } from 'react-icons/fa6';
import { PiArrowClockwise, PiGear, PiGlobe } from 'react-icons/pi';
import backgroundImage from './assets/background.png';
import { AdminPanel } from './components/AdminPanel';
import AgentDisplay from './components/AgentDisplay';
import { AgentViewerModal } from './components/AgentViewerModal';
import { ArchitectureModal } from './components/ArchitectureModal';
import { Auth } from './components/Auth';
import Avatar from './components/Avatar';
import ChoiceButtons from './components/ChoiceButtons';
import { ConfirmModal } from './components/ConfirmModal';
import HandoffNotification from './components/HandoffNotification';
import InputQuestion from './components/InputQuestion';
import Select from './components/Select';
import SpeechButton from './components/SpeechButton';
import { useAppSyncEvents } from './hooks/useAppSyncEvents';
import useAvatar from './hooks/useAvatar';
import useQuestion from './hooks/useQuestion';
import { useTranscribeStreamingState } from './hooks/useTranscribeStreaming';
import './i18n';
import { LANGUAGE_OPTIONS } from './i18n';
import { convertDocumentIdsToLinks } from './utils/documentLinkUtils';

interface ChatMessage {
  type: 'user' | 'ai' | 'handoff';
  content: string;
}

const App: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [content, setContent] = useState('');
  const [language, setLanguage] = useState('日本語');
  const [questionedContents, setQuestionedContents] = useState<string[]>(['']);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showAgentViewer, setShowAgentViewer] = useState(false);
  const [showArchitecture, setShowArchitecture] = useState(false);
  const chatScrollRef = React.useRef<HTMLDivElement>(null);

  const { recording } = useTranscribeStreamingState();
  const { messages: agentMessages, graphNodes, isConnected, error: agentError, resetEvents } = useAppSyncEvents();

  const { startThinking, stopThinking, startSpeech } = useAvatar();
  const { answerText, choices, currentAgent, question, isPlaying, speak, clearChoices, resetSession } = useQuestion();

  // answerTextが更新されたらチャット履歴に追加
  useEffect(() => {
    if (answerText && answerText !== '') {
      setChatHistory(prev => {
        // 最後のメッセージがAIの応答で、内容が同じ場合は更新しない（重複防止）
        const lastMsg = prev[prev.length - 1];
        if (lastMsg?.type === 'ai' && lastMsg.content === answerText) {
          return prev;
        }
        // 最後のメッセージがAIの応答の場合は更新、そうでなければ追加
        if (lastMsg?.type === 'ai') {
          return [...prev.slice(0, -1), { type: 'ai', content: answerText }];
        }
        return [...prev, { type: 'ai', content: answerText }];
      });
    }
  }, [answerText]);

  // チャット履歴が更新されたら最下部にスクロール
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatHistory]);

  // ドキュメントリンククリック時の管理画面切り替え処理
  useEffect(() => {
    const handleShowAdminPanel = (event: CustomEvent) => {
      const { documentId } = event.detail;
      setSelectedDocumentId(documentId);
      setShowAdmin(true);
    };

    window.addEventListener('showAdminPanel', handleShowAdminPanel as EventListener);
    
    return () => {
      window.removeEventListener('showAdminPanel', handleShowAdminPanel as EventListener);
    };
  }, []);


  const onSendQuestion = useCallback(
    (questionContent: string) => {
      setIsLoading(true);
      setContent('');
      clearChoices();
      
      // チャット履歴にユーザーメッセージを追加
      setChatHistory(prev => [...prev, { type: 'user', content: questionContent }]);
      
      setQuestionedContents(
        produce(questionedContents, (draft) => {
          draft[draft.length - 1] = questionContent;
          draft.push('');
        })
      );
      startThinking();
      try {
        question(
          questionContent,
          language,
          LANGUAGE_OPTIONS.filter((l) => l.value === language)[0].code,
          startSpeech
        ).finally(() => {
          setIsLoading(false);
        });
      } catch (e) {
        console.log(e);
        stopThinking();
      }
    },
    [
      language,
      question,
      questionedContents,
      startSpeech,
      startThinking,
      stopThinking,
      clearChoices,
    ]
  );
  const onChangeLanguage = useCallback(
    (lang: string) => {
      setLanguage(lang);
      i18n.changeLanguage(
        LANGUAGE_OPTIONS.filter((l) => l.value === lang)[0].code
      );
    },
    [i18n]
  );

  const handleResetSession = useCallback(() => {
    resetSession();
    resetEvents();
    setQuestionedContents(['']);
    setChatHistory([]);
    setContent('');
    stopThinking();
    setShowResetModal(false);
  }, [resetSession, resetEvents, stopThinking]);

  return (
    <Auth>
      <div className="bg-background-white text-text-black h-screen overflow-hidden">
        {showAdmin ? (
          <AdminPanel 
            onBackToChat={() => {
              setShowAdmin(false);
              setSelectedDocumentId(null);
            }} 
            initialDocumentId={selectedDocumentId}
          />
        ) : (
          <div className="flex h-full relative">
            {/* 背景画像（全体） */}
            <div 
              className="absolute inset-0 bg-cover bg-center bg-no-repeat"
              style={{ 
                backgroundImage: `url(${backgroundImage})`,
              }}
            />
            
            {/* 左側: アバターエリア */}
            <div className="w-2/5 relative flex flex-col z-10 bg-white/30 backdrop-blur-md">
              {/* アバター表示（全身） */}
              <div className="flex-1 relative overflow-hidden">
                <div className="absolute inset-0">
                  <Engine antialias adaptToDeviceRatio width="100%" height="100%">
                    <Scene clearColor={new Color4(0, 0, 0, 0)}>
                      <arcRotateCamera
                        name="Camera"
                        alpha={Math.PI / 2}
                        beta={Math.PI / 2}
                        radius={1.5}
                        target={new Vector3(0, 0.2, 0)}
                      />
                      <Avatar />
                    </Scene>
                  </Engine>
                </div>
              </div>
              
              {/* エージェント表示 */}
              <div className="absolute top-4 left-4 z-10">
                <AgentDisplay currentAgent={currentAgent} />
              </div>
              
              {/* 言語選択 */}
              <div className="absolute top-4 right-4 z-10 flex items-center gap-2 bg-white/90 rounded-lg px-3 py-2 shadow-md">
                <PiGlobe className="text-xl" />
                <Select
                  className="w-32"
                  options={LANGUAGE_OPTIONS}
                  disabled={recording}
                  value={language}
                  onChange={onChangeLanguage}
                />
              </div>
            </div>

            {/* 右側: チャットエリア */}
            <div className="w-3/5 flex flex-col relative z-10">
              {/* チャット履歴 */}
              <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-6 space-y-4 bg-white/70 backdrop-blur-sm">
                {chatHistory.length === 0 && (
                  <div className="flex justify-start">
                    <div className="bg-primary text-white rounded-2xl rounded-tl-none p-4 max-w-[80%] shadow-md">
                      {t('message.initial')
                        .split('\n')
                        .map((s, idx) => (
                          <div key={idx}>{s}</div>
                        ))}
                    </div>
                  </div>
                )}

                {/* 会話履歴 */}
                {chatHistory.map((msg, idx) => (
                  <React.Fragment key={idx}>
                    {msg.type === 'handoff' && (
                      <HandoffNotification message={msg.content} />
                    )}
                    
                    {msg.type === 'user' && (
                      <div className="flex justify-end">
                        <div className="bg-blue-500 text-white rounded-2xl rounded-tr-none p-4 max-w-[80%] shadow-md">
                          {msg.content}
                        </div>
                      </div>
                    )}
                    
                    {msg.type === 'ai' && (
                      <div className="flex justify-start">
                        <div className="bg-primary text-white rounded-2xl rounded-tl-none p-4 max-w-[80%] shadow-md relative pr-12">
                          <div 
                            dangerouslySetInnerHTML={{
                              __html: convertDocumentIdsToLinks(msg.content.replace(/(<choice>|<document>)[\s\S]*?(<\/choice>|<\/document>)/g,''))
                            }}
                          />
                          <div className="absolute top-2 right-2">
                            <SpeechButton
                              isPlaying={isPlaying && idx === chatHistory.length - 1}
                              onClick={() => speak(msg.content.replace(/<.*?>[\s\S]*?<\/.*?>/g,''), LANGUAGE_OPTIONS.filter((l) => l.value === language)[0].code)}
                              disabled={!msg.content.replace(/<.*?>[\s\S]*?<\/.*?>/g,'').trim()}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>

              {/* 選択肢ボタン */}
              {choices.length > 0 && (
                <div className="px-6 pb-4 bg-white/70 backdrop-blur-sm">
                  <ChoiceButtons 
                    choices={choices} 
                    onChoiceClick={onSendQuestion}
                  />
                </div>
              )}

              {/* 入力エリア */}
              <div className="border-t bg-white/90 backdrop-blur-sm p-4">
                <InputQuestion
                  className="w-full"
                  transcribeLanguageCode={
                    LANGUAGE_OPTIONS.filter((l) => l.value === language)[0]
                      .transcribeCode
                  }
                  content={content}
                  disabled={isLoading}
                  onChange={setContent}
                  onSend={onSendQuestion}
                />
              </div>

              {/* ボタンエリア */}
              <div className="border-t bg-white/90 backdrop-blur-sm p-4 flex gap-2 flex-wrap">
                <button
                  onClick={() => {
                    if (recording) {
                      window.dispatchEvent(new CustomEvent('stopRecording'));
                    } else {
                      window.dispatchEvent(new CustomEvent('startRecording'));
                    }
                  }}
                  disabled={(LANGUAGE_OPTIONS.filter((l) => l.value === language)[0].transcribeCode ?? '') === ''}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg shadow hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {recording ? <FaMicrophoneSlash /> : <FaMicrophone />}
                  音声入力
                </button>
                <button
                  onClick={() => setShowAdmin(!showAdmin)}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg shadow hover:bg-primary/80"
                >
                  <PiGear />
                  管理画面
                </button>
                <button
                  onClick={() => setShowAgentViewer(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg shadow hover:bg-blue-700"
                >
                  <PiGear />
                  エージェントビューアー
                </button>
                <button
                  onClick={() => setShowArchitecture(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg shadow hover:bg-indigo-700"
                >
                  <PiGear />
                  アーキテクチャ
                </button>
                <button
                  onClick={() => setShowResetModal(true)}
                  disabled={isLoading}
                  className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg shadow hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <PiArrowClockwise />
                  セッションリセット
                </button>
              </div>
            </div>
          </div>
        )}
        
        <ConfirmModal
          isOpen={showResetModal}
          title="セッションリセット"
          message="セッションをリセットしますか？会話履歴とエージェント遷移履歴がクリアされます。"
          confirmText="リセット"
          cancelText="キャンセル"
          onConfirm={handleResetSession}
          onCancel={() => setShowResetModal(false)}
        />
        
        <AgentViewerModal
          isOpen={showAgentViewer}
          onClose={() => setShowAgentViewer(false)}
          messages={agentMessages}
          graphNodes={graphNodes}
          isConnected={isConnected}
          error={agentError}
        />
        
        <ArchitectureModal
          isOpen={showArchitecture}
          onClose={() => setShowArchitecture(false)}
        />
      </div>
    </Auth>
  );
};

export default App;
