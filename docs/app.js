const porId = id => document.getElementById(id);
const plazos = {
  RendimientoTotal12mPct: "12 meses",
  AnualizadoEstimado3aPct: "3 años",
  AnualizadoEstimado5aPct: "5 años",
  AnualizadoEstimado10aPct: "10 años"
};
const filtrosSelect = ["Moneda", "SAFI", "Tipo", "Objetivo"];
const comision = "ComisionAdministracionActivoPct";
const volatilidad = "VolatilidadValorAnualizadaPct";
const caida = "CaidaMaxValorPct";
const presente = v => v != null && v !== "";
const formato = new Intl.NumberFormat("es-CR", {maximumFractionDigits: 2});
const formatoUnDec = new Intl.NumberFormat("es-CR", {maximumFractionDigits: 1});
const formatoEntero = new Intl.NumberFormat("es-CR", {maximumFractionDigits: 0});
const pct = v => presente(v) ? `${formato.format(v)} %` : "—";
const pp = v => presente(v) ? `${v > 0 ? "+" : ""}${formato.format(v)} pp` : "—";
const entero = v => presente(v) ? formatoEntero.format(Number(v)) : "—";
const fecha = v => v ? v.split("-").reverse().join("/") : "—";
const moneda = r => r.Moneda.startsWith("COLON") ? "CRC" : "USD";
const minimo = (valor, r) => !presente(valor) ? "—" :
  Number.isFinite(Number(valor)) ? `${moneda(r)} ${formato.format(valor)}` : valor;
const montoCompacto = (miles, iso) => {
  if (!presente(miles)) return "—";
  const m = Number(miles);
  if (!Number.isFinite(m)) return "—";
  if (m >= 1000) {
    const millones = m / 1000;
    const texto = iso === "CRC"
      ? (millones >= 1000 ? formatoEntero.format(Math.round(millones)) : formatoUnDec.format(millones))
      : formato.format(millones);
    return `${iso} ${texto} M`;
  }
  return `${iso} ${formatoEntero.format(Math.round(m))} mil`;
};
const montoExacto = (miles, iso) => {
  if (!presente(miles)) return "—";
  const m = Number(miles);
  return Number.isFinite(m) ? `${iso} ${formatoEntero.format(Math.round(m * 1000))}` : "—";
};
const milesFondo = r => presente(r.ActivoNetoFondoMilesMoneda)
  ? r.ActivoNetoFondoMilesMoneda
  : (moneda(r) === "CRC" ? r.ActivoNetoFondoMilesCRC : null);
const montoFondo = r => montoCompacto(milesFondo(r), moneda(r));
const normal = t => String(t || "").normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+(?=\d)/g, "").toLowerCase();
const titulo = t => t ? t.toLowerCase().replace(/^\p{L}/u, c => c.toUpperCase()) : "";
const SIGLAS = /\b(bn|bcr|bct|bac|ins|etf500|etf|usa|eua|usd|crc|sf|rd|esg|odm|safi|caf|am|cr|ii|iii|iv)\b/gi;
const nombre = r => titulo(r.Fondo.replace(/FONDO DE INVERSI[ÓO]N\s*/i, "").trim())
  .replace(SIGLAS, m => m.toUpperCase())
  .replace(/\bS&p\b/g, "S&P");
const nombreSAFI = safi => safi === "VISTA" ? "Vista (Acobo)" : safi;
const identidad = r => [nombreSAFI(r.SAFI), moneda(r), r.Serie, r.Codigo].filter(Boolean).join(" · ");
const claveSerie = r => r.Serie ? `${r.Codigo}|${r.Serie}` : r.Codigo;
const tamanoArchivo = kb => !presente(kb) ? "" : kb >= 1024 ? `${formato.format(kb / 1024)} MB` : `${kb} KB`;

const ETIQUETAS_RIESGO = {
  bajo: "Bajo (1–2)",
  moderado: "Moderado (3–4)",
  alto: "Alto (5–7)",
  1: "Nivel 1 · Muy bajo",
  2: "Nivel 2 · Bajo",
  3: "Nivel 3 · Moderado-bajo",
  4: "Nivel 4 · Moderado",
  5: "Nivel 5 · Moderado-alto",
  6: "Nivel 6 · Alto",
  7: "Nivel 7 · Muy alto",
  sin_dato: "Sin dato"
};

const CHIPS_INSTRUMENTOS = [
  {etiqueta: "Deuda pública CR", consulta: "deuda pública Costa Rica"},
  {etiqueta: "S&P 500", consulta: "SP500"},
  {etiqueta: "Empresas europeas", consulta: "empresas europeas"},
  {etiqueta: "Tesoro EE. UU.", consulta: "tesoro Estados Unidos"},
  {etiqueta: "Nasdaq", consulta: "Nasdaq"},
  {etiqueta: "NVIDIA", consulta: "NVIDIA"},
  {etiqueta: "Google", consulta: "Google"},
  {etiqueta: "ICE", consulta: "ICE"},
  {etiqueta: "Oro", consulta: "Oro"},
  {etiqueta: "Bitcoin", consulta: "Bitcoin"},
  {etiqueta: "Inmuebles", consulta: "Inmuebles"}
];

const STOPWORDS = new Set([
  "de", "del", "la", "el", "los", "las", "en", "un", "una", "unos", "unas",
  "y", "e", "o", "u", "por", "para", "con", "al", "a", "que",
  "inviertan", "invierte", "invertir", "invierten", "fondo", "fondos",
  "instrumento", "instrumentos", "titulos", "valores"
]);

const SINONIMOS = {
  sp500: ["sp500"],
  europa: ["europ", "zona euro"],
  europea: ["europ", "zona euro"],
  europeas: ["europ", "zona euro"],
  europeo: ["europ", "zona euro"],
  europeos: ["europ", "zona euro"],
  euro: ["europ", "zona euro"],
  eurozona: ["europ", "zona euro"],
  eeuu: ["eeuu", "estadounidens", "norteamerican", "usa"],
  usa: ["eeuu", "estadounidens", "norteamerican", "usa"],
  estadounidense: ["eeuu", "estadounidens", "norteamerican"],
  estadounidenses: ["eeuu", "estadounidens", "norteamerican"],
  norteamericana: ["eeuu", "norteamerican", "estadounidens"],
  norteamericanas: ["eeuu", "norteamerican", "estadounidens"],
  google: ["google", "alphabet", "googl"],
  alphabet: ["google", "alphabet", "googl"],
  meta: ["meta", "facebook"],
  facebook: ["meta", "facebook"],
  nvidia: ["nvidia", "nvidi", "nvda"],
  fifco: ["fifco", "florida ice"],
  recope: ["recope", "recop", "refinadora costarricense"],
  cnfl: ["cnfl", "cfluz", "fuerza y luz"],
  mucap: ["mucap", "mutual cartago"],
  bncr: ["bncr", "banco nacional"],
  bn: ["bncr", "banco nacional"],
  bcr: ["bcr", "banco de costa rica"],
  bac: ["bac", "bsj"],
  ins: ["ins", "instituto nacional de seguros"],
  oro: ["oro", "gold", "gld", "gldm"],
  gold: ["oro", "gold", "gld", "gldm"],
  bitcoin: ["bitcoin", "btc", "ibit", "fbtc"],
  btc: ["bitcoin", "btc", "ibit", "fbtc"],
  cripto: ["bitcoin", "btc", "ibit", "fbtc"],
  criptomonedas: ["bitcoin", "btc", "ibit", "fbtc"],
  inmueble: ["inmueble", "inmuebles", "inmobiliari", "bienes raices", "edificio", "centro comercial", "parque empresarial", "oficentro", "condominio", "torre", "mall"],
  inmuebles: ["inmueble", "inmuebles", "inmobiliari", "bienes raices", "edificio", "centro comercial", "parque empresarial", "oficentro", "condominio", "torre", "mall"],
  inmobiliario: ["inmueble", "inmuebles", "inmobiliari", "bienes raices"],
  inmobiliarios: ["inmueble", "inmuebles", "inmobiliari", "bienes raices"],
  propiedades: ["inmueble", "inmuebles", "inmobiliari", "bienes raices", "edificio", "centro comercial", "oficentro"],
  tecnologia: ["tecnolog", "software", "chips", "semiconduct"],
  tecnologica: ["tecnolog", "software", "chips", "semiconduct"],
  tecnologicas: ["tecnolog", "software", "chips", "semiconduct"],
  salud: ["salud", "biotecnolog", "hospital", "farmaceut"],
  biotecnologia: ["biotecnolog", "salud"],
  energia: ["energ", "petroleo", "gas natural", "electricidad"],
  energetica: ["energ", "petroleo", "gas natural", "electricidad"],
  publica: ["publica", "soberan", "gobierno", "hacienda", "tesoro", "banco central"],
  soberana: ["publica", "soberan", "gobierno", "hacienda", "tesoro", "banco central"],
  gobierno: ["gobierno", "hacienda", "banco central", "deuda publica"],
  tesoro: ["tesoro", "treasury", "ustes"],
  latinoamerica: ["america latina", "latinoameric"],
  latam: ["america latina", "latinoameric"],
  japon: ["japon", "ewj"],
  japonesa: ["japon", "ewj"],
  japonesas: ["japon", "ewj"],
  emergentes: ["emergent"],
  nasdaq: ["nasdaq", "qqq", "jepq"],
  hp: ["hewlett", "hpq"],
  cocacola: ["cocacola", "coke"],
  jpmorgan: ["jpmorgan", "jpm"],
  liberty: ["liberty", "lbtco"],
  reporto: ["reporto"],
  reportos: ["reporto"],
  deposito: ["deposito"],
  depositos: ["deposito"]
};

