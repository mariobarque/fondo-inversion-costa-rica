function proyectar({inicial, mensual, anios, tasa, entrada, salida, gastoAnual}) {
  const factor = Math.pow(1 + tasa / 100, 1 / 12);
  let cargos = inicial * entrada / 100;
  let saldo = inicial - cargos;
  const puntos = [];
  for (let mes = 0; mes <= anios * 12; mes++) {
    if (mes > 0) {
      saldo *= factor;
      const cobro = saldo * gastoAnual / 1200 + mensual * entrada / 100;
      cargos += cobro;
      saldo += mensual - cobro;
    }
    // Cada corte simula una salida independiente, sin retirar el saldo de los años siguientes.
    if (mes % 12 === 0) {
      const retiro = saldo * salida / 100;
      puntos.push({saldo: saldo - retiro, aportado: inicial + mensual * mes, cargos: cargos + retiro});
    }
  }
  return puntos;
}

function gastoPendiente(base, total, admin) {
  if (base === "neto") return 0;
  if (base === "bruto") return total ?? admin;
  if (total == null || admin == null) return null;
  return total - admin;
}

let proyeccion = [];
const dinero = monto => `${porId("divisa").value} ${formato.format(monto)}`;
const fondoElegido = () => datos[porId("producto").value];

function configurarEscenario(r) {
  const {escenario, bloques} = window.carterasCR[r.Codigo];
  const clases = Object.entries(escenario);
  const historia = porId("historia");
  const tasas = porId("tasas");
  tasas.replaceChildren();
  if (!clases.length) return;
  const indice = escenario["S&P 500"] > 0;
  historia.add(new Option(indice ? "Composición · S&P 500 y otros activos" : "Composición · mis supuestos", "cartera"));
  if (indice && clases.every(([k]) => ["S&P 500", "Efectivo"].includes(k))) historia.value = "cartera";
  porId("pesos").textContent = (presente(r.RendimientoTotal12mPct)
    ? `El fondo rindió ${pct(r.RendimientoTotal12mPct)} en los 12 meses al ${fecha(r.CorteDiario)}. ` : "") +
    `Esta simulación mantiene los pesos del ${fecha(bloques[0].fecha)}. Indicá tasas antes de los gastos del fondo. ` +
    (indice ? "El 10 % del S&P 500 es un supuesto editable en dólares con dividendos reinvertidos, no una garantía." : "");
  for (const [clase, peso] of clases) {
    const label = elemento("label", `${clase} · peso ${pct(peso)}`, tasas);
    const input = elemento("input", "", label);
    input.type = "number";
    input.step = "any";
    input.min = -100;
    input.max = 100;
    input.required = true;
    input.placeholder = "Tasa anual (%)";
    input.dataset.peso = peso;
    if (clase === "S&P 500") input.value = 10;
    if (clase === "Efectivo") input.value = 0;
  }
}

function cambiarBase() {
  const porCartera = porId("historia").value === "cartera";
  porId("escenario").hidden = !porCartera;
  for (const input of porId("tasas").querySelectorAll("input")) input.disabled = !porCartera;
  const base = porId("baseGastos");
  if (porCartera) base.value = "bruto";
  else if (base.disabled) base.value = "neto";
  base.disabled = porCartera;
  actualizarProyeccion();
}

function seleccionarFondo(elegido) {
  const divisa = porId("divisa");
  if (elegido) divisa.value = moneda(elegido);
  const producto = porId("producto");
  const mismaMoneda = producto.dataset.divisa === divisa.value;
  if (!mismaMoneda) {
    producto.dataset.divisa = divisa.value;
    producto.replaceChildren();
    for (const [i, r] of datos.entries()) {
      if (moneda(r) !== divisa.value) continue;
      const disponible = Object.keys(plazos).some(k => presente(r[k]));
      const texto = `${nombreSAFI(r.SAFI)} · ${nombre(r)} ${r.Serie || ""}${disponible ? "" : " (sin tasa histórica)"}`;
      producto.add(new Option(texto, i));
      if (!elegido && disponible) elegido = r;
    }
    porId("inicial").value = divisa.value === "CRC" ? 1000000 : 2000;
    porId("mensual").value = divisa.value === "CRC" ? 50000 : 100;
  }
  if (elegido) producto.value = datos.indexOf(elegido);
  const r = fondoElegido();
  escalaRiesgo(porId("riesgoPlan"), r);
  mostrarCartera(porId("carteraPlan"), r);
  porId("distribucion").open = false;
  const historia = porId("historia");
  historia.replaceChildren();
  for (const [campo, texto] of Object.entries(plazos).reverse()) {
    if (presente(r[campo])) historia.add(new Option(`${texto} · ${pct(r[campo])}`, campo));
  }
  configurarEscenario(r);
  historia.disabled = !historia.length;
  if (!historia.length) historia.add(new Option("Sin tasa disponible", ""));
  porId("entrada").value = r.ComisionEntradaPct ?? "";
  porId("salida").value = 0;
  porId("gastos").value = "";
  porId("baseGastos").value = "neto";
  porId("administracion").textContent = `Administración publicada: ${pct(r[comision])} anual. No hay un dato uniforme de gastos totales. No vuelvas a descontar gastos ya reflejados en la tasa.`;
  porId("reglaSalida").textContent = r.ComisionesSalida
    ? "Hay condiciones de salida. Revisá el porcentaje aplicable antes de simular: " +
      JSON.parse(r.ComisionesSalida).map(t => `${pct(t.Porcentaje)} · ${t["Rango de Permanencia"]} · ${t["Forma de Pago"]}`).join("; ")
    : "La salida se simula con 0 % salvo que indiqués otro cargo. Verificá las condiciones del prospecto.";
  cambiarBase();
}

