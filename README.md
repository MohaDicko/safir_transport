# Safir Transport — Place de Marché Logistique B2B Multi-Vectorielle & Tour de Contrôle SAP

**Identité Suite** : `S ▲ FIR Transport · CONSULTING · B2B SUITE` (jumelle native de **Safir Commerce**)  
**Cadre Méthodologique** : SAP Activate — Phase Explore / Realize  
**Couverture Géographique** : Hub Bamako & 5 Corridors Portuaires UEMOA/CEDEAO (`DKR-BKO`, `ABJ-BKO`, `CKY-BKO`, `LFW-BKO`, `COO-BKO`)  
**Intégration ERP** : SAP BTP Kyma Runtime · SAP S/4HANA (OData v4) · SAP Business One (Service Layer v2) · SAP Event Mesh (EDA)

---

## 1. Architecture du Monorepo

```text
Safir Transport/
├── PRODUCT.md           # Référentiel d'autorité produit, vecteurs métiers & RBAC Mali/UEMOA
├── DESIGN.md            # Charte graphique officielle Tandem × Safir Consulting B2B Suite
├── backend/             # API NestJS (port 4000) : Auth JWT/HMAC, Adapteurs SAP, Idempotence, QR signé, Métrologie 15 °C, ISO 6346
├── web/                 # Portail Next.js 15 + PWA Hors-ligne (port 3000) : 4 espaces isolés RBAC, MapLibre PostGIS, Recharts, Console SAP
├── mobile/              # Application Chauffeur & Propriétaire React Native / Expo (port 8081)
├── infra/               # Schéma PostgreSQL + PostGIS, Docker Compose & Manifests SAP BTP Kyma
└── test-e2e-playwright.js # Suite de tests E2E & audit visuel automatisé Playwright
```

---

## 2. Les 3 Vecteurs Logistiques Critiques & Réalités Mali / UEMOA

1. **Fret Sec (`FRET_SEC`)** :
   - Lettre de voiture `e-CMR` signée cryptographiquement (`HMAC-SHA256`), tarification Tonne/Km, contrôle pont-bascule départ/arrivée et POD signé.
2. **Citernes Hydrocarbures (`HYDROCARBURES`)** :
   - Compartimentage multi-cuves (30 000 L – 60 000 L : Gasoil, Super, Jet A1) avec plombage unitaire.
   - **Normalisation volumétrique ASTM à 15 °C** au chargement et au dépotage ; calcul automatique de la freinte de route (tolérance **0,3 %**) et émission automatique d'une **Note de Débit SAP** au-delà.
   - **4 certificats HSE obligatoires** (Jaugeage ONAP, Étanchéité cuves, Agrément ADR, Permis chauffeur HSE) avec **blocage automatique au matching** en cas d'expiration.
3. **Conteneurs Maritimes (`CONTENEURS`)** :
   - Validation mathématique **ISO 6346** (clé de contrôle modulo 11) avec suggestion instantanée de clé valide.
   - Contrôle **VGM & Règlement 14 UEMOA** (PTRA max 51 t sur 6 essieux) + option **Genset Reefer**.
   - Alertes proactives **Free Time / Détention** armateurs (Maersk, MSC, CMA CGM) à **J-3** et **J-1**.
   - **Verrou comptable strict sur reçu EIR** : blocage automatique de la clôture et du paiement du solde SAP tant que le conteneur vide n'est pas restitué au parc agréé.
4. **Spécificités Financières & Terrain UEMOA** :
   - Devise **FCFA (XOF)**, plaques **ML / SN / CI / TG**, documents **BSC**, **TRIE CEDEAO**, **ONAP**.
   - **Avance frais de route 40 % au départ (`SAP F-47` Down Payment)** via Bon Gasoil, Orange Money Pro ou Virement UEMOA + **Solde net 60 %** après preuve terrain et netting automatique des pénalités.

---

## 3. Séparation Stricte des Profils & Comptes Démo (`Safir2026!`)

Tous les comptes démo utilisent le mot de passe standard : **`Safir2026!`**

| Rôle RBAC | Email Professionnel | Profil & Périmètre | ERP Cible |
| :--- | :--- | :--- | :--- |
| `DSI_ADMIN` | `m.dicko@safirconsulting.net` | Mohamed DICKO — Tour de Contrôle Géospatiale, Audit HSE, Console & Rejeu SAP, Clôture Nettingée | `S4HANA` |
| `ARMATEUR_FLOTTE` | `exploitation@sogetra-mali.ml` | Amadou COULIBALY — Bourse de Fret, Affectation Camions, HSE, Dépôt EIR & PV 15 °C | `S4HANA` |
| `ARMATEUR_FLOTTE` | `parc@mali-corridor.ml` | Moussa DIARRA — Armateur Régional Conteneurs | `SAP_B1` |
| `DONNEUR_ORDRE` | `f.keita@totalenergies.ml` | Fatoumata KEÏTA — Publication d'Ordres, Avance 40 % SAP F-47, Tracking & Notation ★ | `S4HANA` |
| `DONNEUR_ORDRE` | `logistique@barrick-loulo.ml` | Cheick Oumar SYLLA — Transit & Import Minier | `SAP_B1` |
| `AGENT_TERRAIN` | `poste.kidira@safir-transport.ml` | Oumar TRAORÉ — Poste Contrôle Corridor PWA, Scan QR `HMAC-SHA256`, File Hors-Ligne Zone Blanche | `S4HANA` |

---

## 4. Capacités Entreprise & Sécurité DSI

- **Authentification JWT (`HMAC-SHA256`)** : Endpoints `/api/auth/login`, `/api/auth/me` et `/api/auth/demo-accounts`.
- **Adapteurs SAP Integration Suite** : `SapS4HanaODataV4Adapter` et `SapBusinessOneServiceLayerAdapter` avec traçabilité complète des charges utiles JSON, latence en ms, **rejeu unitaire idempotent DSI (`POST /api/sap/logs/:id/replay`)** et broker **SAP Event Mesh** (`/api/sap/event-mesh` + passerelle entrante `/api/integrations/safir-commerce/webhook`).
- **Idempotence Stricte (`X-Idempotency-Key`)** : Intercepteur global NestJS dédupliquant toute double soumission réseau sur les mutations critiques.
- **Anti-Fraude QR `e-CMR` (`HMAC-SHA256`) & Mode Hors-Ligne Zone Blanche** : Jeton `SAFIR-QR.<payload>.<hmac>` vérifié cryptographiquement (`crypto.timingSafeEqual`) et file locale résiliente pour les postes frontières à connectivité intermittente.

---

## 5. Démarrage & Vérification Automatisée

### 1. Backend NestJS (port 4000)
```bash
cd backend
npm test          # 12 suites/tests unitaires métier, sécurité HMAC & adapteurs SAP
npm run build
npm run start:prod
```

### 2. Portail Web Next.js 15 & PWA (port 3000)
```bash
cd web
npm run build
npm run start
```
- Portail principal : `http://localhost:3000`
- Terminal mobile Chauffeur PWA : `http://localhost:3000/chauffeur`

### 3. Application Mobile React Native / Expo (port 8081)
```bash
cd mobile
npx expo start --web --port 8081
```
