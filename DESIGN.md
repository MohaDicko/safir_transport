# DESIGN.md — Charte Tandem × Safir Consulting B2B Suite

## 1. Identité Visuelle & Marque
- **Marque officielle** : `S ▲ FIR Transport` sous-titré `CONSULTING · B2B SUITE`, utilisant le prisme pyramidal 3D facetté authentique (`SafirPrismA`) identique à **Safir Commerce**.
- **Atmosphère** : Précision industrielle B2B & gouvernance ERP SAP — sobriété institutionnelle marine profonde (`#06152E` / `#0A1F44`), clarté opérationnelle sur fond glacé (`#F5F8FC`), accents d'action bleu électrique (`#0072CE`) et signature ruban d'angle orange Safir (`#F37021`).

## 2. Typographie (100 % Plus Jakarta Sans)
- **Police unique** : `"Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif` (fidèle à `tandem.safirconsulting.net`).
- **Données chiffrées, matricules ISO 6346, montants FCFA, litrages 15 °C et latences SAP** : `font-variant-numeric: tabular-nums` sans basculer vers une police monospace générique disparate.

## 3. Tokens Chromatiques & Surfaces
- `--tdm-navy`: `#0A1F44` · `--tdm-navy-deep`: `#06152E`
- `--tdm-blue`: `#0072CE` · `--tdm-blue-dark`: `#0058A3`
- `--tdm-orange`: `#F37021` (réservé aux badges de notification, rubans `.tdm-orange-corner` sur cartes maîtresses et jalons douaniers/alertes)
- `--tdm-bg`: `#F5F8FC` (clair) / `#061124` (sombre)
- `--tdm-surface`: `#FFFFFF` (clair) / `#0C1C38` (sombre)
- `--tdm-border`: `#D4E0F0` (clair) / `#1C345C` (sombre)

## 4. Règles d'Unité d'Interface
- **Cohérence totale des fenêtres (Modales, Drawers, Impression, PWA)** : Toutes les fenêtres héritent des mêmes variables CSS `--tdm-*`, coins `rounded-2xl`, en-têtes aérés, boutons `min-h-[38px]` et états focus accessibles (`#0072CE`), en mode Clair comme en mode Sombre, et en Français (`FR`) comme en Anglais (`EN`).
- **Accessibilité WCAG AA** : Contraste vérifié >= 4.5:1 sur l'ensemble des badges métier, formulaires, terminaux LCD métrologiques et cartes de mission.