const ORDEN_DEFAULT = "ActivoNetoFondoMilesCRC";
let datos = [], visibles = [];
let plazo = Object.keys(plazos)[0], orden = ORDEN_DEFAULT, asc = false;
let vistaActual = "tarjetas";
let fondoActual = null;
let rangoSemestres = 10;
let scrollExplorador = 0;
let indiceCarteras = new Map();
let coincidenciasActuales = new Map();
let consultaInstrumentoActiva = "";
let teniaBusquedaInstrumento = false;

function elemento(tipo, texto, padre) {
  const nodo = document.createElement(tipo);
  nodo.textContent = texto;
  padre.append(nodo);
  return nodo;
}

function normInst(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\bs\.?\s*&\s*p\.?\s*500\b/g, " sp500 ")
    .replace(/\bsp\s*500\b/g, " sp500 ")
    .replace(/\bs\s+p\s+500\b/g, " sp500 ")
    .replace(/\bestados\s+unidos\b/g, " eeuu ")
    .replace(/\bee\.?\s*uu\.?\b/g, " eeuu ")
    .replace(/\bu\.?\s*s\.?\s*a\.?\b/g, " eeuu ")
    .replace(/\bc\.?\s*r\.?\b/g, " costa rica ")
    .replace(/\bcoca[-\s]+cola\b/g, " cocacola ")
    .replace(/\bj\.?\s*p\.?\s*morgan\b/g, " jpmorgan ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function prepararConsultaInstrumento(cruda) {
  const limpia = normInst(cruda);
  if (!limpia) return null;
  const brutos = limpia.split(" ").filter(Boolean);
  const tokens = brutos.filter(t => !STOPWORDS.has(t));
  const efectivos = tokens.length ? tokens : brutos;
  return {cruda: cruda.trim(), limpia, tokens: efectivos};
}

function alternativasDeToken(token, todosTokens) {
  if (token === "ice") {
    if (todosTokens.includes("florida")) return ["ice"];
    return ["simbolo:ice", "instituto costarricense de electricidad", "instituto costarricense electricidad"];
  }
  return SINONIMOS[token] || [token];
}

function coincideAlternativa(alt, textoNorm, palabras, simboloNorm) {
  if (alt.startsWith("simbolo:")) return simboloNorm === alt.slice(8);
  if (alt.includes(" ")) {
    const padded = ` ${textoNorm} `;
    return padded.includes(` ${alt} `) || padded.includes(` ${alt}`);
  }
  if (simboloNorm && simboloNorm === alt) return true;
  if (alt.length <= 4) {
    return palabras.some(w => w === alt || w === `${alt}s` || w === `${alt}es`);
  }
  return palabras.some(w => w.startsWith(alt));
}

function coincideItem(itemIndexado, consulta) {
  return consulta.tokens.every(token => {
    const alts = alternativasDeToken(token, consulta.tokens);
    return alts.some(alt => coincideAlternativa(alt, itemIndexado.texto, itemIndexado.palabras, itemIndexado.simbolo));
  });
}

function indexarCarteras() {
  indiceCarteras = new Map();
  for (const [codigo, cartera] of Object.entries(window.carterasCR || {})) {
    const notaNorm = normInst(cartera.nota || "");
    const notaPalabras = notaNorm ? notaNorm.split(" ") : [];
    const bloquesIdx = (cartera.bloques || []).map(b => ({
      moneda: b.moneda,
      titulo: b.titulo,
      partes: (b.partes || []).map(p => {
        const texto = normInst(`${p.nombre} ${p.simbolo || ""} ${p.clase || ""} ${p.descripcion || ""} ${p.detalle || ""}`);
        return {
          parte: p,
          texto,
          palabras: texto ? texto.split(" ") : [],
          simbolo: normInst(p.simbolo || "")
        };
      })
    }));
    indiceCarteras.set(codigo, {
      nota: cartera.nota || "",
      notaNorm,
      notaPalabras,
      bloques: bloquesIdx
    });
  }
}

function evaluarInstrumentoFondo(codigo, consulta) {
  const idx = indiceCarteras.get(codigo);
  if (!idx || !consulta) return null;
  const items = [];
  let mejorBloquePeso = 0;
  let mejorBloqueMoneda = "";
  const multiplesBloques = idx.bloques.length > 1;
  for (const b of idx.bloques) {
    let sumaBloque = 0;
    for (const pIdx of b.partes) {
      if (coincideItem(pIdx, consulta)) {
        items.push(pIdx.parte);
        sumaBloque += Number(pIdx.parte.peso) || 0;
      }
    }
    if (sumaBloque > mejorBloquePeso) {
      mejorBloquePeso = sumaBloque;
      mejorBloqueMoneda = b.moneda;
    }
  }
  if (items.length) {
    items.sort((a, b) => (b.peso || 0) - (a.peso || 0));
    const nombresUnicos = [...new Set(items.map(i => i.nombre))];
    return {
      peso: mejorBloquePeso,
      monedaBloque: multiplesBloques ? mejorBloqueMoneda : "",
      items,
      nombresUnicos,
      porNota: false
    };
  }
  if (idx.notaNorm && coincideItem({texto: idx.notaNorm, palabras: idx.notaPalabras, simbolo: ""}, consulta)) {
    return {
      peso: 0,
      monedaBloque: "",
      items: [],
      nombresUnicos: [],
      porNota: true,
      nota: idx.nota
    };
  }
  return null;
}

function nivelRiesgo(r) {
  const v = r[volatilidad];
  if (!presente(v) || !Number.isFinite(+v) || +v < 0) return null;
  return 1 + [0.5, 2, 5, 10, 15, 25].filter(limite => v >= limite).length;
}

function clasePillRiesgo(nivel) {
  if (!nivel) return "pill-riesgo-na";
  if (nivel <= 2) return "pill-riesgo-bajo";
  if (nivel <= 4) return "pill-riesgo-mod";
  return "pill-riesgo-alto";
}

function coincideRiesgo(r, filtro) {
  if (!filtro) return true;
  if (filtro === "sin_dato") return !r.nivel;
  if (filtro === "bajo") return r.nivel >= 1 && r.nivel <= 2;
  if (filtro === "moderado") return r.nivel >= 3 && r.nivel <= 4;
  if (filtro === "alto") return r.nivel >= 5 && r.nivel <= 7;
  return r.nivel === Number(filtro);
}

function escalaRiesgo(padre, r, compacto = false) {
  padre.replaceChildren();
  const nivel = r.nivel;
  if (!nivel) {
    elemento("small", compacto ? "Sin dato" : "Sin nivel de riesgo: no hay volatilidad comparable.", padre);
    return;
  }
  const texto = `Riesgo por volatilidad: ${nivel} de 7`;
  if (!compacto) elemento("strong", texto, padre);
  const escala = elemento("div", "", padre);
  escala.className = compacto ? "escala mini" : "escala";
  escala.setAttribute("role", "img");
  escala.setAttribute("aria-label", texto);
  escala.title = `${texto} · Volatilidad anualizada: ${pct(r[volatilidad])}`;
  for (let i = 1; i <= 7; i++) {
    const segmento = elemento("span", i, escala);
    if (i === nivel) segmento.className = "marcado";
  }
  if (!compacto) {
    const extremos = elemento("div", "", padre);
    extremos.className = "extremos";
    elemento("span", "Menor riesgo", extremos);
    elemento("span", "Mayor riesgo", extremos);
    elemento("small", `Volatilidad anualizada: ${pct(r[volatilidad])}. Escala orientativa; no mide solvencia ni liquidez.`, padre);
  }
}

function agruparPosiciones(partes) {
  if (partes.length <= 7) return partes;
  const clases = new Map();
  for (const parte of partes) {
    if (!clases.has(parte.clase)) clases.set(parte.clase, []);
    clases.get(parte.clase).push(parte);
  }
  const grupo = (nombreGrupo, posiciones) => ({
    nombre: nombreGrupo, posiciones, peso: posiciones.reduce((s, p) => s + p.peso, 0)
  });
  if (clases.size === 1) return [...partes.slice(0, 6), grupo("Otras posiciones", partes.slice(6))];
  return [...clases].map(([clase, posiciones]) => grupo(clase, posiciones)).sort((a, b) => b.peso - a.peso);
}

