#!/usr/bin/env python3
"""Nemesi Web su Vercel (dalla 3.81): prepara il sito da pubblicare in _site/.

1. legge da Supabase (tabella «contenuti», con la chiave segreta SUPABASE_SECRET: dalla 4.55 anon non la legge più) testi, foto e gallerie salvati dall'area
   riservata e li scrive in data/*.json della copia di Vercel;
2. scripts/genera_contenuti.py li scrive nella pagina;
3. copia in _site/ il sito, senza i file che non vanno online;
4. (dalla 3.100) copia in _site/app/word/ e _site/app/excel/ le app dai repository privati nemesiMark/word e
   nemesiMark/excel, con le chiavi di sola lettura APP_CHIAVE_WORD e APP_CHIAVE_EXCEL (variabili di Vercel).
   Le apre solo middleware.js, dopo l'accesso all'area riservata.

Se Supabase non risponde la pubblicazione si ferma (meglio il sito di prima che uno con i testi vecchi).
Da non lanciare nella cartella di lavoro (cambia data/ e index.html): per provarlo, in una copia.
"""
import json, os, shutil, subprocess, sys, tempfile, urllib.request

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SB = "https://ihevfmxpfuqcealnuvxz.supabase.co"
FUORI = {"scripts", "data", "worker", "supabase", "api", "_site", "node_modules", "CLAUDE.md", "LEGGIMI.md",
         "NOTE-TECNICHE.md", "vercel.json", "package.json", "middleware.js"}
APP = ("word", "excel")
FUORI_APP = {".git", ".github", ".gitignore", "mac", "test", "node_modules"}
FUORI_PERCORSI = (os.path.join("mondi", "blender"), os.path.join("mondi", "sorgenti"), os.path.join("mondi", "tex", "png"))


def contenuti():
    chiave = os.environ.get("SUPABASE_SECRET", "").strip()
    if not chiave:
        sys.exit("manca SUPABASE_SECRET (chiave segreta di Supabase): pubblicazione fermata")
    r = urllib.request.Request(f"{SB}/rest/v1/contenuti?select=chiave,valore", headers={"apikey": chiave})
    with urllib.request.urlopen(r, timeout=30) as f:
        righe = json.load(f)
    v = {x["chiave"]: x["valore"] for x in righe}
    if not isinstance(v.get("testi"), list) or not isinstance(v.get("immagini"), list):
        sys.exit("Supabase non ha restituito testi e immagini: pubblicazione fermata")
    return v


def app(nome, uscita):
    chiave = os.environ.get("APP_CHIAVE_" + nome.upper(), "").strip()
    if not chiave:
        print(f"avviso: manca APP_CHIAVE_{nome.upper()}, l'app {nome} non viene pubblicata", file=sys.stderr)
        return
    with tempfile.TemporaryDirectory() as tmp:
        k = os.path.join(tmp, "chiave")
        with open(k, "w") as f:
            f.write(chiave + "\n")
        os.chmod(k, 0o600)
        ssh = f"ssh -i {k} -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile={tmp}/noti"
        dove = os.path.join(tmp, nome)
        r = subprocess.run(["git", "clone", "-q", "--depth", "1", f"git@github.com:nemesiMark/{nome}.git", dove],
                           env={**os.environ, "GIT_SSH_COMMAND": ssh}, capture_output=True, text=True)
        if r.returncode:
            sys.exit(f"app {nome} non scaricata da GitHub: pubblicazione fermata\n{r.stderr[-500:]}")
        meta = os.path.join(uscita, "app", nome)
        shutil.copytree(dove, meta, ignore=lambda d, f: [x for x in f if x in FUORI_APP or x.endswith(".md")])
    print(f"app {nome} pronta in _site/app/{nome}/")


def fuori(rel):
    parti = rel.split(os.sep)
    return (parti[0] in FUORI or any(p.startswith(".") and p != ".well-known" for p in parti)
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
    for nome in APP:
        app(nome, uscita)
    print("sito pronto in _site/")


if __name__ == "__main__":
    main()
