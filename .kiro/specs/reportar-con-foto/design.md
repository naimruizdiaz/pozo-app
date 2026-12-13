# Diseño

Flujo: foto → S3 (`reportes/{identityId}/...`) → Lambda `analizarFoto` → Rekognition DetectLabels + DetectFaces → Bedrock (categoría, urgencia, descripción) → el vecino confirma → DynamoDB (`Report`) → pin en el mapa.

Modelo `Report`: photoKey, lat, lng, category (bache | basura | luminaria | agua | arbol | otro), urgency (baja | media | alta), description, status (abierto | en_proceso | resuelto), supports, owner.

Permisos: cualquier usuario logueado lee reportes; solo el dueño crea y edita los suyos. Fotos: el dueño escribe en su carpeta, todos los logueados leen.

Observabilidad: alarma de CloudWatch sobre errores de `analizarFoto` con aviso por SNS al mail del equipo.
