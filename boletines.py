"""Fuentes públicas de la SUGEVAL: exportación de tablas y boletines de CAFI."""
import csv
import io
import json
import re
import calendar
from collections import defaultdict
import zipfile
from datetime import date, timedelta
from urllib.parse import urljoin

import openpyxl
import requests
import xlrd
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright

from actualizar import BASE, ROOT, Consulta, escribir

CAFI = "https://www.fondoscostarica.com/estadisticas/fondos-financieros/"
CACHE = ROOT / "boletines"


def exportar(informe, indices, periodos):
    CACHE.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        page = browser.new_page()
        page.goto(BASE + "InformesEstadisticas/" + informe, wait_until="domcontentloaded")
        page.wait_for_function("window.powerbi && document.querySelector('#reportContainer iframe')")
        page.wait_for_timeout(9000)
        page.evaluate("""async () => {
          window.reporte = powerbi.get(document.querySelector('#reportContainer'));
          window.paginas = await reporte.getPages();
          return paginas.map(p=>p.displayName);
        }""")
        for index in indices:
            page.evaluate("""async i => {
              let pagina = paginas[i];
              await pagina.setActive();
              window.objetos = await pagina.getVisuals();
            }""", index)
            page.wait_for_timeout(3000)
            for inicio, fin in periodos:
                path = CACHE / f"{informe}-{index}-{inicio}.csv"
                if path.exists() and date.fromisoformat(fin) < date.today() - timedelta(days=35):
                    continue
                page.evaluate("""async ([desde,hasta,diario])=>{
                  const conditions=[{operator:'GreaterThanOrEqual',value:desde+'T00:00:00.000Z'},
                         {operator:'LessThan',value:hasta+'T00:00:00.000Z'}];
                  if(!diario){
                    let v=objetos.find(v=>v.type==='tableEx');
                    await v.setFilters([{$schema:'http://powerbi.com/product/schema#advanced',
                      target:{table:'Calendario DAX',column:'Date'},filterType:0,logicalOperator:'And',conditions}]);
                    return;
                  }
                  for(let v of objetos.filter(v=>v.type==='slicer')){
                    let s=await v.getSlicerState();
                    if(s.targets[0]?.column==='Date'){
                      await v.setSlicerState({filters:[{$schema:'http://powerbi.com/product/schema#advanced',
                        target:s.targets[0],filterType:0,logicalOperator:'And',conditions}]});
                      return;
                    }
                  }
                  throw Error('No se encontró el filtro de fecha');
                }""", [inicio, fin, informe == "InformesDiarios"])
                page.wait_for_timeout(2200)
                data = page.evaluate("""async () => {
                  let v=objetos.find(v=>v.type==='tableEx');
                  return (await v.exportData(0,30000)).data;
                }""")
                rows = list(csv.reader(io.StringIO(data)))[1:]
                if not rows:
                    print(inicio, "sin datos", flush=True)
                    continue
                if len(rows) >= 29999:
                    raise ValueError("Exportación truncada: " + inicio)
                if informe == "InformesDiarios":
                    fechas = sorted({r[0][:10] for r in rows if r})
                    if fechas[0] < inicio or fechas[-1] >= fin:
                        raise ValueError(f"Filtro incorrecto: {inicio} {fechas[0]} {fechas[-1]}")
                print(index, inicio, len(rows), flush=True)
                tmp = path.with_suffix(".tmp")
                tmp.write_text(data, encoding="utf-8-sig", newline="")
                tmp.replace(path)
        browser.close()


def diarios():
    periodos = []
    for anio in range(date.today().year, 2020, -1):
        for mes in (7, 1):
            inicio = date(anio, mes, 1)
            fin = date(anio + 1, 1, 1) if mes == 7 else date(anio, 7, 1)
            if inicio <= date.today():
                periodos.append((inicio.isoformat(), fin.isoformat()))
    exportar("InformesDiarios", [4], periodos)


