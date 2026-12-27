#!/usr/bin/env python3
"""Convierte Eirden V2.1 al contrato de mapa mundial, sin extraer el ZIP."""
import argparse
import csv
import io
import json
import math
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from zipfile import BadZipFile, ZipFile

DATA = Path(__file__).resolve().parents[1] / "juego/mundo/data"
TABLES = ("Poblados Postas Rutas Etapas Corredores Rios Lagos AguaPorLugar Bosques "
          "Pasos Economia Comercio Abasto Reinos Relaciones ZonasCriaturas").split()


def slug(value):
    ascii_text = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "_", ascii_text.lower()).strip("_")


def get(row, *keys, default=""):
    return next((row[key] for key in keys if row.get(key)), default)


def number(row, *keys, default=None):
    try:
        result = float(get(row, *keys).replace(",", "."))
        return result if math.isfinite(result) else default
    except ValueError:
        return default


def split(value):
    return [word.strip() for word in value.split(";") if word.strip()]


def read_table(archive, name, warnings):
    path = "V2.1/" + name + ".csv"
    try:
        with archive.open(path) as stream:
            reader = csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig"))
            return [{slug(key): value.strip() for key, value in row.items()
                     if key and value} for row in reader]
    except KeyError:
        warnings["tabla ausente: " + name] += 1
        return []


def settlement_type(row, population):
    label = slug(get(row, "tipo", "type", "funcion"))
    for prefix, kind in (("puerto", "puerto"), ("fortaleza", "fortaleza"),
                         ("capital", "ciudad"), ("ciudad", "ciudad"), ("aldea", "villa"),
                         ("villa", "villa"), ("pueblo", "pueblo")):
        if label.startswith(prefix):
            return kind
    if label == "sede" or population >= 10000:
        return "ciudad"
    return "pueblo" if population >= 1000 else "villa"


def transport(value):
    return {"maritima": "maritima", "fluvial": "fluvial", "barca": "fluvial"}.get(slug(value), "terrestre")


