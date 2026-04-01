import {
  InvokeWithResponseStreamCommand,
  LambdaClient,
} from '@aws-sdk/client-lambda';
import { fromCognitoIdentityPool } from '@aws-sdk/credential-provider-cognito-identity';

interface QuestionRequest {
  question: string;
  questionLang?: string;
  questionLangCode?: string;
}

interface ExtendedQuestionRequest extends QuestionRequest {
  currentAgentId?: string | null;
  currentAgentAliasId?: string | null;
  sessionId?: string;
}

const useQuestionApi = () => {
  return {
    // Streaming Response
    questionStream: async function* (req: ExtendedQuestionRequest) {
      const region = import.meta.env.VITE_APP_REGION;
      const idPoolId = import.meta.env.VITE_APP_IDENTITY_POOL_ID;

      const lambda = new LambdaClient({
        region,
        credentials: await fromCognitoIdentityPool({
          clientConfig: { region },
          identityPoolId: idPoolId,
        }),
      });

      const res = await lambda.send(
        new InvokeWithResponseStreamCommand({
          FunctionName: import.meta.env.VITE_APP_QUESTION_STREAM_FUNCTION_ARN,
          Payload: JSON.stringify(req),
        })
      );
      const events = res.EventStream!;

      for await (const event of events) {
        if (event.PayloadChunk) {
          yield new TextDecoder('utf-8').decode(event.PayloadChunk.Payload);
        }

        if (event.InvokeComplete) {
          break;
        }
      }
    },
  };
};

export default useQuestionApi;
