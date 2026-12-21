# Chess Mentor

Tutor de ajedrez en castellano argentino. La v0.1 permite practicar contra Stockfish, pedir pistas y resolver cuatro lecciones. Funciona en el navegador sin cuentas, claves ni servidor de aplicación.

## Ejecución

Usá Node.js 24 y npm desde la raíz del repositorio.

```sh
npm ci
npm run dev
```

Abrí la dirección que imprime Vite. Para jugar con negras, cambiar la dificultad o desactivar las sugerencias automáticas, elegí **Nueva partida**. Tocá una pieza y su destino o arrastrala. Para revisar una posición, elegí una jugada del historial. Volvé al final con el botón de doble flecha para seguir jugando. La barra muestra la evaluación de la posición actual desde el punto de vista de las blancas, incluso durante la revisión.

## Verificación

```sh
npm test
npm run build
npx playwright install --with-deps chromium webkit
npm run e2e
```

Para probar con un Chromium ya instalado en Linux, después de compilar ejecutá `CHROMIUM_PATH=/usr/bin/chromium npm run e2e -- --project chromium --project android`. Playwright levanta un servidor de archivos en el puerto 4180 con la ruta de Pages. El perfil Android emula un Pixel 5 en Chromium. El perfil iPhone 13 usa WebKit y no sustituye la prueba en Safari de un iPhone real.

## Arquitectura

- React, TypeScript y Vite generan archivos estáticos en `dist/`. Los scripts previos a desarrollo y compilación copian el motor y los avisos legales desde las dependencias instaladas.
- `src/main.tsx` organiza la navegación, preferencias y partidas archivadas. `src/storage.ts` guarda en localStorage bajo el prefijo `mentor:1:`. Borrar los datos del sitio elimina el progreso. No hay sincronización entre dispositivos.
- `src/Board.tsx` maneja puntero, teclado, promoción, indicaciones y orientación. `src/chess.ts` reconstruye la partida con chess.js para conservar la repetición, valida movimientos y calcula cobertura y ataques.
- `src/Play.tsx` coordina la partida y descarta respuestas obsoletas. `src/engine.ts` serializa consultas UCI a Stockfish en un Web Worker. Usa profundidad 10 para el tutor y 3, 6 o 10 para el rival, con diferentes niveles de habilidad. Son ajustes de práctica sin equivalencia de ELO.
- Las pistas usan una jugada del motor y propiedades verificables del tablero. Una caída de al menos un peón entre evaluaciones disponibles activa una advertencia. También se señalan capturas legales de piezas sin defensa. Las evaluaciones son aproximaciones y una pieza atacada puede ser parte de un sacrificio. El motor recibe la posición FEN, mientras que chess.js conserva el historial completo para resolver tablas.
- `src/Academy.tsx` usa ejercicios definidos en `src/chess.ts` con posición FEN, consigna, jugada y explicación.

## GitHub Pages y PWA

En GitHub elegí **Settings → Pages → Source → GitHub Actions**. El flujo de `.github/workflows/pages.yml` prueba cada PR a main. Solo publica desde main después de pasar las pruebas. La base relativa admite el subdirectorio `/chess-mentor/`. El motor Lite de un hilo evita SharedArrayBuffer y las cabeceras COOP/COEP. El servidor debe entregar WASM como `application/wasm`.

Para probar la instalación, cargá el sitio por HTTPS y esperá a que termine la descarga inicial de unos 7,5 MiB. En Safari para iPhone usá **Compartir → Agregar a inicio**. Verificá en el dispositivo que el rival responda, que funcionen los toques y el arrastre, y que después de cerrar y abrir sin conexión se recupere la partida. El caché depende del espacio disponible y de las políticas del navegador.

## Licencias

El código propio mantiene la licencia MIT. Stockfish.js 17.1.0 se distribuye bajo GPLv3 como motor independiente sin modificaciones. El archivo [de créditos](public/credits.html) enlaza el código fuente correspondiente, atribuciones y licencias, incluidas las piezas CC BY-SA 3.0 y Manrope OFL. También se accede desde Configuración. Al actualizar el motor revisá la versión, las fuentes y el tamaño máximo del caché.

Consultá [ROADMAP.md](ROADMAP.md) para el alcance pendiente y [CHANGELOG.md](CHANGELOG.md) para las versiones.