function mostrarCartera(padre, r, consultaInst = null) {
  padre.replaceChildren();
  const {bloques, efectivo, escenario, nota} = window.carterasCR[r.Codigo];
  const colores = ["#0a6c5d", "#364fc7", "#c45b1a", "#19779c", "#8e4e96", "#8c721f", "#536775", "#b23450"];
  const destacados = new Set();
  if (consultaInst) {
    const ev = evaluarInstrumentoFondo(r.Codigo, consultaInst);
    if (ev && ev.items.length) ev.items.forEach(p => destacados.add(p));
  }
  if (nota) elemento("p", nota, padre);
  if (!bloques.length) {
    elemento("p", "Sin desglose de inversiones en el último corte de cartera consultado.", padre);
  }
  const pesoIndice = escenario["S&P 500"];
  if (pesoIndice) {
    elemento("p", `El ${pct(pesoIndice)} de la cartera mostrada está en fondos que cotizan en bolsa (ETF) y siguen el S&P 500. Replican la misma canasta de grandes empresas de EE. UU.`, padre);
  }
  if (r.Tipo === "DESARROLLO DE PROYECTOS") {
    elemento("p", "Los valores financieros y la caja no representan el valor de las obras.", padre);
  }
  if (efectivo) elemento("p", `Efectivo informado por separado al ${fecha(efectivo.fecha)}: ${efectivo.moneda} ${formato.format(efectivo.valor)}.`, padre);
  if (bloques.length > 1) elemento("p", "Cada gráfico suma 100 % de su propio grupo de activos en una moneda. No sumés porcentajes entre gráficos.", padre);
  for (const bloque of bloques) {
    elemento("strong", `${bloque.titulo} · ${bloque.moneda} · ${fecha(bloque.fecha)}`, padre);
    const grupos = agruparPosiciones(bloque.partes);
    const panel = elemento("div", "", padre);
    panel.className = "cartera";
    const anillo = elemento("div", "", panel);
    anillo.className = "anillo";
    anillo.setAttribute("aria-hidden", "true");
    const centro = elemento("span", "", anillo);
    const lista = elemento("div", "", panel);
    let inicio = 0;
    const tramos = [];
    const peso = p => p > 0 && p < 0.01 ? "<0,01 %" : pct(p);
    function posicion(item, fila, marcar) {
      fila.className = marcar ? "posicion destacada" : "posicion";
      const tituloPos = item.simbolo && !item.nombre.toUpperCase().includes(item.simbolo.toUpperCase())
        ? `${item.nombre} (${item.simbolo})` : item.nombre;
      elemento("b", tituloPos, fila);
      elemento("b", peso(item.peso), fila);
      if (item.descripcion) elemento("span", item.descripcion, fila);
      if (item.detalle) elemento("small", item.detalle, fila);
    }
    grupos.forEach((item, i) => {
      const color = colores[i % colores.length];
      const fin = inicio + item.peso;
      tramos.push(`${color} ${inicio}% ${fin}%`);
      inicio = fin;
      const esGrupo = Boolean(item.posiciones);
      const grupo = elemento(esGrupo ? "details" : "div", "", lista);
      grupo.style.setProperty("--color", color);
      const contieneDestacado = esGrupo ? item.posiciones.some(p => destacados.has(p)) : destacados.has(item);
      if (esGrupo && contieneDestacado) grupo.open = true;
      const fila = elemento(esGrupo ? "summary" : "button", "", grupo);
      posicion(item, fila, !esGrupo && contieneDestacado);
      if (esGrupo) {
        const n = item.posiciones.length;
        const nCoinc = item.posiciones.filter(p => destacados.has(p)).length;
        elemento("span", nCoinc
          ? `${n} ${n === 1 ? "posición" : "posiciones"} · ${nCoinc} coincide${nCoinc === 1 ? "" : "n"}`
          : (n === 1 ? "1 posición" : `${n} posiciones`), fila);
        for (const parte of item.posiciones) {
          posicion(parte, elemento("div", "", grupo), destacados.has(parte));
        }
      } else {
        fila.type = "button";
      }
      const mostrar = () => {
        centro.textContent = peso(item.peso);
        centro.style.color = color;
        lista.querySelector(".seleccionada")?.classList.remove("seleccionada");
        fila.classList.add("seleccionada");
      };
      fila.onpointerenter = fila.onfocus = fila.onclick = mostrar;
      if (!i) mostrar();
    });
    anillo.style.background = `conic-gradient(${tramos.join(",")})`;
  }
  if (bloques.length) {
    elemento("small", "Pesos estimados sobre los activos mostrados, no sobre el patrimonio neto. Se agrupan compras del mismo instrumento. Fuente: SUGEVAL.", padre);
  }
}

/* ==================== SPARKLINE (CARDS) ==================== */
function crearSparkline(r) {
  const serie = (window.semestresCR && window.semestresCR[claveSerie(r)]) || [];
  if (serie.length < 2) return null;
  const pts = serie.slice(-8);
  const valores = pts.map(p => p[2]);
  const min = Math.min(...valores, 0);
  const max = Math.max(...valores, 0);
  const span = max - min || 1;
  const w = 104, h = 36, pad = 4;
  const X = i => pad + (w - pad * 2) * i / (pts.length - 1);
  const Y = v => h - pad - (h - pad * 2) * (v - min) / span;
  const ultimo = valores.at(-1);
  const color = ultimo < 0 ? "#c03546" : "#0a6c5d";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.setAttribute("class", "sparkline");
  svg.setAttribute("aria-hidden", "true");
  const añadir = (tag, attrs) => {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    svg.append(n);
  };
  if (min < 0 && max > 0) {
    añadir("line", {x1: pad, x2: w - pad, y1: Y(0), y2: Y(0), stroke: "#cbd7dc", "stroke-dasharray": "2 2", "stroke-width": 1});
  }
  const coords = pts.map((p, i) => `${X(i).toFixed(1)},${Y(p[2]).toFixed(1)}`);
  const areaCoords = `${X(0).toFixed(1)},${(h - pad).toFixed(1)} ${coords.join(" ")} ${X(pts.length - 1).toFixed(1)},${(h - pad).toFixed(1)}`;
  añadir("polygon", {points: areaCoords, fill: color, opacity: "0.1"});
  añadir("polyline", {points: coords.join(" "), fill: "none", stroke: color, "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round"});
  añadir("circle", {cx: X(pts.length - 1).toFixed(1), cy: Y(ultimo).toFixed(1), r: "2.8", fill: color, stroke: "#fff", "stroke-width": "1.2"});
  return svg;
}

