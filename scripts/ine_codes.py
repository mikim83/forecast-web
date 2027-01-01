#!/usr/bin/env python3
"""Genera src/data/ine.json: id de GeoNames del municipio español -> código INE (el que usa AEMET).

Los ids de municipio son los `admin3_id` que devuelve la geocodificación de Open-Meteo.
Uso:  curl -O https://download.geonames.org/export/dump/ES.zip && unzip ES.zip ES.txt
      python3 -I scripts/ine_codes.py ES.txt src/data/ine.json
"""
import json
import sys

codes = {}
with open(sys.argv[1], encoding="utf-8") as f:
    for line in f:
        r = line.rstrip("\n").split("\t")
        if r[7] == "ADM3" and len(r[12]) == 5 and r[12].isdigit():
            codes[r[0]] = r[12]
with open(sys.argv[2], "w", encoding="utf-8") as f:
    json.dump(codes, f, separators=(",", ":"), sort_keys=True)
print(len(codes), "municipios")
