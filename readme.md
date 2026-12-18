# Fondos CR

Comparador independiente de fondos de inversión nacionales inscritos en Costa Rica. Permite explorar rendimientos, comisiones, nivel de riesgo, liquidez y composición por nombre, administradora (SAFI), riesgo, moneda, tipo de fondo, objetivo e instrumentos de inversión. No es asesoría de inversión ni un sitio oficial de SUGEVAL.

El proyecto tiene dos partes:

- **Sitio web:** `docs/` contiene el explorador, el simulador, una copia de los indicadores (`fondos.js`) y los documentos descargables (`docs/documentos/`) para GitHub Pages. Funciona sin servidor de aplicaciones, base de datos ni servicios de terceros.
- **Actualización local:** los scripts de Python consultan fuentes públicas, guardan documentos y series por fondo, calculan `indicadores.csv`, generan `docs/fondos.js` (incluyendo series semestrales y metadatos de documentos) y sincronizan el prospecto principal y el último informe trimestral de cada fondo en `docs/documentos/`.

## Ver el sitio en tu computadora

Abrí `docs\index.html` con doble clic. Conservá juntos todos los archivos y subcarpetas de `docs\` (`fondos.js` y `documentos\`): los datos se cargan localmente y los cálculos se hacen en el navegador. No necesitás internet, Python ni servidor para explorar, consultar documentos o simular.

Podés buscar por nombre, SAFI, nivel de riesgo, moneda, tipo, objetivo o por instrumentos, índices, países o empresas en cartera (por ejemplo: *deuda pública Costa Rica*, *SP500*, *empresas europeas*, *NVIDIA* o *ICE*). Alterná entre las vistas **Tarjetas**, **Tabla** y **Mapa**, compará el monto total (activo neto) y la cantidad de inversionistas (cuentas abiertas) de cada fondo, y abrí cualquier ficha para ver su gráfico de rendimientos semestrales, la cartera detallada y descargar el prospecto oficial y el último informe trimestral.

## Composición de la cartera

En **¿En qué invierte?** de cada ficha y en **Ver las inversiones del fondo** del simulador se muestra el último corte disponible. La fecha puede diferir de la del rendimiento. El gráfico muestra las posiciones o, en carteras grandes, las agrupa por clase de inversión. Si hay muchas posiciones de una sola clase, muestra las seis mayores y agrupa el resto. Desplegá un grupo para ver cada inversión, su peso en el gráfico completo, una breve explicación y, cuando estén disponibles, el emisor, el vencimiento y el código internacional del valor (ISIN).

`composicion.py` combina los valores de mercado de la cartera quincenal con la caja del mismo día y moneda. Para inmuebles usa el valor en libros por propiedad. Los porcentajes se calculan sobre los activos mostrados en cada gráfico, **no sobre el patrimonio neto**. Las monedas y los inmuebles se muestran por separado. Si faltan datos no se inventan inversiones ni se interpreta el efectivo como el 100 % del fondo.

Las explicaciones son resúmenes del proyecto, no descripciones oficiales. Los fondos que cotizan en bolsa (ETF) se muestran como inversiones del fondo local, sin desglosar cada empresa que poseen. Para fondos de desarrollo se distingue la obra de la cartera financiera. Si no hay tenencias publicadas, el objetivo del prospecto se identifica como tal y no se usa para asignar porcentajes.

Al actualizar se recalculan los pesos automáticamente. Los nombres y las explicaciones de instrumentos se mantienen en `composicion.py`. Las notas de obras y objetivos están vinculadas al archivo específico revisado en `PROYECTOS` y `OBJETIVOS`: cuando cambie el informe o prospecto, revisá el nuevo documento y actualizá la nota si corresponde. No se reutiliza una nota anterior como si fuera del nuevo corte.

## Proyectar una inversión

Seleccioná **Proyectar mi inversión** o abrí una ficha y elegí **Proyectar con este fondo**. Elegí moneda, fondo, serie, inversión inicial, aporte mensual y plazo. Cambiar de moneda carga montos de ejemplo, no convierte divisas.

En **Base de la proyección** podés elegir:

- **Historial del fondo**: repite la tasa del período seleccionado. Se propone el período más largo disponible, salvo en el caso de réplica del índice descrito abajo.
- **Composición**: para fondos financieros con valores y efectivo en una misma moneda y fecha, multiplica el peso de cada clase por su tasa anual bruta y suma los resultados. Supone que se mantienen esos pesos, sin modelar el costo de rebalancear. El efectivo parte de 0 %. Para las demás categorías ingresá tus propios supuestos.

Si todos los valores son ETF identificados por ISIN que replican el **S&P 500** y el resto es efectivo, se propone la composición como escenario inicial. El 10 % anual en dólares para el índice es un supuesto editable, no un rendimiento garantizado ni una tasa observada del fondo. No se aplica a otros activos ni a ETF sectoriales. La proyección usa una tasa bruta y descuenta los gastos del fondo; podés indicar los costos de los ETF dentro de los gastos totales si no están incluidos ya en tus tasas. El rendimiento histórico publicado no se modifica.

**Ejemplo: BN ETF500 al 30/11/2026.** SPDR, VOO y SPY5 juntos representaban el 95,32 % y el efectivo el 4,68 %. Suponer 10 % para el índice y 0 % para el efectivo da **9,53 % bruto anual**. Con solo el 1 % de administración prorrateado mensualmente, queda **8,44 % anual** antes de la entrada y la salida. Con USD 1 000 iniciales, entrada del 2 %, sin aportes adicionales ni otros cargos, el saldo simulado al año es USD 1 062,73. El resultado real puede diferir por cambios en la cartera, costos y diferencias entre los ETF y el índice.

La proyección transforma la tasa anual efectiva en un factor mensual `(1 + tasa / 100)^(1/12)`. Se invierte el monto inicial menos la comisión de entrada. Cada mes se aplica el rendimiento al saldo, se cobran los gastos anuales pendientes prorrateados entre doce y se agrega el aporte mensual menos su entrada. Cada punto del gráfico muestra el saldo si se retirara en ese momento, descontando la salida una sola vez.

En **Costos y supuestos** revisá el tratamiento de gastos antes de interpretar el resultado:

- **Todos los gastos incluidos** (predeterminado para el historial): se supone que la tasa histórica ya refleja los costos internos del fondo; no se restan otra vez.
- **Solo administración incluida**: ingresá los gastos totales anuales, incluida la administración. Se descuenta únicamente la diferencia.
- **Rendimiento bruto** (obligatorio para la composición): se descuenta el total anual que ingresés o, si falta, solo la comisión de administración publicada.

Los gastos totales no están disponibles de manera uniforme. Confirmalos con el prospecto o la SAFI. La entrada se precarga con el dato del registro. La salida y los cargos externos parten de cero; ajustalos si corresponden. Los cargos mostrados son la suma nominal de los descuentos aplicados por el simulador, sin los costos ya incorporados en el rendimiento ni el rendimiento que se dejó de ganar.

La tasa se mantiene constante y se reinvierten los rendimientos. No se modelan impuestos personales, inflación, cambios de moneda ni restricciones de negociación. La proyección es ilustrativa, no una garantía. No se transmiten ni guardan los montos ingresados.

## Actualizar los datos

La descarga está preparada para **Windows con Python 3.11 o posterior y Microsoft Edge**. Playwright usa Edge para exportar las tablas públicas de Power BI. La primera ejecución descarga varios GB y puede tardar bastante. Usá una ubicación con espacio suficiente y cerrá los CSV abiertos en Excel antes de actualizar.

### Preparar el entorno una vez

En PowerShell, desde la raíz del proyecto:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

### Descargar y recalcular

```powershell
.\.venv\Scripts\python.exe actualizar.py
```

Este es el comando que necesitás en una instalación nueva. Actualiza el listado de fondos, prospectos, fichas, calificaciones, informes trimestrales y series estadísticas. Reutiliza los documentos ya descargados y al final regenera el CSV y `docs/fondos.js`. `boletines.py` gestiona los archivos de CAFI y las exportaciones de SUGEVAL.

| Necesidad | Comando |
|---|---|
| Actualizar usando el inventario existente, sin consultar de nuevo el catálogo y los prospectos | `.\.venv\Scripts\python.exe actualizar.py --solo-historial` |
| Recalcular los indicadores y el sitio sin internet, con el historial ya descargado | `.\.venv\Scripts\python.exe actualizar_indicadores.py` |
| Repetir la descarga completa cada 7 días | `.\.venv\Scripts\python.exe actualizar.py --cada-dias 7` |

El modo periódico ejecuta la primera actualización de inmediato y espera entre ejecuciones. Requiere dejar el proceso activo. No crea tareas del sistema ni publica cambios en GitHub. Si una fuente deja de responder, revisá los mensajes de la terminal y la columna `Error` de cada `historial.csv` antes de publicar. Volvé a ejecutar el comando para reintentar.

### Archivos locales

- `safis.csv`, `fondos.csv`: inventario de administradoras y productos, códigos, rutas y observaciones.
- `indicadores.csv`: consolidado con una fila por fondo o por serie cuando hay varias. Las series pueden tener comisiones y rendimientos distintos; contá códigos únicos para contar fondos.
- `<SAFI>\<fondo> [<código>]\`: prospectos, informes, `historial.csv`, `ficha.json` y series como `diario.csv`, `quincenal.csv`, `distribuciones.csv` y `negociaciones.csv`, según disponibilidad.
- `boletines\`: archivos originales y exportaciones usados para construir las series.

El historial local no se incluye en Git. Un clon nuevo solo contiene los scripts, la documentación y el sitio listo para visualizar.

## Interpretar los indicadores

Los porcentajes se expresan en puntos porcentuales: `3.5` significa **3,5 %**. Las fechas de corte varían según el indicador. Un campo vacío o un guion significa que no hay información suficiente o que el indicador no aplica.

| Indicador | Interpretación |
|---|---|
| Rendimiento a 12 meses | Rendimiento total del último informe diario. Se omite si no hay un año de observaciones. |
| Evolución por semestre | Rendimiento total oficial a 12 meses registrado al cierre de cada semestre (S1: junio, S2: diciembre) más el último corte diario vigente. Se omiten cortes anteriores al primer año completo de historial. |
| Rendimiento a 3, 5 y 10 años | Estimación anual compuesta: se multiplican los factores `1 + tasa / 100` de un corte por año y se toma la raíz correspondiente. Se usa el último mes cerrado y hasta cuatro días previos por aniversario. No se rellenan años ausentes. `Cortes…` identifica las fechas utilizadas. |
| Comisión | La comisión aplicada sobre el activo neto no es el máximo autorizado ni el costo total. Revisá también entrada, salida y tramos. No la restés automáticamente de la rentabilidad publicada. |
| Riesgo visual (1–7) | Indicador orientativo de volatilidad anualizada. El nivel 1 corresponde a menos de 0,5 % y los niveles 2 a 7 comienzan en 0,5 %, 2 %, 5 %, 10 %, 15 % y 25 %. Sin volatilidad comparable no se asigna nivel. No mide solvencia ni liquidez. |
| Calificación de la agencia | En la ficha podés desplegar la nota original, la calificadora y la fecha. No se convierte esa nota a la escala visual: mide riesgos distintos. |
| Volatilidad y caída máxima | Se calculan con el valor diario de participación disponible, sin ajustar por distribuciones. La volatilidad se anualiza con 252 sesiones. Se omiten ambas ante saltos de escala importantes. |
| Mediana comparable | Mediana de al menos tres fondos con igual objetivo, moneda, reembolso y corte diario. Cada fondo cuenta una vez, usando la mediana de sus series. |
| Liquidez y concentración | Para abiertos, revisá el plazo contractual de reembolso; para cerrados, las negociaciones. La concentración mide el peso de los cinco mayores emisores o inmuebles cuando los valores son comparables. |

Los rendimientos no se convierten entre monedas. Consultá el prospecto y los informes originales antes de invertir. El rendimiento pasado no garantiza resultados futuros.

## Publicar con GitHub Pages

1. Subí el proyecto a un repositorio de GitHub en la rama `main`. Incluí `docs/` completo, en particular `fondos.js`, `documentos/` y `.nojekyll`. Revisá que los archivos originales y las carpetas de cada SAFI no estén incluidos.
2. En **Settings → Pages → Build and deployment**, elegí **Deploy from a branch**.
3. Seleccioná **main** y **/docs**. Guardá con **Save**.
4. GitHub mostrará la URL publicada en esa pantalla. Para un repositorio de proyecto suele ser `https://<usuario>.github.io/<repositorio>/`.

