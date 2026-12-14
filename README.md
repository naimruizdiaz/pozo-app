# Pozo

**Del pozo al arreglo, con una foto.**

Pozo es una app web para que los vecinos de General José de San Martín (Chaco, Argentina) reporten problemas de la vía pública sacando solo una foto. La IA de AWS reconoce el problema, propone la categoría y la urgencia, tapa las caras de quien aparezca de fondo y ubica el reporte en el mapa con su dirección. Desde ese momento empieza a correr un contador: cada día sin arreglar se ve.

- **Demo:** https://main.d1ct4cm9272i77.amplifyapp.com
- **Hackathon AWS de Código Facilito (diciembre 2026)**, categoría Impacto social.

## El problema

En una ciudad chica los reclamos por baches, basura, luces quemadas o pérdidas de agua llegan por WhatsApp, por teléfono o de boca en boca. Se repiten, no tienen ubicación exacta, nadie sabe cuántos vecinos sufren lo mismo y no queda registro de cuánto tarda el arreglo. Además, mucha gente no reclama por miedo a quedar expuesta.

## Qué hace

- **Reportar en segundos y sin cuenta.** Sacás la foto, la app toma el GPS, la IA completa categoría, urgencia y descripción, y vos confirmás. No se guarda nada de quién reporta.
- **Siete categorías con ícono propio.** Bache, basura, luz quemada, pérdida de agua, calle inundada, árbol caído y otro.
- **Privacidad de terceros.** Amazon Rekognition detecta las caras y la foto se guarda ya difuminada: el original no queda en ningún lado.
- **Dirección automática.** Amazon Location traduce el GPS a calle y altura.
- **Mapa con semáforo de días.** Verde hasta 14 días, amarillo de 15 a 30, rojo con más de 30 y gris cuando se resolvió. Arriba, cuántos problemas hay abiertos y el promedio de días sin arreglar. Se puede pasar a vista satelital.
- **"A mí también me pasa".** Los vecinos suman apoyos en lugar de duplicar reportes, y eso muestra qué problemas afectan a más gente.
- **Compartir.** Cada reporte tiene su link, con un texto neutral: "Este problema en Sarmiento 319 lleva 40 días sin arreglar".

## Arquitectura

```mermaid
flowchart LR
  V[Vecino<br/>celular] -->|HTTPS| H[Amplify Hosting<br/>CloudFront]
  V -->|invitado| C[Cognito<br/>identity pool]
  V -->|foto| S3[(S3<br/>fotos)]
  V -->|GraphQL| A[AppSync]
  V -->|mapa y dirección| L[Amazon Location<br/>mapas + geocoding]
  A --> D[(DynamoDB<br/>Report)]
  A --> F1[Lambda<br/>analizar-foto]
  A --> F2[Lambda<br/>apoyar-reporte]
  F1 -->|etiquetas y caras| R[Rekognition]
  F1 -.->|si hay cuota| B[Bedrock]
  F1 -->|foto difuminada| S3
  F2 --> D
  F1 & F2 & A --> CW[CloudWatch<br/>alarmas + dashboard]
  CW --> SNS[SNS] --> M[Mail de aviso]
```

| Servicio | Para qué |
| --- | --- |
| Amplify Gen 2 | Toda la infraestructura definida como código (TypeScript sobre CDK y CloudFormation) y el hosting del frontend. |
| Cognito | Identidades de invitado: se puede usar la app sin crear cuenta, con permisos acotados. |
| AppSync + DynamoDB | API GraphQL y base de los reportes, con actualizaciones en tiempo real en el mapa. |
| S3 | Fotos de los reportes, con rutas que no incluyen ningún dato del vecino. |
| Lambda | `analizar-foto` (IA y difuminado) y `apoyar-reporte` (suma un apoyo sin permitir editar nada más). |
| Rekognition | `DetectLabels` para reconocer el problema y `DetectFaces` para tapar caras. |
| Amazon Location | Mapa de calles, vista satelital y geocodificación inversa (dirección). |
| CloudWatch + SNS | Alarmas si falla una Lambda o la API, con aviso por mail, y un dashboard con uso, errores y latencia. |
| Bedrock | Preparado para redactar la descripción con un modelo multimodal. La cuenta del hackathon tiene cuota 0, así que hoy la Lambda usa reglas sobre las etiquetas de Rekognition. |

## Decisiones

- **Anónimo por diseño.** Quien denuncia un problema frente a la casa de un vecino o un comercio no tiene por qué quedar expuesto. El costo es el riesgo de spam, que queda para una próxima versión.
- **El tiempo como dato central.** El color del pin depende de los días sin arreglar, no de la categoría. Los colores fuertes se reservan para eso; la marca usa un azul que no compite con el semáforo.
- **Neutralidad.** La app muestra datos, no opiniones, y también muestra lo que se resuelve.
- **Mobile first.** Se usa en la calle, con una mano y al sol: botones grandes y contraste AA.

## Correrlo

Requisitos: Node 20+, una cuenta de AWS con la CLI configurada en `us-east-2`.

```bash
npm install
npx ampx sandbox          # backend personal de desarrollo
npm run dev               # http://localhost:5173
```

Deploy de producción (manual):

```bash
ALERT_EMAIL=tu@mail.com CI=true npx ampx pipeline-deploy --branch main --app-id <app-id>
npm run build && bash scripts/deploy-front.sh
```

## Desarrollo con specs

El proyecto se trabajó con specs al estilo de Kiro: `.kiro/steering` (producto y stack) y `.kiro/specs/reportar-con-foto` (requisitos, diseño y tareas).

## Próximos pasos

- Aviso de duplicados cercanos ("¿Es este?") antes de crear un reporte.
- Marcar como resuelto con foto del antes y el después.
- Derivar cada reporte al organismo que corresponde (municipio o empresa de agua).
- Límite de reportes por dispositivo para frenar el spam.
