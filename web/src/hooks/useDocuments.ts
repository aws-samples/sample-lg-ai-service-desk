import { useCallback, useState } from 'react';
import { DynamoDBClient, QueryCommand, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { fetchAuthSession } from 'aws-amplify/auth';
import { Document } from '../components/AdminPanel';

export const useDocuments = () => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(false);

  const getClientAndUserId = async () => {
    const session = await fetchAuthSession();
    const client = new DynamoDBClient({
      region: import.meta.env.VITE_APP_REGION,
      credentials: session.credentials,
    });
    const userId = session.identityId!;
    return { client, userId };
  };

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const { client, userId } = await getClientAndUserId();
      console.log('[useDocuments] Querying with userId:', userId);
      console.log('[useDocuments] Table:', import.meta.env.VITE_APP_DOCUMENTS_TABLE_NAME);
      const command = new QueryCommand({
        TableName: import.meta.env.VITE_APP_DOCUMENTS_TABLE_NAME,
        KeyConditionExpression: 'userId = :uid',
        ExpressionAttributeValues: marshall({ ':uid': userId }),
      });

      const response = await client.send(command);
      const items = response.Items?.map(item => unmarshall(item) as Document) || [];
      setDocuments(items);
    } catch (error: any) {
      console.error('Error fetching documents:', error);
      console.error('Error name:', error?.name);
      console.error('Error message:', error?.message);
      if (error?.$metadata) {
        console.error('HTTP status:', error.$metadata.httpStatusCode);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const addSampleDocuments = useCallback(async () => {
    const { client, userId } = await getClientAndUserId();
    const sampleDocs = [
      {
        userId,
        id: '1',
        name: '住民票の写し',
        type: '住民票',
        personalInfo: {
          name: '田中太郎',
          address: '東京都渋谷区1-1-1',
          birthDate: '1980-01-01',
          phone: '03-1234-5678'
        },
        certificates: [{
          type: '住民票（世帯全員）',
          content: '世帯主続柄なし、本籍筆頭者なし',
          purpose: '児童手当・児童扶養手当',
          price: 250,
          quantity: 1
        }],
        createdAt: new Date().toISOString()
      },
      {
        userId,
        id: '2',
        name: '印鑑登録証明書',
        type: '印鑑証明',
        personalInfo: {
          name: '佐藤花子',
          address: '東京都新宿区2-2-2',
          birthDate: '1985-05-15',
          phone: '03-9876-5432'
        },
        certificates: [{
          type: '印鑑証明',
          content: '-',
          purpose: '-',
          price: 300,
          quantity: 1
        }],
        createdAt: new Date().toISOString()
      }
    ];

    for (const doc of sampleDocs) {
      await client.send(new PutItemCommand({
        TableName: import.meta.env.VITE_APP_DOCUMENTS_TABLE_NAME,
        Item: marshall(doc)
      }));
    }

    await fetchDocuments();
  }, [fetchDocuments]);

  return {
    documents,
    loading,
    fetchDocuments,
    addSampleDocuments,
  };
};
