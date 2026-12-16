# Nolan de bolsillo

Usa pnpm y Node 24 o superior. Instala con `pnpm install --frozen-lockfile`. La interfaz y los mensajes del juego están en español.

## Mapa del proyecto

- [Interfaz](src/App.tsx) y [diálogos](src/Dialog.tsx). [device.ts](src/device.ts) coordina el cuarto, Canvas y la ventana flotante. Conserva el mismo dispositivo cuando cambie de ventana.
- [Reglas y partidas](src/game.ts) se comparten con el [Worker](worker/index.js). Mantén las reglas independientes del navegador. Si cambias el guardado, prueba lectura de datos anteriores, ida y vuelta por JSON y mezcla en ambos órdenes.
- [Estado](src/store.ts) y [sincronización](src/cloud.ts). Prueba con SQLite local. Los recursos originales están en `public/` y la compilación regenera `dist/`.

## Ciclo de trabajo

1. Revisa `git status -sb` y el comportamiento actual. Define una condición observable de éxito. Para una regresión, demuestra el fallo antes de corregirlo.
2. Trabaja sobre un cambio verificable cada vez. Durante la iteración usa `pnpm check`. Si cambias la interfaz, comprueba el flujo en escritorio y móvil con `pnpm dev`.
3. Antes de entregar cambios de código ejecuta `pnpm verify`. Requiere Chromium de Playwright o `BROWSER_CHANNEL=msedge`. Si falla, consulta el primer paso fallido y reproduce el caso. Conserva la prueba que detectó el defecto.
4. Revisa el diff y comunica qué se comprobó, dónde está el informe y qué queda pendiente. Si interrumpes una tarea larga, deja el estado de reanudación descrito en la [guía](docs/ingenieria-agentica.md).

Los datos de partidas, los códigos de cuenta y las trazas locales quedan fuera de Git. Publicar, desplegar o usar datos reales requiere que el usuario lo solicite.
