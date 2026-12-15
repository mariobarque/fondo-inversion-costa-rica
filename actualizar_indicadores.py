"""Genera indicadores.csv desde los archivos locales; no requiere conexión."""
import csv
import io
import json
import math
import re
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter, defaultdict
from datetime import date, timedelta
from statistics import median, stdev

import openpyxl

from actualizar import ROOT, escribir
from composicion import componer


def leer(path):
    if not path.exists():
        return []
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def concentracion(valores):
    if valores and min(valores) >= 0 and sum(valores):
        return round(100 * sum(sorted(valores)[-5:]) / sum(valores), 4)


def reembolso(carpeta, prospecto):
    for nombre in prospecto.split("; "):
        p = carpeta / nombre
        if p.suffix not in (".zip", ".docx"):
            continue
        with zipfile.ZipFile(p) as z:
            documentos = ([p] if p.suffix == ".docx" else
                          [io.BytesIO(z.read(n)) for n in z.namelist() if n.lower().endswith(".docx")])
            for n in z.namelist():
                if n.lower().endswith(".zip"):
                    with zipfile.ZipFile(io.BytesIO(z.read(n))) as interno:
                        documentos.extend(io.BytesIO(interno.read(a)) for a in interno.namelist()
                                          if a.lower().endswith(".docx"))
        for doc in documentos:
            with zipfile.ZipFile(doc) as w:
                root = ET.fromstring(w.read("word/document.xml"))
            for row in root.findall(".//{*}tr"):
                celdas = [" ".join("".join(t.text or "" for t in p.findall(".//{*}t"))
                                   for p in c.findall(".//{*}p")).strip() for c in row.findall("./{*}tc")]
                if len(celdas) > 1 and re.fullmatch(
                        r"plazo (máximo )?para el ree?mbolso de las participaciones\.?",
                        " ".join(celdas[0].lower().split())):
                    return " ".join(celdas[1].split())
    return ""


def inmuebles(path):
    if not path.exists():
        return {}
    libro = openpyxl.load_workbook(path, read_only=True, data_only=True)
    cortes = defaultdict(list)
    for r in libro["Inmuebles"].values:
        if len(r) >= 32 and isinstance(r[2], date):
            cortes[r[2]].append(r)
    if not cortes:
        return {}
    fecha = max(cortes)
    filas = cortes[fecha]
    resultado = dict(CorteInmuebles=str(fecha)[:10], Inmuebles=len(filas),
                     MonedaInmuebles=filas[0][3], MesesInmuebles=len(cortes))
    if all(r[21] is not None and r[29] is not None for r in filas) and sum(r[21] for r in filas):
        resultado["OcupacionPorAreaPct"] = round(
            100 * sum(r[21] * r[29] for r in filas) / sum(r[21] for r in filas), 4)
    if len({r[3] for r in filas}) == 1 and all(r[27] is not None for r in filas):
        resultado["Top5InmueblesValorLibrosPct"] = concentracion([r[27] for r in filas])
    return resultado