function actualizarProyeccion() {
  const r = fondoElegido();
  const valor = id => porId(id).valueAsNumber;
  const base = porId("baseGastos").value;
  porId("gastos").disabled = base === "neto";
  const alerta = porId("alerta");
  const resultado = porId("resultado");
  const porCartera = porId("historia").value === "cartera";
  porId("tasaCartera").textContent = "";
  resultado.hidden = true;
  proyeccion = [];
  const notas = [`Mínimo inicial: ${minimo(r.InversionMinima, r)}. Aporte adicional mínimo: ${minimo(r.AporteAdicionalMinimo, r)}.`];
  if (valor("inicial") < Number(r.InversionMinima) || (valor("mensual") > 0 && valor("mensual") < Number(r.AporteAdicionalMinimo))) {
    notas.push("Los aportes indicados no cumplen los mínimos. La simulación es solo ilustrativa.");
  }
  if (r.Reembolso === "CERRADO") notas.push("Fondo cerrado: comprar cada mes o vender al valor proyectado depende del mercado secundario.");
  if (r.ComisionesSalida) notas.push("Este fondo tiene cargos de salida condicionales. Ajustalos en Costos y supuestos.");
  porId("condiciones").textContent = notas.join(" ");
  if (!porId("historia").value) {
    alerta.textContent = "No hay historial ni una composición suficiente para proyectar este fondo. Elegí otro fondo o serie.";
    return;
  }
  const tasas = [...porId("tasas").querySelectorAll("input")];
  if (porCartera && tasas.some(input => !input.validity.valid)) {
    alerta.textContent = "Indicá una tasa anual entre −100 % y 100 % para cada componente de la cartera.";
    return;
  }
  if (!porId("plan").checkValidity() || !(valor("inicial") || valor("mensual"))) {
    alerta.textContent = "Revisá los montos y costos. Ingresá al menos un aporte positivo y un plazo de 1 a 50 años completos.";
    return;
  }
  const total = base !== "neto" && porId("gastos").value !== "" ? valor("gastos") : null;
  const admin = presente(r[comision]) ? Number(r[comision]) : null;
  const gastos = gastoPendiente(base, total, admin);
  if (gastos == null || (total != null && admin != null && total < admin) || gastos + valor("externos") > 100) {
    alerta.textContent = "Revisá los gastos. El total debe incluir la administración y los cargos anuales no pueden superar el 100 %. Si falta la comisión, usá una tasa neta o indicá el total con una tasa bruta.";
    return;
  }
  let tasa = Number(r[porId("historia").value]);
  const gastoAnual = gastos + valor("externos");
  if (porCartera) {
    const pesos = tasas.reduce((s, input) => s + Number(input.dataset.peso), 0);
    const suma = tasas.reduce((s, input) => s + input.valueAsNumber * Number(input.dataset.peso), 0);
    tasa = Math.max(-100, suma / pesos);
    const neta = ((1 + tasa / 100) * (1 - gastoAnual / 1200) ** 12 - 1) * 100;
    porId("tasaCartera").textContent = `Tasa bruta ponderada: ${pct(tasa)}. Después de gastos anuales (${pct(gastoAnual)}): ${pct(neta)}. La entrada y la salida se aplican por separado.`;
  }
  proyeccion = proyectar({
    inicial: valor("inicial"), mensual: valor("mensual"), anios: valor("anios"),
    tasa, gastoAnual, entrada: valor("entrada"), salida: valor("salida")
  });
  const final = proyeccion.at(-1);
  if (!Number.isFinite(final.saldo) || !Number.isFinite(final.aportado) || !Number.isFinite(final.cargos)) {
    alerta.textContent = "El resultado está fuera del rango de cálculo. Probá con montos menores.";
    proyeccion = [];
    return;
  }
  alerta.textContent = "";
  resultado.hidden = false;
  porId("tituloSaldo").textContent = `Saldo en ${valor("anios")} ${valor("anios") === 1 ? "año" : "años"}`;
  porId("saldoFinal").textContent = dinero(final.saldo);
  porId("aportado").textContent = dinero(final.aportado);
  porId("ganancia").textContent = dinero(final.saldo - final.aportado);
  porId("ganancia").classList.toggle("negativo", final.saldo < final.aportado);
  porId("cargos").textContent = dinero(final.cargos);
  const criterio = base === "neto" ? "Se asume que ya incluye los gastos del fondo." :
    base === "admin" ? "Se asume que ya incluye la administración." :
    total == null ? "Tasa bruta: solo se conoce la administración." : "Tasa bruta: se descuentan los gastos totales.";
  porId("supuestos").textContent = `Tasa anual: ${pct(tasa)}. ${criterio} Administración publicada: ${pct(admin)}. Descuento adicional anual: ${pct(gastoAnual)}; entrada: ${pct(valor("entrada"))}; salida: ${pct(valor("salida"))}.`;
  porId("anioVista").max = valor("anios");
  porId("anioVista").value = valor("anios");
  dibujarProyeccion();
}