def convert(archive, warnings):
    t = {name: read_table(archive, name, warnings) for name in TABLES}
    if not t["Poblados"] or not t["Rutas"]:
        raise ValueError("Poblados.csv y Rutas.csv deben contener datos.")
    # Los centros regionales M1, L1, etc. están en Modelo.json; los CSV los usan como extremos.
    try:
        with archive.open("V2.1/Modelo.json") as model:
            primary = [{slug(key): str(value).strip() for key, value in row.items() if value is not None}
                       for row in json.load(model).get("asentamientos", [])]
    except KeyError:
        primary = []
        warnings["Modelo.json ausente: centros regionales sin coordenadas"] += 1

    factions, nodes, waters, profiles = {}, {}, {}, {}
    for row in t["Reinos"]:
        key = get(row, "id", "codigo")
        if key:
            factions[key] = dict(id=key, name=get(row, "nombre", "name", default=key), relations=[])
            if row.get("color"):
                factions[key]["color"] = row["color"]

    water_rows = {get(row, "id", "lugar"): row for row in t["AguaPorLugar"]}
    for row in primary + t["Poblados"] + t["Postas"]:
        key = get(row, "id", "codigo")
        x, y = number(row, "x", "coord_x"), number(row, "y", "coord_y")
        if not key or x is None or y is None:
            warnings["lugar omitido por ID o coordenadas ausentes"] += 1
            continue
        population = max(0, int(number(row, "poblacion", "poblacion_propuesta", default=0)))
        kind = "posta" if row.get("ruta") else settlement_type(row, population)
        water = water_rows.get(key, {})
        node = dict(id=key, name=get(row, "nombre", "name", default=key), type=kind,
                    x=x, y=y, population=population, waterIds=[])
        faction = get(row, "reino", "gobierno_propuesto", default=water.get("reino", ""))
        if faction in factions:
            node["factionId"] = faction
        biome = get(water, "bioma", default=get(row, "bioma"))
        if biome:
            node["biome"] = biome
        terrain_name = slug(biome)
        mountain = re.search(r"montan|alpino|cordillera|mountain", terrain_name)
        elevation = number(row, "elevation", "elevacion", "altitud", "altura_m", "altitud_m",
                           default=number(water, "altitud_m", "altura_m", default=1600 if mountain else 0))
        climate = slug(get(row, "climate", "clima", default=get(water, "clima")))
        if climate not in ("frio", "templado", "calido", "arido"):
            if re.search(r"arid|desiert|desert|seco", terrain_name):
                climate = "arido"
            elif re.search(r"frio|nieve|taiga|tundra|polar|snow", terrain_name):
                climate = "frio"
            elif re.search(r"tropic|calid|selva|sabana|calor", terrain_name):
                climate = "calido"
            else:
                climate = "frio" if elevation >= 1500 else "templado"
        node.update(elevation=elevation, climate=climate)
        rate = number(row, "tribute_rate", "tributerate", "tasa_tributo")
        if rate is not None and 0 <= rate <= 1:
            node["tributeRate"] = rate
        node["parentCityId"] = get(row, "parent_city_id", "parentcityid", "ciudad_matriz")
        nodes[key] = node

    cities = defaultdict(list)
    for node in nodes.values():
        if node["type"] == "ciudad" and "factionId" in node:
            cities[node["factionId"]].append(node)
    for node in nodes.values():
        parent = node.pop("parentCityId")
        candidates = cities[node.get("factionId")]
        if node["type"] in ("villa", "pueblo") and candidates:
            city = min(candidates, key=lambda c: (c["id"] != parent,
                       (c["x"] - node["x"]) ** 2 + (c["y"] - node["y"]) ** 2))
            node["parentCityId"] = city["id"]
        node.setdefault("tributeRate", 0.10 if "parentCityId" in node else 0)

    aliases = {slug(node["name"]): key for key, node in nodes.items()}
    for row in t["Reinos"]:
        key, capital = row.get("id"), get(row, "capital", "capital_id")
        if key in factions and capital:
            capital = capital if capital in nodes else aliases.get(slug(capital))
            if capital:
                factions[key]["capitalId"] = capital
    for row in t["Relaciones"]:
        first, second = get(row, "a", "from"), get(row, "b", "to")
        if first not in factions or second not in factions:
            warnings["relación con reino desconocido"] += 1
            continue
        status = get(row, "estado", "relacion", default="sin registrar")
        for source, target in ((first, second), (second, first)):
            record = dict(factionId=target, status=status)
            if row.get("motivo"):
                record["reason"] = row["motivo"]
            factions[source]["relations"].append(record)

    for table, kind, fish in (("Rios", "rio", "trucha_plateada"), ("Lagos", "lago", "lucio")):
        for row in t[table]:
            key = get(row, "id", "codigo")
            if not key:
                continue
            body = dict(id=key, name=get(row, "nombre", default=key), type=kind,
                        fishIds=[fish], navigable=number(row, "navegable_km", default=0) > 0)
            x, y = number(row, "x"), number(row, "y")
            if x is not None and y is not None:
                body["geometry"] = dict(type="point", x=x, y=y)
            waters[key] = body
    named_water = {slug(water["name"]): key for key, water in waters.items()}
    for key, node in nodes.items():
        row = water_rows.get(key, {})
        source = slug(get(row, "fuente", "tipo"))
        detail = get(row, "detalle", "nombre_agua")
        match = named_water.get(slug(detail))
        if match:
            node["waterIds"].append(match)
        elif source in ("rio", "arroyo", "lago", "estanque"):
            kind = "rio" if source == "arroyo" else source
            water_id = "agua-" + key
            fish = {"rio": ["trucha_plateada"], "lago": ["lucio"], "estanque": []}
            waters[water_id] = dict(id=water_id, name=detail or "Agua de " + node["name"], type=kind,
                                    fishIds=fish[kind], navigable=False,
                                    geometry=dict(type="point", x=node["x"], y=node["y"]))
            node["waterIds"].append(water_id)

    stages = defaultdict(list)
    for row in t["Etapas"]:
        stages[get(row, "ruta", "route_id")].append(row)
    corridors = {get(row, "id", "ruta"): row for row in t["Corredores"]}
    routes = {get(row, "id", "ruta"): row for row in t["Rutas"]}
    edges = []
    for key in sorted(routes.keys() | corridors.keys()):
        row, corridor = routes.get(key, {}), corridors.get(key, {})
        first = get(row, "desde", "from", default=get(corridor, "origin", "desde"))
        last = get(row, "hasta", "to", default=get(corridor, "destination", "hasta"))
        km = number(row, "km", "distancia_km", default=number(corridor, "km"))
        days = number(row, "dias", "travel_days", default=number(corridor, "days", "dias"))
        if not key or first not in nodes or last not in nodes:
            warnings["ruta omitida por extremos sin coordenadas"] += 1
            continue
        kind = transport(get(corridor, "mode", "modo", default=get(row, "clase", "tipo")))
        if not days or days < 0:
            if not km or km < 0:
                warnings["ruta omitida por falta de tiempo o distancia"] += 1
                continue
            days = km / {"terrestre": 30, "fluvial": 45, "maritima": 100}[kind]
            warnings["jornadas estimadas por distancia"] += 1
        legs = sorted(stages[key], key=lambda leg: number(leg, "orden", default=0))
        segments = [(get(leg, "desde", "from"), get(leg, "hasta", "to"),
                     number(leg, "dias", "days", default=0)) for leg in legs]
        cursor = first
        for start, end, duration in segments:
            if start != cursor or end not in nodes or duration <= 0:
                cursor = None
                break
            cursor = end
        if cursor != last or not segments:
            if segments:
                warnings["ruta conservada sin etapas por cadena incompleta"] += 1
            segments = [(first, last, days)]
        stage_days = sum(duration for _, _, duration in segments)
        reverse = number(corridor, "return_days", "dias_vuelta")
        for i, (start, end, duration) in enumerate(segments, 1):
            fraction = duration / stage_days
            edge = {
                "id": f"{key}:{i}" if len(segments) > 1 else key,
                "routeId": key, "from": start, "to": end, "type": kind,
                "travelDays": round(days * fraction, 9), "bidirectional": True,
            }
            if km is not None and km >= 0:
                edge["distanceKm"] = round(km * fraction, 9)
            if reverse is not None and reverse > 0:
                edge["returnTravelDays"] = round(reverse * fraction, 9)
            edges.append(edge)

    for row in t["Economia"]:
        key = get(row, "reino", "id")
        if key in factions:
            profiles[key] = dict(production=split(get(row, "vive_de", "produce")),
                                 imports=split(get(row, "importa", "imports")),
                                 exports=split(get(row, "exporta", "exports")))
    for row in t["Comercio"]:
        first, last = get(row, "de", "from"), get(row, "a", "to")
        if first in factions and last in factions:
            trade = dict(partnerFactionId=last, goods=split(get(row, "va")),
                         returnGoods=split(get(row, "vuelve")))
            route = get(row, "camino", "ruta").split()
            if route and route[0] in routes:
                trade["routeId"] = route[0]
            profiles.setdefault(first, {}).setdefault("trade", []).append(trade)
    for row in t["Abasto"]:
        key = get(row, "id", "lugar")
        if key not in nodes:
            continue
        profile_id = "lugar-" + key
        profile = dict(profiles.get(nodes[key].get("factionId"), {}))
        for field, source in (("dailyFoodDemandT", "alimento_t_dia"),
                              ("dailyFoodProductionT", "produccion_modelada_t_dia"),
                              ("foodReserveT", "reserva_30d_t")):
            value = number(row, source)
            if value is not None and value >= 0:
                profile[field] = value
        profiles[profile_id] = profile
        nodes[key]["economyProfileId"] = profile_id
    for node in nodes.values():
        faction = node.get("factionId")
        if faction in profiles:
            node.setdefault("economyProfileId", faction)

    terrain = {key: [] for key in ("mountains", "forests", "biomes", "passes")}
    for table, layer in (("Bosques", "forests"), ("Pasos", "passes")):
        for row in t[table]:
            key, x, y = get(row, "id", "codigo"), number(row, "x"), number(row, "y")
            if key and x is not None and y is not None:
                feature = dict(id=key, name=get(row, "nombre", default=key), x=x, y=y)
                altitude = number(row, "altura_m", "altitud_m")
                if altitude is not None:
                    feature["altitudeM"] = altitude
                terrain[layer].append(feature)

    danger = []
    for row in t["ZonasCriaturas"]:
        key, x, y = get(row, "id", "codigo"), number(row, "x"), number(row, "y")
        if not key or x is None or y is None:
            continue
        rx, ry = number(row, "rx", default=0), number(row, "ry", default=0)
        geometry = dict(type="ellipse", x=x, y=y, rx=rx, ry=ry) if min(rx, ry) > 0 else dict(type="point", x=x, y=y)
        creatures = list(dict.fromkeys(filter(None, map(slug, re.split(r"[,;]", get(row, "criaturas"))))))
        zone = dict(id=key, name=get(row, "nombre", default=key), geometry=geometry, creatureIds=creatures)
        if row.get("entorno"):
            zone["biome"] = row["entorno"]
        danger.append(zone)
    return dict(meta=dict(id="eirden", mode="eirden", name="Eirden", version=1, source="Eirden V2.1"),
                terrain=terrain, nodes=list(nodes.values()), edges=edges,
                waterEcosystems=list(waters.values()), factions=list(factions.values()),
                dangerZones=danger, economyProfiles=profiles)


