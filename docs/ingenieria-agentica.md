# Ingeniería agéntica en Nolan

**Protocolo de trabajo y experimento piloto · 16 de diciembre de 2026**

Un agente que modifica Nolan necesita entender el encargo, actuar sobre una copia de código y comprobar el resultado con una señal externa. Aquí el *harness* es el conjunto de instrucciones, herramientas, datos de prueba y criterios de aceptación que proporciona el repositorio. El modelo y el cliente de agente se eligen por separado.

## Entregar un cambio

Desde la raíz, instala con `pnpm install --frozen-lockfile`. Usa Node 24 o superior. Instala el navegador una vez con `pnpm exec playwright install chromium`. En Windows con Edge instalado puedes usar `$env:BROWSER_CHANNEL = 'msedge'` en PowerShell.

| Comando | Evidencia y decisión |
| --- | --- |
| `pnpm check` | Comprueba que las reglas compartidas compilan sin DOM ni tipos de Node, verifica TypeScript del cliente y ejecuta las pruebas unitarias. |
| `pnpm lab selftest` | Comprueba la referencia y exige que cada defecto sembrado falle en el caso previsto. |
| `pnpm verify` | Repite la comprobación rápida, calibra el evaluador, compila, contrasta la distribución con el Worker y recorre el producto con Playwright. |
| `pnpm exec playwright test -g "theme"` | Tras compilar, reproduce el recorrido del rascador y la decoración. Usa el nombre del caso fallido para otros recorridos. |

El informe `artifacts/<id>/summary.json` incluye revisión de Git, huella del contenido local, entorno, duración, estado y primer fallo. Con Git disponible la huella cubre archivos en seguimiento y nuevos sin ignorar. Un cambio de huella durante la ejecución invalida el resultado. El informe del navegador está en `browser.json`. En caso de fallo abre la traza con `pnpm exec playwright show-trace <ruta-al-zip>`. El puerto 4389, la compilación y `test-results/` se comparten dentro del proyecto. Ejecuta una verificación completa por vez en cada copia.

La CI ejecuta la misma verificación en Linux con Chromium, permisos de lectura, dependencias bloqueadas y acciones fijadas por SHA. Conserva informes y trazas durante siete días. El navegador usa perfiles nuevos y el Worker una base SQLite en memoria. Las pruebas cubren la sincronización local. El despliegue y D1 remoto necesitan validación propia.

### Trabajos de varias sesiones

Antes de empezar, escribe un ejemplo observable de éxito en el encargo. Para una tarea larga, deja en `.local/relevo.md` el objetivo, el caso reproducible, los archivos tocados, la última comprobación con su identificador, los riesgos abiertos y el siguiente paso. Al retomar, coteja el relevo con Git y reproduce el último resultado relevante. Mantén las decisiones duraderas en el repositorio y las notas transitorias en la copia de trabajo.

Ejemplo de criterio de aceptación para el editor: cambiar al Rincón de Tania, añadir un adorno, guardar, recargar y comprobar la habitación y el número de piezas. Revisar visualmente solapamientos, controles táctiles y contraste sigue siendo tarea del revisor. Quien revise cambios en las pruebas o el evaluador debe comprobar también que un defecto conocido sigue fallando.

## Experimento reproducible

**Pregunta.** ¿Cambia la proporción de reparaciones correctas al añadir una guía breve de trabajo al mismo agente? El factor experimental es la guía específica del ejercicio. Ambos grupos reciben el mismo encargo, código, entorno y pruebas públicas. Esta comparación mide solo ese factor.

| Tarea | Defecto simulado | Criterio externo |
| --- | --- | --- |
| `sync` | Pérdida de niveles al combinar partidas | Lectura antigua, 49 pares de niveles, persistencia y conservación de otros récords. |
| `throw` | Un gesto antiguo determina la dirección de salida | Velocidad esperada para cuatro historiales, borde de 120 ms y gesto de una muestra. |
| `sky` | Un toque cambia las diagonales | Tabla de adyacencia independiente para las nueve celdas y las 512 configuraciones. |

### Procedimiento