function dibujarProyeccion() {
  if (!proyeccion.length) return;
  const curva = porId("curva");
  curva.replaceChildren();
  const ancho = curva.clientWidth, alto = curva.clientHeight;
  if (!ancho || !alto) return;
  const anios = proyeccion.length - 1;
  const max = Math.max(...proyeccion.map(p => Math.max(p.saldo, p.aportado))) || 1;
  const X = i => 16 + (ancho - 32) * i / anios;
  const Y = v => alto - 34 - (alto - 54) * (v / max);
  function trazo(tipo, attrs, texto = "") {
    const nodo = document.createElementNS("http://www.w3.org/2000/svg", tipo);
    for (const [k,v] of Object.entries(attrs)) nodo.setAttribute(k, v);
    nodo.textContent = texto;
    curva.append(nodo);
    return nodo;
  }
  const defs = trazo("defs", {});
  const grad = document.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
  grad.setAttribute("id", "curvaGrad");
  grad.setAttribute("x1", "0"); grad.setAttribute("y1", "0");
  grad.setAttribute("x2", "0"); grad.setAttribute("y2", "1");
  const s1 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
  s1.setAttribute("offset", "0%"); s1.setAttribute("stop-color", "#0a6c5d"); s1.setAttribute("stop-opacity", "0.18");
  const s2 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
  s2.setAttribute("offset", "100%"); s2.setAttribute("stop-color", "#0a6c5d"); s2.setAttribute("stop-opacity", "0.01");
  grad.append(s1, s2);
  defs.append(grad);
  for (let i = 0; i <= 4; i++) {
    const y = Y(max * (i / 4));
    trazo("line", {x1:X(0), x2:X(anios), y1:y, y2:y, stroke:"#e4ecef"});
  }
  const etiquetas = Math.min(anios, ancho < 520 ? 4 : 8);
  for (let i = 0; i <= etiquetas; i++) {
    const a = Math.round(anios * i / etiquetas);
    trazo("text", {x:X(a), y:alto-10, "text-anchor":"middle"}, a ? `+${a}a` : "Hoy");
  }
  const puntosSaldo = proyeccion.map((p,i) => `${X(i)},${Y(p.saldo)}`).join(" ");
  trazo("polygon", {points:`${X(0)},${Y(0)} ${puntosSaldo} ${X(anios)},${Y(0)}`, fill:"url(#curvaGrad)"});
  for (const k of ["saldo","aportado"]) {
    const puntos = proyeccion.map((p,i) => `${X(i)},${Y(p[k])}`).join(" ");
    trazo("polyline", {points:puntos, fill:"none", stroke:k === "saldo" ? "var(--verde)" : "var(--azul)",
      "stroke-width":3, "stroke-linecap":"round", "stroke-linejoin":"round", "stroke-dasharray":k === "saldo" ? "none" : "6 5"});
  }
  const i = porId("anioVista").valueAsNumber, punto = proyeccion[i];
  trazo("line", {x1:X(i), x2:X(i), y1:12, y2:Y(0), stroke:"var(--sutil)", "stroke-dasharray":"3 3"});
  trazo("circle", {cx:X(i), cy:Y(punto.saldo), r:5.5, fill:"var(--verde)", stroke:"#fff", "stroke-width":2});
  trazo("circle", {cx:X(i), cy:Y(punto.aportado), r:4.5, fill:"var(--azul)", stroke:"#fff", "stroke-width":2});
  porId("lectura").textContent = `${i ? "Año " + i : "Hoy"} · Saldo: ${dinero(punto.saldo)} · Aportado: ${dinero(punto.aportado)}`;
}

function iniciarProyeccion() {
  porId("plan").onsubmit = e => e.preventDefault();
  porId("plan").oninput = e => {
    if (["divisa", "producto"].includes(e.target.id)) seleccionarFondo();
    else if (e.target.id === "historia") cambiarBase();
    else actualizarProyeccion();
  };
  porId("anioVista").oninput = dibujarProyeccion;
  porId("curva").onpointermove = e => {
    const control = porId("anioVista");
    const rect = e.currentTarget.getBoundingClientRect();
    control.value = Math.round(control.max * (e.clientX - rect.left - 14) / (rect.width - 28));
    dibujarProyeccion();
  };
  new ResizeObserver(dibujarProyeccion).observe(porId("curva"));
  seleccionarFondo();
}
