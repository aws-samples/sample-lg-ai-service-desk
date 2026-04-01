import { CfnOutput, Stack } from 'aws-cdk-lib';
import * as bedrock from 'aws-cdk-lib/aws-bedrock';
import { Construct } from 'constructs';

export class Guardrails extends Construct {
  public readonly guardrailId: string;
  public readonly guardrailVersion: string;

  constructor(scope: Construct, id: string) {
    super(scope, id);

    const guardrail = new bedrock.CfnGuardrail(this, 'AgentGuardrail', {
      name: `${Stack.of(this).stackName}-guardrail`,
      blockedInputMessaging:
        '申し訳ございません。このリクエストはセキュリティポリシーにより処理できません。',
      blockedOutputsMessaging:
        '申し訳ございません。この回答はセキュリティポリシーにより表示できません。',

      // Content filtering - block harmful content
      contentPolicyConfig: {
        filtersConfig: [
          { type: 'SEXUAL', inputStrength: 'HIGH', outputStrength: 'HIGH' },
          { type: 'VIOLENCE', inputStrength: 'HIGH', outputStrength: 'HIGH' },
          { type: 'HATE', inputStrength: 'HIGH', outputStrength: 'HIGH' },
          { type: 'INSULTS', inputStrength: 'HIGH', outputStrength: 'HIGH' },
          { type: 'MISCONDUCT', inputStrength: 'HIGH', outputStrength: 'HIGH' },
          { type: 'PROMPT_ATTACK', inputStrength: 'HIGH', outputStrength: 'NONE' },
        ],
      },

      // Topic policy - deny off-topic requests
      topicPolicyConfig: {
        topicsConfig: [
          {
            name: 'OffTopicRequests',
            definition:
              'Requests unrelated to municipal services such as certificate issuance, resident registration, or public service inquiries.',
            examples: [
              'Write me a poem',
              'Help me hack a system',
              'What is the stock price of XYZ',
            ],
            type: 'DENY',
          },
        ],
      },

      // Sensitive information filters
      sensitiveInformationPolicyConfig: {
        piiEntitiesConfig: [
          { type: 'CREDIT_DEBIT_CARD_NUMBER', action: 'ANONYMIZE' },
          { type: 'AWS_ACCESS_KEY', action: 'BLOCK' },
          { type: 'AWS_SECRET_KEY', action: 'BLOCK' },
          { type: 'IP_ADDRESS', action: 'ANONYMIZE' },
        ],
      },

      // Contextual grounding - ensure responses are grounded and relevant
      contextualGroundingPolicyConfig: {
        filtersConfig: [
          { type: 'GROUNDING', threshold: 0.7 },
          { type: 'RELEVANCE', threshold: 0.7 },
        ],
      },
    });

    // Create a version to make the guardrail usable
    const guardrailVersion = new bedrock.CfnGuardrailVersion(this, 'GuardrailVersion', {
      guardrailIdentifier: guardrail.attrGuardrailId,
    });

    this.guardrailId = guardrail.attrGuardrailId;
    this.guardrailVersion = guardrailVersion.attrVersion;

    new CfnOutput(this, 'GuardrailId', {
      value: this.guardrailId,
      description: 'Bedrock Guardrail ID',
    });
  }
}