def archivos_cafi():
    CACHE.mkdir(exist_ok=True)
    r = requests.get(CAFI, timeout=60)
    r.raise_for_status()
    for a in BeautifulSoup(r.content, "html.parser").select("a[href]"):
        url = urljoin(CAFI, a["href"])
        if not url.lower().endswith((".xls", ".xlsx", ".zip")):
            continue
        path = CACHE / ("CAFI-" + "-".join(url.split("/")[-3:]))
        if not path.exists():
            respuesta = requests.get(url, timeout=60)
            respuesta.raise_for_status()
            path.write_bytes(respuesta.content)
        if path.suffix == ".zip":
            with zipfile.ZipFile(path) as z:
                for n in z.namelist():
                    if n.lower().endswith((".xls", ".xlsx")):
                        yield path.name + ":" + n, z.read(n)
        else:
            yield path.name, path.read_bytes()


def libros():
    meses = "enero febrero marzo abril mayo junio julio agosto setiembre octubre noviembre diciembre".split()
    for nombre, b in archivos_cafi():
        if b.startswith(b"PK"):
            w = openpyxl.load_workbook(io.BytesIO(b), read_only=True, data_only=True)
            hojas = [list(s.iter_rows(values_only=True)) for s in list(w)[2:]]
            w.close()
        else:
            w = xlrd.open_workbook(file_contents=b, logfile=io.StringIO())
            hojas = [[s.row_values(i) for i in range(s.nrows)] for s in w.sheets()[2:]]
        dia, mes, anio = re.search(r"(\d+) de (\w+) de (\d{4})", str(hojas[1][:12]).lower()).groups()
        fecha = date(int(anio), meses.index(mes.replace("septiembre", "setiembre")) + 1, int(dia))
        yield fecha.isoformat(), nombre, hojas


def quincenas(fechas):
    cortes = []
    for anio in range(2022, date.today().year + 1):
        for mes in range(1, 13):
            for dia in (15, calendar.monthrange(anio, mes)[1]):
                d = date(anio, mes, dia)
                if d <= date.today() and d.isoformat() not in fechas:
                    cortes.append((d.isoformat(), (d + timedelta(days=1)).isoformat()))
    if cortes:
        exportar("BoletinFondosInversion", [2, 3, 4, 5], cortes[::-1])
    exportar("BoletinFondosInversion", [7], [(f"{y}-01-01", f"{y+1}-01-01")
                                           for y in range(2021, date.today().year + 1)])


def cartera():
    s = Consulta("InformesEstadisticas/CarteraCompletaQuincenal")
    hoy = date.today()
    corte = hoy.replace(day=15) if hoy.day > 15 else hoy.replace(day=1) - timedelta(days=1)
    for _ in range(3):
        path = CACHE / f"Cartera-{corte}.xlsx"
        if path.exists():
            return path
        a = dict(s.params, NumQuincena="1" if corte.day == 15 else "2", NumMes=str(corte.month),
                 Annio=str(corte.year), TiposFI="", SociedadesAdm="", FondosInversion="")
        r = s.post("ExportarExcel/" + s.alias, nombreArchivo="Cartera.xlsx", parametros=json.dumps(a),
                   urlParametros=",".join(a.values()), esEspecial="false")
        if r.content.startswith(b"PK"):
            w = openpyxl.load_workbook(io.BytesIO(r.content), read_only=True, data_only=True)
            muestra = list(w.active.iter_rows(max_row=101, values_only=True))
            if any(muestra[-1]) and corte.strftime("%d/%m/%Y") in str(muestra[:8]):
                path.write_bytes(r.content)
                return path
        corte = corte.replace(day=15) if corte.day != 15 else corte.replace(day=1) - timedelta(days=1)
    raise ValueError("No se encontró la cartera financiera")


def grupo(fondos, codigo, archivo, filas):
    if codigo in fondos and filas:
        escribir(ROOT / fondos[codigo]["Carpeta"] / archivo, filas)


