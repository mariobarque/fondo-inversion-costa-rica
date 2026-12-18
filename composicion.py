"""Composición de los activos identificados, sin mezclar monedas ni fechas."""
from collections import Counter, defaultdict
from datetime import date

import openpyxl


# Solo clases que siguen el índice completo, no versiones sectoriales o de crecimiento.
SP500 = {
    "US78462F1030": ("SPDR", "ETF de State Street que sigue las grandes empresas de EE. UU. del S&P 500."),
    "IE00B6YX5C33": ("SPY5", "ETF UCITS que sigue el S&P 500 y distribuye dividendos."),
    "US9229083632": ("VOO", "ETF de Vanguard que replica el S&P 500."),
    "IE00BFMXXD54": ("VUAA", "ETF de Vanguard que sigue el S&P 500 y reinvierte los dividendos."),
    "IE00B5BMR087": ("CSPX", "ETF de iShares que sigue el S&P 500 y reinvierte los dividendos."),
}

FONDOS_ACCIONES = {
    "ACWI": "Acciones de empresas de mercados desarrollados y emergentes.",
    "VWO": "Acciones de mercados emergentes.",
    "VEA": "Acciones de países desarrollados fuera de EE. UU.",
    "VGK": "Acciones de empresas europeas.",
    "VO": "Acciones de empresas medianas de EE. UU.",
    "VB": "Acciones de empresas pequeñas de EE. UU.",
    "VOOG": "Empresas de crecimiento del S&P 500, no el índice completo.",
    "MGV": "Grandes empresas de EE. UU. con enfoque en valor.",
    "MGK": "Grandes empresas de crecimiento de EE. UU.",
    "VGT": "Empresas tecnológicas de EE. UU.",
    "VFH": "Empresas financieras de EE. UU.",
    "VHT": "Empresas del sector salud de EE. UU.",
    "VPU": "Empresas de servicios públicos de EE. UU.",
    "VNQ": "Empresas que poseen o gestionan bienes raíces en EE. UU.",
    "VIG": "Empresas estadounidenses que han aumentado sus dividendos.",
    "QQQ": "Empresas grandes no financieras del índice Nasdaq-100.",
    "EWJ": "Acciones de empresas japonesas.",
    "IWM": "Empresas pequeñas del índice Russell 2000.",
    "IBB": "Empresas de biotecnología.",
    "IUIT": "Solo el sector tecnológico del S&P 500.",
    "IUCD": "Solo empresas de consumo discrecional del S&P 500.",
    "IUCM": "Solo empresas de comunicaciones del S&P 500.",
    "ALZTH": "Fondo que invierte en varias tendencias económicas de largo plazo.",
    "BBIN": "Acciones de mercados desarrollados fuera de Norteamérica.",
    "DBEF": "Acciones internacionales con cobertura cambiaria al dólar.",
    "EMLP": "Empresas de infraestructura energética norteamericana.",
    "ESGE": "Acciones de mercados emergentes con criterios ambientales y sociales.",
    "ESGU": "Acciones de EE. UU. con criterios ambientales y sociales.",
    "FEZ": "Acciones de 50 empresas grandes de la zona euro.",
    "IDEV": "Acciones de países desarrollados fuera de EE. UU.",
    "IUMO": "Acciones de EE. UU. con tendencia reciente al alza.",
    "JEPQ": "Acciones y opciones para generar ingresos vinculados al Nasdaq.",
    "MAGS": "Fondo concentrado en siete grandes empresas tecnológicas de EE. UU.",
    "MGC": "Acciones de empresas estadounidenses de muy gran tamaño.",
    "MSCI": "Acciones de la región del Pacífico, sin Japón.",
    "MSCIE": "Acciones de empresas de mercados emergentes.",
    "SPYX": "Acciones del S&P 500 con exclusiones por combustibles fósiles.",
    "SYPLA": "Acciones de empresas grandes de América Latina.",
    "URTH": "Acciones de empresas de mercados desarrollados.",
    "XLC": "Empresas estadounidenses de servicios de comunicación.",
    "XLK": "Empresas estadounidenses de tecnología.",
    "XLV": "Empresas estadounidenses del sector salud.",
    "XME": "Empresas de minería y metales.",
    "PWB": "Empresas grandes de EE. UU. seleccionadas por su potencial de crecimiento.",
    "IWY": "Empresas de crecimiento del índice Russell Top 200 de EE. UU.",
    "GARP": "Empresas de EE. UU. con crecimiento a un precio considerado razonable.",
    "IUQA": "Empresas de EE. UU. seleccionadas por su solidez financiera.",
    "PWV": "Empresas grandes de EE. UU. que se consideran infravaloradas.",
    "FLQM": "Acciones de empresas medianas de EE. UU. seleccionadas por varios criterios.",
    "CBSLP": "ClearBridge: empresas estadounidenses con prácticas sostenibles.",
    "JPCT": "J.P. Morgan: acciones globales con foco en reducir emisiones de carbono.",
    "LMRIP": "ClearBridge: empresas de infraestructura de distintos países.",
    "JHGSA": "Janus Henderson: acciones globales con criterios de sostenibilidad.",
    "TEGC": "Templeton: empresas vinculadas a la respuesta al cambio climático.",
    "JPUVA": "J.P. Morgan: acciones estadounidenses que se consideran infravaloradas.",
    "ABELV": "AllianceBernstein: acciones seleccionadas para reducir las fluctuaciones.",
    "IDJTE": "iShares: empresas tecnológicas de EE. UU.",
    "GAGLF": "Janus Henderson: selección de acciones de distintos países.",
    "EWSK": "iShares: empresas del S&P 500 con igual peso, no el índice tradicional.",
    "CBUX": "iShares: empresas de infraestructura de todo el mundo.",
    "SUSA": "iShares: acciones de EE. UU. con criterios ambientales y sociales.",
    "IDGT": "iShares: infraestructura digital y bienes raíces de EE. UU.",
    "MORAM": "Morgan Stanley: acciones de empresas estadounidenses.",
    "MORUE": "Morgan Stanley: empresas estadounidenses con potencial de crecimiento.",
}