/* ==================== SEMESTER LINE CHART ==================== */
function dibujarSemestres(r) {
  const todos = (window.semestresCR && window.semestresCR[claveSerie(r)]) || [];
  const rangoWrap = porId("rangoSemestres");
  const stats = porId("statsSemestres");
  const cont = porId("contenedorSemestres");
  const svg = porId("graficoSemestres");
  const tip = porId("tooltipSemestre");
  const vacio = porId("vacioSemestres");
  const tablaWrap = porId("tablaSemestresWrap");
  const tablaBody = porId("tablaSemestresBody");

  rangoWrap.replaceChildren();
  stats.replaceChildren();
  svg.replaceChildren();
  tablaBody.replaceChildren();
  tip.hidden = true;

  if (!todos.length) {
    cont.hidden = true;
    stats.hidden = true;
    tablaWrap.hidden = true;
    vacio.hidden = false;
    vacio.textContent = r.InicioValor
      ? `Este fondo inició historial el ${fecha(r.InicioValor)} y aún no completa 12 meses de trayectoria para publicar rendimientos semestrales comparables.`
      : "No hay serie histórica diaria publicada en SUGEVAL para calcular rendimientos por semestre de este fondo.";
    return;
  }

  vacio.hidden = true;
  cont.hidden = false;
  stats.hidden = false;
  tablaWrap.hidden = false;

  const opcionesRango = [];
  if (todos.length > 6) opcionesRango.push([6, "Últimos 6 sem."]);
  if (todos.length > 10) opcionesRango.push([10, "Últimos 10 sem."]);
  if (opcionesRango.length) opcionesRango.push([0, `Todo (${todos.length})`]);

  const valido = opcionesRango.some(([n]) => n === rangoSemestres);
  if (!valido) rangoSemestres = todos.length > 10 ? 10 : 0;

  for (const [n, label] of opcionesRango) {
    const btn = elemento("button", label, rangoWrap);
    btn.type = "button";
    btn.setAttribute("aria-pressed", n === rangoSemestres);
    btn.onclick = () => {
      rangoSemestres = n;
      dibujarSemestres(r);
    };
  }

  const pts = rangoSemestres > 0 ? todos.slice(-rangoSemestres) : todos;
  const valores = pts.map(p => p[2]);
  const ultimo = pts.at(-1);
  const primero = pts[0];
  const promedio = valores.reduce((s, v) => s + v, 0) / valores.length;
  const maxPt = pts.reduce((a, b) => b[2] > a[2] ? b : a);
  const minPt = pts.reduce((a, b) => b[2] < a[2] ? b : a);
  const deltaTotal = pts.length > 1 ? ultimo[2] - primero[2] : null;

  const bloquesStats = [
    ["Último corte", `${ultimo[0]} · ${pct(ultimo[2])}`, ultimo[2] < 0],
    ["Promedio", pct(promedio), promedio < 0],
    ["Máximo", `${pct(maxPt[2])} (${maxPt[0]})`, maxPt[2] < 0],
    ["Mínimo", `${pct(minPt[2])} (${minPt[0]})`, minPt[2] < 0]
  ];
  if (deltaTotal != null) bloquesStats.push(["Cambio en el período", pp(deltaTotal), deltaTotal < 0]);

  for (const [etq, val, esNeg] of bloquesStats) {
    const d = elemento("div", "", stats);
    elemento("span", etq, d);
    const st = elemento("strong", val, d);
    if (esNeg) st.className = "negativo";
  }

  // Populate expandable data table (newest first)
  for (let i = pts.length - 1; i >= 0; i--) {
    const [sem, f, val] = pts[i];
    const prev = i > 0 ? pts[i - 1][2] : null;
    const diff = prev != null ? val - prev : null;
    const tr = elemento("tr", "", tablaBody);
    elemento("td", sem, tr);
    elemento("td", fecha(f), tr);
    const tdVal = elemento("td", pct(val), tr);
    if (val < 0) tdVal.className = "negativo";
    const tdDiff = elemento("td", diff == null ? "—" : pp(diff), tr);
    if (diff != null && diff < 0) tdDiff.className = "negativo";
    else if (diff != null && diff > 0) tdDiff.className = "positivo";
  }

  const ancho = Math.max(svg.clientWidth || 640, 280);
  const alto = svg.clientHeight || 300;
  const padL = 56, padR = 22, padT = 20, padB = 42;
  const minRaw = Math.min(...valores);
  const maxRaw = Math.max(...valores);
  const margen = Math.max((maxRaw - minRaw) * 0.14, 0.8);
  let minY = Math.floor((minRaw - margen) * 2) / 2;
  let maxY = Math.ceil((maxRaw + margen) * 2) / 2;
  if (minRaw >= 0 && minY < 0) minY = 0;
  if (maxRaw <= 0 && maxY > 0) maxY = 0;
  if (maxY === minY) { minY -= 1; maxY += 1; }

  const X = i => pts.length === 1 ? (padL + (ancho - padL - padR) / 2) : (padL + (ancho - padL - padR) * i / (pts.length - 1));
  const Y = v => padT + (alto - padT - padB) * (maxY - v) / (maxY - minY);

  const ns = "http://www.w3.org/2000/svg";
  const dibujar = (tag, attrs = {}, texto = "") => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (texto) n.textContent = texto;
    svg.append(n);
    return n;
  };

  // Gradient fill under line
  const defs = dibujar("defs");
  const grad = document.createElementNS(ns, "linearGradient");
  grad.setAttribute("id", "semGrad");
  grad.setAttribute("x1", "0");
  grad.setAttribute("y1", "0");
  grad.setAttribute("x2", "0");
  grad.setAttribute("y2", "1");
  const s1 = document.createElementNS(ns, "stop");
  s1.setAttribute("offset", "0%");
  s1.setAttribute("stop-color", ultimo[2] < 0 ? "#c03546" : "#0a6c5d");
  s1.setAttribute("stop-opacity", "0.22");
  const s2 = document.createElementNS(ns, "stop");
  s2.setAttribute("offset", "100%");
  s2.setAttribute("stop-color", ultimo[2] < 0 ? "#c03546" : "#0a6c5d");
  s2.setAttribute("stop-opacity", "0.01");
  grad.append(s1, s2);
  defs.append(grad);

  // Full-area hit target so pointermove always fires over empty SVG background
  dibujar("rect", {x: 0, y: 0, width: ancho, height: alto, fill: "transparent"});

  // Horizontal grid + Y labels
  const pasosY = 4;
  for (let i = 0; i <= pasosY; i++) {
    const v = minY + (maxY - minY) * i / pasosY;
    const y = Y(v);
    dibujar("line", {x1: padL, x2: ancho - padR, y1: y, y2: y, class: "sem-grid"});
    dibujar("text", {x: padL - 10, y: y + 4, "text-anchor": "end"}, pct(v));
  }

  // Zero reference line
  if (minY < 0 && maxY > 0) {
    dibujar("line", {x1: padL, x2: ancho - padR, y1: Y(0), y2: Y(0), class: "sem-cero"});
  }

  // Area + Line
  const baseY = minY < 0 && maxY > 0 ? Y(0) : Y(minY);
  if (pts.length > 1) {
    const coords = pts.map((p, i) => `${X(i)},${Y(p[2])}`).join(" ");
    dibujar("polygon", {
      points: `${X(0)},${baseY} ${coords} ${X(pts.length - 1)},${baseY}`,
      fill: "url(#semGrad)"
    });
    dibujar("polyline", {points: coords, class: "sem-linea"});
  }

  // X-axis labels (pixel-spaced to guarantee zero overlap)
  let ultimoLabelX = -Infinity;
  const xFinal = X(pts.length - 1);
  pts.forEach((p, i) => {
    const x = X(i);
    const esUltimo = i === pts.length - 1;
    const mostrar = i === 0 || esUltimo || ((x - ultimoLabelX) >= 66 && (xFinal - x) >= 68);
    if (mostrar) {
      dibujar("text", {x, y: alto - 12, "text-anchor": i === 0 ? "start" : esUltimo ? "end" : "middle"}, p[0]);
      ultimoLabelX = x;
    }
  });

  // Crosshair vertical guide
  const guia = dibujar("line", {x1: 0, x2: 0, y1: padT, y2: alto - padB, class: "sem-guia", visibility: "hidden"});

  // Points
  const circulos = pts.map((p, i) => {
    const c = dibujar("circle", {
      cx: X(i),
      cy: Y(p[2]),
      r: pts.length > 14 ? 4 : 5,
      class: p[2] < 0 ? "sem-punto neg" : "sem-punto",
      tabindex: "0",
      "aria-label": `${p[0]} (${fecha(p[1])}): ${pct(p[2])}`
    });
    return c;
  });

  let idxActivo = -1;
  function activarPunto(i) {
    if (i < 0 || i >= pts.length) return;
    if (idxActivo >= 0 && circulos[idxActivo]) {
      circulos[idxActivo].classList.remove("activo");
      circulos[idxActivo].setAttribute("r", pts.length > 14 ? 4 : 5);
    }
    idxActivo = i;
    const c = circulos[i];
    c.classList.add("activo");
    c.setAttribute("r", 7);
    const [sem, f, val] = pts[i];
    const diff = i > 0 ? val - pts[i - 1][2] : null;
    const cx = X(i);
    guia.setAttribute("x1", cx);
    guia.setAttribute("x2", cx);
    guia.setAttribute("visibility", "visible");
    tip.textContent = `${sem} · Corte ${fecha(f)}\nRendimiento 12m: ${pct(val)}${diff != null ? `\nVs semestre anterior: ${pp(diff)}` : ""}`;
    tip.hidden = false;
    const derecha = cx < ancho / 2;
    tip.style.left = derecha ? `${Math.min(cx + 14, ancho - 220)}px` : "auto";
    tip.style.right = derecha ? "auto" : `${Math.max(ancho - cx + 14, 8)}px`;
  }

  function ocultarPunto() {
    if (idxActivo >= 0 && circulos[idxActivo]) {
      circulos[idxActivo].classList.remove("activo");
      circulos[idxActivo].setAttribute("r", pts.length > 14 ? 4 : 5);
    }
    idxActivo = -1;
    guia.setAttribute("visibility", "hidden");
    tip.hidden = true;
  }

  circulos.forEach((c, i) => {
    c.onfocus = () => activarPunto(i);
    c.onblur = ocultarPunto;
    c.onclick = () => activarPunto(i);
  });

  svg.onpointermove = e => {
    const rect = svg.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    let mejor = 0, mejorDist = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const dist = Math.abs(X(i) - relX);
      if (dist < mejorDist) { mejorDist = dist; mejor = i; }
    }
    activarPunto(mejor);
  };
  svg.onpointerleave = ocultarPunto;
}

/* ==================== DOWNLOADABLE DOCUMENTS ==================== */
function renderDocumentos(r) {
  const cont = porId("documentosFondo");
  cont.replaceChildren();
  const docs = (window.documentosCR && window.documentosCR[r.Codigo]) || {};

  // 1. Último informe trimestral
  if (docs.informe) {
    const inf = docs.informe;
    const enlace = document.createElement("a");
    enlace.className = "doc-card";
    enlace.href = `./${inf.ruta}`;
    enlace.download = inf.nombreDescarga;
    const ico = elemento("div", inf.formato || "PDF", enlace);
    ico.className = `doc-ico ${inf.formato === "DOCX" ? "doc-ico-docx" : "doc-ico-pdf"}`;
    const info = elemento("div", "", enlace);
    info.className = "doc-info";
    elemento("strong", "Último informe trimestral", info);
    elemento("span", `${inf.trimestre} · Publicado ${fecha(inf.publicacion)} · ${tamanoArchivo(inf.kb)}`, info);
    const accion = elemento("span", "Descargar ↓", enlace);
    accion.className = "doc-accion";
    cont.append(enlace);
  } else {
    const caja = elemento("div", "", cont);
    caja.className = "doc-card doc-vacio";
    const ico = elemento("div", "N/D", caja);
    ico.className = "doc-ico doc-ico-na";
    const info = elemento("div", "", caja);
    info.className = "doc-info";
    elemento("strong", "Último informe trimestral", info);
    elemento("span", "Este fondo aún no cuenta con informe trimestral publicado en SUGEVAL.", info);
  }

  // 2. Prospecto del fondo
  if (docs.prospecto) {
    const prosp = docs.prospecto;
    const enlace = document.createElement("a");
    enlace.className = "doc-card";
    enlace.href = `./${prosp.ruta}`;
    enlace.download = prosp.nombreDescarga;
    const ico = elemento("div", prosp.formato || "DOCX", enlace);
    ico.className = `doc-ico ${prosp.formato === "PDF" ? "doc-ico-pdf" : "doc-ico-docx"}`;
    const info = elemento("div", "", enlace);
    info.className = "doc-info";
    elemento("strong", "Prospecto oficial del fondo", info);
    elemento("span", `Documento principal · ${prosp.formato} · ${tamanoArchivo(prosp.kb)}`, info);
    if (prosp.nota) {
      elemento("small", prosp.nota, info);
    } else if (prosp.tieneAnexos) {
      elemento("small", "Documento principal; el expediente en SUGEVAL incluye anexos complementarios.", info);
    }
    const accion = elemento("span", "Descargar ↓", enlace);
    accion.className = "doc-accion";
    cont.append(enlace);
  } else {
    const caja = elemento("div", "", cont);
    caja.className = "doc-card doc-vacio";
    const ico = elemento("div", "N/D", caja);
    ico.className = "doc-ico doc-ico-na";
    const info = elemento("div", "", caja);
    info.className = "doc-info";
    elemento("strong", "Prospecto oficial del fondo", info);
    elemento("span", "Prospecto no disponible en el repositorio local.", info);
  }
}

