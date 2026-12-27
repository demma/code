# Teclado de Bolso

App instalável (PWA) para praticar músicas no teclado. As notas caem na pista, no estilo Guitar Hero, em sincronia com o vídeo da música no YouTube.

**Abrir:** https://demma.github.io/code/teclado/

- iPhone (Safari): Compartilhar → Adicionar à Tela de Início
- Android (Chrome): menu ⋮ → Instalar app

## Como usar

| Controle | Para quê |
|---|---|
| Modo: Com vídeo | toca junto com a gravação, a 50%, 75% ou 100% |
| Modo: Sintetizador | toca as notas sem vídeo; funciona sem internet |
| Modo: Passo a passo | a música espera você tocar cada nota |
| Tocar: Uma nota / Mão direita / Duas mãos | três níveis de dificuldade |
| Setas em círculo | repete a parte escolhida |
| Ajustes | sincronia, nome das notas, metrônomo, teclado MIDI |

Tecla cheia: toque agora. Tecla enchendo: é a próxima. Ponto: vem depois.

## Adicionar uma música

1. Escolha o vídeo e rode `python3 tools/mapa.py ID_DO_VIDEO`. Sai o instante de cada compasso e a grade de acordes.
2. Crie `musicas/<id>.json` com base em `musicas/separate-ways.json`.
3. Rode `python3 build.py`. Ele recusa compasso que não fecha, nota fora do acorde, mão que não alcança e mapa de tempo incompleto.
4. Rode `python3 tools/mapa.py --conferir <id>` para comparar com a fonte.

Pedido pronto para o Claude: *"Adicione a música X, do artista Y, ao Teclado de Bolso (pasta `teclado`, siga o README)."*

Notação: `Em:8` é o acorde Em por 8 tempos; `E5:1` é a nota Mi da oitava 5 por 1 tempo; `N` é pausa.

| Campo da parte | Significado |
|---|---|
| `bars` | número de compassos |
| `chords` | nome de uma progressão ou lista de acordes |
| `right` | padrão tocado pela mão direita; sem ele, ela toca os acordes de `voicings` |
| `strike`, `bassStrike` | de quantos em quantos tempos repetir o acorde e o baixo |

Não coloque letra de música nem transcrição integral: o repositório é público. O app usa o riff principal e arranjos simplificados dos acordes, e o áudio vem do player oficial do YouTube.

## Arquivos

- `app.html`: o app (HTML, CSS e JS). `build.py` gera `index.html`, `songs/` e o nome do cache em `sw.js`.
- `musicas/`: fonte das músicas. `songs/`: versão expandida; não edite.
- `tests/app.test.js`: testes de tela, sincronia, modos e uso sem internet, com um player do YouTube simulado.
- `tools/icones.js`: gera os ícones PNG.

A cada mudança no app: aumente `APP_VERSION` em `app.html` e rode `python3 build.py`.