FONDOS_DEUDA = {
    "IB01": "Deuda del Tesoro de EE. UU. a un año o menos.",
    "BSV": "Bonos de corto plazo.",
    "LQD": "Bonos corporativos en dólares con grado de inversión.",
    "EMB": "Deuda de mercados emergentes en dólares.",
    "BGRN": "Bonos que financian proyectos ambientales.",
    "EMGA": "Bonos de gobiernos emergentes en sus monedas locales.",
    "FRHYW": "Bonos de alto rendimiento y mayor riesgo de impago.",
    "FTHYW": "Bonos de alto rendimiento y mayor riesgo de impago.",
    "GSEMC": "Bonos emitidos por empresas de mercados emergentes.",
    "IHYA": "Bonos corporativos de mayor riesgo en dólares.",
    "INGIU": "Préstamos a empresas con prioridad de pago.",
    "ISZXF": "Bonos del Tesoro de EE. UU. con plazos de 3 a 7 años.",
    "IVSRF": "Bonos en dólares con intereses variables.",
    "JPLIQ": "Instrumentos líquidos del Tesoro de EE. UU.",
    "PTRBD": "PIMCO: cartera diversificada de bonos.",
    "ID30": "iShares: bonos de empresas en dólares que vencen en 2030.",
    "D28A": "iShares: bonos de empresas en dólares que vencen en 2028.",
    "PIMIN": "PIMCO: bonos de distintos tipos para generar ingresos.",
    "PIMEI": "PIMCO: bonos de mercados emergentes.",
    "NUSHY": "Nomura: bonos en dólares de mayor riesgo de impago.",
    "VGLT": "Bonos de largo plazo del Tesoro de EE. UU.",
    "ISDDF": "iShares: bonos de empresas a corto plazo con mayor riesgo de impago.",
    "SDIA": "iShares: bonos de empresas en dólares a corto plazo.",
    "FBND": "Fidelity: cartera diversificada de bonos.",
    "TMEMZ": "Templeton: bonos de gobiernos y empresas de mercados emergentes.",
    "LEGIO": "Brandywine: bonos de gobiernos y empresas para generar ingresos.",
    "PIIGC": "PIMCO: bonos con grado de inversión y criterios de sostenibilidad.",
    "USC": "iShares: bonos de empresas en dólares con criterios ambientales y sociales.",
    "BGFIA": "BlackRock: bonos de distintos países.",
    "IVVVF": "iShares: bonos de empresas a corto plazo con mayor riesgo de impago.",
    "ISHFF": "iShares: bonos de empresas en dólares a corto plazo.",
    "JPINC": "J.P. Morgan: bonos para generar ingresos periódicos.",
    "ISRPF": "iShares: bonos de empresas en dólares con grado de inversión.",
    "ALAMI": "AllianceBernstein: deuda en dólares para generar ingresos.",
    "FESTD": "Federated Hermes: inversiones de corto plazo en dólares.",
}

