#!/usr/bin/env python3
"""Qué modelo acierta más en cada país. Genera src/data/models.json.

Compara lo que cada modelo predijo con 24 h de antelación (Open-Meteo previous-runs)
con lo que midieron los aeropuertos (METAR, archivo de Iowa Environmental Mesonet).
Se elige con los primeros 2/3 del periodo y se confirma con el último tercio.
Si la mejora sobre la selección automática no es clara, se deja la automática.

Uso: python3 scripts/verify_models.py [directorio_cache]   (sin argumento, descarga todo de nuevo)
"""
import collections, csv, datetime as dt, io, json, pathlib, sys, tempfile, time, urllib.parse, urllib.request

MODELS = ["ecmwf_ifs025", "gfs_seamless", "icon_seamless", "meteofrance_seamless", "ukmo_seamless", "gem_seamless",
          "jma_seamless", "metno_seamless", "knmi_seamless", "dmi_seamless", "meteoswiss_icon_seamless",
          "italia_meteo_arpae_icon_2i", "cma_grapes_global"]

# Aeropuertos por país (ICAO; en EE. UU. el archivo usa el código de tres letras)
STATIONS = {
    "ES": "LEBL LEMD LEVC LEZL LEBB LECO", "PT": "LPPT LPPR LPFR", "FR": "LFPG LFBD LFML LFLL LFRN", "GB": "EGLL EGCC EGPH EGGD",
    "IE": "EIDW EICK EINN", "DE": "EDDF EDDB EDDM EDDH", "IT": "LIRF LIMC LICC LIPZ", "NL": "EHAM EHEH EHGG",
    "BE": "EBBR EBLG EBOS", "CH": "LSZH LSGG", "AT": "LOWW LOWS LOWI", "DK": "EKCH EKBI EKYT", "NO": "ENGM ENBR ENVA ENTC",
    "SE": "ESSA ESGG ESMS", "FI": "EFHK EFOU EFTU", "PL": "EPWA EPKK EPGD", "CZ": "LKPR LKTB", "GR": "LGAV LGTS LGIR",
    "TR": "LTFM LTAC LTAI", "RO": "LROP LRCL", "HU": "LHBP LHDC", "RU": "UUEE ULLI", "US": "JFK ORD LAX MIA DEN SEA ATL DFW",
    "CA": "CYYZ CYVR CYUL CYYC", "MX": "MMMX MMGL MMMY", "BR": "SBGR SBBR SBRF", "AR": "SAEZ SACO", "CL": "SCEL SCTE",
    "CO": "SKBO SKRG", "PE": "SPJC SPZO", "JP": "RJTT RJOO RJCC", "KR": "RKSI RKPC", "CN": "ZBAA ZSPD ZGGG",
    "IN": "VIDP VABB VOMM", "TH": "VTBS VTSP", "SG": "WSSS", "AE": "OMDB OMAA", "IL": "LLBG", "MA": "GMMN GMMX",
    "EG": "HECA HEGN", "ZA": "FAOR FACT", "NG": "DNMM DNAA", "KE": "HKJK HKMO", "AU": "YSSY YMML YBBN YPPH",
    "NZ": "NZAA NZWN NZCH",
}

END = dt.date.today() - dt.timedelta(days=1)
START = END - dt.timedelta(days=89)
SPLIT = (START + dt.timedelta(days=60)).isoformat()
CACHE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(prefix="verify-"))
CACHE.mkdir(parents=True, exist_ok=True)


def get(url, name):
    path = CACHE / name
    if path.exists():
        return path.read_text()
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "forecast-verification"})
            with urllib.request.urlopen(req, timeout=120) as r:
                body = r.read().decode()
            path.write_text(body)
            return body
        except Exception as e:  # límite de peticiones o corte puntual
            print(f"  reintento {name}: {e}", flush=True)
            time.sleep(20 * (attempt + 1))
    return None


