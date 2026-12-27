"""Mapa de tempo e acordes de um vídeo do YouTube, medido pelo Songle (AIST, API pública).
Uso: python3 tools/mapa.py ID_DO_VIDEO            imprime acordes por compasso e barTimes
     python3 tools/mapa.py --conferir id-da-musica   compara a música do app com a fonte

É o ponto de partida para musicas/*.json. Se o vídeo não estiver no Songle, cadastre-o em songle.jp.
"""
import json
import sys
import urllib.request
from pathlib import Path

NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def get(kind, vid):
    url = f"https://widget.songle.jp/api/v1/song/{kind}.json?url=www.youtube.com/watch?v={vid}"
    with urllib.request.urlopen(url, timeout=30) as r:
        return json.load(r)


def smooth(st):
    """Tira o tremor de medição: reta ajustada em ±4 batidas."""
    out = []
    for i in range(len(st)):
        a, b = max(0, i - 4), min(len(st), i + 5)
        xs, ys = [j - i for j in range(a, b)], st[a:b]
        n, mx, my = len(xs), sum(xs) / len(xs), sum(ys) / len(ys)
        k = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)
        out.append(round(my - k * mx, 3))
    return out


def load(vid):
    beats = get("beat", vid)["beats"]
    st = [b["start"] / 1000 for b in beats]
    first = next(i for i, b in enumerate(beats) if b["position"] == 1)
    meter = beats[first]["count"]
    chords = [(c["start"] / 1000, (c["start"] + c["duration"]) / 1000, c["name"]) for c in get("chord", vid)["chords"]]
    return st[first:], meter, chords


def tones(ch):
    sys.path.insert(0, str(Path(__file__).parent.parent))
    from build import chord_tones
    ch = ch.replace("M7", "maj7").replace("mb5", "dim").replace("aug7", "aug")
    return chord_tones(ch)[0]


def main():
    if sys.argv[1] == "--conferir":
        s = json.loads((Path(__file__).parent.parent / "songs" / f"{sys.argv[2]}.json").read_text(encoding="utf-8"))
        st, meter, chords = load(s["youtube"]["id"])
        same = total = 0
        diff = []
        for i in range((len(s["bars"]) - 1) * meter * 2):  # a cada meio tempo
            b = i / 2 + 0.25
            k = min(int(b), len(st) - 2)
            t = st[k] + (b - k) * (st[k + 1] - st[k])
            mine = next((c for x, d, c in s["chords"] if x <= b < x + d), "")
            theirs = next((n for a, z, n in chords if a <= t < z), "N")
            total += 1
            # iguais se diferem em no máximo uma nota (C x Cmaj7, D x Bm7)
            ok = (not mine and theirs == "N") or (mine and theirs != "N" and len(tones(mine) & tones(theirs)) >= min(len(tones(mine)), len(tones(theirs))) - (tones(mine) != tones(theirs) and len(tones(mine)) != len(tones(theirs))))
            same += bool(ok)
            if not ok:
                diff.append(f"{int(b) // meter + 1}.{int(b) % meter + 1}{'+' if i % 2 else ''} app={mine or 'pausa'} fonte={theirs}")
        n = min(len(st), len(s["bars"]) * meter)
        worst = max(abs(st[i] - (s["bars"][i // meter] + (i % meter) / meter * (s["bars"][min(i // meter + 1, len(s["bars"]) - 1)] - s["bars"][i // meter]))) for i in range(n))
        print(f"acordes: {same}/{total} meios tempos iguais à fonte ({100 * same / total:.1f}%)\nbatidas: desvio máximo {worst * 1000:.0f} ms em {n} batidas")
        print("diferenças:", "; ".join(diff) or "nenhuma")
        return
    st, meter, chords = load(sys.argv[1])
    sm = smooth(st)
    print(f"{len(st)} batidas, {meter} por compasso, {len(st) // meter} compassos\n")
    for a, z, n in chords:
        k = min(range(len(st)), key=lambda i: abs(st[i] - a))
        half = "+" if a - st[k] > 0.12 else "-" if st[k] - a > 0.12 else ""
        print(f"{k // meter + 1}.{k % meter + 1}{half}\t{n}\t{a:.1f}s")
    print("\n\"barTimes\":", json.dumps(sm[::meter]))


main()
