const porId = id => document.getElementById(id);
const plazos = {
  RendimientoTotal12mPct: "12 meses",
  AnualizadoEstimado3aPct: "3 años",
  AnualizadoEstimado5aPct: "5 años",
  AnualizadoEstimado10aPct: "10 años"
};
const filtros = ["Moneda", "SAFI", "Tipo", "Objetivo"];
const comision = "ComisionAdministracionActivoPct";
const volatilidad = "VolatilidadValorAnualizadaPct";
const caida = "CaidaMaxValorPct";
const presente = v => v != null && v !== "";
const formato = new Intl.NumberFormat("es-CR", {maximumFractionDigits: 2});
const pct = v => presente(v) ? `${formato.format(v)} %` : "—";
const fecha = v => v ? v.split("-").reverse().join("/") : "—";
const moneda = r => r.Moneda.startsWith("COLON") ? "CRC" : "USD";
const minimo = (valor, r) => !presente(valor) ? "—" :
  Number.isFinite(Number(valor)) ? `${moneda(r)} ${formato.format(valor)}` : valor;
const normal = t => t.normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+(?=\d)/g, "").toLowerCase();
const titulo = t => t.toLowerCase().replace(/^\p{L}/u, c => c.toUpperCase());
const nombre = r => titulo(r.Fondo.replace(/FONDO DE INVERSI[ÓO]N\s*/i, "").trim());
const nombreSAFI = safi => safi === "VISTA" ? "Vista (Acobo)" : safi;
const identidad = r => [nombreSAFI(r.SAFI), moneda(r), r.Serie, r.Codigo].filter(Boolean).join(" · ");
let datos = [], visibles = [];
let plazo = Object.keys(plazos)[0], orden = plazo, asc = false;

function elemento(tipo, texto, padre) {
  const nodo = document.createElement(tipo);
  nodo.textContent = texto;
  padre.append(nodo);
  return nodo;
}

function nivelRiesgo(r) {
  const v = r[volatilidad];
  if (!presente(v) || !Number.isFinite(+v) || +v < 0) return null;
  return 1 + [0.5, 2, 5, 10, 15, 25].filter(limite => v >= limite).length;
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
  const grupo = (nombre, posiciones) => ({
    nombre, posiciones, peso:posiciones.reduce((s, p) => s + p.peso, 0)
  });
  if (clases.size === 1) return [...partes.slice(0, 6), grupo("Otras posiciones", partes.slice(6))];
  return [...clases].map(([clase, posiciones]) => grupo(clase, posiciones)).sort((a,b) => b.peso - a.peso);
}