/* ==================== FUND DETAIL PAGE ==================== */
function abrir(r, actualizarHash = true) {
  if (!porId("comparador").hidden) scrollExplorador = window.scrollY;
  fondoActual = r;
  porId("comparador").hidden = true;
  porId("simulador").hidden = true;
  porId("paginaFondo").hidden = false;
  porId("verComparador").setAttribute("aria-pressed", "true");
  porId("verSimulador").setAttribute("aria-pressed", "false");

  if (actualizarHash) {
    const destino = `#fondo=${encodeURIComponent(claveSerie(r))}`;
    if (location.hash !== destino) history.pushState(null, "", destino);
  }

  porId("breadcrumbFondo").textContent = [nombreSAFI(r.SAFI), titulo(r.Tipo), titulo(r.Objetivo)].filter(Boolean).join(" · ");

  // Badges
  const badges = porId("badgesFondo");
  badges.replaceChildren();
  const bMon = elemento("span", moneda(r), badges);
  bMon.className = `pill ${moneda(r) === "USD" ? "pill-usd" : "pill-crc"}`;
  const bRiesgo = elemento("span", r.nivel ? `Riesgo ${r.nivel}/7` : "Riesgo s/d", badges);
  bRiesgo.className = `pill ${clasePillRiesgo(r.nivel)}`;
  if (r.Tipo) {
    const bTipo = elemento("span", titulo(r.Tipo), badges);
    bTipo.className = "pill pill-neutro";
  }
  if (r.Reembolso) {
    const bReem = elemento("span", titulo(r.Reembolso), badges);
    bReem.className = "pill pill-neutro";
  }

  porId("nombre").textContent = r.Fondo;
  porId("identidad").textContent = identidad(r);

  // Series switcher if fund has multiple series
  const hermanas = datos.filter(x => x.Codigo === r.Codigo);
  const selSeries = porId("selectorSeries");
  selSeries.replaceChildren();
  if (hermanas.length > 1) {
    selSeries.hidden = false;
    elemento("span", "Series disponibles:", selSeries);
    for (const s of hermanas) {
      const btn = elemento("button", s.Serie || "Única", selSeries);
      btn.type = "button";
      btn.className = "btn-serie";
      btn.setAttribute("aria-pressed", s === r);
      btn.onclick = () => abrir(s);
    }
  } else {
    selSeries.hidden = true;
  }

  porId("proyectar").onclick = () => {
    mostrarSimulador(true);
    seleccionarFondo(r);
    porId("inicial").focus();
  };

  // Downloadable documents
  renderDocumentos(r);

  // KPIs
  const kpis = porId("kpisFondo");
  kpis.replaceChildren();
  const agregarKpi = (etq, val, sub, clase = "") => {
    const card = elemento("div", "", kpis);
    card.className = "kpi-card";
    elemento("span", etq, card);
    const st = elemento("strong", val, card);
    if (clase) st.className = clase;
    if (sub) elemento("small", sub, card);
  };
  const r12 = r.RendimientoTotal12mPct;
  agregarKpi(
    "Rendimiento 12 meses",
    pct(r12),
    r.CorteDiario ? `Al ${fecha(r.CorteDiario)}` : "Sin corte diario",
    presente(r12) ? (r12 < 0 ? "negativo" : "positivo") : ""
  );
  const r3 = r.AnualizadoEstimado3aPct;
  agregarKpi(
    "Anualizado 3 años",
    pct(r3),
    presente(r.AnualizadoEstimado5aPct) ? `5 años: ${pct(r.AnualizadoEstimado5aPct)}` : "Estimado compuesto",
    presente(r3) ? (r3 < 0 ? "negativo" : "positivo") : ""
  );
  agregarKpi(
    "Nivel de riesgo",
    r.nivel ? `${r.nivel} de 7` : "Sin dato",
    presente(r[volatilidad]) ? `Volatilidad: ${pct(r[volatilidad])}` : "Sin volatilidad comparable"
  );
  const mf = milesFondo(r);
  const esSeriado = hermanas.length > 1;
  let subMonto = "Sin corte de activo neto";
  if (presente(mf)) {
    if (esSeriado && presente(r.ActivoNetoSerieMilesMoneda)) {
      subMonto = `${r.Serie}: ${montoCompacto(r.ActivoNetoSerieMilesMoneda, moneda(r))} · Al ${fecha(r.CorteDiario || r.CorteActivo)}`;
    } else if (moneda(r) === "USD" && presente(r.ActivoNetoFondoMilesCRC)) {
      subMonto = `Activo neto · Equiv. ${montoCompacto(r.ActivoNetoFondoMilesCRC, "CRC")}`;
    } else {
      subMonto = `Activo neto · Al ${fecha(r.CorteDiario || r.CorteActivo)}`;
    }
  }
  agregarKpi(
    "Monto total del fondo",
    montoFondo(r),
    subMonto
  );
  agregarKpi(
    "Inversionistas",
    entero(r.Cuentas),
    presente(r.Cuentas)
      ? `${esSeriado ? "Cuentas del fondo" : "Cuentas abiertas"} · Al ${fecha(r.CorteActivo || r.CorteDiario)}`
      : "Sin dato de cuentas abiertas"
  );
  const partesComSub = [];
  if (presente(r.ComisionEntradaPct) && Number(r.ComisionEntradaPct) > 0) {
    partesComSub.push(`Entrada: ${pct(r.ComisionEntradaPct)}`);
  }
  if (r.Reembolso === "CERRADO" && Number(r.InversionMinima) === 0) {
    partesComSub.push("Mercado secundario");
  } else if (presente(r.InversionMinima)) {
    partesComSub.push(`Mín.: ${minimo(r.InversionMinima, r)}`);
  }
  agregarKpi(
    "Comisión administración",
    pct(r[comision]),
    partesComSub.length ? partesComSub.join(" · ") : "% anual sobre activo"
  );

  // Semester line chart
  dibujarSemestres(r);

  // Portfolio + instrument match highlight
  const consultaInst = prepararConsultaInstrumento(consultaInstrumentoActiva);
  const alertaCoinc = porId("coincidenciaCartera");
  if (consultaInst) {
    const ev = evaluarInstrumentoFondo(r.Codigo, consultaInst);
    if (ev) {
      alertaCoinc.hidden = false;
      alertaCoinc.textContent = ev.porNota
        ? `Coincide con tu búsqueda «${consultaInst.cruda}» según el objetivo o informe del fondo.`
        : `Coincide con tu búsqueda «${consultaInst.cruda}»: ${pct(ev.peso)}${ev.monedaBloque ? ` (cartera ${ev.monedaBloque})` : ""} en ${ev.items.length} ${ev.items.length === 1 ? "posición destacada" : "posiciones destacadas"} (${ev.nombresUnicos.slice(0, 4).join(", ")}${ev.nombresUnicos.length > 4 ? "…" : ""}).`;
    } else {
      alertaCoinc.hidden = true;
    }
  } else {
    alertaCoinc.hidden = true;
  }
  mostrarCartera(porId("carteraFicha"), r, consultaInst);

  // Risk & Rating
  escalaRiesgo(porId("riesgoFicha"), r);
  porId("notaOficial").open = Boolean(r.Calificacion);
  porId("notaOficial").querySelector("p").textContent = r.Calificacion
    ? [r.Calificacion, r.Calificadora, r.FechaCalificacion].filter(Boolean).join(" · ")
    : r.NotaRiesgo || "Sin calificación publicada.";

  // Term bars
  const barras = porId("barras");
  barras.replaceChildren();
  const valores = Object.keys(plazos).map(k => Number(r[k]) || 0);
  const min = Math.min(0, ...valores);
  const rango = Math.max(0, ...valores) - min || 1;
  for (const [clave, etiqueta] of Object.entries(plazos)) {
    const v = r[clave];
    const fila = elemento("div", "", barras);
    fila.className = v < 0 ? "barra negativo" : "barra";
    elemento("span", etiqueta, fila);
    const pista = elemento("div", "", fila);
    pista.className = "pista";
    if (presente(v)) {
      const barra = elemento("i", "", pista);
      barra.style.left = `${100 * (Math.min(0, v) - min) / rango}%`;
      barra.style.width = `${100 * Math.abs(v) / rango}%`;
    }
    elemento("b", pct(v), fila);
  }
  const notaPlazos = [];
  if (presente(r.Rendimiento30dPct)) notaPlazos.push(`Últimos 30 días: ${pct(r.Rendimiento30dPct)}`);
  if (presente(r.RendimientoLiquido12mPct)) notaPlazos.push(`Rendimiento líquido 12m: ${pct(r.RendimientoLiquido12mPct)}`);
  if (presente(r.MedianaGrupo12mPct)) notaPlazos.push(`Mediana de fondos comparables (12m): ${pct(r.MedianaGrupo12mPct)}`);
  porId("notaPlazos").textContent = notaPlazos.join(" · ");

  // Technical datasheet
  const detalle = porId("detalle");
  detalle.replaceChildren();
  function par(etiqueta, valor) {
    elemento("dt", etiqueta, detalle);
    elemento("dd", presente(valor) ? valor : "—", detalle);
  }
  par("SAFI", nombreSAFI(r.SAFI));
  par("Tipo de fondo", titulo(r.Tipo));
  par("Objetivo", titulo(r.Objetivo));
  par("Modalidad de reembolso", titulo(r.Reembolso || ""));
  par("Corte diario", fecha(r.CorteDiario));
  if (presente(mf)) {
    const fechaMonto = r.CorteDiario || r.CorteActivo;
    const equiv = moneda(r) === "USD" && presente(r.ActivoNetoFondoMilesCRC)
      ? ` (equiv. ${montoCompacto(r.ActivoNetoFondoMilesCRC, "CRC")})` : "";
    par(`Monto total del fondo (activo neto) · ${fecha(fechaMonto)}`, `${montoExacto(mf, moneda(r))}${equiv}`);
  }
  if (esSeriado && presente(r.ActivoNetoSerieMilesMoneda)) {
    par(`Activo neto de ${r.Serie} · ${fecha(r.CorteDiario)}`, montoExacto(r.ActivoNetoSerieMilesMoneda, moneda(r)));
  }
  if (presente(r.Cuentas)) {
    par(
      `Inversionistas (cuentas abiertas) · ${fecha(r.CorteActivo || r.CorteDiario)}`,
      `${entero(r.Cuentas)}${esSeriado ? " (total del fondo)" : ""}`
    );
  }
  if (r.ISIN) par("Código ISIN", r.ISIN);
  par("Mediana comparable 12m", pct(r.MedianaGrupo12mPct));
  par("Inversión mínima", minimo(r.InversionMinima, r));
  if (presente(r.AporteAdicionalMinimo)) par("Aporte adicional mínimo", minimo(r.AporteAdicionalMinimo, r));
  par("Comisión de administración", pct(r[comision]));
  par("Comisión de entrada", pct(r.ComisionEntradaPct));
  par("Caída máxima histórica", pct(r[caida]));
  if (r.InicioValor) par("Historial de participación", `${fecha(r.InicioValor)} – ${fecha(r.FinValor)}`);
  if (presente(r.EndeudamientoPct)) par(`Deuda · ${fecha(r.CorteActivo)}`, pct(r.EndeudamientoPct));
  if (presente(r.DuracionAnios)) par(`Duración · ${fecha(r.CorteRiesgo)}`, `${formato.format(r.DuracionAnios)} años`);
  if (presente(r.OcupacionPorAreaPct)) par(`Ocupación · ${fecha(r.CorteInmuebles)}`, pct(r.OcupacionPorAreaPct));
  if (presente(r.Top5EmisoresCarteraFinancieraPct)) par(`Cinco mayores emisores · ${fecha(r.CorteCartera)}`, pct(r.Top5EmisoresCarteraFinancieraPct));
  if (presente(r.OperacionesUltimos12Meses)) par(`Operaciones en 12 meses · ${fecha(r.CorteNegociaciones)}`, r.OperacionesUltimos12Meses);
  const plazoReem = porId("plazoReembolso");
  if (r.PlazoReembolsoProspecto) {
    plazoReem.hidden = false;
    plazoReem.open = false;
    plazoReem.querySelector("p").textContent = r.PlazoReembolsoProspecto;
  } else {
    plazoReem.hidden = true;
  }
  porId("notas").textContent = [r.NotaRendimiento?.split(";")[0], r.NotaValor].filter(Boolean).join(". ");

  window.scrollTo({top: 0, behavior: "instant"});
}

