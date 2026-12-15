# Nolan de bolsillo

Una mascota de escritorio para Tania. Nolan pasa por cuatro etapas al completar 0, 7, 14 y 21 días de cuidados. Para completar un día hay que hacer dos cuidados distintos. Los días pueden ser no consecutivos.

En Chrome o Edge de escritorio, **Ventana flotante** abre un panel cuadrado e interactivo mediante Document Picture-in-Picture. La ventana principal debe permanecer abierta. También se puede instalar la PWA y anclar la ventana en Windows con **Win + Ctrl + T** si está habilitada la función Siempre visible de PowerToys.

Los cuidados, las Polaroids, los récords de ambos juegos y el último dibujo se guardan localmente y se sincronizan con Cloudflare D1 al entrar con un código. Desde Cuenta, crea el código en el dispositivo donde ya tienes la partida y úsalo para entrar en el otro. Se conservan las partidas locales por separado. El código de acceso se muestra dentro de Cuenta y basta para entrar en la partida. La PWA funciona sin conexión después de cargar y guardar sus archivos la primera vez. Las Polaroids y el dibujo se pueden descargar en PNG.

## Desarrollo

La vista previa utiliza Node.js 22.13 o posterior con SQLite local. El código del Worker está en `worker/index.js`, la migración en `drizzle/` y la compilación empaqueta el cliente y el Worker para ChatGPT Sites. Para ejecutar la vista previa y las pruebas:

```sh
npm test
npm start
```

La vista previa se abre en http://127.0.0.1:4173. Para desplegar cambios en los archivos de la PWA, actualiza el nombre de la caché en `dist/sw.js` y la versión de las URLs de los módulos y la hoja de estilos. Los datos guardados se conservan entre versiones dentro del mismo origen.

## Arte

La imagen del cuarto se generó con ImageGen. El encargo fue crear un loft de artista al atardecer en pixel art de 16 bits, con ventanal, una alfombra para Nolan y un escritorio con consola portátil, tableta de dibujo, auriculares y cámara instantánea. Los [cuatro sprites](dist/assets/nolan.png) también se generaron con ImageGen, usando la foto de Nolan como referencia. El encargo fue conservar su pelaje naranja atigrado y blanco, la franja del hocico y los ojos verde avellana en cuatro edades, con la misma pose sentada en pixel art y fondo transparente. Los iconos y la música se dibujan o sintetizan en el código del juego.

Los [fotogramas de movimiento](dist/assets/nolan-movimiento.png), también generados con ImageGen, mantienen las cuatro edades y las manchas de Nolan. El encargo incluyó dos pasos de perfil, un gesto de lamerse la pata y una pose sentada con los ojos cerrados para mimos y siestas.

La [cestita y las cuatro poses de siesta](dist/assets/nolan-cestita.png) se generaron con ImageGen. El encargo fue conservar un mismo cesto de mimbre con cojín lila y mostrar a Nolan acurrucado en cada edad. La música de siesta se sintetiza en el navegador y respeta el control de silencio.

La pelota conserva el impulso del gesto, rebota en el suelo y los bordes, y pierde velocidad hasta que Nolan puede alcanzarla. Las pruebas cubren la velocidad del lanzamiento, los rebotes y el frenado.

El cuarto usa la hora local del dispositivo. Las [versiones de día](dist/assets/cuarto-dia.jpg) y [de noche](dist/assets/cuarto-noche.jpg) se generaron con ImageGen a partir del escenario original. El encargo mantuvo los muebles y la composición, con cielo azul y luces apagadas de día, y cielo índigo y lámparas cálidas de noche.
