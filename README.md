# CV de Julio Lazarte

Web en Angular 16 publicada en https://cv-lazarte-julio.web.app. El HTML se genera completo al compilar, así que el CV se lee aunque falle JavaScript.

## Comandos

| Comando | Para qué |
|---|---|
| `npm ci` | Instalar |
| `npm start` | Desarrollo en `http://localhost:4200` |
| `npm run build` | Valida `cv.json` y compila en `dist/cv_json` |
| `npm run imagenes` | Descarga y optimiza las imágenes nuevas de `cv.json` |
| `npm run pdf` | Regenera los dos PDF del CV |
| `npm run enlaces` | Lista los enlaces de `cv.json` que no responden |
| `npm test` | 10 pruebas de datos corruptos y de contrato |
| `npm run test:rotura` | 20 pruebas en navegador sobre lo compilado (necesita Chrome o Edge) |

## Actualizar el contenido

1. Editar `src/assets/cv.json`.
2. Si se agregó una imagen, ejecutar `npm run imagenes` y guardar los archivos generados. Si se olvida, la app usa la URL original.
3. Publicar.

`npm run build` se detiene si `cv.json` tiene un error y avisa si hay fechas imposibles.

### Cómo se arma la página

| Sección de `cv.json` | Qué muestra |
|---|---|
| `persona` | `titular` (título grande), `bajada` y `about_me` |
| `metricas` | Las cifras de la portada: `valor` y `texto` |
| `proyectos` | Con `"caso"`: se cuenta en detalle con su video. Con `"seleccion": true`: tarjeta. El resto: lista plegada |
| `experiencia` | `logros`, `internos` y `stack` son opcionales; `"anterior": true` la pliega |
| `educacion` | `"principal": true` queda a la vista |
| `stack` | Grupos de tecnologías |

El video de un caso es el campo `youtube` y su portada, `caso.poster` (archivo dentro de `assets/`).

### Campos opcionales nuevos

- `"demo_caida": true` en un proyecto: muestra "Demo fuera de línea" en lugar del enlace de `app`.
- `"enlace_caido": true` en educación: muestra la escuela sin enlace.

Los demás campos no cambiaron. `/assets/cv.json` se sigue publicando.

## Los PDF del CV

`npm run pdf` genera `src/assets/cv/CV_Julio_Lazarte_ES.pdf` y `_EN.pdf` desde `cv.json`; son los que abre la web.
Los textos en inglés están en `scripts/cv.en.json`: al cambiar `cv.json`, actualizarlos también.
El teléfono se lee de la variable `CV_TELEFONO` o de `../telefono.txt`, fuera del repo.

## Publicar

```
npx firebase deploy --only hosting
```

Compila antes de publicar (`predeploy` en `firebase.json`). El comando anterior, `npx ng build && npx firebase deploy --only hosting`, sigue funcionando.

## Migración desde la versión anterior

- `/about` y `/carousel` siguen abriendo la web completa, sin el enrutador de Angular.
- `url_cv_es` y `url_cv_en` están en `app.component.ts` y apuntan a los PDF del sitio.
- `DatajsonService.getData()` se reemplazó por `DatajsonService.cv`, con los datos ya validados.
- Se quitó la presentación con voz sintética (botón, `alternarVoz()` y `presentacion.ts`). Se recupera desde el commit `a5a4c47`.
- Se quitó la edad de la página y el campo `edad` de `cv.json` y `cv_reducido.json`.
- La foto de portada es fija (`src/assets/img/julio-retrato.webp`); se quitó la animación de la anterior.
- Se eliminó el generador de PDF (`cv-pdf`), que no estaba en ninguna página y tenía la descarga desactivada.
