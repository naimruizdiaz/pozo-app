# Requisitos: reportar con una foto

## R1. Entrar sin cuenta
Como vecino, quiero reportar sin registrarme para que no quede registro de quién reporta.
- CUANDO el vecino abre la app, ENTONCES ve el mapa directamente, sin login.
- El reporte no guarda ningún dato de la persona.

## R2. Reportar
Como vecino, quiero sacar una foto del problema y que la app complete el resto.
- CUANDO saca o elige una foto, ENTONCES la app toma su ubicación GPS y busca la dirección.
- CUANDO la foto se sube, ENTONCES la IA propone categoría, urgencia y descripción en menos de 10 s.
- SI la foto tiene caras, ENTONCES se difuminan antes de guardarse y la app lo avisa.
- CUANDO el vecino confirma (o corrige), ENTONCES el reporte queda guardado con estado "abierto".

## R3. Ver el mapa
Como vecino, quiero ver los problemas de mi ciudad y cuánto tardan en arreglarse.
- Cada reporte es un pin con el color del semáforo por días y el número de días.
- Arriba se ven los problemas abiertos y el promedio de días sin arreglar.
- Se puede cambiar a vista satelital.
- Al tocar un pin se abre la ficha: foto, "Lleva N días sin arreglar", dirección, urgencia, descripción y apoyos.

## R4. Apoyar y compartir
- CUANDO un vecino toca "A mí también me pasa", ENTONCES suma un apoyo (una vez por navegador).
- CUANDO toca "Compartir", ENTONCES comparte un texto neutral con el link a la ficha.

## R5. Saber cuando algo falla
- CUANDO falla una Lambda o la API, ENTONCES llega un mail de aviso.
