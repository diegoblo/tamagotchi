# Nolan de bolsillo

Una mascota virtual de escritorio para Tania, inspirada en los Tamagotchi. Cuida de Nolan, juega con él y guarda recuerdos mientras crece. Se puede jugar en el navegador o instalar como aplicación web progresiva (PWA).

## Cómo se juega

- Nolan pasa por cuatro etapas al completar 0, 7, 14 y 21 días de cuidados. Para completar un día hay que hacer dos cuidados distintos. Los días pueden ser no consecutivos.
- Puedes darle de comer, jugar con la pelota, mimarlo, cepillarlo o acostarlo en su cestita. **Mimos** y **Cepillar** rellenan Cariño y terminan cuando sueltas el ratón o levantas el dedo de la pantalla.
- Nolan usa el arenero cada dos horas. Pulsa **Limpiar** para coger la pala y toca cada caquita para recogerla. Puedes mover el arenero desde **Decorar**. Si lleva sucio seis horas, Nolan se pone triste. A las 24 horas enferma y necesita ir al **Veterinario**. El tiempo también pasa con el juego cerrado.
- El juego incluye un álbum de Polaroids con la fecha y la hora de cada foto, un bloc de dibujo y tres minijuegos, **Sigue la huella**, **Entre nubes** y **Constelaciones**. Puedes guardar hasta cinco dibujos y colgar una Polaroid y un dibujo a la vez sobre el escritorio. Las Polaroids y el lienzo se pueden descargar en PNG.
- El cuarto cambia con la hora local del dispositivo. Puedes activar o desactivar el modo oscuro desde la barra superior.
- La música combina cuatro temas originales de lo-fi hip hop con un fundido de siete segundos cada tres minutos. Las siestas tienen su propia música tranquila y respetan el control de silencio.
- En **Decorar**, arrastra piezas del catálogo al cuarto y usa la esquina superior derecha para cambiar su tamaño. Puedes elegir una vista de frente, invertida, de espaldas o de tres cuartos. Nolan espera en el transportín debajo del álbum mientras decoras. La colección **Navidad** tiene nueve adornos y se destaca del 1 de diciembre al 6 de enero. Pulsa **Guardar cuarto** para conservar la decoración con tu partida.
- El selector de habitaciones permite alternar entre el **Estudio de Nolan** y el **Rincón de Tania**, con una decoración guardada por habitación. El rincón incluye un rascador de ramas, plantas, un espejo ovalado y otros objetos inspirados en la foto de Tania.

En Chrome o Edge de escritorio, **Ventana flotante** abre un panel interactivo mediante Document Picture-in-Picture mientras la ventana principal sigue abierta. En Windows, también puedes anclar la PWA con **Win + Ctrl + T** si tienes habilitada la función Siempre visible de PowerToys.

## Tecnología

| Capa | Tecnología |
| --- | --- |
| Interfaz | React 19, TypeScript y CSS con Vite. Los módulos de animación, audio y edición de muebles usan JavaScript. |
| Gráficos y sonido | Canvas 2D para los sprites, las Polaroids y el dibujo. Web Audio para la música sintetizada. |
| PWA | Manifiesto y service worker para instalar el juego y jugar sin conexión después de la primera carga. |
| Partidas | `localStorage` en el navegador. La sincronización opcional usa un Cloudflare Worker con Cloudflare D1. |
| Desarrollo | Node.js, SQLite mediante `node:sqlite` para la vista previa y `node:test` para las pruebas. |
| Alojamiento | ChatGPT Sites con un Cloudflare Worker que sirve el juego y la API de partidas. |

## Partidas y sincronización

Los cuidados, las Polaroids, los récords y el último dibujo se guardan en este navegador. Para usar la misma partida en otro dispositivo, abre **Cuenta**, crea un código en el dispositivo donde ya tienes la partida e introdúcelo en el otro. Cualquiera que tenga ese código puede entrar en la partida. El juego conserva la partida local por separado.

## Desarrollo