Después de cada actualización, revisá el sitio localmente y subí a `main` el cambio de `docs/fondos.js` junto con cualquier cambio del sitio. GitHub Pages publica el contenido de `docs/`, **no ejecuta Python**.

## Fuentes

- [SUGEVAL · Registro de fondos nacionales](https://serviciosexternos.sugeval.fi.cr/RNVIWeb/Productos/FondosInversionesEN), [prospectos](https://serviciosexternos.sugeval.fi.cr/RNVIWeb/MenuPrincipal/ProspectosFondos) e [informes trimestrales](https://serviciosexternos.sugeval.fi.cr/RNVIWeb/InformacionFinanciera/InformeTrimesFondosInversion).
- [SUGEVAL · Informes diarios](https://serviciosexternos.sugeval.fi.cr/RNVIWeb/InformesEstadisticas/InformesDiarios), [boletín quincenal](https://serviciosexternos.sugeval.fi.cr/RNVIWeb/InformesEstadisticas/BoletinFondosInversion), [carteras](https://serviciosexternos.sugeval.fi.cr/RNVIWeb/InformesEstadisticas/CarteraCompletaQuincenal) e [información inmobiliaria](https://serviciosexternos.sugeval.fi.cr/RNVIWeb/InformacionFinanciera/InformacionInmobiliaria).
- [CAFI · Boletines históricos](https://www.fondoscostarica.com/estadisticas/fondos-financieros/).
