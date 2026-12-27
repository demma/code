"""Gera o app instalável. Uso: python3 build.py  (rode depois de qualquer mudança)

Entradas
- app.html .............. o app inteiro (HTML + CSS + JS)
- musicas/*.json ........ uma música por arquivo, em notação curta (ver README)
- manifest.webmanifest .. nome e cores
Saídas (não edite à mão)
- songs/*.json .......... músicas validadas e expandidas nota a nota
- songs/index.json ...... lista mostrada na tela inicial
- index.html e sw.js .... página final e nome do cache offline

A música só é gerada se passar na validação: compassos fecham, cada nota pertence ao
acorde, a mão alcança e o mapa de tempo cobre todos os compassos.
"""
import hashlib
import json
import re
from pathlib import Path

root = Path(__file__).parent
PC = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
QUAL = {"": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 7, 10), "m7": (0, 3, 7, 10), "maj7": (0, 4, 7, 11),
        "dim": (0, 3, 6), "dim7": (0, 3, 6, 9), "aug": (0, 4, 8), "sus4": (0, 5, 7), "sus2": (0, 2, 7),
        "add9": (0, 2, 4, 7), "6": (0, 4, 7, 9), "m6": (0, 3, 7, 9), "5": (0, 7)}
MAX_SPAN = 12  # semitons: uma oitava, confortável para uma mão


def pc(name):
    return (PC[name[0]] + name.count("#") - name[1:].count("b")) % 12


def midi(n):
    m = re.fullmatch(r"([A-G][#b]?)(\d)", n)
    if not m:
        raise ValueError(f"nota inválida: {n}")
    return 12 * (int(m[2]) + 1) + pc(m[1])


def chord_tones(ch):
    m = re.fullmatch(r"([A-G][#b]?)([a-z0-9]*)(?:/([A-G][#b]?))?", ch)
    if not m or m[2] not in QUAL:
        raise ValueError(f"acorde desconhecido: {ch}")
    tones = {(pc(m[1]) + i) % 12 for i in QUAL[m[2]]}
    return tones, (pc(m[3]) if m[3] else pc(m[1]))


def tokens(txt):
    out = []
    for t in txt.split():
        name, dur = t.rsplit(":", 1)
        out.append((name, float(dur)))
    return out


def strikes(beat, dur, every):
    """Divide um acorde longo em ataques a cada `every` tempos (None = segura)."""
    if not every:
        return [(beat, dur)]
    out, b = [], beat
    while b < beat + dur - 1e-9:
        d = min(every, beat + dur - b)
        out.append((b, d))
        b += d
    return out


