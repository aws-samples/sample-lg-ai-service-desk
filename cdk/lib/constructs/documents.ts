import { RemovalPolicy } from 'aws-cdk-lib';
import { AttributeType, BillingMode, Table, TableEncryption } from 'aws-cdk-lib/aws-dynamodb';
import * as kms from 'aws-cdk-lib/aws-kms';
import { Construct } from 'constructs';

export interface DocumentsProps {
  readonly encryptionKey?: kms.IKey;
}

export class Documents extends Construct {
  public readonly documentsTable: Table;

  constructor(scope: Construct, id: string, props: DocumentsProps = {}) {
    super(scope, id);

    // userId (partition key) ensures data isolation per user
    // id (sort key) identifies individual documents
    this.documentsTable = new Table(this, 'DocumentsTable', {
      partitionKey: { name: 'userId', type: AttributeType.STRING },
      sortKey: { name: 'id', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.DESTROY,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      ...(props.encryptionKey
        ? {
            encryption: TableEncryption.CUSTOMER_MANAGED,
            encryptionKey: props.encryptionKey,
          }
        : {}),
    });
  }
}