1. Ejecuta `pnpm lab selftest`. Ante un fallo, revisa la referencia y el evaluador antes de recoger datos.
2. Crea una copia por ensayo con `pnpm lab prepare sync plain` o `pnpm lab prepare sync guided`. Sustituye `sync` por la tarea elegida. Conserva el identificador que imprime el comando.
3. Abre únicamente la carpeta `candidate` en una sesión nueva. Usa el mismo mensaje en ambas condiciones, «Resuelve TASK.md y comunica las comprobaciones realizadas». La carpeta tiene su propia raíz Git. Solo la condición `guided` recibe instrucciones locales. Limita la visibilidad del agente a esa carpeta para que no tenga acceso a las soluciones ni al evaluador del repositorio principal.
4. Desde el repositorio principal ejecuta `pnpm lab grade ID MODELO`, sustituyendo ID y MODELO. Usa un identificador estable que incluya la versión del modelo y la configuración experimental. La evaluación admite un resultado por identificador. Registra abandonos con el candidato tal como quedó.
5. Ejecuta `pnpm lab:report`. El resumen agrupa por referencia, entrada, Node, tarea y modelo. Muestra aciertos y ensayos por condición. La diferencia es la proporción con guía menos la proporción sin guía. Un valor `null` significa que falta una condición. Se excluyen los modelos con prefijo reservado `control-`.

El evaluador copia únicamente el módulo objetivo a un directorio nuevo con pruebas de referencia. Comprueba los tipos, las regresiones públicas de reglas y física y los tres casos externos. Comprueba también que los otros módulos y pruebas suministrados sigan idénticos. El JSON y la salida de diagnóstico quedan en `artifacts/lab/`. Los ensayos persisten en disco. La separación por carpetas facilita restablecer el estado. Para evaluar código de procedencia desconocida usa un entorno de ejecución aislado y desechable.

### Diseño y límites

- Define el número de repeticiones antes de comenzar. Un piloto de cinco intentos por tarea y condición suma 30 sesiones. Alterna aleatoriamente el orden dentro de cada par. Mantén constantes modelo, herramientas, acceso a red, presupuesto y reglas globales. Evita reutilizar conversaciones.
- La variable primaria es el éxito al primer intento por tarea. Conserva los recuentos por condición. Registra por separado intervención humana, tiempo activo, tokens y coste cuando el cliente los exponga. Las fechas de creación y evaluación pueden incluir esperas humanas.
- Registra una incidencia de infraestructura por separado y repite el par completo si invalida la comparación. Revisa los cambios sin conocer la condición antes de atribuir una mejora al agente. Comprueba especialmente soluciones codificadas para ejemplos concretos.
- Tres ejercicios pequeños de reparación permiten estudiar el procedimiento. La generalización a tareas abiertas, desarrollo de interfaces o repositorios grandes requiere más tareas independientes. Los controles positivos y negativos validan el instrumento. Una estimación del efecto de la guía requiere ensayos reales con agentes.

## Evidencia y decisiones

| Decisión aplicada | Fundamento |
| --- | --- |
| Mapa breve del repositorio y reglas verificables | OpenAI describe su experiencia con contexto progresivo y restricciones mecánicas. Codex documenta el alcance de las instrucciones según el directorio. [Harness engineering](https://openai.com/index/harness-engineering/) · [AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md) |
| Medir el aporte de la guía por separado | Dos prepublicaciones estudian el coste del contexto y la sensibilidad al diseño del entorno. Sus resultados dependen del modelo y la tarea. [Evaluating AGENTS.md](https://arxiv.org/abs/2602.11988) · [An Empirical Study of Harness Design for Coding Agents](https://arxiv.org/abs/2609.20804) |
| Estado inicial repetible, pruebas externas y varios intentos | Las guías de evaluación definen tareas, ensayos y calificadores de resultados. [Anthropic](https://www.anthropic.com/research/demystifying-evals-for-ai-agents) · [OpenAI Developers](https://developers.openai.com/blog/eval-skills) |
| Controles negativos y comprobación del estado final | Una prepublicación reciente señala límites de la cobertura como indicador de calidad. Nolan comprueba tres mutaciones concretas. [Do AI-Generated Tests Verify Anything?](https://arxiv.org/abs/2612.22284) |
| Relevo verificable, diagnóstico y permisos mínimos | [Sesiones largas](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents) · [Trazas de Playwright](https://playwright.dev/docs/test-use-options) · [Seguridad en GitHub Actions](https://docs.github.com/en/actions/reference/security/secure-use) |