/* ==================== SCATTER MAP ==================== */
function grafico() {
  if (vistaActual !== "mapa" || porId("comparador").hidden) return;
  const svg = porId("mapa"), tip = porId("tooltip"), eje = porId("eje");
  svg.replaceChildren();
  tip.hidden = true;
  const ancho = svg.clientWidth, alto = svg.clientHeight;
  if (!ancho || !alto) return;
  const puntos = visibles.filter(r => presente(r[plazo]) && presente(r[eje.value]));
  const etiqueta = eje.selectedOptions[0].textContent;
  porId("ayuda").textContent = `Más arriba: mayor rendimiento ${plazo === "RendimientoTotal12mPct" ? "a 12 meses" : "anual estimado a " + plazos[plazo]}. Más a la derecha: mayor ${etiqueta.toLowerCase()}. Seleccioná un punto para abrir la página del fondo.`;
  porId("cobertura").textContent = `${puntos.length} de ${visibles.length} filas con ambos datos. Los puntos pueden superponerse. Las vistas de tarjetas y tabla incluyen también las filas sin ambos datos.`;
  function dibujar(tipo, attrs, texto = "") {
    const nodo = document.createElementNS("http://www.w3.org/2000/svg", tipo);
    for (const [k, v] of Object.entries(attrs)) nodo.setAttribute(k, v);
    nodo.textContent = texto;
    svg.append(nodo);
    return nodo;
  }
  if (!puntos.length) {
    dibujar("text", {x: "50%", y: "50%", "text-anchor": "middle"}, "Sin datos suficientes para esta combinación");
    return;
  }
  const maxX = Math.ceil(Math.max(...puntos.map(r => Math.abs(r[eje.value])))) || 1;
  const minY = Math.floor(Math.min(0, ...puntos.map(r => +r[plazo])));
  const maxY = Math.ceil(Math.max(0, ...puntos.map(r => +r[plazo]))) || (minY ? 0 : 1);
  const X = v => 58 + (ancho - 85) * v / maxX;
  const Y = v => 23 + (alto - 75) * (maxY - v) / (maxY - minY);
  for (let i = 0; i <= 4; i++) {
    const vx = maxX * i / 4, vy = minY + (maxY - minY) * i / 4;
    dibujar("line", {x1: X(vx), x2: X(vx), y1: Y(maxY), y2: Y(minY)});
    dibujar("line", {x1: X(0), x2: X(maxX), y1: Y(vy), y2: Y(vy)});
    dibujar("text", {x: X(vx), y: alto - 30, "text-anchor": "middle"}, pct(vx));
    dibujar("text", {x: 49, y: Y(vy) + 4, "text-anchor": "end"}, pct(vy));
  }
  dibujar("line", {x1: X(0), x2: X(maxX), y1: Y(0), y2: Y(0), class: "cero"});
  dibujar("text", {x: "50%", y: alto - 4, "text-anchor": "middle"}, etiqueta + " →");
  for (const r of puntos) {
    const x = X(Math.abs(r[eje.value])), y = Y(r[plazo]), usd = moneda(r) === "USD";
    const punto = dibujar(usd ? "rect" : "circle", usd ?
      {x: x - 5, y: y - 5, width: 10, height: 10, transform: `rotate(45 ${x} ${y})`, class: "punto usd"} :
      {cx: x, cy: y, r: 6, class: "punto"});
    punto.setAttribute("aria-label", `${nombre(r)} ${identidad(r)}: ${pct(r[plazo])}`);
    punto.onpointerenter = () => {
      const lineas = [
        `${nombre(r)} · ${identidad(r)}`,
        `${plazos[plazo]}: ${pct(r[plazo])}`,
        `${etiqueta}: ${pct(Math.abs(r[eje.value]))}`
      ];
      if (presente(milesFondo(r))) lineas.push(`Monto total: ${montoFondo(r)}`);
      if (presente(r.Cuentas)) lineas.push(`Inversionistas: ${entero(r.Cuentas)} cuentas`);
      tip.textContent = lineas.join("\n");
      tip.style.left = x > ancho / 2 ? "8px" : "auto";
      tip.style.right = x > ancho / 2 ? "auto" : "8px";
      tip.hidden = false;
    };
    punto.onpointerleave = () => tip.hidden = true;
    punto.onclick = () => { tip.hidden = true; abrir(r); };
  }
}

/* ==================== SORT SELECTOR & ACTIVE FILTER CHIPS ==================== */
function actualizarOpcionesOrden(tieneInstrumento) {
  const sel = porId("ordenSelect");
  const opciones = [
    ["ActivoNetoFondoMilesCRC:desc", "Mayor monto total"],
    [plazo + ":desc", `Mayor rendimiento (${plazos[plazo]})`],
    [plazo + ":asc", `Menor rendimiento (${plazos[plazo]})`],
    ["Cuentas:desc", "Más inversionistas"],
    ["nivel:asc", "Menor riesgo (1 → 7)"],
    ["nivel:desc", "Mayor riesgo (7 → 1)"],
    [comision + ":asc", "Menor comisión"],
    ["Fondo:asc", "Nombre (A → Z)"]
  ];
  if (tieneInstrumento) {
    opciones.unshift(["coincidencia:desc", "Mayor exposición al instrumento"]);
  }
  sel.replaceChildren();
  for (const [val, txt] of opciones) sel.add(new Option(txt, val));
  const actual = `${orden}:${asc ? "asc" : "desc"}`;
  if ([...sel.options].some(o => o.value === actual)) {
    sel.value = actual;
  } else if (orden === "coincidencia" && !tieneInstrumento) {
    orden = ORDEN_DEFAULT;
    asc = false;
    sel.value = `${orden}:desc`;
  } else {
    const etiquetas = {
      ActivoNetoFondoMilesCRC: "Monto total",
      Cuentas: "Inversionistas",
      [comision]: "Comisión",
      [volatilidad]: "Volatilidad",
      [caida]: "Caída máx.",
      Moneda: "Moneda",
      Fondo: "Nombre"
    };
    const nom = etiquetas[orden] || plazos[orden] || orden;
    sel.add(new Option(`${nom} (${asc ? "asc." : "desc."})`, actual));
    sel.value = actual;
  }
}

function renderChipsActivos() {
  const cont = porId("filtrosActivos");
  cont.replaceChildren();
  const activos = [];
  const txtNombre = porId("buscar").value.trim();
  const txtInst = porId("buscarInstrumento").value.trim();
  const valRiesgo = porId("Riesgo").value;

  if (txtNombre) activos.push([`Fondo: "${txtNombre}"`, () => { porId("buscar").value = ""; render(); }]);
  if (txtInst) activos.push([`Instrumento: "${txtInst}"`, () => { porId("buscarInstrumento").value = ""; render(); }]);
  if (valRiesgo) activos.push([`Riesgo: ${ETIQUETAS_RIESGO[valRiesgo] || valRiesgo}`, () => { porId("Riesgo").value = ""; render(); }]);
  for (const k of filtrosSelect) {
    const sel = porId(k);
    if (sel.value) {
      const etq = k === "SAFI" ? "SAFI" : titulo(k);
      activos.push([`${etq}: ${sel.selectedOptions[0].textContent}`, () => { sel.value = ""; render(); }]);
    }
  }

  for (const [etq, quitar] of activos) {
    const chip = elemento("span", etq, cont);
    chip.className = "chip-activo";
    const btn = elemento("button", "×", chip);
    btn.type = "button";
    btn.setAttribute("aria-label", `Quitar filtro ${etq}`);
    btn.onclick = quitar;
  }

  porId("limpiarFiltros").hidden = activos.length === 0;

  // Sync quick chips pressed state
  const normActual = normInst(txtInst);
  for (const btn of porId("chipsInstrumentos").querySelectorAll(".chip-inst")) {
    btn.setAttribute("aria-pressed", Boolean(normActual && normInst(btn.dataset.consulta) === normActual));
  }
}

