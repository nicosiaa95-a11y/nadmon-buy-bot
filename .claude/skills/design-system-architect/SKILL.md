---
name: design-system-architect
description: Architettura di design system per siti e app - design token (colore, tipografia, spaziatura, raggi, ombre, motion, z-index), temi chiaro/scuro, componenti con varianti e stati, documentazione e audit di coerenza. Usala quando si avvia un progetto, si fa un redesign, si devono unificare stili sparsi, creare variabili CSS/Tailwind o documentare componenti. Si coordina con la skill design-system per gli audit.
---

# Design System Architect

Un sistema piccolo e coerente batte una collezione di eccezioni.

## 1. Inventario (progetto esistente)

Prima di definire nuovi token, estrai ciò che c'è: colori, font, dimensioni, spaziature, raggi, ombre, durate usate nel CSS. Elenca duplicati e quasi-duplicati (es. 5 grigi simili). Preserva i valori di brand approvati (logo, mascotte, colori del cliente).

## 2. Token a tre livelli

1. **Primitivi**: palette grezza (`--ink-900`, `--neon-400`), scala tipografica, scala spaziature (4/8 px), raggi, ombre, durate, easing.
2. **Semantici**: ruoli (`--color-bg`, `--color-surface`, `--color-text`, `--color-text-muted`, `--color-accent`, `--color-success/warning/danger`, `--focus-ring`, `--space-section`, `--radius-control`).
3. **Componente** (solo se serve): `--button-bg`, `--panel-border`.

Il codice dei componenti usa solo token semantici/componente. Formato: CSS custom properties in `tokens.css` (eventualmente esportate per Tailwind o JSON).

## 3. Regole

- Raggi con gerarchia (controllo piccolo ≠ pannello grande), non un raggio unico ovunque.
- Ombre/elevazione con 2-3 livelli motivati; la luce viene da una direzione coerente.
- Contrasto verificato per ogni coppia testo/sfondo (AA).
- Temi: lo scuro non è l'inverso del chiaro; ricalibra saturazioni e elevazione.
- Motion token: `--dur-fast/base/slow`, `--ease-out/in-out`, con override per reduced motion.

## 4. Componenti

Per ogni componente documenta: scopo, anatomia, varianti, dimensioni, stati (default, hover, focus-visible, active, disabled, loading, error, empty), comportamento tastiera, ARIA, esempi d'uso e di non-uso. Formato in `DESIGN-SYSTEM.md` o pagina di documentazione.

## 5. Output

- `tokens.css` (o equivalente) + `DESIGN-SYSTEM.md` con: principi (3-5), palette con hex e contrasti, tipografia (rimanda a `typography-master`), spaziature, componenti.
- Una pagina "kitchen sink" con tutti i componenti e stati per il controllo visivo (screenshot con `visual-qa-master`).

## 6. Audit

Cerca valori hardcoded fuori dai token (`grep -E "#[0-9a-fA-F]{3,6}|[0-9]+px"` nei componenti), nomi incoerenti, stati mancanti. Proponi le correzioni in ordine di impatto.
