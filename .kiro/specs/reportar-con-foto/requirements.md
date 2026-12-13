# Requisitos: reportar con una foto

## R1. Iniciar sesión
Como vecino, quiero entrar con mi mail para que mis reportes queden a mi nombre.
- CUANDO el vecino abre la app sin sesión, ENTONCES ve el login en español.
- CUANDO crea una cuenta, ENTONCES recibe un código por mail para confirmarla.

## R2. Reportar
Como vecino, quiero sacar una foto del problema y que la app complete el resto.
- CUANDO saca o elige una foto, ENTONCES la app toma su ubicación GPS.
- CUANDO la foto se sube, ENTONCES la IA propone categoría, urgencia y descripción en menos de 10 s.
- CUANDO el vecino confirma (o corrige), ENTONCES el reporte queda guardado con estado "abierto".
- SI la foto tiene caras, ENTONCES se difuminan antes de mostrarse a otros.

## R3. Ver el mapa
Como vecino, quiero ver los reportes de mi zona en un mapa.
- Cada reporte es un pin con color por estado y los días que lleva abierto.
- Al tocar un pin se abre la ficha con foto, descripción, estado y apoyos.

## R4. Apoyar y evitar duplicados
- CUANDO un reporte nuevo se parece a uno cercano abierto, ENTONCES la app lo avisa y ofrece apoyar el existente.
- CUANDO un vecino toca "A mí también me pasa", ENTONCES suma un apoyo.
