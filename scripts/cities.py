#!/usr/bin/env python3
"""Genera src/data/cities.json (ciudades de la portada y del sitemap). Ejecutar a mano."""
import json, pathlib, urllib.parse, urllib.request

CITIES = ("London:GB Paris:FR Madrid:ES Barcelona:ES Berlin:DE Rome:IT Lisbon:PT Amsterdam:NL Vienna:AT Athens:GR "
          "Dublin:IE Stockholm:SE Warsaw:PL Istanbul:TR Moscow:RU Cairo:EG Lagos:NG Nairobi:KE Johannesburg:ZA Dubai:AE "
          "Mumbai:IN Delhi:IN Bangkok:TH Singapore:SG Beijing:CN Shanghai:CN Tokyo:JP Seoul:KR Sydney:AU Auckland:NZ "
          "New_York:US Los_Angeles:US Chicago:US Miami:US Toronto:CA Mexico_City:MX Bogotá:CO Lima:PE Santiago:CL "
          "Buenos_Aires:AR São_Paulo:BR Valencia:ES Seville:ES").split()

def get(url):
    with urllib.request.urlopen(url, timeout=20) as r:
        return json.load(r)

out = []
for item in CITIES:
    name, cc = item.replace("_", " ").split(":")
    q = urllib.parse.urlencode({"name": name, "count": 10, "language": "en", "countryCode": cc})
    found = get(f"https://geocoding-api.open-meteo.com/v1/search?{q}")["results"]
    best = max(found, key=lambda r: r.get("population", 0))
    es = get(f"https://geocoding-api.open-meteo.com/v1/get?id={best['id']}&language=es")
    ca = get(f"https://geocoding-api.open-meteo.com/v1/get?id={best['id']}&language=ca")
    out.append({"id": best["id"], "ca": ca["name"], "es": es["name"], "en": best["name"]})
path = pathlib.Path(__file__).parent.parent / "src/data/cities.json"
path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(len(out), ", ".join(f"{c['es']}" for c in out))