def inmobiliarios():
    consulta = Consulta("InformacionFinanciera/InformacionInmobiliaria")
    with (ROOT / "fondos.csv").open(encoding="utf-8-sig") as f:
        fondos = [r for r in csv.DictReader(f) if r["Tipo"] == "INMOBILIARIO"]
    for f in fondos:
        path = ROOT / f["Carpeta"] / "inmobiliario.xlsx"
        a = dict(consulta.params, IdFondoInversion=f["Codigo"], checkInfoReciente="FALSE",
                 FechaDesde="2006-01-01", FechaHasta=date.today().isoformat())
        try:
            r = consulta.post("ExportarExcel/" + consulta.alias, nombreArchivo="Inmobiliaria.xlsx",
                              parametros=json.dumps(a), urlParametros=",".join(a.values()), esEspecial="false")
            libro = openpyxl.load_workbook(io.BytesIO(r.content), read_only=True, data_only=True)
            if "Inmuebles" not in libro.sheetnames:
                raise ValueError("Sin hoja de inmuebles")
            tmp = path.with_suffix(".tmp")
            tmp.write_bytes(r.content)
            tmp.replace(path)
        except (requests.RequestException, zipfile.BadZipFile, ValueError) as e:
            print(f["Codigo"], e, flush=True)


def distribuir(fondos):
    diario = defaultdict(list)
    for path in sorted(CACHE.glob("InformesDiarios-4-*.csv")):
        with path.open(encoding="utf-8-sig") as f:
            for r in csv.DictReader(f):
                codigo = r["Identificador"].strip()
                if codigo in fondos:
                    diario[codigo].append(r)
    for codigo, filas in diario.items():
        grupo(fondos, codigo, "diario.csv", sorted(filas, key=lambda x: (x["Fecha"], x["Serie"])))
    distribuir_cartera(fondos)


def distribuir_cartera(fondos):
    posiciones = defaultdict(list)
    # La exportación quincenal sustituye los signos monetarios en códigos antiguos.
    alias = defaultdict(list)
    for codigo in fondos:
        alias[codigo.replace("$", "d").replace("¢", "c")].append(codigo)
    archivo = max(CACHE.glob("Cartera-*.xlsx"))
    libro = openpyxl.load_workbook(archivo, read_only=True, data_only=True)
    rows = libro.active.values
    header = next(r for r in rows if "Código FI" in r)
    campos = ["Código FI", "Fecha Cartera", "Código ISIN", "Nombre Emisor", "Nombre  Instrumento",
              "Moneda título", "Calificación", "Vencimiento", "Valor de Mercado", "Indicador Reporto",
              "Nemotécnico Emisor", "Tipo de Título"]
    indices = [header.index(k) for k in campos]
    for r in rows:
        if len(r) <= max(indices):
            continue
        codigo = str(r[indices[0]]).strip()
        if codigo not in fondos and len(alias[codigo]) == 1:
            codigo = alias[codigo][0]
        if codigo in fondos:
            posicion = dict(zip(campos, [r[i] for i in indices]))
            posicion["Código FI"] = codigo
            posiciones[codigo].append(posicion)
    libro.close()
    for codigo, filas in posiciones.items():
        grupo(fondos, codigo, archivo.stem + ".csv", filas)


