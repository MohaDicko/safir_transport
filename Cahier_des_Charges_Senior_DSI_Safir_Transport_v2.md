# DSI EXECUTIVE ARCHITECTURE DOCUMENT — SAFIR CONNECT FRAMEWORK
## SPÉCIFICATIONS SPÉCIFIQUES : SAFIR TRANSPORT (Version 2.0 — Enrichie Terrain Mali / UEMOA)

**Place de Marché Logistique B2B Multi-Vectorielle (Fret Sec, Citernes Hydrocarbures & Conteneurs)**

| Champ | Valeur |
|---|---|
| **Référent Technique** | Mohamed DICKO |
| **Cadre Méthodologique** | SAP Activate — Phase 2 (Explore) |
| **Couverture Géographique** | Hub Bamako & Corridors (Dakar, Abidjan, Conakry, Lomé, Cotonou) |
| **Intégration ERP** | SAP BTP / SAP S/4HANA / SAP Business One Service Layer |
| **Charte UI/UX** | Tandem (`tandem.safirconsulting.net`) — `Plus Jakarta Sans` · Mode Clair/Sombre · FR/EN |
| **Zone Monétaire & Réglementaire** | UEMOA / CEDEAO — Devise **FCFA**, Règlement 14 UEMOA, BSC, TRIE |

---

## 1. PÉRIMÈTRE MULTI-VECTORIEL & VISION MÉTIER DSI
**Safir Transport** est la place de marché logistique B2B de référence (« Uber du Fret ») interconnectant les donneurs d'ordre (commerçants, industriels, compagnies minières, pétroliers) et les transporteurs / armateurs de flottes. Elle gère nativement **3 vecteurs logistiques stratégiques** : **Fret Sec**, **Citernes Hydrocarbures** et **Logistique de Conteneurs**.

---

