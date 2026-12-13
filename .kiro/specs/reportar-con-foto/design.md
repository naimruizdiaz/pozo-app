# Diseño

Flujo: foto → S3 (`reportes/<uuid>.jpg`, sin id de usuario) → query `analyzePhoto` → Lambda `analizar-foto` → Rekognition DetectLabels + DetectFaces → si hay caras, se pixelan y se pisa la foto en S3 → Bedrock o reglas proponen categoría, urgencia y descripción → en paralelo, Amazon Location da la dirección → el vecino confirma → DynamoDB (`Report`) → pin en el mapa.

Modelo `Report`: photoKey, lat, lng, address, category (bache | basura | luminaria | agua | arbol | otro), urgency (baja | media | alta), description, status (abierto | en_proceso | resuelto), supports.

Permisos: invitados y usuarios leen y crean reportes; nadie edita. El apoyo pasa por la mutación `supportReport` (Lambda `apoyar-reporte`), que solo suma 1. Fotos: invitados leen y escriben en `reportes/*`.

Mapa: pines con semáforo por días (verde 0–14, amarillo 15–30, rojo +30, gris resuelto) y el número de días adentro. Contador arriba: problemas abiertos y promedio de días. Botón Satélite/Mapa. Link directo a una ficha con `?r=<id>`.

Observabilidad: alarmas de CloudWatch si fallan `analizar-foto` o `apoyar-reporte`, o si la API da 5xx, con aviso por SNS al mail. Dashboard con invocaciones, errores, duración p50/p90 y pedidos a la API.
