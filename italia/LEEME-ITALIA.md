# Italia · plan de lanzamiento

Documento de trabajo para la instancia italiana. Lo que ya está hecho en este repo y lo que falta en tu fork.

## 1. Nombre y dominio

No se puede usar «brechas.es» ni sus logos. Ideas de marca (comprobar disponibilidad antes de decidir):

- **Brecce** → `brecce.it` («breccia» = brecha; corto y en italiano)
- **Dati Esposti** → `datiesposti.it`
- **Fughe di dati** → `fughididati.it`
- **Dati svelati** → `datisvelati.it`

Estructura de URLs propuesta (misma que el original, traducida): `/violazioni/`, `/aziende/`, `/enti/`, `/guide/`, `/statistiche/`, `/criteri/`, `/avviso-legale/`, `/segnala/`, `/pro/`.

## 2. Qué ya está hecho

- `ingesta/` funciona para Italia: `PAIS=italia` usa `ingesta/paises/italia.json` (consultas en italiano, Google News IT, RSS de Cybersec Italia / SecurityInfo.it / Agenda Digitale, TLD `.it`).
- El LLM escribe las fichas **en italiano** (`idiomaDestino: "italiano"`), aunque la fuente esté en inglés.
- Se añadieron sinónimos italianos de datos expuestos (codice fiscale → `dni`, carta di credito → `tarjeta`, salute → `salud`, contatti → `contacto`…) y prefijos italianos («Non confermato.»).
- Las claves internas del esquema (`riesgo`, `expuestos`, `sector`) se guardan en los valores canónicos que exige la base de datos y que el sitio traduce al mostrarlos. No hay que tocar el esquema.
- Prueba simulada italiana con 3 casos (2 publicados, 1 descartado) pasando en `node --test ingesta/ingesta.test.mjs`.

## 3. Qué falta en el fork (localización del sitio)

El repo original tiene castellano como idioma base y catalán como segundo (`src/data/idioma.ts`, `t(castellano, catalán)`). Para Italia hay dos opciones:

**A. Recomendada para el MVP:** traducir el sitio a italiano como idioma único y quitar la versión `/ca/`.
1. Fork de `midudev/brechas.es` (o copia en tu cuenta).
2. `cloudflare.config.ts`: `name: 'brecce-it'`, dominio propio, `domains: [tu dominio]`.
3. `src/clave.json`: generar par RSA nuevo para tu buzón (`openssl genrsa` + extraer pública); la clave privada nunca va al repo.
4. Traducir a italiano los textos visibles. Archivos con texto de interfaz/contenido:
   - `src/pages/`: `index.astro`, `manifiesto.astro`, `criterios.astro`, `aviso-legal.astro`, `avisar.astro`, `guias/*`, `conectar.astro`, `mis-empresas.astro`, `estadisticas.astro`, `plazos.astro`, `sanciones.astro`, `proveedores.astro`, `cve.astro`, `2026.astro`, `404.astro`, `sin-conexion.astro`, `brecha/[id].astro`, `empresa/[id].astro`, listados `[...filtros].astro`.
   - `src/components/` (33 componentes: cabecera, pie, buscador, filtros, tarjetas, guías…).
   - `src/data/`: `guia-textos` (`guias-textos.ts`), `criterios`, `textos.ts` (títulos/descripciones), `categorias.ts` (nombres de datos expuestos), `idioma.ts` (sectores, riesgos, rutas), `autores.ts`, `medios.ts` (quitar medios españoles), `banderas.ts` y `hermanos.ts` (poner enlaces a ES, FR, etc.), `informes.json`/AEPD (sustituir por estadísticas del Garante), `cve*` (se puede dejar).
   - `src/middleware.ts` (textos de error, cabeceras), `public/site.webmanifest`, `public/manifest` (nombre, idioma `it`), fuentes (añadir caracteres italianos: à è é ì ò ù — ya están casi todos).
5. Buscar y reemplazar lo específico de España: «AEPD» → «Garante per la protezione dei dati personali», «DNI/NIE» → «codice fiscale», «IBEX 35» → «FTSE MIB», «comunidades autónomas» → «Regioni», «Ley Orgánica 3/2018» → «Regolamento UE 2016/679 (GDPR) e Codice in materia di protezione dei dati personali (D.Lgs. 196/2003)». El campo `expuestos` sigue usando las claves canónicas (`dni` = documento de identidad, en Italia codice fiscale).
6. Estadísticas: los informes del Garante son anuales (Relazione) y notas de prensa; el pipeline puede importarlos como texto o dejarlos enlazados. No hay equivalente mensual a la AEPD.
7. `migrations/`: crear la carpeta con el esquema (`sed '/^INSERT INTO/d' muestra/0158_muestra.sql > migrations/0001_esquema.sql`) antes de la primera migración automática.
8. Copiar `.github/workflows/ingesta.yml` y configurar secretos (`OPENROUTER_API_KEY`, Cloudflare…). Variable de repo `PAIS=italia`.

**B. Si prefieres no tocar el idioma del sitio aún:** el pipeline ya genera fichas en italiano, pero el sitio seguiría en castellano/catalán; no tiene sentido para usuarios italianos. Solo como banco de pruebas interno.

## 4. Textos legales y de confianza

- `italia/avviso-legale.md` — borrador de aviso legal (titular, contacto, naturaleza independiente).
- `italia/criteri-privacy.md` — borrador de criterios y privacidad (cómo se verifica, riesgo, IA, correcciones).
- Obligatorio en la web: canal de corrección / derecho de respuesta para empresas, y decir claramente que las fichas se generan automáticamente desde fuentes públicas enlazadas.

## 5. Lanzamiento

1. Subir el fork y desplegar (Workers Builds o `bunx cf build` + `bunx cf deploy --prebuilt`).
2. Crear la carpeta `migrations` con el esquema y lanzar el workflow de ingesta en modo real (`--max 5`) para revisar las primeras migraciones antes de dejarlo en cron.
3. Indexación: Google Search Console + Bing Webmaster Tools (importa desde GSC) + `IndexNow` para Bing/Copilot; enviar el sitemap.
4. Abrir el issue en `midudev/brechas.es` pidiendo aparecer en «En otros países» (texto en `italia/issue-midudev.md`).
5. Avisar a medios italianos de ciberseguridad (Cybersec Italia, SecurityInfo.it, Agenda Digitale, Matrice Digitale) cuando haya 50–100 fichas decentes.
6. Activar la capa de pago: página `italia/pro-prezzi.html` adaptada a `/pro/` con Stripe o Paddle.

## 6. Orden recomendado

- Semana 1: fork + traducción del sitio (puedo hacerla por lotes con LLM y revisar `bun run check` / `verificar`).
- Semana 2: textos legales, fuentes, primer despliegue, issue al repo original.
- Semana 3–4: 100 fichas reales con el pipeline, Search Console/Bing, notas de prensa.
- Mes 2–3: primeros clientes de pago con el servicio de alertas a mano (correo semanal), luego automatizar.