def comunes(f):
    carpeta = ROOT / f["Carpeta"]
    ficha = json.loads((carpeta / "ficha.json").read_text(encoding="utf-8"))
    if ficha["Codigo"] != f["Codigo"]:
        raise ValueError(f["Codigo"])
    riesgo = ficha["Riesgo"]
    vigentes = riesgo["Calificaciones_Vigentes"] or []
    participacion = ficha["Características de los valores de participación"]
    minimos = ficha["Mínimos"]
    datos = dict(SAFI=f["SAFI"], Fondo=f["Fondo"], Codigo=f["Codigo"], Serie="",
                 Moneda=participacion["Moneda Suscripción/Redención de Participaciones"],
                 Tipo=f["Tipo"], Objetivo=ficha["Tipo de objetivo"], Reembolso=ficha["Reembolso"],
                 Autorizacion=ficha["Inscripcion"]["Fecha de Autorización"][:10],
                 CorteFicha=ficha["Consulta"], InversionMinima=minimos["Mínimo Inversión"],
                 AporteAdicionalMinimo=minimos["Aportes Adicionales"], SaldoMinimo=minimos["Saldo Mínimo"],
                 MonedaCartera=ficha["Moneda Cartera de Inversión"], Renta=ficha["Tipo Renta Inversión"],
                 ComisionMaxActivoPct=None if ficha["Comisiones de Administración"] else
                 ficha["% Comisión Máxima S/Activo Neto"],
                 ComisionesPorTramo=json.dumps(ficha["Comisiones de Administración"], ensure_ascii=False)
                 if ficha["Comisiones de Administración"] else "",
                 ComisionMaxRendimientoPct=ficha["% Comisión Máxima S/Rendimiento"],
                 ComisionEntradaPct=ficha["% Comisión de Entrada"],
                 ComisionesSalida=json.dumps(ficha["Comisiones de Salida"], ensure_ascii=False)
                 if ficha["Comisiones de Salida"] else "",
                 Calificacion=" | ".join(x["Calificación"] for x in vigentes),
                 Calificadora=" | ".join(x["Calificadora"] for x in vigentes),
                 FechaCalificacion=" | ".join(x["Fecha del Consejo"][:10] for x in vigentes),
                 NotaRiesgo=riesgo["NotaAusenciaCalificacion"],
                 CalificacionesHistoricas=len(riesgo["Calificaciones_Historicas"] or []),
                 Carpeta=f["Carpeta"])
    archivos = sorted(carpeta.glob("Cartera-*.csv"))
    datos.update(CorteCartera="", Emisores="", Top5EmisoresCarteraFinancieraPct="",
                 CorteInmuebles="", MesesInmuebles="", MonedaInmuebles="", Inmuebles="",
                 OcupacionPorAreaPct="", Top5InmueblesValorLibrosPct="")
    if archivos:
        cartera = leer(archivos[-1])
        emisores = Counter()
        for r in cartera:
            emisores[r["Nombre Emisor"]] += float(r["Valor de Mercado"] or 0)
        datos.update(CorteCartera=cartera[0]["Fecha Cartera"][:10], Emisores=len(emisores))
        if len({r["Moneda título"] for r in cartera}) == 1 and all(r["Valor de Mercado"] for r in cartera):
            datos["Top5EmisoresCarteraFinancieraPct"] = concentracion(list(emisores.values()))
    datos.update(inmuebles(carpeta / "inmobiliario.xlsx"))
    operaciones = leer(carpeta / "negociaciones.csv")
    distribuciones = leer(carpeta / "distribuciones.csv")
    informes = leer(carpeta / "historial.csv")
    periodos = sorted({x["Periodo"] for x in informes if x["Archivo"]})
    datos.update(TrimestresDescargados=len(periodos), PrimerTrimestre=periodos[0] if periodos else "",
                 UltimoTrimestre=periodos[-1] if periodos else "")
    datos.update(PlazoReembolsoProspecto=reembolso(carpeta, f["Prospecto"]),
                 ObservacionProspecto=f["Observaciones"] if "vigencia" in f["Observaciones"] else "",
                 UltimaNegociacion="", OperacionesUltimos12Meses="", CorteNegociaciones="",
                 UltimaDistribucion=distribuciones[-1]["Fecha"] if distribuciones else "")
    anteriores = sorted(carpeta.glob("ProspectoAnterior-*.zip"))
    if anteriores and not datos["PlazoReembolsoProspecto"]:
        datos["PlazoReembolsoProspecto"] = reembolso(carpeta, anteriores[-1].name)
        datos["ObservacionProspecto"] = f"Plazo histórico de {anteriores[-1].name}; vigencia sin confirmar"
    if operaciones:
        corte = date.fromisoformat(ficha["Consulta"]).replace(day=1) - timedelta(days=1)
        fin = corte + timedelta(days=1)
        inicio = fin.replace(year=fin.year - 1)
        datos.update(UltimaNegociacion=operaciones[-1]["Fecha"], CorteNegociaciones=corte,
                     OperacionesUltimos12Meses=sum(inicio.isoformat() <= r["Fecha"] <= corte.isoformat()
                                                   for r in operaciones))
    return datos


def compuesto(tasas, corte, n, autorizado):
    # Una sola tasa de 12 meses por aniversario, nunca 12 tasas móviles superpuestas.
    if corte.year - n < autorizado.year:
        return "", ""
    factores, fechas = [], []
    for i in range(n):
        objetivo = date(corte.year - i, corte.month, corte.day)
        dia = next((objetivo - timedelta(days=j) for j in range(5)
                    if objetivo - timedelta(days=j) in tasas), None)
        if not dia or tasas[dia] <= -100:
            return "", ""
        factores.append(1 + tasas[dia] / 100)
        fechas.append(dia.isoformat())
    if autorizado > date(corte.year - n, corte.month, corte.day):
        return "", ""
    return round(100 * (math.prod(factores) ** (1 / n) - 1), 4), ";".join(fechas)


