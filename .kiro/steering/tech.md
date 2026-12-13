# Stack

- React + Vite + TypeScript. UI de login con `@aws-amplify/ui-react`.
- Amplify Gen 2: Cognito (auth), AppSync + DynamoDB (data), S3 (storage), Lambda (functions).
- IA: Amazon Rekognition (etiquetas, caras) y Amazon Bedrock (categoría, urgencia, descripción, duplicados).
- Observabilidad: CloudWatch + alarma con SNS.
- Región: us-east-2 (Ohio). No usar us-east-1.
- Hosting: Amplify Hosting conectado a GitHub (`amplify.yml`).