def observations(ids):
    q = [("station", s) for s in ids] + [("data", "tmpc"), ("data", "sknt"), ("latlon", "yes"), ("tz", "Etc/UTC"),
         ("format", "onlycomma"), ("report_type", "3"), ("report_type", "4"), ("missing", "empty"),
         ("year1", START.year), ("month1", START.month), ("day1", START.day),
         ("year2", END.year), ("month2", END.month), ("day2", END.day)]
    body = get("https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?" + urllib.parse.urlencode(q), f"obs-{ids[0]}.csv")
    obs, pos = collections.defaultdict(dict), {}
    for row in csv.DictReader(io.StringIO(body or "")):
        t = dt.datetime.strptime(row["valid"], "%Y-%m-%d %H:%M")
        hour = (t + dt.timedelta(minutes=30)).replace(minute=0)
        off = abs((t - hour).total_seconds())
        if off > 600 or not row["tmpc"]:
            continue
        key = hour.strftime("%Y-%m-%dT%H:00")
        prev = obs[row["station"]].get(key)
        if prev is None or off < prev[0]:
            obs[row["station"]][key] = (off, float(row["tmpc"]), float(row["sknt"]) * 1.852 if row["sknt"] else None)
        pos[row["station"]] = (float(row["lat"]), float(row["lon"]))
    return obs, pos


def predictions(station, lat, lon):
    q = urllib.parse.urlencode({"latitude": round(lat, 3), "longitude": round(lon, 3), "models": ",".join(["best_match"] + MODELS),
                                "hourly": "temperature_2m_previous_day1,wind_speed_10m_previous_day1",
                                "start_date": START.isoformat(), "end_date": END.isoformat()})
    name = f"fc-{station}.json"
    cached = (CACHE / name).exists()
    body = get("https://previous-runs-api.open-meteo.com/v1/forecast?" + q, name)
    if not cached:
        time.sleep(3)  # cuota gratuita de Open-Meteo
    return json.loads(body)["hourly"] if body else None


def scores(obs, fc):
    """Error de cada modelo relativo a la selección automática (<1 es mejor), en cada tramo."""
    out = {}
    for part, keep in (("train", lambda t: t < SPLIT), ("test", lambda t: t >= SPLIT)):
        for model in MODELS:
            ratios = []
            for var, idx, weight in (("temperature_2m", 1, 0.7), ("wind_speed_10m", 2, 0.3)):
                mine = fc.get(f"{var}_previous_day1_{model}")
                base = fc.get(f"{var}_previous_day1_best_match")
                if not mine or not base:
                    break
                pairs = [(obs[t][idx], mine[i], base[i]) for i, t in enumerate(fc["time"])
                         if keep(t) and t in obs and obs[t][idx] is not None and mine[i] is not None and base[i] is not None]
                if len(pairs) < (600 if part == "train" else 300):
                    break
                err_base = sum(abs(b - o) for o, _, b in pairs)
                ratios.append(weight * sum(abs(m - o) for o, m, _ in pairs) / err_base)
            if len(ratios) == 2:
                out[(part, model)] = sum(ratios)
    return out


result, evaluated = {}, 0
for cc, ids in STATIONS.items():
    ids = ids.split()
    obs, pos = observations(ids)
    time.sleep(2)
    per_station = []
    for s in ids:
        if s not in pos:
            continue
        fc = predictions(s, *pos[s])
        if fc:
            per_station.append(scores(obs[s], fc))
    avg = {}
    for part in ("train", "test"):
        for model in MODELS:
            vals = [s[(part, model)] for s in per_station if (part, model) in s]
            if len(vals) >= max(2, len(per_station) * 0.8):
                avg[(part, model)] = sum(vals) / len(vals)
    candidates = [m for m in MODELS if ("train", m) in avg and ("test", m) in avg]
    if not candidates:
        print(f"{cc}: sin datos suficientes ({len(per_station)} estaciones)", flush=True)
        continue
    evaluated += 1
    best = min(candidates, key=lambda m: avg[("train", m)])
    train, test = avg[("train", best)], avg[("test", best)]
    chosen = train <= 0.95 and test <= 0.97
    print(f"{cc}: {best} elegir={train:.3f} confirmar={test:.3f} estaciones={len(per_station)} -> {'SÍ' if chosen else 'automático'}", flush=True)
    if chosen:
        result[cc] = {"model": best, "improvement": round((1 - test) * 100)}

# Si las descargas han fallado en muchos países, se conserva la tabla anterior
if evaluated < 30:
    sys.exit(f"solo {evaluated} países evaluados: no se actualiza la tabla")
out = pathlib.Path(__file__).parent.parent / "src/data/models.json"
out.write_text(json.dumps({"from": START.isoformat(), "to": END.isoformat(), "countries": result}, indent=1) + "\n")
print("países con modelo propio:", len(result))
