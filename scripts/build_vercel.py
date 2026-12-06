#!/usr/bin/env python3
"""Nemesi Web su Vercel (dalla 3.81): prepara il sito da pubblicare in _site/.

1. legge da Supabase (tabella «contenuti», lettura pubblica) testi, foto e gallerie salvati dall'area
   riservata e li scrive in data/*.json della copia di Vercel;
2. scripts/genera_contenuti.py li scrive nella pagina;
3. copia in _site/ il sito, senza i file che non vanno online.

Se Supabase non risponde la pubblicazione si ferma (meglio il sito di prima che uno con i testi vecchi).
Da non lanciare nella cartella di lavoro (cambia data/ e index.html): per provarlo, in una copia.
"""
import json, os, shutil, subprocess, sys, urllib.request

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SB = "https://ihevfmxpfuqcealnuvxz.supabase.co"
CHIAVE = "sb_publishable_rJU8nuN-4iHfo6Sac18BiA_c2r15GB-"  # chiave pubblica
FUORI = {"scripts", "data", "worker", "supabase", "api", "_site", "node_modules", "CLAUDE.md", "LEGGIMI.md",
         "NOTE-TECNICHE.md", "vercel.json", "package.json"}
FUORI_PERCORSI = (os.path.join("mondi", "blender"), os.path.join("mondi", "sorgenti"), os.path.join("mondi", "tex", "png"))


def contenuti():
    r = urllib.request.Request(f"{SB}/rest/v1/contenuti?select=chiave,valore", headers={"apikey": CHIAVE})
    with urllib.request.urlopen(r, timeout=30) as f:
        righe = json.load(f)
    v = {x["chiave"]: x["valore"] for x in righe}
    if not isinstance(v.get("testi"), list) or not isinstance(v.get("immagini"), list):
        sys.exit("Supabase non ha restituito testi e immagini: pubblicazione fermata")
    return v


def fuori(rel):
    parti = rel.split(os.sep)
    return (parti[0] in FUORI or any(p.startswith(".") for p in parti)
            or any(rel == x or rel.startswith(x + os.sep) for x in FUORI_PERCORSI))


def main():
    v = contenuti()
    for k in ("testi", "immagini", "gallerie"):
        if k in v:
            with open(os.path.join(RADICE, "data", f"{k}.json"), "w", encoding="utf-8") as f:
                json.dump(v[k], f, ensure_ascii=False, indent=2)
                f.write("\n")
    subprocess.run([sys.executable, os.path.join(RADICE, "scripts", "genera_contenuti.py")], check=True)

    uscita = os.path.join(RADICE, "_site")
    shutil.rmtree(uscita, ignore_errors=True)
    for cartella, sotto, file in os.walk(RADICE):
        rel = os.path.relpath(cartella, RADICE)
        if rel != "." and fuori(rel):
            sotto[:] = []
            continue
        for nome in file:
            if nome.startswith(".") or (rel == "." and (nome in FUORI or nome.startswith("chat-"))):
                continue
            dest = os.path.join(uscita, "" if rel == "." else rel, nome)
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            shutil.copy2(os.path.join(cartella, nome), dest)
    print("sito pronto in _site/")


if __name__ == "__main__":
    main()