/* ==================== RENDER CARDS & TABLE ==================== */
function renderTarjetas() {
  const cont = porId("vistaTarjetas");
  cont.replaceChildren();
  for (const r of visibles) {
    const art = document.createElement("article");
    art.className = "tarjeta-fondo";
    art.onclick = e => {
      if (e.target.closest("a")) return;
      abrir(r);
    };

    const top = elemento("div", "", art);
    top.className = "tarjeta-top";
    const safi = elemento("span", nombreSAFI(r.SAFI), top);
    safi.className = "tarjeta-safi";
    const badges = elemento("div", "", top);
    badges.className = "badges-fila";
    const bMon = elemento("span", moneda(r), badges);
    bMon.className = `pill ${moneda(r) === "USD" ? "pill-usd" : "pill-crc"}`;
    const bRiesgo = elemento("span", r.nivel ? `Riesgo ${r.nivel}/7` : "Riesgo s/d", badges);
    bRiesgo.className = `pill ${clasePillRiesgo(r.nivel)}`;

    const h3 = elemento("h3", "", art);
    h3.className = "tarjeta-nombre";
    const btnNombre = elemento("button", nombre(r), h3);
    btnNombre.type = "button";
    btnNombre.onclick = e => { e.stopPropagation(); abrir(r); };

    const meta = elemento("div", [titulo(r.Tipo), titulo(r.Objetivo), r.Serie ? `Serie ${r.Serie}` : ""].filter(Boolean).join(" · "), art);
    meta.className = "tarjeta-meta";

    const coinc = coincidenciasActuales.get(r.Codigo);
    if (coinc) {
      const box = elemento("div", "", art);
      box.className = "match-box";
      const head = elemento("strong", "", box);
      elemento("span", coinc.porNota ? "Coincidencia en objetivo" : "En cartera", head);
      elemento("span", coinc.porNota ? "Prospecto/Inf." : `${pct(coinc.peso)}${coinc.monedaBloque ? ` (${coinc.monedaBloque})` : ""}`, head);
      const detalleTxt = coinc.porNota
        ? coinc.nota
        : coinc.nombresUnicos.slice(0, 3).join(" · ") + (coinc.nombresUnicos.length > 3 ? ` (+${coinc.nombresUnicos.length - 3})` : "");
      elemento("small", detalleTxt, box);
    }

    const metrica = elemento("div", "", art);
    metrica.className = "tarjeta-metrica-row";
    const rendWrap = elemento("div", "", metrica);
    const lbl = elemento("span", `Rendimiento ${plazos[plazo]}`, rendWrap);
    lbl.className = "tarjeta-rend-label";
    const val = r[plazo];
    const strong = elemento("strong", presente(val) ? pct(val) : "Sin dato", rendWrap);
    strong.className = `tarjeta-rend-val${!presente(val) ? " sin-valor" : val < 0 ? " negativo" : ""}`;

    const spark = crearSparkline(r);
    if (spark) metrica.append(spark);

    const tamano = elemento("div", "", art);
    tamano.className = "tarjeta-tamano";
    const colMonto = elemento("div", "", tamano);
    elemento("span", "Monto total", colMonto);
    elemento("strong", montoFondo(r), colMonto);
    const colInv = elemento("div", "", tamano);
    elemento("span", "Inversionistas", colInv);
    elemento("strong", entero(r.Cuentas), colInv);

    const pie = elemento("div", "", art);
    pie.className = "tarjeta-pie";
    const pieDatos = elemento("div", "", pie);
    pieDatos.className = "tarjeta-pie-datos";
    elemento("span", `Comisión ${pct(r[comision])}`, pieDatos);
    if (r.Reembolso === "CERRADO" && Number(r.InversionMinima) === 0) {
      elemento("span", "Mercado secundario", pieDatos);
    } else if (presente(r.InversionMinima)) {
      elemento("span", `Mín. ${minimo(r.InversionMinima, r)}`, pieDatos);
    }
    const link = elemento("span", "Ver ficha →", pie);
    link.className = "tarjeta-link";

    cont.append(art);
  }
}

function renderTabla() {
  const columnas = [
    ["Fondo", "Fondo y serie"],
    ["Moneda", "Moneda"],
    [plazo, plazos[plazo]],
    ["ActivoNetoFondoMilesCRC", "Monto total"],
    ["Cuentas", "Inversionistas"],
    [comision, "Comisión"],
    ["nivel", "Riesgo (1–7)"],
    [volatilidad, "Volatilidad"],
    [caida, "Caída máx."]
  ];
  const textoCols = ["Fondo", "Moneda"];
  porId("columnas").replaceChildren();
  for (const [k, colTitulo] of columnas) {
    const th = elemento("th", "", porId("columnas"));
    if (k === orden) th.setAttribute("aria-sort", asc ? "ascending" : "descending");
    const boton = elemento("button", colTitulo + (k === orden ? (asc ? " ↑" : " ↓") : ""), th);
    boton.type = "button";
    boton.onclick = () => {
      asc = k === orden ? !asc : textoCols.includes(k);
      orden = k;
      render();
      porId("columnas").querySelector("[aria-sort] button")?.focus({preventScroll: true});
    };
  }
  porId("filas").replaceChildren();
  for (const r of visibles) {
    const tr = elemento("tr", "", porId("filas"));
    for (const [k] of columnas) {
      const td = elemento("td", "", tr);
      if (k === "Fondo") {
        const btn = elemento("button", nombre(r), td);
        btn.type = "button";
        btn.onclick = () => abrir(r);
        elemento("small", identidad(r), td);
        const coinc = coincidenciasActuales.get(r.Codigo);
        if (coinc) {
          const tag = elemento("small", coinc.porNota
            ? "Coincide en objetivo/informe"
            : `Instrumento: ${pct(coinc.peso)} (${coinc.nombresUnicos.slice(0, 2).join(", ")})`, td);
          tag.className = "positivo";
        }
      } else if (k === "Moneda") {
        td.textContent = moneda(r);
      } else if (k === "ActivoNetoFondoMilesCRC") {
        const mf = milesFondo(r);
        td.textContent = montoFondo(r);
        if (presente(mf)) {
          td.title = moneda(r) === "USD" && presente(r.ActivoNetoFondoMilesCRC)
            ? `${montoExacto(mf, "USD")} (equiv. ${montoCompacto(r.ActivoNetoFondoMilesCRC, "CRC")})`
            : montoExacto(mf, moneda(r));
        }
      } else if (k === "Cuentas") {
        td.textContent = entero(r.Cuentas);
        if (presente(r.Cuentas)) td.title = "Cuentas abiertas reportadas en SUGEVAL";
      } else if (k === "nivel") {
        escalaRiesgo(td, r, true);
      } else {
        td.textContent = pct(r[k]);
        if (r[k] < 0) td.className = "negativo";
      }
    }
  }
}

function cambiarVista(nueva) {
  vistaActual = nueva;
  for (const btn of porId("vistas").querySelectorAll("button")) {
    btn.setAttribute("aria-pressed", btn.dataset.vista === nueva);
  }
  aplicarVisibilidadVistas();
  if (nueva === "mapa") requestAnimationFrame(grafico);
}

function aplicarVisibilidadVistas() {
  const hay = visibles.length > 0;
  porId("vacio").hidden = hay;
  porId("vistaTarjetas").hidden = !hay || vistaActual !== "tarjetas";
  porId("vistaTabla").hidden = !hay || vistaActual !== "tabla";
  porId("vistaMapa").hidden = !hay || vistaActual !== "mapa";
}