def variacion(filas):
    precios = {date.fromisoformat(r["Fecha"][:10]): float(r["Valor Participacion"])
               for r in filas if r["Valor Participacion"] and float(r["Valor Participacion"]) > 0}
    resultado = dict(InicioValor="", FinValor="", CaidaMaxValorPct="", FechaPico="",
                     FechaValle="", Recuperacion="", VolatilidadValorAnualizadaPct="", NotaValor="")
    if len(precios) < 2:
        return resultado
    dias = sorted(precios)
    resultado.update(InicioValor=dias[0], FinValor=dias[-1])
    # Un desdoblamiento de participaciones no es una pérdida patrimonial.
    if any(not 0.5 < precios[b] / precios[a] < 2 for a, b in zip(dias, dias[1:])):
        resultado["NotaValor"] = "Salto de escala: se omiten caída y volatilidad"
        return resultado
    pico = inicio = valle = dias[0]
    caida = 0
    cambios = []
    for anterior, d in zip(dias, dias[1:]):
        if precios[d] >= precios[pico]:
            pico = d
        perdida = precios[d] / precios[pico] - 1
        if perdida < caida:
            inicio, valle, caida = pico, d, perdida
        if (d - anterior).days <= 7:
            cambios.append(precios[d] / precios[anterior] - 1)
    resultado.update(CaidaMaxValorPct=round(100 * caida, 4),
                     NotaValor="Valor de participación sin ajuste por distribuciones")
    if caida:
        recuperado = next((d for d in dias if d > valle and precios[d] >= precios[inicio]), "")
        resultado.update(FechaPico=inicio, FechaValle=valle, Recuperacion=recuperado)
    if len(cambios) >= 30:
        resultado["VolatilidadValorAnualizadaPct"] = round(100 * stdev(cambios) * math.sqrt(252), 4)
    return resultado


def indicadores(f):
    base = comunes(f)
    carpeta = ROOT / f["Carpeta"]
    diario = leer(carpeta / "diario.csv")
    quincenal = leer(carpeta / "quincenal.csv")
    activos = next((r for r in reversed(quincenal) if r["FuenteActivos"]), {})
    base.update(CorteActivo=activos.get("Fecha"), ActivoNetoFondoMilesCRC=activos.get("ActivoNetoMilesCRC"),
                EndeudamientoPct=activos.get("EndeudamientoPct"), Cuentas=activos.get("Cuentas"))
    series = sorted({r["Serie"] for r in diario if r["Fecha"] == diario[-1]["Fecha"] and r["Serie"]}) or [""]
    for serie in series:
        dias = [r for r in diario if r["Serie"] == serie]
        quincenas = [r for r in quincenal if r["Serie"] == serie]
        ultimo = dias[-1] if dias else {}
        comision = next((r for r in reversed(quincenas) if r["FuenteRendimiento"]), {})
        riesgo = next((r for r in reversed(quincenas) if r["FuenteRiesgo"]), {})
        tasas = {date.fromisoformat(r["Fecha"]): float(r["Total12mPct"])
                 for r in quincenas if r["Total12mPct"] and r["FuenteRendimiento"].startswith("CAFI")}
        tasas.update({date.fromisoformat(r["Fecha"][:10]): float(r["Rend. Total Ult 12Meses"])
                      for r in dias if r["Rend. Total Ult 12Meses"]})
        fila = dict(base, Serie=serie, CorteDiario=ultimo.get("Fecha", "")[:10],
                    ISIN=ultimo.get("Isin"), MonedaISO=ultimo.get("Código Moneda"),
                    ValorParticipacion=ultimo.get("Valor Participacion"),
                    ActivoNetoSerieMilesMoneda=ultimo.get("Activo Neto (en miles)"),
                    Rendimiento30dPct=ultimo.get("Rend.Ult.30dias"),
                    RendimientoTotal12mPct=ultimo.get("Rend. Total Ult 12Meses"),
                    RendimientoLiquido12mPct=ultimo.get("Rend. Liq. Ult 12 Meses"),
                    ComisionAdministracionActivoPct=ultimo.get("Comision S/ActivoNeto"),
                    ComisionSobreRendimientoPct=comision.get("ComisionRendimientoPct"),
                    CorteComisionRendimiento=comision.get("Fecha") if comision.get("ComisionRendimientoPct") else "",
                    PrimeraTasa12m=min(tasas, default=""), CorteRiesgo=riesgo.get("Fecha"),
                    DuracionAnios=riesgo.get("DuracionAnios"),
                    DuracionModificadaAnios=riesgo.get("DuracionModificadaAnios"),
                    PermanenciaAnios=riesgo.get("PermanenciaAnios"),
                    Desviacion12m=riesgo.get("Desviacion12m"),
                    AjustadoRiesgo12m=riesgo.get("AjustadoRiesgo12m"))
        # Usar el último fin de mes completo para alinear datos diarios y quincenales.
        hoy = date.fromisoformat(fila["CorteDiario"]) if dias else None
        corte = hoy.replace(day=1) - timedelta(days=1) if hoy else None
        fila["NotaRendimiento"] = "" if dias else "Sin serie diaria"
        if dias and (hoy - date.fromisoformat(dias[0]["Fecha"][:10])).days < 365:
            fila["NotaRendimiento"] = "Sin doce meses observados; tasa publicada solo en diario.csv"
            fila["RendimientoTotal12mPct"] = fila["RendimientoLiquido12mPct"] = ""
        elif dias and not fila["RendimientoTotal12mPct"]:
            fila["NotaRendimiento"] = "Sin tasa publicada en el corte diario"
        if corte and corte.month == 2 and corte.day == 29:
            corte = corte.replace(day=28)
        autorizado = date.fromisoformat(base["Autorizacion"])
        if tasas:
            autorizado = max(autorizado, min(tasas))
        for n in (3, 5, 10):
            tasa, fechas = compuesto(tasas, corte, n, autorizado) if corte else ("", "")
            fila[f"AnualizadoEstimado{n}aPct"] = tasa
            fila[f"Cortes{n}a"] = fechas
        fila.update(variacion(dias))
        yield fila


