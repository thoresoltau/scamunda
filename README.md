# Scamunda

Gemeinsames Projekt für zwei eigenständige Prüfungstrainer zur Vorbereitung auf den **Camunda Certified Professional – Developer (Camunda 8.8)** (60 Fragen, 75 Minuten, 65 % Bestehgrenze).

## Starten

```bash
pnpm install
pnpm dev
```

Die App läuft fest auf **http://localhost:8808** (`strictPort: true`), damit der im `localStorage` gespeicherte Lernstand nicht durch Port-Wechsel verloren geht.

## Routen

- **`/`** — Gemeinsame Startseite (Hub) mit Trainer-Auswahl, Live-Lernstand und Tastatur-Schnellstart (`1` / `2`)
- **`/zeebe-drill/`** — **ZEEBE.DRILL** (Nordic Petrol / Cyan, 190 Fragen, 6 BPMN-Traps, 12 FEEL-Labs)
- **`/c8-trainer/`** — **c8 trainer** (Warm Carbon / Amber, 211 Fragen, 19 Spot-the-Trap-Aufgaben, 7 FEEL-Fixes + Sandbox)

Beide Trainer speichern ihren Lernstand unter getrennten `localStorage`-Keys (`camundankbar_c88_progress_v1` und `c8-trainer`) und stören sich gegenseitig nicht.

## Befehle

```bash
pnpm dev        # Entwicklungsserver auf http://localhost:8808
pnpm start      # Entwicklungsserver inkl. Browser öffnen
pnpm test       # Alle Tests (Hub, ZEEBE.DRILL & c8 trainer)
pnpm typecheck  # TypeScript-Prüfung aller Teilprojekte
pnpm lint       # Oxlint
pnpm build      # Produktions-Build (MPA) nach dist/
pnpm bundle     # Portables Offline-HTML-Bundle nach bundle/ (Doppelklick auf bundle/index.html, ohne Server/Node)
pnpm preview    # Vorschau des Produktions-Builds auf http://localhost:8808
```
