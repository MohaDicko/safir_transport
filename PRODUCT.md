# PRODUCT.md — Safir Transport (B2B Suite)

## 1. Positionnement Produit
**Safir Transport** est la place de marché et tour de contrôle logistique multi-vectorielle B2B (« Uber du Fret » industriel) de la suite **SAFIR Consulting**, jumelle native de **Safir Commerce** et connectée de bout en bout à **SAP S/4HANA** (OData v4), **SAP Business One** (Service Layer v2) et **SAP Event Mesh** sur **SAP BTP Kyma Runtime**.

## 2. Périmètre Métier (Hub Bamako & 5 Corridors UEMOA/CEDEAO)
- **Corridors couverts** : Dakar–Bamako (`DKR-BKO`), Abidjan–Bamako (`ABJ-BKO`), Conakry–Bamako (`CKY-BKO`), Lomé–Bamako (`LFW-BKO`), Cotonou–Bamako (`COO-BKO`).
- **3 Vecteurs Logistiques Critiques** :
  1. **Fret Sec (`FRET_SEC`)** : `e-CMR` signé HMAC-SHA256, pesée pont-bascule départ/arrivée, POD signé.
  2. **Citernes Hydrocarbures (`HYDROCARBURES`)** : Multi-cuves (30 000 L – 60 000 L, Gasoil / Super / Jet A1), normalisation volumétrique **ASTM à 15 °C**, tolérance de freinte **0,3 %** (émission automatique d'une **Note de Débit SAP** au-delà), 4 certificats HSE obligatoires (jaugeage ONAP, étanchéité, ADR, permis HSE) avec **blocage automatique au matching**.
  3. **Conteneurs Maritimes (`CONTENEURS`)** : Validation mathématique **ISO 6346** (clé modulo 11), contrôle **VGM + Règlement 14 UEMOA** (PTRA max 51 t sur 6 essieux), option **Genset Reefer**, alertes proactives **Free Time J-3 / J-1** (Maersk, MSC, CMA CGM), et **verrou comptable strict sur reçu EIR** (blocage automatique de la clôture et du solde SAP tant que le conteneur vide n'est pas restitué au parc agréé).
- **Réalités Financières Mali / UEMOA** :
  - Devise **FCFA (XOF)**, plaques minéralogiques **ML / SN / CI / TG**, documents **BSC**, **TRIE CEDEAO**, **ONAP**.
  - **Avance frais de route 40 % au départ (`SAP F-47` Down Payment)** par Bon Gasoil, Orange Money Pro ou Virement UEMOA + **Solde net 60 %** après preuve terrain (EIR / PV 15 °C / POD) et netting automatique des pénalités.

## 3. Séparation Stricte des Profils (RBAC / ABAC)
1. **`DSI_ADMIN` (Direction DSI & Tour de Contrôle SAP)** : Cockpit géospatial PostGIS, audit HSE global, supervision des écritures SAP Integration Suite (rejeu unitaire DSI, payloads JSON), clôture et netting comptable S/4HANA & SAP B1.
2. **`ARMATEUR_FLOTTE` (Armateur / Chef de Parc Transporteur)** : Bourse de fret temps réel, affectation camions éligibles, renouvellement HSE, dépôt reçu EIR & PV dépotage 15 °C, suivi facturation 40 % / 60 %.
3. **`DONNEUR_ORDRE` (Expéditeur Industriel / Pétrolier / Minier)** : Publication d'ordres de transport (ou import EDA depuis Safir Commerce), tracking corridors & alertes Free Time, déblocage avance 40 %, notation transporteurs certifiés.
4. **`AGENT_TERRAIN` / PWA Chauffeur & Poste Contrôle (`/chauffeur` & vue Contrôle QR)** : Vérification cryptographique QR `HMAC-SHA256` hors-ligne/en-ligne, file d'attente résiliente en zone blanche (Kidira, Zégoua, Kourémalé), validation jalons GPS et respect strict du RBAC malien (`CHAUFFEUR_FLOTTE` salarié sans accès à la bourse ni aux montants commerciaux vs `PROPRIETAIRE_CHAUFFEUR`).