def procesar(fondos, online):
    tablas = defaultdict(dict)
    pagos = defaultdict(dict)
    ventas = defaultdict(dict)

    def agregar(fecha, fuente, tipo, r, k, monto=9):
        codigo = str(r[k]).strip()
        if codigo not in fondos:
            return
        v = [x.strip() if isinstance(x, str) else x for x in r[k+1:]]
        if tipo in (5, 7):
            d = r[1 if tipo == 7 else 0]
            if isinstance(d, (float, int)):
                d = xlrd.xldate_as_datetime(d, 0)
            dia = str(d)[:10]
            if tipo == 7:
                operacion = str(r[0]).removesuffix(".0")
                ventas[codigo][operacion] = dict(Fecha=dia, Operacion=operacion, ISIN=r[2],
                    Moneda=r[3], ValorTransado=r[monto], Precio=r[monto+1], Fuente=fuente)
            else:
                pagos[codigo][dia, v[0]] = dict(Fecha=dia, ISIN=v[0], TotalDistribuido=r[monto], Fuente=fuente)
            return
        serie = (v[0] if tipo in (3, 6) else v[3] if tipo == 4 and len(v) >= 8 else "") or ""
        fila = tablas[codigo].setdefault((fecha, serie), dict(
            Fecha=fecha, Serie=serie, Moneda=r[0], Reembolso=r[1], Objetivo=r[2],
            ActivoNetoMilesCRC="", EndeudamientoPct="", Cuentas="", Total30dPct="",
            Total12mPct="", Liquido12mPct="", ComisionActivoPct="", ComisionRendimientoPct="",
            DuracionAnios="", DuracionModificadaAnios="", PermanenciaAnios="",
            AjustadoRiesgo12m="", Desviacion12m="", FuenteActivos="", FuenteRendimiento="", FuenteRiesgo=""))
        if tipo == 2:
            deuda = v[2]
            if isinstance(deuda, (float, int)):
                deuda = round(deuda * 100, 8)
            elif deuda:
                deuda = deuda.rstrip(" %")
            fila.update(ActivoNetoMilesCRC=v[1], EndeudamientoPct=deuda, Cuentas=v[3], FuenteActivos=fuente)
        elif tipo == 3:
            fila.update(Total30dPct=v[1], Total12mPct=v[3], Liquido12mPct=v[4],
                        ComisionActivoPct=v[5], ComisionRendimientoPct=v[6], FuenteRendimiento=fuente)
        else:
            if tipo == 4:
                fila.update(DuracionAnios=v[0], DuracionModificadaAnios=v[1], PermanenciaAnios=v[2])
            if len(v) >= 5:
                fila.update(AjustadoRiesgo12m=v[-3], Desviacion12m=v[-1])
            fila["FuenteRiesgo"] = fuente

    fechas = set()
    for fecha, nombre, hojas in libros():
        fechas.add(fecha)
        for hoja in hojas:
            for i, header in enumerate(hoja[:35]):
                if "CÓDIGO_FDO" in header and "Valor Transado" in header:
                    for r in hoja[i+1:]:
                        agregar(fecha, nombre, 7, r, header.index("CÓDIGO_FDO"), header.index("Valor Transado"))
                    break
                if "CÓDIGO FONDO" not in header:
                    continue
                k = header.index("CÓDIGO FONDO")
                tipo = {"ACTIVOS TOTALES (2)": 2, "SERIE": 3 if len(header)-k == 8 else 6,
                        "DURACION (AÑOS) (2)": 4, "ISIN": 5}.get(header[k+1])
                if tipo:
                    for r in hoja[i+1:]:
                        agregar(fecha, nombre, tipo, r, k, header.index("MONEDA") + 1 if tipo == 5 else 9)
                break
    if online:
        quincenas(fechas)
    for archivo in sorted(CACHE.glob("BoletinFondosInversion-*.csv")):
        _, indice, fecha = archivo.stem.split("-", 2)
        with archivo.open(encoding="utf-8-sig") as f:
            reader = csv.reader(f)
            next(reader)
            for r in reader:
                agregar(fecha, archivo.name, int(indice), r, 3 if indice == "5" else 6)
    for codigo, filas in tablas.items():
        grupo(fondos, codigo, "quincenal.csv", [filas[k] for k in sorted(filas)])
    for codigo, filas in pagos.items():
        grupo(fondos, codigo, "distribuciones.csv", [filas[k] for k in sorted(filas)])
    for codigo, filas in ventas.items():
        grupo(fondos, codigo, "negociaciones.csv", sorted(filas.values(), key=lambda r: r["Fecha"]))


def actualizar_series(online=True):
    with (ROOT / "fondos.csv").open(encoding="utf-8-sig") as f:
        fondos = {r["Codigo"]: r for r in csv.DictReader(f)}
    if online:
        diarios()
        cartera()
        inmobiliarios()
    distribuir(fondos)
    procesar(fondos, online)