def publicar(filas, fondos):
    campos = """Fondo Codigo Serie Moneda Tipo Objetivo Reembolso Autorizacion CorteDiario
        InversionMinima AporteAdicionalMinimo ComisionMaxActivoPct ComisionEntradaPct
        ComisionAdministracionActivoPct ComisionesSalida
        Calificacion Calificadora FechaCalificacion NotaRiesgo RendimientoTotal12mPct
        AnualizadoEstimado3aPct AnualizadoEstimado5aPct AnualizadoEstimado10aPct
        CaidaMaxValorPct VolatilidadValorAnualizadaPct NotaValor NotaRendimiento
        InicioValor FinValor MedianaGrupo12mPct EndeudamientoPct CorteActivo
        OcupacionPorAreaPct CorteInmuebles Top5EmisoresCarteraFinancieraPct CorteCartera
        DuracionAnios CorteRiesgo OperacionesUltimos12Meses CorteNegociaciones""".split()
    datos = [dict(SAFI=(ROOT / r["Carpeta"]).parent.name, **{k: r[k] for k in campos}) for r in filas]
    carteras = {}
    for r in filas:
        if r["Codigo"] not in carteras:
            carteras[r["Codigo"]] = componer(r, ROOT / r["Carpeta"], leer, fondos[r["Codigo"]])
    # Un script local se puede abrir desde file: sin hacer una petición HTTP.
    path = ROOT / "docs" / "fondos.js"
    path.parent.mkdir(exist_ok=True)
    tmp = path.with_suffix(".tmp")
    contenido = json.dumps(datos, ensure_ascii=False, default=str, indent=2)
    composicion = json.dumps(carteras, ensure_ascii=False, indent=2)
    tmp.write_text(f"window.fondosCR = {contenido};\nwindow.carterasCR = {composicion};\n", encoding="utf-8")
    tmp.replace(path)


def generar():
    fondos = leer(ROOT / "fondos.csv")
    filas = [fila for f in fondos for fila in indicadores(f)]
    grupos = defaultdict(lambda: defaultdict(list))
    def clave(r):
        return r["Objetivo"], r["Moneda"], r["Reembolso"], r["CorteDiario"]

    for r in filas:
        if r["RendimientoTotal12mPct"]:
            grupos[clave(r)][r["Codigo"]].append(float(r["RendimientoTotal12mPct"]))
    for r in filas:
        grupo = grupos[clave(r)]
        r["FondosComparablesIncluidoEste"] = len(grupo)
        r["MedianaGrupo12mPct"] = round(median(median(v) for v in grupo.values()), 4) if len(grupo) >= 3 else ""
    escribir("indicadores.csv", filas)
    publicar(filas, {f["Codigo"]: f for f in fondos})
    print(f"{len(filas)} filas; {len({x['Codigo'] for x in filas})} fondos")


if __name__ == "__main__":
    generar()