function render() {
  const busqueda = normal(porId("buscar").value.trim());
  consultaInstrumentoActiva = porId("buscarInstrumento").value.trim();
  const consultaInst = prepararConsultaInstrumento(consultaInstrumentoActiva);
  const riesgoVal = porId("Riesgo").value;

  coincidenciasActuales = new Map();
  if (consultaInst) {
    const codigosUnicos = new Set(datos.map(r => r.Codigo));
    for (const cod of codigosUnicos) {
      const ev = evaluarInstrumentoFondo(cod, consultaInst);
      if (ev) coincidenciasActuales.set(cod, ev);
    }
  }

  // Auto-switch sort to exposure when user enters an instrument query for the first time
  const tieneInst = Boolean(consultaInst);
  if (tieneInst && !teniaBusquedaInstrumento) {
    orden = "coincidencia";
    asc = false;
  } else if (!tieneInst && teniaBusquedaInstrumento && orden === "coincidencia") {
    orden = ORDEN_DEFAULT;
    asc = false;
  }
  teniaBusquedaInstrumento = tieneInst;
  actualizarOpcionesOrden(tieneInst);

  visibles = datos.filter(r =>
    filtrosSelect.every(k => !porId(k).value || porId(k).value === r[k]) &&
    coincideRiesgo(r, riesgoVal) &&
    (!busqueda || normal(`${r.Fondo} ${identidad(r)} ${r.Tipo} ${r.Objetivo}`).includes(busqueda)) &&
    (!consultaInst || coincidenciasActuales.has(r.Codigo))
  );

  const textoCols = ["Fondo", "Moneda"];
  visibles.sort((a, b) => {
    if (orden === "coincidencia") {
      const ea = coincidenciasActuales.get(a.Codigo);
      const eb = coincidenciasActuales.get(b.Codigo);
      const pa = ea ? (ea.porNota ? -1 : ea.peso) : -2;
      const pb = eb ? (eb.porNota ? -1 : eb.peso) : -2;
      if (pa !== pb) return (asc ? 1 : -1) * (pa - pb);
      const ra = presente(a[plazo]) ? a[plazo] : -999;
      const rb = presente(b[plazo]) ? b[plazo] : -999;
      return rb - ra;
    }
    if (!presente(a[orden]) || !presente(b[orden])) return Number(presente(b[orden])) - Number(presente(a[orden]));
    return (asc ? 1 : -1) * (textoCols.includes(orden) ? a[orden].localeCompare(b[orden], "es") : a[orden] - b[orden]);
  });

  const nFondos = new Set(visibles.map(r => r.Codigo)).size;
  porId("total").textContent = nFondos === visibles.length
    ? `${nFondos} ${nFondos === 1 ? "fondo" : "fondos"}`
    : `${nFondos} ${nFondos === 1 ? "fondo" : "fondos"} · ${visibles.length} series`;

  renderChipsActivos();
  aplicarVisibilidadVistas();
  renderTarjetas();
  renderTabla();
  if (vistaActual === "mapa") grafico();
}

/* ==================== NAVIGATION ==================== */
function mostrarExplorador(actualizarHash = true, restaurarScroll = false) {
  fondoActual = null;
  porId("paginaFondo").hidden = true;
  porId("simulador").hidden = true;
  porId("comparador").hidden = false;
  porId("verComparador").setAttribute("aria-pressed", "true");
  porId("verSimulador").setAttribute("aria-pressed", "false");
  if (actualizarHash && location.hash && location.hash !== "#explorar") {
    history.pushState(null, "", "#explorar");
  }
  if (vistaActual === "mapa") requestAnimationFrame(grafico);
  if (restaurarScroll) {
    requestAnimationFrame(() => window.scrollTo({top: scrollExplorador, behavior: "instant"}));
  }
}

function mostrarSimulador(activo, actualizarHash = true) {
  if (!activo) {
    mostrarExplorador(actualizarHash);
    return;
  }
  fondoActual = null;
  porId("paginaFondo").hidden = true;
  porId("comparador").hidden = true;
  porId("simulador").hidden = false;
  porId("verComparador").setAttribute("aria-pressed", "false");
  porId("verSimulador").setAttribute("aria-pressed", "true");
  if (actualizarHash && location.hash !== "#simulador") {
    history.pushState(null, "", "#simulador");
  }
  actualizarProyeccion();
  window.scrollTo({top: 0, behavior: "instant"});
}

function aplicarHash() {
  const h = location.hash || "";
  if (h.startsWith("#fondo=")) {
    const clave = decodeURIComponent(h.slice(7));
    const encontrado = datos.find(r => claveSerie(r) === clave) || datos.find(r => r.Codigo === clave);
    if (encontrado) {
      abrir(encontrado, false);
      return;
    }
  }
  if (h === "#simulador") {
    mostrarSimulador(true, false);
    return;
  }
  mostrarExplorador(false, true);
}

/* ==================== HERO STATS & SUGGESTIONS ==================== */
function renderResumenMercado() {
  const cont = porId("resumenMercado");
  cont.replaceChildren();
  const vistos = new Map();
  for (const r of datos) {
    if (!vistos.has(r.Codigo)) vistos.set(r.Codigo, r);
  }
  const nFondos = vistos.size;
  const nSafis = new Set(datos.map(r => r.SAFI)).size;
  const nCuentas = [...vistos.values()].reduce((s, r) => s + (presente(r.Cuentas) ? Number(r.Cuentas) : 0), 0);
  const nDocs = Object.values(window.documentosCR || {}).reduce(
    (s, d) => s + (d.prospecto ? 1 : 0) + (d.informe ? 1 : 0), 0
  );
  const stats = [
    [String(nFondos), "Fondos registrados"],
    [String(nSafis), "SAFI activas"],
    [formatoEntero.format(nCuentas), "Cuentas abiertas"],
    [String(nDocs), "Prospectos e informes"]
  ];
  for (const [num, etq] of stats) {
    const div = elemento("div", "", cont);
    div.className = "stat-pill";
    elemento("strong", num, div);
    elemento("span", etq, div);
  }
}

function poblarSugerenciasInstrumentos() {
  const chipsCont = porId("chipsInstrumentos");
  for (const {etiqueta, consulta} of CHIPS_INSTRUMENTOS) {
    const btn = elemento("button", etiqueta, chipsCont);
    btn.type = "button";
    btn.className = "chip-inst";
    btn.dataset.consulta = consulta;
    btn.setAttribute("aria-pressed", "false");
    btn.onclick = () => {
      const inp = porId("buscarInstrumento");
      inp.value = normInst(inp.value) === normInst(consulta) ? "" : consulta;
      render();
    };
  }

  const dl = porId("sugerenciasInstrumentos");
  const sugerencias = new Set([
    "Deuda pública Costa Rica",
    "SP500",
    "Empresas europeas",
    "Tesoro Estados Unidos",
    "Nasdaq",
    "Oro",
    "Bitcoin",
    "Inmuebles",
    "Mercados emergentes",
    "Tecnología",
    "Salud",
    "Japón",
    "América Latina",
    "NVIDIA",
    "Google",
    "Meta",
    "Broadcom",
    "FIFCO",
    "ICE",
    "RECOPE",
    "CNFL",
    "MUCAP",
    "Banco Nacional",
    "Banco de Costa Rica",
    "BAC San José",
    "Banco Popular",
    "Coca-Cola",
    "Ford",
    "JPMorgan"
  ]);
  // Add distinct stock & top ETF names from carteras
  for (const c of Object.values(window.carterasCR || {})) {
    for (const b of c.bloques || []) {
      for (const p of b.partes || []) {
        if (["Acciones", "S&P 500"].includes(p.clase) && p.nombre && p.nombre.length <= 42) {
          sugerencias.add(p.nombre);
        }
      }
    }
  }
  for (const s of sugerencias) {
    const opt = document.createElement("option");
    opt.value = s;
    dl.append(opt);
  }
}

/* ==================== INIT ==================== */
function iniciar() {
  datos = window.fondosCR.map(r => ({...r, nivel: nivelRiesgo(r)}));
  indexarCarteras();
  renderResumenMercado();
  poblarSugerenciasInstrumentos();

  const corte = datos.map(r => r.CorteDiario).filter(Boolean).sort().at(-1);
  porId("corte").textContent = `Corte diario: ${fecha(corte)}`;

  for (const k of filtrosSelect) {
    for (const valor of [...new Set(datos.map(r => r[k]))].filter(Boolean).sort()) {
      const etiqueta = k === "Moneda" ? (valor.startsWith("COLON") ? "Colones (CRC)" : "Dólares (USD)") :
        k === "SAFI" ? nombreSAFI(valor) : titulo(valor);
      porId(k).add(new Option(etiqueta, valor));
    }
  }

  for (const [k, etiqueta] of Object.entries(plazos)) {
    const boton = elemento("button", etiqueta, porId("periodos"));
    boton.type = "button";
    boton.setAttribute("aria-pressed", k === plazo);
    boton.onclick = () => {
      porId("periodos").querySelector("[aria-pressed=true]").setAttribute("aria-pressed", false);
      boton.setAttribute("aria-pressed", true);
      plazo = k;
      if (Object.keys(plazos).includes(orden)) {
        orden = k;
      }
      render();
    };
  }

  for (const btn of porId("vistas").querySelectorAll("button")) {
    btn.onclick = () => cambiarVista(btn.dataset.vista);
  }

  porId("ordenSelect").onchange = e => {
    const [campo, dir] = e.target.value.split(":");
    orden = campo;
    asc = dir === "asc";
    render();
  };

  function limpiarTodosFiltros() {
    porId("buscar").value = "";
    porId("buscarInstrumento").value = "";
    porId("Riesgo").value = "";
    for (const k of filtrosSelect) porId(k).value = "";
    render();
  }
  porId("filtros").oninput = render;
  porId("filtros").onsubmit = e => e.preventDefault();
  porId("filtros").onreset = e => { e.preventDefault(); limpiarTodosFiltros(); };
  porId("resetDesdeVacio").onclick = limpiarTodosFiltros;
  porId("eje").onchange = grafico;
  porId("verComparador").onclick = () => mostrarExplorador(true, false);
  porId("verSimulador").onclick = () => mostrarSimulador(true, true);
  porId("volverListado").onclick = () => mostrarExplorador(true, true);
  porId("irInicio").onclick = e => { e.preventDefault(); mostrarExplorador(true, false); window.scrollTo({top: 0, behavior: "smooth"}); };
  window.addEventListener("hashchange", aplicarHash);

  iniciarProyeccion();
  porId("panel").hidden = false;
  render();
  aplicarHash();
  porId("estado").hidden = true;

  new ResizeObserver(grafico).observe(porId("grafico"));
  new ResizeObserver(() => {
    if (fondoActual && !porId("paginaFondo").hidden) dibujarSemestres(fondoActual);
  }).observe(porId("contenedorSemestres"));
}

try {
  iniciar();
} catch (error) {
  console.error(error);
  porId("estado").textContent = "No se pudieron cargar los datos. Verificá que fondos.js y los demás archivos estén junto a index.html.";
}
