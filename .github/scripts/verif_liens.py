"""Vérifie que chaque lien audio de data/matinees.js répond encore.

Écrit un rapport en Markdown (rapport-liens.md) et sort avec le code 1
si au moins un lien est cassé. Utilisé chaque mois par
.github/workflows/verif-liens.yml ; peut aussi se lancer à la main :
    python .github/scripts/verif_liens.py
"""
import json
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
AGENT = "verif-liens-matinees/1.0 (+https://github.com/d7050-lab/matinees-experts)"


def charger():
    texte = (RACINE / "data" / "matinees.js").read_text(encoding="utf-8")
    d = json.loads(texte[texte.index("{"):texte.rindex("}") + 1])
    for m in d["matinees"]:
        for e in m["eps"]:
            if isinstance(e["u"], str):
                url = e["u"]
            else:
                url = d["base"].replace("{show}", d["shows"][e["u"][0]]).replace("{ep}", e["u"][1])
            yield m["date"], e["h"], e["e"], url


def tester(url):
    """Renvoie le code HTTP final (200/206 = en ligne), ou un message d'erreur."""
    dernier = None
    for essai in range(3):
        for methode, entetes in (("HEAD", {}), ("GET", {"Range": "bytes=0-0"})):
            req = urllib.request.Request(url, method=methode, headers={"User-Agent": AGENT, **entetes})
            try:
                with urllib.request.urlopen(req, timeout=30) as r:
                    if r.status in (200, 206):
                        return r.status
                    dernier = r.status
            except urllib.error.HTTPError as err:
                dernier = err.code
                if err.code in (404, 410):
                    return err.code
            except Exception as err:  # réseau, délai dépassé…
                dernier = type(err).__name__
        time.sleep(5 * (essai + 1))
    return dernier


def main():
    episodes = list(charger())
    # pour un essai rapide : python verif_liens.py 100  (ne teste que 100 liens)
    if len(sys.argv) > 1:
        episodes = episodes[:int(sys.argv[1])]
    faits = 0

    def suivre(ep):
        nonlocal faits
        r = tester(ep[3])
        faits += 1
        if faits % 100 == 0 or faits == len(episodes):
            print(f"{faits}/{len(episodes)} liens vérifiés", flush=True)
        return r

    # 4 requêtes à la fois au plus : une vérification discrète, pas une charge
    with ThreadPoolExecutor(max_workers=4) as pool:
        resultats = list(pool.map(suivre, episodes))
    casses = [(ep, r) for ep, r in zip(episodes, resultats) if r not in (200, 206)]

    lignes = [f"Vérification du {time.strftime('%d/%m/%Y')} : "
              f"{len(episodes) - len(casses)} liens sur {len(episodes)} répondent."]
    if casses:
        lignes += ["", f"**{len(casses)} lien(s) ne répondent plus :**", "",
                   "| Samedi | Tranche | Émission | Réponse | Lien |",
                   "|---|---|---|---|---|"]
        for (date, h, emission, url), r in casses[:300]:
            lignes.append(f"| {date} | {h} | {emission} | {r} | [écouter]({url}) |")
        if len(casses) > 300:
            lignes.append(f"| … | | | | {len(casses) - 300} autres |")
    rapport = "\n".join(lignes)
    (RACINE / "rapport-liens.md").write_text(rapport + "\n", encoding="utf-8")
    print(rapport)
    return 1 if casses else 0


if __name__ == "__main__":
    sys.exit(main())