def compile_song(src):
    err = lambda msg: SystemExit(f"{src['id']}: {msg}")
    meter = src["meter"]
    voic = {k: [midi(n) for n in v.split()] for k, v in src["voicings"].items()}
    bass = {k: midi(v) for k, v in src["bass"].items()}
    for ch, notes in voic.items():
        tones, root_pc = chord_tones(ch)
        bad = [n for n in notes if n % 12 not in tones]
        if bad:
            raise err(f"{ch}: nota fora do acorde {bad}")
        if max(notes) - min(notes) > MAX_SPAN:
            raise err(f"{ch}: abertura maior que uma oitava")
        if bass[ch] % 12 != root_pc:
            raise err(f"{ch}: baixo não confere")
    right, one, left, chords, sections = [], [], [], [], []
    bar = 0
    for sec in src["sections"]:
        start, length = bar * meter, sec["bars"] * meter
        lines = sec["chords"]
        lines = src["progressions"][lines] if isinstance(lines, str) else lines
        prog = [t for line in lines for t in tokens(line)]
        if abs(sum(d for _, d in prog) - length) > 1e-9:
            raise err(f"{sec['name']}: acordes somam {sum(d for _, d in prog)} tempos, esperado {length}")
        b = start
        for ch, d in prog:
            if ch != "N":
                chords.append([b, d, ch])
                every = sec.get("strike")
                if "right" not in sec:
                    for sb, sd in strikes(b, d, every):
                        right += [[sb, sd, n] for n in voic[ch]]
                        one.append([sb, sd, max(voic[ch])])
                # baixo: repete no começo de cada compasso (ou a cada bassStrike tempos);
                # sobra menor que 1 tempo antes da barra gruda no ataque seguinte
                step, sb = sec.get("bassStrike", meter), b
                while sb < b + d - 1e-9:
                    nxt = (int((sb - start) / step + 1e-9) + 1) * step + start
                    if nxt - sb < 1 - 1e-9:
                        nxt += step
                    nxt = min(nxt, b + d)
                    left.append([sb, nxt - sb, bass[ch]])
                    sb = nxt
            else:
                chords.append([b, d, ""])
            b += d
        if "right" in sec:
            pat = tokens(src["patterns"][sec["right"]])
            size = sum(d for _, d in pat)
            if length % size:
                raise err(f"{sec['name']}: o padrão não cabe um número inteiro de vezes")
            b = start
            while b < start + length - 1e-9:
                for n, d in pat:
                    right.append([b, d, midi(n)])
                    one.append([b, d, midi(n)])
                    b += d
        sections.append({"name": sec["name"], "kind": sec["kind"], "bar": bar, "bars": sec["bars"]})
        bar += sec["bars"]
    times = src["barTimes"]
    if len(times) != bar + 1:
        raise err(f"mapa de tempo tem {len(times) - 1} compassos, a música tem {bar}")
    lens = [b - a for a, b in zip(times, times[1:])]
    med = sorted(lens)[len(lens) // 2]
    if min(lens) < med * 0.85 or max(lens) > med * 1.15:
        raise err("mapa de tempo com compasso fora de ±15% da mediana")
    for name, tr in (("mão direita", right), ("uma nota", one), ("mão esquerda", left)):
        last = {}
        for b, d, n in sorted(tr):
            if n in last and last[n] > b + 1e-9:
                raise err(f"{name}: nota {n} sobreposta no tempo {b}")
            last[n] = b + d
    clean = lambda tr: [[round(b, 3), round(d, 3), n] for b, d, n in sorted(tr)]
    bpm = round(60 * meter * bar / (times[-1] - times[0]))
    out = {k: src[k] for k in ("id", "title", "artist", "key", "meter", "youtube", "note", "sources")}
    out.update(bpm=bpm, bars=times, sections=sections, chords=[[round(b, 3), round(d, 3), c] for b, d, c in chords],
               tracks={"one": clean(one), "right": clean(right), "left": clean(left)})
    return out


def main():
    app = (root / "app.html").read_text(encoding="utf-8")
    manifest = json.loads((root / "manifest.webmanifest").read_text(encoding="utf-8"))
    m = re.search(r"var APP_VERSION\s*=\s*'([^']+)'", app)
    if not m:
        raise SystemExit("app.html precisa de var APP_VERSION='x.y.z'")
    version = m.group(1)

    out_dir = root / "songs"
    out_dir.mkdir(exist_ok=True)
    index, files = [], []
    for p in sorted((root / "musicas").glob("*.json")):
        s = compile_song(json.loads(p.read_text(encoding="utf-8")))
        if s["id"] != p.stem:
            raise SystemExit(f"{p.name}: o id precisa ser igual ao nome do arquivo")
        (out_dir / p.name).write_text(json.dumps(s, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        files.append(p.name)
        index.append({k: s[k] for k in ("id", "title", "artist", "key", "bpm")} | {
            "seconds": round(s["bars"][-1]), "thumb": s["youtube"]["id"]})
        print(f"{s['id']}: {len(s['bars']) - 1} compassos, {s['bpm']} BPM, notas "
              f"{len(s['tracks']['one'])}/{len(s['tracks']['right'])}/{len(s['tracks']['left'])} (uma nota/direita/esquerda)")
    for old in out_dir.glob("*.json"):
        if old.name not in files and old.name != "index.json":
            old.unlink()
    (out_dir / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")

    head = f"""<!doctype html>
<html lang="{manifest.get('lang', 'pt-BR')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="{manifest['theme_color']}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="{manifest['short_name']}">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icons/icon-180.png">
</head>
<body>
"""
    tail = """
<script>
// iOS, app na tela inicial com barra de status translúcida: a janela informada é mais curta
// que a tela (falta a barra de status). Estica o contêiner .app até a altura física.
(function () {
  var app = document.querySelector('.app');
  function fit() {
    var standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    var portrait = matchMedia('(orientation: portrait)').matches;
    var sh = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    var ios = 'standalone' in navigator;
    if (ios && standalone && sh > window.innerHeight + 1) { app.style.bottom = 'auto'; app.style.height = sh + 'px'; }
    else { app.style.bottom = ''; app.style.height = ''; }
    window.dispatchEvent(new Event('app-fit'));
  }
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 300); });
})();
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}
</script>
</body>
</html>
"""
    page = head + app + tail
    (root / "index.html").write_text(page, encoding="utf-8")

    # o nome do cache muda sempre que o app ou qualquer música muda
    h = hashlib.sha256(page.encode())
    for f in ["index.json"] + files:
        h.update((out_dir / f).read_bytes())
    cache = f"teclado-{version}-{h.hexdigest()[:8]}"
    songs = ", ".join(f"'./songs/{f}'" for f in ["index.json"] + files)
    sw = (root / "sw.js").read_text(encoding="utf-8")
    sw = re.sub(r"const CACHE = '[^']*';", f"const CACHE = '{cache}';", sw)
    sw = re.sub(r"const SONGS = \[[^\]]*\];", f"const SONGS = [{songs}];", sw)
    (root / "sw.js").write_text(sw, encoding="utf-8")
    print(f"index.html gerado · versão {version} · cache {cache}")


if __name__ == "__main__":
    main()
