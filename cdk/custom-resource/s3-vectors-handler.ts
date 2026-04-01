import {
  S3VectorsClient,
  CreateVectorBucketCommand,
  DeleteVectorBucketCommand,
  CreateIndexCommand,
  DeleteIndexCommand,
} from '@aws-sdk/client-s3vectors';

const client = new S3VectorsClient({});

export async function handler(event: any): Promise<any> {
  const props = event.ResourceProperties;
  const resourceType = props.resourceType;
  const requestType = event.RequestType;

  console.log(`${requestType} ${resourceType}`, JSON.stringify(props));

  if (resourceType === 'VectorBucket') {
    return handleVectorBucket(requestType, props);
  } else if (resourceType === 'VectorIndex') {
    return handleVectorIndex(requestType, props);
  }

  throw new Error(`Unknown resourceType: ${resourceType}`);
}

async function handleVectorBucket(requestType: string, props: any) {
  const bucketName = props.vectorBucketName;

  if (requestType === 'Create') {
    try {
      await client.send(new CreateVectorBucketCommand({
        vectorBucketName: bucketName,
        encryptionConfiguration: props.encryptionConfiguration?.sseType
          ? { sseType: props.encryptionConfiguration.sseType }
          : undefined,
      }));
    } catch (e: any) {
      if (e.name !== 'ConflictException') throw e;
      console.log(`Vector bucket '${bucketName}' already exists, continuing.`);
    }
    return { PhysicalResourceId: bucketName, Data: { VectorBucketName: bucketName } };
  }

  if (requestType === 'Delete') {
    try {
      await client.send(new DeleteVectorBucketCommand({ vectorBucketName: bucketName }));
    } catch (e: any) {
      console.log('Delete bucket error (ignored):', e.message);
    }
    return { PhysicalResourceId: bucketName };
  }

  // Update - no-op
  return { PhysicalResourceId: bucketName, Data: { VectorBucketName: bucketName } };
}

async function handleVectorIndex(requestType: string, props: any) {
  const bucketName = props.vectorBucketName;
  const indexName = props.indexName;
  const physicalId = `${bucketName}/${indexName}`;

  if (requestType === 'Create') {
    try {
      await client.send(new CreateIndexCommand({
        vectorBucketName: bucketName,
        indexName: indexName,
        dataType: props.dataType,
        dimension: Number(props.dimension),
        distanceMetric: props.distanceMetric,
        metadataConfiguration: props.metadataConfiguration?.nonFilterableMetadataKeys
          ? { nonFilterableMetadataKeys: props.metadataConfiguration.nonFilterableMetadataKeys }
          : undefined,
      }));
    } catch (e: any) {
      if (e.name !== 'ConflictException') throw e;
      console.log(`Index '${indexName}' already exists in '${bucketName}', continuing.`);
    }
    return { PhysicalResourceId: physicalId, Data: { IndexName: indexName } };
  }

  if (requestType === 'Delete') {
    try {
      await client.send(new DeleteIndexCommand({
        vectorBucketName: bucketName,
        indexName: indexName,
      }));
    } catch (e: any) {
      console.log('Delete index error (ignored):', e.message);
    }
    return { PhysicalResourceId: physicalId };
  }

  // Update - no-op
  return { PhysicalResourceId: physicalId, Data: { IndexName: indexName } };
}
