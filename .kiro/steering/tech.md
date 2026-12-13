# Stack

- React + Vite + TypeScript. Mapa con MapLibre GL (servido sin empaquetar desde `/vendor` con un importmap).
- Amplify Gen 2 (infraestructura como código sobre CDK/CloudFormation): Cognito identity pool con acceso de invitado, AppSync + DynamoDB, S3, Lambda.
- IA: Amazon Rekognition (etiquetas y caras). Amazon Bedrock preparado, pero la cuenta tiene cuota 0: la Lambda cae a reglas sobre las etiquetas.
- Mapas: Amazon Location Service (estilos Standard e Hybrid, geocodificación inversa).
- Observabilidad: CloudWatch (alarmas + dashboard "Pozo") con aviso por SNS a un mail (`ALERT_EMAIL` al desplegar).
- Región: us-east-2 (Ohio). No usar us-east-1.
- Hosting: Amplify Hosting, deploy manual (`scripts/deploy-front.sh`).