ACCIONES = {
    "APH": "conectores electrónicos", "ARI": "redes de datos", "AVGO": "chips y software",
    "BF": "bebidas", "FB": "redes sociales", "FIFCO": "alimentos y bebidas",
    "GIMP": "servicios financieros", "GOOGL": "servicios de internet y publicidad",
    "LPLA": "servicios financieros", "MDLZ": "alimentos", "NVIDI": "chips y computación",
    "SNPS": "software de diseño de chips", "TXN": "semiconductores", "TYL": "software para el sector público",
}

SOBERANOS = {
    "G": "Costa Rica · Ministerio de Hacienda", "BCCR": "Banco Central de Costa Rica",
    "USTES": "Tesoro de EE. UU.", "RGUAT": "Guatemala", "RPERU": "Perú", "RCHIL": "Chile",
    "RDOMI": "República Dominicana", "DOM": "República Dominicana", "RCOLO": "Colombia",
    "RBRA": "Brasil", "BRAZI": "Brasil", "PANOT": "Panamá", "RPANA": "Panamá", "PARGU": "Paraguay",
    "RMEX": "México", "MEX": "México", "CANAD": "Canadá", "ROMAN": "Rumanía", "RURUG": "Uruguay",
    "RECUA": "Ecuador", "BAH": "Bahamas", "SOAF": "Sudáfrica", "RTRIT": "Trinidad y Tobago",
}

EMISORES = {
    "BLX": "Banco Latinoamericano de Comercio Exterior", "CABEI": "BCIE",
    "BDBR": "Banco do Brasil", "CFELE": "Comisión Federal de Electricidad de México",
    "FMGAU": "FMG Resources", "KLAB": "Klabin", "MELI": "Mercado Libre", "MEPL": "Meta Platforms",
    "MRFGZ": "NBM US Holdings (Marfrig)", "SUZAN": "Suzano", "BRASM": "Braskem Netherlands Finance",
    "EMTES": "Empresa de Transmisión Eléctrica", "COKE": "Coca-Cola Consolidated", "PETBR": "Petrobras",
}

# Las notas corresponden a estos documentos, no a futuras versiones del mismo fondo.
PROYECTOS = {
    "Informe-Trimestre 3, 2026-1210157.pdf": "Parque Empresarial Lindora: inmuebles en Santa Ana para alquiler y venta.",
    "Informe-Trimestre 3, 2026-1210285.pdf": "Centro de datos arrendado al Banco Nacional. El informe le atribuye el 100 % del activo total.",
    "Informe-Trimestre 3, 2026-1210284.pdf": "Edificio ODM arrendado al Banco Central. El informe le atribuye el 100 % del activo total.",
    "Informe-Trimestre 3, 2026-1209955.pdf": "Zen Condominium Tamarindo: terreno para un proyecto residencial. El inicio de obras estaba suspendido.",
    "Informe-Trimestre 3, 2026-1209956.pdf": "Secrt Escalante: torre de apartamentos y locales comerciales en San José.",
}

OBJETIVOS = {
    "Prospecto-2026-3439-1.zip": "Financiar infraestructura en Costa Rica mediante préstamos con prioridad de pago.",
    "Prospecto-2025-5111-1.zip": "Financiar la sustitución de autobuses por unidades eléctricas en Costa Rica.",
    "Prospecto-2026-5033-1.zip": "Replicar el S&P 500 con fondos que se compran y venden en bolsa (ETF).",
    "Prospecto-2026-4165-1.zip": "Generar ingresos mediante títulos de renta fija en un fondo en colones.",
    "Prospecto-2026-2818-1.zip": "Invertir en acciones seleccionadas del S&P 500, ETF y otros fondos, sin replicar necesariamente el índice.",
}


