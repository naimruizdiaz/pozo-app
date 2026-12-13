import { DynamoDBClient, UpdateItemCommand } from '@aws-sdk/client-dynamodb';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import type { Schema } from '../../data/resource';

const db = new DynamoDBClient({});

// "A mí también me pasa": suma 1 al contador y no toca ningún otro campo
export const handler: Schema['supportReport']['functionHandler'] = async (event) => {
  const { Attributes } = await db.send(
    new UpdateItemCommand({
      TableName: process.env.REPORT_TABLE,
      Key: { id: { S: event.arguments.id } },
      UpdateExpression: 'SET supports = if_not_exists(supports, :zero) + :one, updatedAt = :now',
      ConditionExpression: 'attribute_exists(id)',
      ExpressionAttributeValues: {
        ':zero': { N: '0' },
        ':one': { N: '1' },
        ':now': { S: new Date().toISOString() },
      },
      ReturnValues: 'ALL_NEW',
    }),
  );
  const item = unmarshall(Attributes ?? {});
  return { id: item.id, supports: item.supports ?? 0, updatedAt: item.updatedAt };
};
