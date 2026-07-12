# ⚽ Tvoje kariéra

Fotbalová kariérní hra pro web — začni jako neznámý šestnáctiletý kluk s velkým snem a vybuduj si cestu až na vrchol světového fotbalu.

**Celá hra je v češtině a je navržená primárně pro mobil a tablet** (velká tlačítka, spodní navigace), funguje ale i na počítači.

## Spuštění

Hra je čistě statická — žádný build, žádné závislosti. Stačí naservírovat kořen projektu libovolným statickým serverem:

```bash
npx http-server -p 8080 .
# nebo
python -m http.server 8080
```

a otevřít `http://localhost:8080`.

## Co hra umí

- **Tvorba postavy** — jméno, pozice (brankář / obránce / záložník / útočník), herní styl a výběr ze 4 avatarů.
- **Týdenní kariérní smyčka** — trénink (minihra na načasování), odpočinek, zápasy, náhodné události s rozhodnutími.
- **Hratelné zápasy** — *Odehrát* spustí zrychlený zápas (90 minut ve 1–2 reálných minutách): rychloposuny s off-ball událostmi na semaforu se střídají se 3–4 hratelnými zapojeními (zakončení swipem). Góly ze zapojení jsou skutečné události, známka vychází z výkonu a ovlivňuje reputaci i důvěru kouče. *Simulovat* vyřeší zápas čistě statisticky s malým stropem známky.
- **Sezóny a soutěže** — liga s tabulkou 12 klubů, domácí pohár, evropské poháry, reprezentace a mistrovství světa.
- **Přestupy** — 4 výkonnostní úrovně klubů od vesnických týmů po světové velkokluby, nabídky podle reputace, dilema „hvězda malého klubu vs. lavička velkoklubu".
- **Trofeje** — liga, pohár, Liga mistrů, MS, Zlatý míč, kapitánská páska; na konci kariéry Síň slávy s body odkazu.
- **Kamarádi** — export/import kódu kariéry, porovnání statistik, přátelské derby a 3 lokální sloty uložení pro hot-seat hraní.

## Struktura

```
index.html      vstupní bod
css/styles.css  styly (mobile-first, dark theme)
js/data.js      statická data (kluby, pozice, styly, assety)
js/state.js     herní stav, uložení, sezóny
js/engine.js    trénink, zápasy, události, přestupy
js/main.js      UI a rendering
assets/         grafika (AI-generovaná, chroma-key průhlednost)
SPEC.md         herní design dokument
```

Uložené hry žijí v `localStorage` pod klíči `tk_save_1..3`.
