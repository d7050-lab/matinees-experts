"""Génère site-matinees/data/matinees.js à partir de l'onglet « Tous »
de 2-RMC.Tous.e.xlsm.

Le site ne contient que des métadonnées et des liens vers les MP3
hébergés par RMC (Simplecast) : aucun fichier audio.

Usage :
    python build_site_data.py <classeur.xlsm> <dossier_site>
"""
import sys
import json
import re
from collections import defaultdict
from pathlib import Path

import openpyxl

# Émissions présentes sur Spotify (relevé du 16/12/2026) : à partir de quelle date.
SPOTIFY = {
    "Jardin": ("6opRs7RiwgBOIqPxOCvSMk", "2008-01-01"),
    "Maison": ("0sSLBm0By26dXKdsK4AQFk", "2015-12-19"),
}

URL_RE = re.compile(
    r"^https://altice\.simplecastaudio\.com/([0-9a-f-]{36})/episodes/([0-9a-f-]{36})/audio/128/default\.mp3$")


def secondes(tps):
    try:
        parts = [int(p) for p in str(tps).split(":")]
    except ValueError:
        return 0
    s = 0
    for p in parts:
        s = s * 60 + p
    return s


def main(classeur, dossier):
    wb = openpyxl.load_workbook(classeur, read_only=True, data_only=True)
    rows = wb["Tous"].iter_rows(values_only=True)
    entete = [str(c) if c is not None else "" for c in next(rows)]
    col = {n: i for i, n in enumerate(entete)}

    shows = {}          # uuid du show Simplecast -> index
    matinees = defaultdict(list)
    vus = set()
    hors_format = 0
    for r in rows:
        if not r or not r[0] or not str(r[0]).startswith("http"):
            continue
        ep_id = r[col["#Id"]]
        if ep_id in vus:
            continue
        vus.add(ep_id)
        lien = str(r[0]).strip()
        m = URL_RE.match(lien)
        if m:
            show = shows.setdefault(m.group(1), len(shows))
            src = [show, m.group(2)]
        else:
            hors_format += 1
            src = lien
        date = str(r[4])[:10]
        emission = str(r[col["Album"]] or "").replace("RMC : ", "").replace("Votre ", "")
        titre = str(r[col["Titre"]] or "")
        # le titre répète « Votre X du JJ mois AAAA : » : on garde la partie utile
        sujet = titre.split(" : ", 1)[1] if " : " in titre else ""
        sujet = re.sub(r"\s*-?\s*\d{1,2}h-?\d{0,2}h?$", "", sujet).strip(" -")
        if re.fullmatch(r"\d{1,2}h-\d{1,2}h", sujet):
            sujet = ""
        matinees[date].append({
            "h": str(r[col["Var3"]] or ""),
            "e": emission,
            "s": sujet,
            "x": str(r[col["Int.2"]] or "").replace(";", ", "),
            "d": secondes(r[2]),
            "u": src,
        })

    data = {
        "base": "https://altice.simplecastaudio.com/{show}/episodes/{ep}/audio/128/default.mp3",
        "shows": [s for s, _ in sorted(shows.items(), key=lambda kv: kv[1])],
        "spotify": {k: {"id": v[0], "depuis": v[1]} for k, v in SPOTIFY.items()},
        "matinees": [
            {"date": d, "eps": sorted(matinees[d], key=lambda e: e["h"])}
            for d in sorted(matinees)
        ],
    }
    sortie = Path(dossier) / "data" / "matinees.js"
    sortie.parent.mkdir(parents=True, exist_ok=True)
    with open(sortie, "w", encoding="utf-8") as f:
        f.write("window.MATINEES = ")
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")
    print(f"{len(vus)} épisodes, {len(data['matinees'])} matinées, "
          f"{hors_format} liens hors format, {sortie.stat().st_size // 1024} Ko")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