def identificar(r):
    isin = r["Código ISIN"]
    emisor = r["Nombre Emisor"].strip()
    titulo = r["Nombre  Instrumento"].strip()
    simbolo = r.get("Nemotécnico Emisor", "").strip()
    tipo = r.get("Tipo de Título", "")
    texto = (emisor + " " + titulo).upper()
    entidad = SOBERANOS.get(simbolo) or EMISORES.get(simbolo) or emisor or titulo or isin
    if r["Indicador Reporto"] == "RV":
        return "Reportos", entidad, "Reporto: préstamo de corto plazo respaldado por títulos de este emisor."
    if r["Indicador Reporto"] == "MLV":
        return "Liquidez", entidad or "Mercado de liquidez", "Operación de corto plazo en el mercado de liquidez."
    if isin in SP500:
        return "S&P 500", *SP500[isin]
    if tipo == "1":
        if "DEPÓSITO" in texto or "DEPOSITO" in texto:
            return "Depósitos", emisor, "Dinero colocado a plazo a cambio de intereses."
        if simbolo in SOBERANOS:
            return "Deuda pública", entidad, "Dinero prestado al Estado o al banco central a cambio de rendimiento."
        if simbolo == "F":
            entidad = "Ford Motor Credit" if isin == "US345397G560" else "Ford Motor Company"
        return "Deuda", entidad, "Título de deuda: el emisor se compromete a pagar al vencimiento."
    if "BITCOIN" in texto:
        return "Bitcoin", simbolo or emisor, "Vehículo que sigue el precio de bitcoin sin comprarlo directamente."
    if "GOLD" in texto and simbolo in ("GLD", "GLDM"):
        return "Oro", simbolo, "Vehículo respaldado por oro que sigue su precio."
    if simbolo in FONDOS_ACCIONES:
        return "Fondos de acciones", simbolo, FONDOS_ACCIONES[simbolo]
    if simbolo in FONDOS_DEUDA:
        return "Fondos de deuda", simbolo, FONDOS_DEUDA[simbolo]
    if isin == "KYG7T97H1295":
        return "Fondos de acciones", emisor, "Fondo de acciones de empresas de todo el mundo."
    if isin == "KYG787301277":
        return "Fondos de deuda", emisor, "Fondo de bonos denominados en dólares."
    if simbolo == "BOIL":
        return "Gas natural", simbolo, "Fondo que amplifica las subidas y bajadas diarias de futuros de gas natural."
    if simbolo == "HGER":
        return "Materias primas", simbolo, "Fondo vinculado a los precios de distintas materias primas."
    if simbolo == "JANBA":
        return "Fondos mixtos", simbolo, "Janus Henderson: combina acciones y bonos."
    if simbolo == "PGIPS":
        return "Valores preferentes", simbolo, "Principal: títulos con prioridad de cobro frente a las acciones comunes."
    if simbolo in ("BCRSF", "FCSFI"):
        return "Fondos inmobiliarios", titulo, "Participación en un fondo que invierte en inmuebles."
    if simbolo in ("SAJCP$FI", "SAJCPcFI", "FI-000000066", "BCRMX¢FI", "BACLAD$FI", "FI-000000326", "VISLI$FI"):
        nombre = emisor if simbolo == "BACLAD$FI" else titulo.replace("INVERSI?N", "INVERSIÓN")
        return "Mercado de dinero", nombre, "Fondo de inversiones de corto plazo para disponer del dinero con facilidad."
    if tipo == "4" or "INMOB" in titulo.upper() or "FONDO DE INVERSIÓN" in titulo.upper():
        return "Otros fondos", titulo or emisor, "Participaciones en otro fondo de inversión."
    if "ETF" in texto or "EXCHANGE TRADE" in texto:
        return "Fondos y ETF", emisor, "Fondo que se compra y vende en bolsa."
    if tipo == "2" and simbolo in ACCIONES:
        return "Acciones", emisor, f"Acciones de una empresa de {ACCIONES[simbolo]}."
    if tipo == "2":
        return "Otros valores", emisor or titulo or isin, "Participación de renta variable. No se identificó la estrategia exacta."
    return "Otros valores", emisor or titulo or isin, "Valor registrado; no se identificó su estrategia específica."


def bloque(titulo, corte, moneda, valores):
    total = sum(valores.values())
    if total <= 0 or any(v < 0 for v in valores.values()):
        return None
    partes = []
    for (clase, nombre, descripcion, detalle, simbolo), valor in valores.most_common():
        if not valor:
            continue
        item = dict(clase=clase, nombre=nombre, descripcion=descripcion, detalle=detalle,
                    peso=round(100 * valor / total, 6))
        if simbolo:
            item["simbolo"] = simbolo
        partes.append(item)
    return dict(titulo=titulo, fecha=corte, moneda=moneda, partes=partes)