Con Node.js 24 y pnpm, ejecuta `pnpm install` en la raíz y después `pnpm dev`. Para probar la PWA compilada, ejecuta `pnpm start` y abre [la vista previa local](http://127.0.0.1:4174/). Ambos servidores utilizan SQLite. El navegador mantiene partidas locales independientes para cada puerto.

| Comando | Resultado |
| --- | --- |
| `pnpm dev` | Inicia Vite con recarga en caliente y la API de partidas. |
| `pnpm start` | Compila y ejecuta la vista previa con una base de datos local en `.local/nolan.sqlite`. |
| `pnpm test` | Ejecuta las pruebas del juego, la física de la pelota y la música. |
| `pnpm test:e2e` | Prueba el cliente compilado en Playwright con SQLite en memoria. Instala Chromium con `pnpm exec playwright install chromium` o usa `BROWSER_CHANNEL=msedge` con Edge instalado. |
| `pnpm build` | Comprueba los tipos y empaqueta el cliente y el Worker en `dist/server/index.js`. |

### Flujo de entrega

Abre una PR hacia `master`. El control **Nolan CI** ejecuta Oxlint, TypeScript, pruebas unitarias, controles de mutación, compilación y Playwright. Cuando termine en verde, `diegoblo` puede añadir la etiqueta `aprobar-produccion`. Espera a que **Aprobación de Diego** termine en verde antes de fusionar personalmente. Si se suben cambios o se aplicó la etiqueta antes de tiempo, quítala y vuelve a ponerla tras el nuevo resultado.

Tras el merge, GitHub vuelve a verificar la compilación y exige la autorización previa para la misma PR y el mismo commit. Solo entonces genera el paquete `nolan-production-<SHA>` para Sites. La publicación requiere que el proceso externo de Sites esté activo. El paquete caduca a los siete días.

El gancho local `.githooks/pre-push` rechaza actualizaciones directas a `master`. En nuevas copias sin ganchos personalizados se activa con `git config --local core.hooksPath .githooks`. El bloqueo en todos los clientes requiere protección de rama en GitHub.

### Ingeniería con agentes

Consulta [AGENTS.md](AGENTS.md) para orientarte. Ejecuta `pnpm check` durante el desarrollo y `pnpm verify` para validar la entrega. Cada ejecución crea un informe en `artifacts/`. El [protocolo del laboratorio](docs/ingenieria-agentica.md) explica cómo comparar dos condiciones de trabajo, interpretar los controles y repetir un ensayo.

### Estructura del repositorio

- [src/](src/) contiene el cliente. [App.tsx](src/App.tsx) define la interfaz, [device.ts](src/device.ts) conecta el cuarto interactivo y [store.ts](src/store.ts) coordina el guardado con React. El cliente y el Worker comparten [game.ts](src/game.ts).
- [public/](public/) contiene el manifiesto y los recursos originales. Vite genera la distribución en `dist/`.
- [`worker/index.js`](worker/index.js) sirve los archivos del juego y expone la API `/api/partida`. La migración de la base de datos está en [`drizzle/`](drizzle/).
- [`scripts/`](scripts/) contiene la compilación y el servidor de vista previa. [`.openai/hosting.json`](.openai/hosting.json) configura el alojamiento y la conexión a D1.

La compilación genera el service worker con la lista de recursos y una versión de caché calculada a partir del contenido. Las partidas anteriores se conservan al actualizar en el mismo origen.

## Arte

La [hoja de poses del rascador y el transportín](public/assets/nolan-rascador.png) se generó con ImageGen a partir de los sprites originales. El encargo incluyó dos fotogramas de trepar, una pose acurrucada y otra con una pata delantera levantada para cada una de las cuatro edades de Nolan.

El [transportín lila](public/assets/transportin.png) se generó con ImageGen como un sprite frontal con la abertura vacía para superponer a Nolan y la rejilla animada. ImageGen también creó vistas [traseras de los muebles](public/assets/decor-muebles-rear.png) y [de tres cuartos](public/assets/decor-muebles-angle.png), con el mismo orden y paleta de los catálogos. El encargo se repitió para [Navidad](public/assets/decor-navidad-rear.png) y [Rincón de Tania](public/assets/decor-rincon-tania-angle.png).

El [fondo del rincón de Tania](public/assets/rincon-tania.jpg) y su [catálogo de nueve objetos](public/assets/decor-rincon-tania.png) se generaron con ImageGen a partir de la foto de referencia. Se pidió un cuarto despejado de paredes crema y suelo oscuro, y una hoja de sprites transparentes con el rascador de dos nidos, el ficus, la monstera, el taburete, la alfombra, el espejo, la cesta, el tronco de sisal y el nido de mimbre.

El [cuarto despejado](public/assets/cuarto-decorable.jpg) y los catálogos de [muebles y detalles](public/assets/decor-muebles.png) y [Navidad](public/assets/decor-navidad.png) se generaron con ImageGen. Los encargos fueron despejar el cuarto conservando la ventana, las cortinas, la pared y el suelo, y crear dos hojas de sprites transparentes en pixel art con 16 muebles y detalles y nueve adornos navideños. La [silla de escritorio](public/assets/silla-escritorio.png) usa un sprite de la misma silla vista desde atrás, con el respaldo por delante del cojín lila.

La imagen del cuarto se generó con ImageGen. El encargo fue crear un loft de artista al atardecer en pixel art de 16 bits, con ventanal, una alfombra para Nolan y un escritorio con consola portátil, tableta de dibujo, auriculares y cámara instantánea. Los [cuatro sprites](public/assets/nolan.png) también se generaron con ImageGen, usando la foto de Nolan como referencia. El encargo fue conservar su pelaje naranja atigrado y blanco, la franja del hocico y los ojos verde avellana en cuatro edades, con la misma pose sentada en pixel art y fondo transparente. Los iconos y la música se dibujan o sintetizan en el código del juego.

Los [fotogramas de movimiento](public/assets/nolan-movimiento.png), también generados con ImageGen, mantienen las cuatro edades y las manchas de Nolan. El encargo incluyó dos pasos de perfil, un gesto de lamerse la pata y una pose sentada con los ojos cerrados para mimos y siestas.

La [cestita y las cuatro poses de siesta](public/assets/nolan-cestita.png) se generaron con ImageGen. El encargo fue conservar un mismo cesto de mimbre con cojín lila y mostrar a Nolan acurrucado en cada edad. La música de siesta se sintetiza en el navegador y respeta el control de silencio.

La pelota conserva el impulso del gesto, rebota en el suelo y los bordes, y pierde velocidad hasta que Nolan puede alcanzarla. Las pruebas cubren la velocidad del lanzamiento, los rebotes y el frenado.

El cuarto usa la hora local del dispositivo. Las [versiones de día](public/assets/cuarto-dia.jpg) y [de noche](public/assets/cuarto-noche.jpg) se generaron con ImageGen a partir del escenario original. El encargo mantuvo los muebles y la composición, con cielo azul y luces apagadas de día, y cielo índigo y lámparas cálidas de noche.
