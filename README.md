# Landing de Kora

La página de [lab.lorspi.com/kora](https://lab.lorspi.com/kora/). Vive en la rama `landing`, separada del código de la app (que está en `main`), y GitHub Pages la sirve tal cual: HTML, CSS y JavaScript, sin compilar nada.

## Qué hay aquí

| Ruta | Qué es |
| --- | --- |
| `index.html` | Los textos y las secciones |
| `estilo.css` | El diseño. Los colores de la marca son las variables del principio |
| `demo.js` | La ventana animada: qué pantallas muestra cada característica, el encuadre, el puntero y las leyendas |
| `demo/` | Las pantallas (`.webp`) y dónde está cada botón en ellas (`marcas.js`) |
| `video/` | Las guías comprimidas, con subtítulos y portada |
| `letra/`, `img/` | La tipografía Sen (licencia OFL) y las imágenes |
| `.herramientas/` | Los programas que generan las pantallas. No se publican |
| `.actualizaciones/` | Las piezas de cada versión, con sus fuentes. No se publican |

GitHub Pages no publica las carpetas que empiezan por punto. Por eso **no hay que añadir un archivo `.nojekyll`**. Aun así, el repositorio es público y cualquiera puede verlas en GitHub.

## Verla en local

`node .herramientas/servir.mjs` y abre [localhost:5210/kora/](http://localhost:5210/kora/).

## Cambios habituales

- **Añadir una característica:** un `<li data-escena="…">` en `index.html` y su escena en `demo.js`. Al principio de `demo.js` se explica cada campo.
- **Renovar las pantallas:** sigue los pasos del principio de `.herramientas/pantallas.mjs`.
- **Añadir una guía:** comprime el video a `video/`, junto a su `.vtt` y su portada, y copia un `<figure>` de `index.html`:
  `ffmpeg -i guia.mp4 -vf scale=1280:-2 -c:v libx264 -crf 27 -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart video/guia.mp4`

## Usarla para otro proyecto

1. Copia todo menos `.actualizaciones/` a una rama `landing` nueva: `git worktree add --orphan -b landing ../mi-proyecto-landing`.
2. Cambia las variables de `estilo.css`, la tipografía y las imágenes de `img/`.
3. Reescribe `index.html`, incluidas las direcciones `https://lab.lorspi.com/kora/` de la cabecera, y las escenas de `demo.js`.
4. En GitHub: **Settings → Pages → Deploy from a branch → `landing` / (root)**. Queda en `lab.lorspi.com/<nombre-del-repositorio>`.
