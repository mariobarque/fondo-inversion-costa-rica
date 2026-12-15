"""Descarga de fondos nacionales inscritos en el RNVI de Costa Rica."""
import argparse
import csv
import io
import json
import re
import time
import zipfile
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

import requests
from bs4 import BeautifulSoup

BASE = "https://serviciosexternos.sugeval.fi.cr/RNVIWeb/"
ROOT = Path(__file__).resolve().parent
FONDOS = "Productos/FondosInversionesEN"
PROSPECTOS = "MenuPrincipal/ProspectosFondos"
INFORMES = "InformacionFinanciera/InformeTrimesFondosInversion"


class Consulta:
    def __init__(self, pagina):
        self.session = requests.Session()
        page = self.session.get(BASE + pagina, timeout=45)
        page.raise_for_status()
        self.session.headers.update({"Referer": page.url, "X-Requested-With": "XMLHttpRequest"})
        form = BeautifulSoup(page.content, "html.parser").select_one("#formConsultaPrincipal")
        self.token = form.select_one('input[name="__RequestVerificationToken"]')["value"]
        self.alias = form["data-alias-consulta"]
        fields = sorted(form.select("[data-parameter-order][id]"),
                        key=lambda e: int(e["data-parameter-order"] or 0))
        self.params = {
            e["id"]: e.get("data-value-on", e.get("value", e.get("data-control-default-value", "0")))
            for e in fields
        }

    def post(self, action, **data):
        data["__RequestVerificationToken"] = self.token
        for attempt in range(3):
            try:
                response = self.session.post(BASE + "BackendAPI/" + action, data=data, timeout=60)
                response.raise_for_status()
                return response
            except requests.RequestException:
                if attempt == 2:
                    raise
                time.sleep(2 ** (attempt + 1))

    def listar(self, **filtros):
        params = {**self.params, **filtros}
        response = self.post("ObtenerDatosPrincipal/" + self.alias,
                             parametros=json.dumps(params), esGet="false",
                             **{"urlParametros[]": list(params.values())})
        return json.loads(response.json())

    def documentos(self, row, tipo):
        return json.loads(self.post("ObtenerProspecto", origen="F", tipo=tipo,
                                    id=row["IdProducto"].strip(),
                                    referenciaGED=row["ReferenciaGED"]).json())


def limpio(text):
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]', "-", " ".join(text.split())).strip(". ")


def clave(sociedad, nombre):
    return tuple(" ".join(x.upper().split()) for x in (sociedad, nombre))


def guardar(path, consulta, accion, **params):
    for ext in (".pdf", ".zip", ".docx", ".doc"):
        existente = path.with_suffix(ext)
        if existente.exists() and existente.stat().st_size:
            return existente.name, 0
    data = consulta.post(accion, **params).content
    if data.startswith(b"PK"):
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                if not z.namelist() or z.testzip():
                    raise ValueError("ZIP vacío o dañado")
                path = path.with_suffix(".docx" if "word/document.xml" in z.namelist() else ".zip")
        except zipfile.BadZipFile as e:
            raise ValueError("ZIP incompleto") from e
    elif data.startswith(bytes.fromhex("D0CF11E0A1B11AE1")):
        path = path.with_suffix(".doc")
    elif b"%PDF-" not in data[:1024] or b"%%EOF" not in data[-4096:]:
        raise ValueError(f"Formato no reconocido o incompleto ({len(data)} bytes)")
    tmp = path.with_suffix(".part")
    tmp.write_bytes(data)
    tmp.replace(path)
    return path.name, 1


def prospecto(consulta, row, carpeta, notas):
    documentos = [s["_Contenido"] for s in consulta.documentos(row, "V") or []
                  if s["_Nombre"] == "Datos del Documento"]
    if not documentos:
        historial = [x for s in consulta.documentos(row, "H") or []
                     if s["_Nombre"] == "Prospectos" for x in s["_Contenido"]]
        ultimo = max(historial, key=lambda x: x["Fecha de Registro"])
        doc = consulta.post("ObtenerReferenciaGED", referencia=ultimo["ReferenciaGED"],
                            vigenteHistorico="", urlArchivo64="")
        documentos = [json.loads(doc.json())]
        notas.append("Último prospecto del historial: " + ultimo["Fecha de Registro"][:10]
                     + " (vigencia sin confirmar)")
    archivos = []
    nuevos = 0
    for doc in documentos:
        for n, adjunto in enumerate(doc["Archivos Adjuntos"], 1):
            version = limpio(f"{doc['Periodo']}-{doc['No.de registro']}-{n}")
            path = carpeta / f"Prospecto-{version}.pdf"
            archivo, nuevo = guardar(path, consulta, "DescargarArchivos",
                                     urlArchivo64=adjunto["UrlArchivo"], nombreArchivo="")
            nuevos += nuevo
            archivos.append(archivo)
    if not archivos:
        raise ValueError("Sin adjuntos vigentes")
    for nombre in archivos:
        if not nombre.endswith(".zip"):
            continue
        with zipfile.ZipFile(carpeta / nombre) as z:
            nombres = [x.lower() for x in z.namelist()]
        if any("acuse" in x for x in nombres) and not any(x.endswith((".docx", ".doc")) for x in nombres):
            historial = [x for s in consulta.documentos(row, "H") or []
                         if s["_Nombre"] == "Prospectos" for x in s["_Contenido"]]
            for v in sorted(historial, key=lambda x: x["Fecha de Registro"], reverse=True):
                anterior = json.loads(consulta.post("ObtenerReferenciaGED", referencia=v["ReferenciaGED"],
                                      vigenteHistorico="", urlArchivo64="").json())
                if not anterior or any(str(anterior["No.de registro"]) == str(d["No.de registro"])
                                       and anterior["Periodo"] == d["Periodo"] for d in documentos):
                    continue
                fecha = v["Fecha de Registro"][:10]
                for i, adjunto in enumerate(anterior["Archivos Adjuntos"], 1):
                    path = carpeta / f"ProspectoAnterior-{fecha}-{i}.pdf"
                    _, nuevo = guardar(path, consulta, "DescargarArchivos",
                                       urlArchivo64=adjunto["UrlArchivo"], nombreArchivo="")
                    nuevos += nuevo
                notas.append(f"Acuse en el paquete vigente; versión anterior {fecha} sin vigencia confirmada")
                break
    return "; ".join(archivos), nuevos