def encode_world(world):
    """Una entrada por línea en las colecciones grandes para facilitar diffs."""
    def dump(value):
        return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    sections = []
    for key, value in world.items():
        if isinstance(value, list) and value:
            encoded = "[\n    " + ",\n    ".join(map(dump, value)) + "\n  ]"
        else:
            encoded = dump(value)
        sections.append(f"  {dump(key)}: {encoded}")
    return "{\n" + ",\n".join(sections) + "\n}\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path, help="Ruta a Eirden-Datos-21.zip")
    parser.add_argument("--output", type=Path, default=DATA / "worlds/eirden/world_map.json")
    args = parser.parse_args()
    warnings = Counter()
    try:
        with ZipFile(args.zip) as archive:
            world = convert(archive, warnings)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(encode_world(world), encoding="utf-8")
    except (OSError, ValueError, csv.Error, BadZipFile) as error:
        parser.exit(1, f"Importación fallida: {error}\n")
    for message, count in sorted(warnings.items()):
        print(f"Aviso: {count} × {message}", file=sys.stderr)
    print(f"{len(world['nodes'])} nodos, {len(world['edges'])} tramos de ruta, "
          f"{len(world['waterEcosystems'])} cuerpos de agua, {len(world['factions'])} facciones → {args.output}")


if __name__ == "__main__":
    main()
