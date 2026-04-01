import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import useAgentCore from './useAgentCore';
import usePolly from './usePolly';
import useQuestionApi from './useQuestionApi';

const STREAMING_TEXT_POSTFIX = '▍';

const useQuestionState = create<{
  answerText: string;
  choices: string[];
  sessionId: string;
  conversationHistory: Array<{role: 'user' | 'assistant'; content: Array<{text: string}>}>;
  currentAgent: string;
  handoffMessages: string[];
  setAnswerText: (s: string) => void;
  setChoices: (choices: string[]) => void;
  addToHistory: (role: 'user' | 'assistant', content: string) => void;
  setCurrentAgent: (agent: string) => void;
  addHandoffMessage: (message: string) => void;
  resetSession: () => void;
}>((set, get) => {
  return {
    answerText: '',
    choices: [],
    sessionId: `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    conversationHistory: [],
    currentAgent: 'reception',
    handoffMessages: [],
    setAnswerText: (s) => {
      set({
        answerText: s,
      });
    },
    setChoices: (choices) => {
      set({ choices });
    },
    addToHistory: (role, content) => {
      const { conversationHistory } = get();
      set({
        conversationHistory: [...conversationHistory, { role, content: [{ text: content.replace(/<.*?>[\s\S]*?<\/.*?>/g,'') }] }]
      });
    },
    setCurrentAgent: (agent) => {
      set({ currentAgent: agent });
    },
    addHandoffMessage: (message) => {
      const { handoffMessages } = get();
      set({ handoffMessages: [...handoffMessages, message] });
    },
    resetSession: () => {
      set({
        answerText: '',
        choices: [],
        sessionId: `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        conversationHistory: [],
        currentAgent: 'reception',
        handoffMessages: [],
      });
    },
  };
});

const useQuestion = () => {
  const {
    answerText,
    choices,
    sessionId,
    conversationHistory,
    currentAgent,
    handoffMessages,
    setAnswerText,
    setChoices,
    addToHistory,
    setCurrentAgent,
    addHandoffMessage,
    resetSession,
  } = useQuestionState();

  const { questionStream } = useQuestionApi();
  const { questionStream: agentCoreQuestionStream, isAgentCoreEnabled } = useAgentCore();
  const { speak, isPlaying } = usePolly();

  const { t } = useTranslation();

  return {
    answerText,
    choices,
    currentAgent,
    handoffMessages,
    isPlaying,
    speak: (text: string, langCode: string) => speak(text, langCode),
    clearChoices: () => setChoices([]),
    resetSession,
    question: async (
      content: string,
      language: string,
      languageCode: string,
      speechAction: () => void
    ) => {
      try {
        setAnswerText(t('message.thinking'));

        // Add user message to history
        addToHistory('user', content);

        // Use Agent Core if enabled, otherwise use original question API
        const stream = isAgentCoreEnabled() 
          ? agentCoreQuestionStream(content, sessionId, conversationHistory.slice(0, -1))
          : questionStream({
              question: content,
              questionLang: language,
              questionLangCode: languageCode,
              sessionId,
            });

        let isFirstChunk = true;
        let accumulatedText = '';


        // 発言を更新
        for await (const chunk of stream) {
          if (isFirstChunk) {
            setAnswerText('');
            isFirstChunk = false;
            speechAction();
          }

          // Handle different chunk types
          if (typeof chunk === 'object' && chunk !== null) {
            // Handle metadata for current agent
            if (chunk.metadata?.currentAgent) {
              console.log('[useQuestion] Setting current agent to:', chunk.metadata.currentAgent);
              setCurrentAgent(chunk.metadata.currentAgent);
            }

            // Handle handoff messages
            if (chunk.trace) {
              addHandoffMessage(chunk.trace);
            }

            // Handle text content
            if (chunk.text) {
              accumulatedText += chunk.text;
              setAnswerText(accumulatedText + STREAMING_TEXT_POSTFIX);
            }
          } else if (typeof chunk === 'string') {
            // Legacy string handling
            accumulatedText += chunk;
            setAnswerText(accumulatedText + STREAMING_TEXT_POSTFIX);
          }
        }
        
        setAnswerText(accumulatedText);
        
        // Add assistant response to history
        addToHistory('assistant', accumulatedText);
        
        // Extract choices from answer text
        const choiceMatches = accumulatedText.match(/<choice>[\s\S]*?<\/choice>/g);
        if (choiceMatches) {
          const extractedChoices = choiceMatches.reduce(
            (accumulator: string[], currentValue: string) => accumulator.concat(currentValue.replace(/<choice>(\r\n|\n|\r)/g, '').replace(/(\r\n|\n|\r)<\/choice>/g, '').replace(/<\/?choice>/g, '').split('\n')),
            [],
          );
          setChoices(extractedChoices);
        } else {
          setChoices([]);
        }
        
        // Auto-play speech after response is complete
        if (accumulatedText.trim()) {
          speak(accumulatedText.replace(/<.*?>[\s\S]*?<\/.*?>/g,''), languageCode);
        }
        
      } catch (e) {
        console.error(e);
        setAnswerText(t('message.apiError'));
        throw e;
      }
    },
  };
};

export default useQuestion;