## 2. ARCHITECTURE TECHNIQUE TARGET, MOTEUR GÉOSPATIAL & TRACKING HYBRIDE
- **Portail Web Multi-Rôles & Tour de Contrôle DSI (Next.js — Charte Tandem)** : identité visuelle unifiée avec **Safir Commerce** (`#0A1F44`, `#1260EC`, `#F7931E`, typographie `Plus Jakarta Sans`, `TandemLogin`, `SafirLogo`, mode Clair/Sombre, FR/EN, recherche `Ctrl+K`, graphiques `Recharts` et cartographie `MapLibre GL`). Gestion commerciale, bourse de fret, affectation de flotte par le Chef de Parc, supervision géospatiale, conformité HSE, notation/certification et pilotage ERP SAP.
- **Application Mobile Chauffeur (React Native / Expo — Android PWA)** : terminal d'exécution terrain (GPS arrière-plan, mode hors-ligne, jalons corridors, scellés, PV 15 °C, reçus EIR et POD).
- **Moteur d'Affectation & PostGIS** : Backend Node.js (**NestJS** sur **SAP BTP Kyma Runtime**) adossé à **PostgreSQL + PostGIS** (filtrage spatial `ST_DWithin` / GiST + routage poids lourds OSRM/Valhalla/HERE, geofencing douanier transfrontalier et matching capacitaire temps réel).
- **Politique Hybride de Tracking GPS (3 niveaux)** :
  1. **Obligatoire / Recommandé (`GPS_EMBARQUE`)** : boîtier GPS embarqué (avec connecteur API télématique sur les boîtiers existants sans réinstallation imposée) pour les **Citernes Hydrocarbures**, **Fret Minier** et **Conteneurs Reefer haute valeur**.
  2. **Interopérabilité Télématique** : ingestion des positions GPS existantes (Teltonika, Wialon, Tracksolid, etc.) via API sécurisée `POST /api/tracking/gps`.
  3. **Tracking Mobile (`APP_MOBILE`)** : smartphone Android chauffeur suffisant pour le **Fret Sec** standard et les sous-traitants ponctuels (zéro barrière matérielle à l'inscription).
- **Intégration BTP & EDA** : Événements **SAP Event Mesh** pour consommer les demandes de Safir Commerce et synchroniser les écritures comptables/fret vers **SAP S/4HANA** & **SAP Business One**.

---

## 3. GOUVERNANCE & HABILITATIONS RBAC (RÉALITÉ TERRAIN MALI / UEMOA)
Dans le transport lourd au Mali, la majorité des camions appartiennent à des sociétés de transport structurées autour d'un **Chef de Parc / Armateur**, coexistant avec des **Propriétaires-Chauffeurs indépendants**. Le système impose un contrôle d'accès strict (RBAC) côté API et Mobile :

| Profil / Rôle | Bourse de Fret (Accepter une mission) | Visibilité Tarif SAP (FCFA) | Périmètre d'actions autorisées |
|---|---|---|---|
| **`DSI_ADMIN`** *(Tour de Contrôle DSI — Portail Web)* | **Supervision globale** *(tous dossiers)* | **Visible** *(PO, F-47, SES, Netting SAP)* | Cockpit géospatial, supervision globale, audit HSE, console SAP BTP / S/4HANA & B1, clôture comptable & netting SAP |
| **`DONNEUR_ORDRE`** *(Pétrolier / Mine / Industriel — Portail Web)* | **Publication de besoins** *(demande de fret)* | **Visible** *(Devis, Simulateur & Facturation)* | Publication des besoins fret, suivi expéditions & alertes *Free Time*, simulateur tarifaire FCFA, validation POD et notation ★ des transporteurs |
| **`ARMATEUR_FLOTTE / CHEF_DE_PARC`** *(Portail Web Next.js)* | **Oui** *(pour toute sa flotte)* | **Visible** *(PO, SES, Factures SAP)* | Acceptation commerciale, affectation camion/chauffeur, gestion certificats HSE, dépôt EIR & PV 15 °C, suivi financier & netting SAP |
| **`PROPRIETAIRE_CHAUFFEUR`** *(indépendant agréé — Fret Sec)* | **Oui** *(accès Bourse de Fret sur mobile, sous réserve HSE & Règl. 14)* | **Visible** | Toutes actions terrain + acceptation directe des offres publiées |
| **`CHAUFFEUR_FLOTTE`** *(défaut flottes entreprises — Hydrocarbures, Conteneurs)* | **Non** *(onglet Bourse masqué ; affectation bloquée côté API depuis le mobile)* | **Masqué** *(confidentiel armateur)* | Exécution feuille de route affectée par le Chef de Parc, GPS arrière-plan, validation jalons, contrôle scellés, PV 15 °C, téléversement POD / EIR, signalement incidents |

---

## 4. SPÉCIFICATIONS AVANCÉES PAR VECTEUR LOGISTIQUE

### 4.1 Hydrocarbures (Vecteur Citernes)
- **Référentiel Citerne & Compartimentage** : capacité en Litres (30 000 L à 60 000 L) et découpage multi-cuves (ex. 4 compartiments) pour transport combiné (**Gasoil**, **Super**, **Jet A1**).
- **Conformité HSE & Barémage** : 4 attestations obligatoires — *Certificat de jaugeage officiel (ONAP)*, *Test d'étanchéité*, *Agrément transport matières dangereuses (ADR)* et *Permis chauffeur HSE*. **Blocage automatique du camion au matching** en cas d'expiration.
- **Suivi Métrologique & Freintes** : saisie obligatoire des **scellés (plombage)** au départ dépôt (ex. SAR Mbao, SIR Vridi). Calcul du **volume ramené à 15 °C** (volume facturable standard). Calcul automatique des freintes de route : si la perte dépasse la tolérance (**> 0,3 %**), émission automatique d'une **note de débit pénalité transporteur** dans SAP.

### 4.2 Conteneurs (Vecteur Maritime & Corridors)
- **Standardisation ISO 6346** : contrôle mathématique en temps réel de la clé de contrôle des matricules conteneurs (ex. `MSCU1234566`), typologies (`20' DC`, `40' HC`, `Open Top`, `Flat Rack`, `40' Reefer`) et option **Genset** (Groupe Électrogène).
- **Conformité Poids & VGM** : intégration de la masse brute vérifiée (**VGM**) et vérification du respect de la charge à l'essieu selon le **Règlement 14 de l'UEMOA** (ex. PTRA max 51 t sur 6 essieux).
- **Tracking Franchise & Détention (*Free Time*)** : suivi de la date limite de restitution du vide accordée par l'armateur (**Maersk**, **MSC**, **CMA CGM**) avec alertes automatiques à **J-3** et **J-1**.
- **Jalon Obligatoire EIR (*Equipment Interchange Receipt*)** : la clôture comptable du dossier et le paiement du transporteur dans SAP sont **strictement conditionnés** au téléversement du reçu **EIR** prouvant la restitution du conteneur vide au parc agréé.

---

## 5. NOTATION, QUALITÉ & CERTIFICATION « SAFIR CERTIFIÉ »
Afin de sécuriser les donneurs d'ordre et valoriser les meilleurs transporteurs :
- **Évaluation multi-critères (1 à 5 ★)** post-mission sur 3 axes métier :
  1. **Ponctualité & Respect des Corridors**
  2. **Intégrité Cargaison** *(scellés intacts, freintes ≤ 0,3 %, EIR sans avarie)*
  3. **Discipline HSE & Réactivité GPS**
- **Niveaux de Certification automatiques** :
  - **`SAFIR CERTIFIÉ OR`** : note ≥ 4,5 ★ + conformité HSE active + (`GPS Embarqué` ou ≥ 20 trajets réussis).
  - **`SAFIR VÉRIFIÉ`** : note ≥ 3,8 ★ + conformité HSE active.
  - **`SOUS SURVEILLANCE`** : note < 3,8 ★ ou expiration HSE constatée.

---

## 6. MATRICE DES JALONS D'EXÉCUTION & PROOF OF DELIVERY (POD)

| Vecteur | Document d'Enlèvement Initial | Jalons Corridors & Tracing | Livrable Clôture & Déclenchement Paiement SAP |
|---|---|---|---|
| **Fret Sec** | Bon de Chargement Usine / Lettre de Voiture (`e-CMR`) | Guérite Départ → Passage Frontière → Arrivée Destination | **POD signé** par le destinataire + **Poids net pesée** |
| **Hydrocarbures** | Bon de Chargement Dépôt + Registre des Scellés Cuves | Geofencing Tracking → Contrôle Scellés Frontière | **PV de dépotage** + **Jaugeage 15 °C** + Validation scellés intacts |
| **Conteneurs** | Bon à Délivrer (`BAD`) + Bill of Lading (`B/L`) + `BSC` + Scellé Armateur | Sortie Port → Transit Douane `T1` / `TRIE CEDEAO` → Dépotage Client | **POD Signé + Reçu EIR** (Restitution du vide au parc sans réserve) |

---

## 7. SPÉCIFICATIONS FINANCIÈRES & INTÉGRATION SAP B1 / S/4HANA (EN FCFA)
- **Moteur de Tarification Complexe (FCFA)** : grilles forfaitaires à la boîte (`1×20'`, `1×40'`, supplément **Genset**), au **Litre/Km** (carburants ramenés à 15 °C) ou à la **Tonne/Km** (fret sec), incluant frais annexes (surestaries, péages corridors, frais portuaires).
- **Fractionnement Avance Route (40 %) & Solde Net (60 %)** : prise en charge native de l'**avance frais de route / carburant** au départ (Bon Gasoil dépôt partenaire, Orange Money Entreprise ou virement UEMOA) comptabilisée en **demande d'acompte SAP (`F-47`)**, et déblocage du **solde net (60 % déduit des pénalités freintes > 0,3 % ou avaries EIR)** uniquement après validation des preuves finales.
- **Écritures ERP Automatisées** : génération dans SAP de l'ordre d'achat de transport (**Purchase Order**), de l'acompte départ (**F-47**), de la réception de service (**Service Entry Sheet**) et émission de la **facture fret nettingée des pénalités**.

---

## 8. EXPLOITATION TERRAIN AVANCÉE, JUSTIFICATIFS & PASSERELLE SAFIR COMMERCE
- **Gestion Électronique des Pièces Justificatives (GED Terrain)** : téléversement et prévisualisation visuelle (photo / PDF) des **reçus EIR**, **PV de dépotage 15 °C**, **POD signés** et **bordereaux de scellés** avant clôture comptable par la DSI.
- **Feuille de Route & Lettre de Voiture (`e-CMR`) Imprimable** : édition officielle comportant l'itinéraire, le plombage cuves / matricule ISO 6346, le statut d'avance carburant, un **QR Code de contrôle douanier TRIE** et les cadres de cachets officiels.
- **Incidents & Immobilisations Corridor** : remontée en 1 clic depuis l'App Mobile Chauffeur (*Panne mécanique*, *Blocage douane*, *Contrôle essieu*, *Attente dépotage > 24 h*) avec calcul automatique des **indemnités d'immobilisation** au-delà de la franchise d'attente.
- **Connecteur Temps Réel `Safir Commerce v2.0` (Passerelle EDA)** : webhook (`POST /api/integrations/safir-commerce/webhook`) consommant automatiquement les événements **`SafirCommerce.Order.TransportRequired`** publiés sur **SAP Event Mesh** par `Safir Commerce` (`orderNumber`, `pickupPassCode` signé HMAC-SHA256, `sapSalesOrderNumber`, `estimatedTonnage`, `unit`, `loadingSite`, `deliveryDestination`) pour affectation immédiate d'un vecteur logistique.


---

## 9. SÉCURITÉ CRYPTOGRAPHIQUE, ADAPTEURS MULTI-ERP, IDEMPOTENCE & MODE ZONE BLANCHE
- **Authentification JWT Signée (`HMAC-SHA256` / OIDC SAP IAS Ready)** : Sessions isolées par profil (`DSI_ADMIN`, `ARMATEUR_FLOTTE`, `DONNEUR_ORDRE`, `AGENT_TERRAIN`) avec basculement rapide d'audit multi-entités (`S4HANA` / `SAP_B1`).
- **Pattern Adapteur SAP Integration Suite & Rejeu Unitaire DSI** : Découplage strict entre `SapS4HanaODataV4Adapter` et `SapBusinessOneServiceLayerAdapter`, journalisation complète des charges utiles JSON requête/réponse, latence réseau et **bouton de rejeu unitaire idempotent (`POST /api/sap/logs/:id/replay`)**.
- **Idempotence Réseau Stricte (`X-Idempotency-Key`)** : Protection native contre les doubles écritures comptables ou métrologiques sur réseaux mobiles instables.
- **Anti-Fraude QR `e-CMR` (`HMAC-SHA256`) & File Hors-Ligne PWA** : Chaque feuille de route embarque un jeton `SAFIR-QR.<payload>.<hmac>` vérifié en temps constant (`crypto.timingSafeEqual`) aux postes frontières (Kidira, Zégoua, Kourémalé, Cinkassé), couplé à une file locale hors-ligne synchronisable dès retour de couverture 4G/Starlink.