def edificios(path):
    libro = openpyxl.load_workbook(path, read_only=True, data_only=True)
    filas = [r for r in libro["Inmuebles"].values if len(r) >= 32 and isinstance(r[2], date)]
    libro.close()
    if not filas:
        return []
    corte = max(r[2] for r in filas)
    por_moneda = defaultdict(Counter)
    for r in filas:
        if r[2] == corte and r[27] is not None:
            descripcion = f"{str(r[8] or 'Inmueble').capitalize()} en {r[7]}, {r[6]}."
            por_moneda[r[3]]["Inmuebles", r[5], descripcion, "", ""] += r[27]
    return [bloque("Inmuebles por valor en libros", str(corte)[:10], moneda, valores)
            for moneda, valores in por_moneda.items()]


def componer(fila, carpeta, leer, fondo):
    bloques = []
    if (carpeta / "inmobiliario.xlsx").exists():
        bloques.extend(edificios(carpeta / "inmobiliario.xlsx"))
    archivos = sorted(carpeta.glob("Cartera-*.csv"))
    posiciones = leer(archivos[-1]) if archivos else []
    corte = fila["CorteCartera"] or fila["CorteInmuebles"] or fila["CorteDiario"]
    por_moneda = defaultdict(Counter)
    for r in posiciones:
        if r["Fecha Cartera"][:10] != corte or not r["Valor de Mercado"]:
            continue
        valor = float(r["Valor de Mercado"])
        if not valor:
            continue
        clase, nombre, descripcion = identificar(r)
        simbolo = r.get("Nemotécnico Emisor", "").strip()
        vencimiento = r["Vencimiento"][:10] if r["Indicador Reporto"] == "N" else ""
        detalle = " · ".join(dict.fromkeys(x for x in (
            r["Nombre Emisor"].strip(), r["Nombre  Instrumento"].strip(), r["Código ISIN"],
            "Vence " + "/".join(vencimiento.split("-")[::-1]) if vencimiento else ""
        ) if x and x != nombre and "?" not in x))
        por_moneda[r["Moneda título"]][clase, nombre, descripcion, detalle, simbolo] += valor

    # El informe diario expresa caja en miles de la moneda del fondo, a nivel agregado.
    caja = next((r for r in leer(carpeta / "diario.csv") if r["Fecha"][:10] == corte
                 and not r["Serie"] and r["Cajas Y Bancos"]), None)
    incluye_caja = bool(caja and caja["Código Moneda"] in por_moneda)
    if incluye_caja:
        por_moneda[caja["Código Moneda"]]["Efectivo", "Efectivo", "Dinero disponible en caja y bancos.", "", ""] = (
            1000 * float(caja["Cajas Y Bancos"]))
    for moneda, valores in por_moneda.items():
        titulo = "Valores a precio de mercado"
        if incluye_caja and moneda == caja["Código Moneda"]:
            titulo += " y efectivo"
        bloques.append(bloque(titulo, corte, moneda, valores))
    bloques = [b for b in bloques if b]
    escenario = {}
    if (fila["Tipo"] == "FINANCIERO" and len(bloques) == 1 and incluye_caja
            and len(por_moneda) == 1 and all(r["Valor de Mercado"] and r["Fecha Cartera"][:10] == corte
                                             for r in posiciones)):
        for item in bloques[0]["partes"]:
            clase = item["clase"]
            escenario[clase] = escenario.get(clase, 0) + item["peso"]
    efectivo = None
    if caja and not incluye_caja:
        efectivo = dict(fecha=corte, moneda=caja["Código Moneda"], valor=float(caja["Cajas Y Bancos"]) * 1000)
    nota = ""
    if fondo["Informe"] in PROYECTOS:
        nota = "Informe trimestral al 30/09/2026: " + PROYECTOS[fondo["Informe"]]
    elif not bloques and fondo["Prospecto"] in OBJETIVOS:
        nota = "Objetivo del prospecto, no inversiones confirmadas: " + OBJETIVOS[fondo["Prospecto"]]
    return dict(bloques=bloques, escenario=escenario, efectivo=efectivo, nota=nota)
