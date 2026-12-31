# brechas-auto · ingesta automática (Italia)

Pipeline para alimentar un fork de [brechas.es](https://github.com/midudev/brechas.es) sin trabajar las fichas a mano: busca en fuentes públicas, extrae la ficha con un LLM (OpenRouter), decide si se publica o va a revisión, y escribe la migración SQL que el repo ya sabe aplicar.

**País elegido: Italia.** `PAIS=italia` (por defecto se usa `peru` si no se indica). El plan de lanzamiento, textos legales y página de precios están en `italia/`:

- `italia/LEEME-ITALIA.md` — qué está hecho y qué falta en el fork (localización del sitio, dominio, migrations, lanzamiento).
- `italia/avviso-legale.md`, `italia/criteri-privacy.md` — borradores en italiano.
- `italia/pro-prezzi.html` — maqueta de la página de pago (Vigilanza / API / Report).
- `italia/issue-midudev.md` — texto para pedir aparecer en «En otros países».

## Qué hay aquí

```
ingesta/
  config.mjs          carga el país (ingesta/paises/*.json) y las variables del LLM
  fuentes.mjs         Google News RSS + RSS propios + HIBP -> candidatos
  articulo.mjs        descarga la URL y pasa el HTML a texto
  extraer.mjs         prompt + llamada al LLM + verificación de citas literales
  reglas.mjs          riesgo, expuestos, y cuándo se publica / revisa / descarta
  sql.mjs             genera la migración (empresas, brechas, fuentes)
  estado.mjs          estado.json: URLs vistas, fichas, empresas
  ingesta.mjs         orquestador (CLI)
  paises/             peru.json, brasil.json, italia.json, alemania.json
  fixtures/           esquema.sql + casos simulados para probar sin red
  ingesta.test.mjs    pruebas (node --test)
.github/workflows/ingesta.yml   cron cada 30 min: ingesta -> commit -> D1/KV -> deploy
```

## Probar ahora (sin red ni claves)

```bash
node --test ingesta/ingesta.test.mjs
PAIS=italia node ingesta/ingesta.mjs --simulado --salida demo/migrations --estado demo/estado.json
```

El modo simulado usa 4 casos ficticios: uno confirmado por la empresa (se publica), uno de prensa sin confirmar (se publica con `Sin confirmar.` y `revisar` a 7 días), una reivindicación de atacante (se descarta) y uno con la cita inventada por el LLM (va a revisión, no se publica).

## Reglas automáticas

| Situación | Acción |
|---|---|
| `tipo_fuente` = comunicado de la empresa / autoridad / lista oficial, confianza ≥ 0.5, cita literal verificada | Publica como confirmado |
| `tipo_fuente` = prensa u otro, confianza ≥ 0.7, cita literal verificada | Publica como **sin confirmar** (`datos` empieza por «Sin confirmar.», `revisar` = +7 días) |
| Solo lo afirma el atacante | Descarta |
| Cita que no aparece en el texto, fecha inválida, confianza baja, sin citas | No se publica: queda en `estado.json` como `revision` |
| Ya vista la URL o misma empresa+fecha | No se duplica |

El riesgo se calcula con el criterio de brechas.es: salud o tarjeta → Muy alto; DNI, IBAN o contraseña → Alto; contacto → Medio; sin datos → Medio.

## Conectarlo a tu fork

1. Copia `ingesta/` y `.github/workflows/ingesta.yml` a la raíz de tu fork de brechas.es.
2. Crea la primera migración con el esquema (el repo no publica `migrations/`):

   ```bash
   mkdir -p migrations
   sed '/^INSERT INTO/d' muestra/0158_muestra.sql > migrations/0001_esquema.sql
   ```

   A partir de ahí, las migraciones automáticas se numeran solas (`0002_auto_….sql`, `0003_…`).
3. Elige país con la variable de repo `PAIS` (`peru`, `brasil`, `italia`, `alemania`) y edita su JSON en `ingesta/paises/` si quieres añadir consultas, medios o fuentes oficiales.
4. Secretos en GitHub → Settings → Secrets and variables → Actions:
   - `OPENROUTER_API_KEY` (obligatorio)
   - `HIBP_API_KEY` (opcional)
   - `CLOUDFLARE_API_TOKEN`, `BRECHAS_ACCOUNT_ID`, `BRECHAS_DB_ID`, `BRECHAS_KV_ID`, `BRECHAS_ZONE_ID` (para aplicar migraciones y desplegar)
   - Variable de repo opcional: `LLM_MODEL` (por ejemplo `google/gemini-2.0-flash-001`, `openai/gpt-4o-mini` o uno barato/gratuito de OpenRouter)
5. Da permiso de escritura a GitHub Actions (Settings → Actions → General → Workflow permissions: Read and write) para que el bot pueda commitear la migración.
6. Lanza el workflow a mano (`workflow_dispatch`) para la primera prueba y revisa la migración que commitea.

## Modo real (local)

```bash
export PAIS=peru
export OPENROUTER_API_KEY=sk-or-...
export LLM_MODEL=openai/gpt-4o-mini
node ingesta/ingesta.mjs --max 8 --salida migrations
```

La primera vez en un fork real con `migrations/`, ejecuta `node ingesta/ingesta.mjs --max 8`, revisa `migrations/NNNN_auto_….sql`, y publica con `bun run datos --remoto` (o deja que lo haga el workflow).

## Límites conocidos

- La salida está en el idioma base del repo (castellano). Para Italia/Brasil/Alemania hay que adaptar el idioma del sitio (el repo tiene es/ca a fuego en `src/data/idioma.ts` y `t(castellano, catalán)`) o añadir un paso de traducción antes de insertar.
- Los campos de fechas de incidente/detección/aviso, sanciones, certificaciones y cronología no los rellena el LLM todavía (quedan NULL). Se pueden añadir al esquema de extracción más adelante.
- `revision`/`revisar` se ponen a la fecha de hoy/+7 días; un cron futuro puede re-extraer las fichas con `revisar` vencida.
- El `estado.json` evita reprocesar URLs, pero si dos medios cubren el mismo caso con distinta empresa+fecha pueden salir dos fichas: conviene un paso de fusión por nombre normalizado.
- Los términos de Google News RSS y el scraping de medios pueden cambiar; por eso `fuentes.mjs` aísla cada recolector y un fallo no para el resto.