def escribir(nombre, filas):
    path = ROOT / nombre
    tmp = path.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(filas[0]))
        writer.writeheader()
        writer.writerows(filas)
    try:
        tmp.replace(path)
    except PermissionError:
        tmp.unlink(missing_ok=True)
        raise PermissionError(f"Cerrá {path.name} antes de actualizarlo") from None


def fichas():
    consulta = Consulta(FONDOS)
    productos = {r["IdProducto"].strip(): r for r in consulta.listar()}
    with (ROOT / "fondos.csv").open(encoding="utf-8-sig") as f:
        fondos = list(csv.DictReader(f))

    def descargar(f):
        row = productos[f["Codigo"]]
        valores = [str(x or "").strip() for x in row.values()]
        respuesta = consulta.post("ObtenerDatosDetalle/" + consulta.alias,
                                  **{"parametros[]": valores})
        datos = {x["_Nombre"]: x["_Contenido"] for x in json.loads(respuesta.json())}
        info = datos["Mas_Datos"]
        ficha = {k: v for k, v in info.items() if k not in
                 ("Comité de Inversión", "Gestores del Portafolio", "Garantes")}
        ficha["Inscripcion"] = datos["Informacion_General"]["Datos de la Inscripción"]
        ficha["Riesgo"] = datos["Calificaciones"]
        ficha["Consulta"] = date.today().isoformat()
        ficha["Codigo"] = f["Codigo"]
        path = ROOT / f["Carpeta"] / "ficha.json"
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(ficha, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(path)

    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(descargar, fondos))


def historial(t, fila):
    codigo = fila["Codigo"]
    carpeta = ROOT / fila["Carpeta"]
    destino = carpeta / "historial"
    destino.mkdir(exist_ok=True)
    registros = {}
    # El RNVI limita el intervalo de la consulta. El código evita homónimos.
    for inicio in range(date.today().year, 2005, -20):
        datos = t.listar(IdFondo=codigo, checkInfoReciente="FALSE",
                         anoDesde=str(max(2006, inicio - 19)), anoHasta=str(inicio),
                         TrimestreDesde="1", TrimestreHasta="4")
        for r in datos or []:
            trimestre, anio = map(int, re.findall(r"\d+", r["Trimestre"]))
            if not inicio - 19 <= anio <= inicio:
                raise ValueError(f"Período inesperado: {r['Trimestre']}")
            asiento = int(r["NumAsiento"])
            registros[asiento] = dict(Periodo=f"{anio}-T{trimestre}", Asiento=asiento,
                                      Publicacion=r["FechaPublicacion"], Archivo="", Error="")
    filas = sorted(registros.values(), key=lambda x: x["Publicacion"], reverse=True)
    nuevos = errores = 0
    for r in filas:
        asiento = r["Asiento"]
        if fila["Informe"] and Path(fila["Informe"]).stem.endswith(f"-{asiento}"):
            r["Archivo"] = fila["Informe"]
            continue
        previo = next((p for p in carpeta.glob(f"Informe-*-{asiento}.*") if p.suffix != ".part"), None)
        if previo:
            r["Archivo"] = previo.name
            continue
        path = destino / f"{r['Periodo']}-{asiento}.pdf"
        try:
            archivo, nuevo = guardar(path, t, "DescargarPDF", asiento=asiento, codValoracion=asiento)
            r["Archivo"] = str(Path("historial") / archivo)
            nuevos += nuevo
        except (ValueError, requests.RequestException) as e:
            r["Error"] = str(e)
            errores += 1
    if filas:
        escribir(carpeta / "historial.csv", filas)
    elif fila["Informe"]:
        raise ValueError(f"Historial vacío: {codigo}")
    if errores:
        print(codigo, errores, "errores; ver historial.csv", flush=True)
    return nuevos, errores