function mostrarCartera(padre, r) {
  padre.replaceChildren();
  const {bloques, efectivo, escenario, nota} = window.carterasCR[r.Codigo];
  const colores = ["#00695b", "#4654bc", "#b74e18", "#217aa2", "#955496", "#8a7226", "#566776", "#aa3654"];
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
    function posicion(item, fila) {
      fila.className = "posicion";
      elemento("b", item.nombre, fila);
      elemento("b", peso(item.peso), fila);
      if (item.descripcion) elemento("span", item.descripcion, fila);
      if (item.detalle) elemento("small", item.detalle, fila);
    }
    grupos.forEach((item,i) => {
      const color = colores[i % colores.length];
      const fin = inicio + item.peso;
      tramos.push(`${color} ${inicio}% ${fin}%`);
      inicio = fin;
      const grupo = elemento(item.posiciones ? "details" : "div", "", lista);
      grupo.style.setProperty("--color", color);
      const fila = elemento(item.posiciones ? "summary" : "button", "", grupo);
      posicion(item, fila);
      if (item.posiciones) {
        const n = item.posiciones.length;
        elemento("span", n === 1 ? "1 posición" : `${n} posiciones`, fila);
        for (const parte of item.posiciones) posicion(parte, elemento("div", "", grupo));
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

function abrir(r) {
  porId("proyectar").onclick = () => {
    porId("ficha").close();
    mostrarSimulador(true);
    seleccionarFondo(r);
    porId("inicial").focus();
  };
  porId("nombre").textContent = r.Fondo;
  porId("identidad").textContent = identidad(r);
  mostrarCartera(porId("carteraFicha"), r);
  escalaRiesgo(porId("riesgoFicha"), r);
  porId("notaOficial").open = false;
  porId("notaOficial").querySelector("p").textContent = r.Calificacion
    ? [r.Calificacion, r.Calificadora, r.FechaCalificacion].filter(Boolean).join(" · ")
    : r.NotaRiesgo || "Sin calificación publicada.";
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
  const detalle = porId("detalle");
  detalle.replaceChildren();
  function par(etiqueta, valor) {
    elemento("dt", etiqueta, detalle);
    elemento("dd", presente(valor) ? valor : "—", detalle);
  }
  par("Objetivo", titulo(r.Objetivo));
  par("Reembolso", titulo(r.Reembolso || ""));
  par("Corte diario", fecha(r.CorteDiario));
  par("Mediana comparable a 12 meses", pct(r.MedianaGrupo12mPct));
  par("Inversión mínima", minimo(r.InversionMinima, r));
  par("Comisión de administración", pct(r[comision]));
  par("Comisión de entrada", pct(r.ComisionEntradaPct));
  par("Caída máxima", pct(r[caida]));
  if (r.InicioValor) par("Historial de participación", `${fecha(r.InicioValor)} – ${fecha(r.FinValor)}`);
  if (presente(r.EndeudamientoPct)) par(`Deuda · ${fecha(r.CorteActivo)}`, pct(r.EndeudamientoPct));
  if (presente(r.DuracionAnios)) par(`Duración · ${fecha(r.CorteRiesgo)}`, `${formato.format(r.DuracionAnios)} años`);
  if (presente(r.OcupacionPorAreaPct)) par(`Ocupación · ${fecha(r.CorteInmuebles)}`, pct(r.OcupacionPorAreaPct));
  if (presente(r.Top5EmisoresCarteraFinancieraPct)) par(`Cinco mayores emisores · ${fecha(r.CorteCartera)}`, pct(r.Top5EmisoresCarteraFinancieraPct));
  if (presente(r.OperacionesUltimos12Meses)) par(`Operaciones en 12 meses · ${fecha(r.CorteNegociaciones)}`, r.OperacionesUltimos12Meses);
  porId("notas").textContent = [r.NotaRendimiento?.split(";")[0], r.NotaValor].filter(Boolean).join(". ");
  porId("ficha").showModal();
  porId("ficha").scrollTop = 0;
}

function grafico() {
  const svg = porId("mapa"), tip = porId("tooltip"), eje = porId("eje");
  svg.replaceChildren();
  tip.hidden = true;
  const ancho = svg.clientWidth, alto = svg.clientHeight;
  const puntos = visibles.filter(r => presente(r[plazo]) && presente(r[eje.value]));
  const etiqueta = eje.selectedOptions[0].textContent;
  porId("ayuda").textContent = `Más arriba: mayor rendimiento ${plazo === "RendimientoTotal12mPct" ? "a 12 meses" : "anual estimado a " + plazos[plazo]}. Más a la derecha: mayor ${etiqueta.toLowerCase()}. Seleccioná un punto para ver la ficha.`;
  porId("cobertura").textContent = `${puntos.length} de ${visibles.length} filas con ambos datos. Los puntos pueden superponerse. La tabla incluye también las filas incompletas.`;
  function dibujar(tipo, attrs, texto = "") {
    const nodo = document.createElementNS("http://www.w3.org/2000/svg", tipo);
    for (const [k, v] of Object.entries(attrs)) nodo.setAttribute(k, v);
    nodo.textContent = texto;
    svg.append(nodo);
    return nodo;
  }
  if (!puntos.length) {
    dibujar("text", {x:"50%", y:"50%", "text-anchor":"middle"}, "Sin datos para esta combinación");
    return;
  }
  const maxX = Math.ceil(Math.max(...puntos.map(r => Math.abs(r[eje.value])))) || 1;
  const minY = Math.floor(Math.min(0, ...puntos.map(r => +r[plazo])));
  const maxY = Math.ceil(Math.max(0, ...puntos.map(r => +r[plazo]))) || (minY ? 0 : 1);
  const X = v => 58 + (ancho - 85) * v / maxX;
  const Y = v => 23 + (alto - 75) * (maxY - v) / (maxY - minY);
  for (let i = 0; i <= 4; i++) {
    const vx = maxX * i / 4, vy = minY + (maxY - minY) * i / 4;
    dibujar("line", {x1:X(vx), x2:X(vx), y1:Y(maxY), y2:Y(minY)});
    dibujar("line", {x1:X(0), x2:X(maxX), y1:Y(vy), y2:Y(vy)});
    dibujar("text", {x:X(vx), y:alto-30, "text-anchor":"middle"}, pct(vx));
    dibujar("text", {x:49, y:Y(vy)+4, "text-anchor":"end"}, pct(vy));
  }
  dibujar("line", {x1:X(0), x2:X(maxX), y1:Y(0), y2:Y(0), class:"cero"});
  dibujar("text", {x:"50%", y:alto-4, "text-anchor":"middle"}, etiqueta + " →");
  for (const r of puntos) {
    const x = X(Math.abs(r[eje.value])), y = Y(r[plazo]), usd = moneda(r) === "USD";
    const punto = dibujar(usd ? "rect" : "circle", usd ?
      {x:x-5, y:y-5, width:10, height:10, transform:`rotate(45 ${x} ${y})`, class:"punto usd"} :
      {cx:x, cy:y, r:6, class:"punto"});
    punto.setAttribute("aria-label", `${nombre(r)} ${identidad(r)}: ${pct(r[plazo])}`);
    punto.onpointerenter = () => {
      tip.textContent = `${nombre(r)} · ${identidad(r)}\n${plazos[plazo]}: ${pct(r[plazo])}\n${etiqueta}: ${pct(Math.abs(r[eje.value]))}`;
      tip.style.left = x > ancho / 2 ? "0" : "auto";
      tip.style.right = x > ancho / 2 ? "auto" : "0";
      tip.hidden = false;
    };
    punto.onpointerleave = () => tip.hidden = true;
    punto.onclick = () => { tip.hidden = true; abrir(r); };
  }
}

function render() {
  const busqueda = normal(porId("buscar").value.trim());
  visibles = datos.filter(r => filtros.every(k => !porId(k).value || porId(k).value === r[k])
    && normal(`${r.Fondo} ${identidad(r)}`).includes(busqueda));
  const columnas = [
    ["Fondo", "Fondo y serie"], ["Moneda", "Moneda"], [plazo, plazos[plazo]],
    [comision, "Comisión"], ["nivel", "Riesgo (1–7)"],
    [volatilidad, "Volatilidad"], [caida, "Caída máx."]
  ];
  const texto = ["Fondo", "Moneda"];
  visibles.sort((a,b) => {
    if (!presente(a[orden]) || !presente(b[orden])) return Number(presente(b[orden])) - Number(presente(a[orden]));
    return (asc ? 1 : -1) * (texto.includes(orden) ? a[orden].localeCompare(b[orden], "es") : a[orden]-b[orden]);
  });
  porId("total").textContent = `${new Set(visibles.map(r => r.Codigo)).size} fondos · ${visibles.length} filas`;
  porId("vacio").hidden = visibles.length > 0;
  porId("columnas").replaceChildren();
  for (const [k, titulo] of columnas) {
    const th = elemento("th", "", porId("columnas"));
    if (k === orden) th.setAttribute("aria-sort", asc ? "ascending" : "descending");
    const boton = elemento("button", titulo + (k === orden ? asc ? " ↑" : " ↓" : ""), th);
    boton.onclick = () => {
      asc = k === orden ? !asc : texto.includes(k);
      orden = k;
      render();
      porId("columnas").querySelector("[aria-sort] button").focus({preventScroll:true});
    };
  }
  porId("filas").replaceChildren();
  for (const r of visibles) {
    const tr = elemento("tr", "", porId("filas"));
    for (const [k] of columnas) {
      const td = elemento("td", "", tr);
      if (k === "Fondo") {
        elemento("button", nombre(r), td).onclick = () => abrir(r);
        elemento("small", identidad(r), td);
      } else if (k === "Moneda") td.textContent = moneda(r);
      else if (k === "nivel") escalaRiesgo(td, r, true);
      else {
        td.textContent = pct(r[k]);
        if (r[k] < 0) td.className = "negativo";
      }
    }
  }
  grafico();
}

function mostrarSimulador(activo) {
  porId("simulador").hidden = !activo;
  porId("comparador").hidden = activo;
  porId("verComparador").setAttribute("aria-pressed", !activo);
  porId("verSimulador").setAttribute("aria-pressed", activo);
  if (activo) actualizarProyeccion();
}

function iniciar() {
  datos = window.fondosCR.map(r => ({...r, nivel:nivelRiesgo(r)}));
  const corte = datos.map(r => r.CorteDiario).filter(Boolean).sort().at(-1);
  porId("corte").textContent = `Último corte diario: ${fecha(corte)}`;
  for (const k of filtros) {
    for (const valor of [...new Set(datos.map(r => r[k]))].sort()) {
      const nombre = k === "Moneda" ? (valor.startsWith("COLON") ? "Colones (CRC)" : "Dólares (USD)") :
        k === "SAFI" ? nombreSAFI(valor) : titulo(valor);
      porId(k).add(new Option(nombre, valor));
    }
  }
  for (const [k, etiqueta] of Object.entries(plazos)) {
    const boton = elemento("button", etiqueta, porId("periodos"));
    boton.setAttribute("aria-pressed", k === plazo);
    boton.onclick = () => {
      porId("periodos").querySelector("[aria-pressed=true]").setAttribute("aria-pressed", false);
      boton.setAttribute("aria-pressed", true);
      orden = plazo = k;
      asc = false;
      render();
    };
  }
  porId("filtros").oninput = render;
  porId("filtros").onsubmit = e => e.preventDefault();
  porId("filtros").onreset = () => requestAnimationFrame(render);
  porId("eje").onchange = grafico;
  porId("verComparador").onclick = () => mostrarSimulador(false);
  porId("verSimulador").onclick = () => mostrarSimulador(true);
  iniciarProyeccion();
  porId("panel").hidden = false;
  render();
  porId("estado").hidden = true;
  new ResizeObserver(grafico).observe(porId("grafico"));
}

try {
  iniciar();
} catch (error) {
  console.error(error);
  porId("estado").textContent = "No se pudieron cargar los datos. Verificá que fondos.js y los demás archivos estén junto a index.html.";
}