def descargar_historial():
    with (ROOT / "fondos.csv").open(encoding="utf-8-sig") as f:
        fondos = list(csv.DictReader(f))
    def descargar(fila):
        try:
            return historial(Consulta(INFORMES), fila)
        except (ValueError, requests.RequestException) as e:
            print(fila["Codigo"], e, flush=True)
            return 0, 1

    with ThreadPoolExecutor(max_workers=6) as pool:
        resultados = list(pool.map(descargar, fondos))
    print(sum(n for n, _ in resultados), "informes nuevos")
    return sum(e for _, e in resultados)


def actualizar():
    sociedades = Consulta("Participantes/SAFI").listar()
    fondos = Consulta(FONDOS).listar()
    p, t = Consulta(PROSPECTOS), Consulta(INFORMES)
    prospectos = {x["IdProducto"].strip(): x for x in p.listar()}
    if not fondos or not prospectos or not sociedades:
        raise ValueError("Consulta vacía en SUGEVAL; se conserva el inventario anterior")
    carpetas = {}
    for s in sociedades:
        nombre = s["NombreParticipante"].strip()
        carpeta = ROOT / limpio(nombre.split()[0].split("-")[0])
        carpeta.mkdir(exist_ok=True)
        carpetas[nombre] = carpeta

    def descargar(f):
        nuevos = errores = 0
        codigo = f["IdProducto"].strip()
        sociedad = f["NombreSociedadAdministradora"].strip()
        nombre = f["NombreFondoInversion"].strip()
        corto = re.sub(r"^FONDO DE INVERSION ", "", nombre)
        carpeta = carpetas[sociedad] / f"{limpio(corto)[:105]} [{limpio(codigo)}]"
        carpeta.mkdir(exist_ok=True)
        fila = dict(SAFI=sociedad, Fondo=nombre, Codigo=codigo, Tipo=f["Tipo"],
                    Moneda=prospectos.get(codigo, {}).get("Moneda") or f["Moneda"],
                    Carpeta=str(carpeta.relative_to(ROOT)),
                    Prospecto="", Trimestre="", Publicacion="", Informe="",
                    Observaciones="", Consulta=date.today().isoformat())
        notas = []
        try:
            fila["Prospecto"], total = prospecto(p, prospectos[codigo], carpeta, notas)
            nuevos += total
        except (ValueError, KeyError, TypeError, requests.RequestException) as e:
            notas.append(f"Prospecto: {e}")
            errores += 1
        # El listado global incluye homónimos de fondos ya desinscritos.
        resultados = t.listar(IdFondo=codigo)
        informe = max((r for r in resultados if clave(r["NombreSociedad"], r["NombreFondoInversion"])
                       == clave(sociedad, nombre)), key=lambda r: r["FechaPublicacion"], default=None)
        if informe:
            fila["Trimestre"] = informe["Trimestre"]
            fila["Publicacion"] = informe["FechaPublicacion"][:10]
            asiento = int(informe["NumAsiento"])
            path = carpeta / f"Informe-{limpio(informe['Trimestre'])}-{asiento}.pdf"
            try:
                fila["Informe"], nuevo = guardar(path, t, "DescargarPDF", asiento=asiento, codValoracion=asiento)
                nuevos += nuevo
            except (ValueError, requests.RequestException) as e:
                notas.append(f"Informe: {e}")
                errores += 1
        else:
            notas.append("Sin informe coincidente en el RNVI")
        fila["Observaciones"] = "; ".join(notas)
        if notas:
            print(codigo, fila["Observaciones"], flush=True)
        time.sleep(0.5)
        return fila, nuevos, errores

    inventario = []
    nuevos = errores = 0
    with ThreadPoolExecutor(max_workers=4) as pool:
        for fila, total, fallos in pool.map(descargar, fondos):
            inventario.append(fila)
            nuevos += total
            errores += fallos
            if len(inventario) % 20 == 0:
                print(f"{len(inventario)}/{len(fondos)}", flush=True)
    conteo = Counter(x["SAFI"] for x in inventario)
    escribir("fondos.csv", inventario)
    escribir("safis.csv", [dict(SAFI=s, Carpeta=d.name, Fondos=conteo[s]) for s, d in carpetas.items()])
    print(f"{len(fondos)} fondos; {nuevos} archivos nuevos; {errores} errores", flush=True)
    return errores


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--solo-historial", action="store_true", help="Usar el inventario existente")
    parser.add_argument("--cada-dias", type=int, help="Repetir mientras el proceso siga abierto")
    args = parser.parse_args()
    if args.cada_dias is not None and args.cada_dias < 1:
        parser.error("El intervalo debe ser de al menos un día")
    while True:
        try:
            from boletines import actualizar_series
            from actualizar_indicadores import generar

            errores = 0 if args.solo_historial else actualizar()
            fichas()
            errores += descargar_historial()
            actualizar_series()
            generar()
        except Exception as e:
            if not args.cada_dias:
                raise
            print(e, flush=True)
        if not args.cada_dias:
            raise SystemExit(int(bool(errores)))
        time.sleep(args.cada_dias * 86400)
