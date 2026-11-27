import crypto from 'crypto';

const AUTH_SECRET = process.env.SAFIR_JWT_SECRET || 'SAFIR_CONNECT_BTP_IAS_HMAC_SECRET_2026';
const QR_SECRET = process.env.SAFIR_QR_HMAC_SECRET || 'SAFIR_TRANSPORT_ECMR_QR_HMAC_2026';

function b64u(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function unb64u(input: string): string {
  const pad = 4 - (input.length % 4 || 4);
  return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/') + (pad < 4 ? '='.repeat(pad) : ''), 'base64').toString('utf8');
}

function signToken(payload: any): string {
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const b = b64u(JSON.stringify({ ...payload, iat: now, exp: now + 43200 }));
  const s = b64u(crypto.createHmac('sha256', AUTH_SECRET).update(`${h}.${b}`).digest());
  return `${h}.${b}.${s}`;
}

function verifyToken(token: string): any | null {
  try {
    const [h, b, s] = token.split('.');
    if (!h || !b || !s) return null;
    const exp = b64u(crypto.createHmac('sha256', AUTH_SECRET).update(`${h}.${b}`).digest());
    if (s !== exp) return null;
    const dec = JSON.parse(unb64u(b));
    return dec.exp && dec.exp < Math.floor(Date.now() / 1000) ? null : dec;
  } catch {
    return null;
  }
}

function signQr(mission: any, plate = 'PENDING-ASSIGN') {
  const env = {
    version: 'SAFIR-ECMR-V2',
    missionId: mission.id,
    reference: mission.reference,
    vector: mission.vector,
    corridorCode: mission.corridorCode,
    shipperName: mission.shipperName,
    documentRef: mission.initialDocumentRef,
    plateNumber: plate,
    issuedAt: (mission.createdAt || new Date().toISOString()).slice(0, 10),
  };
  const canonical = JSON.stringify(env);
  const hash = crypto.createHmac('sha256', QR_SECRET).update(canonical).digest('hex');
  mission.qrToken = `SAFIR-QR.${b64u(canonical)}.${hash.slice(0, 32)}`;
  mission.signatureHash = hash;
  return mission;
}

function verifyQr(qrToken: string) {
  const t = (qrToken || '').trim();
  if (!t.startsWith('SAFIR-QR.')) return { valid: false, reason: 'Format QR inconnu.' };
  const parts = t.split('.');
  if (parts.length !== 3) return { valid: false, reason: 'Structure QR corrompue.' };
  try {
    const canonical = unb64u(parts[1]);
    const expected = crypto.createHmac('sha256', QR_SECRET).update(canonical).digest('hex').slice(0, 32);
    if (parts[2] !== expected) {
      return { valid: false, reason: 'ALERTE ANTI-FRAUDE : Signature cryptographique HMAC-SHA256 invalide ou falsifiée.' };
    }
    return { valid: true, envelope: JSON.parse(canonical), signaturePrefix: expected };
  } catch {
    return { valid: false, reason: 'Jeton QR illisible.' };
  }
}

const DEMO_ACCOUNTS = [
  { id: 'usr-dsi-01', email: 'm.dicko@safirconsulting.net', fullName: 'Mohamed DICKO (DSI Tour de Contrôle — S/4HANA)', initials: 'MD', jobTitle: 'Solution Architect · DSI & SAP BTP', role: 'DSI_ADMIN', organization: 'SAFIR Consulting · Hub Bamako', sapErpType: 'S4HANA', corridorFocus: '5 Corridors UEMOA' },
  { id: 'usr-arm-01', email: 'exploitation@sogetra-mali.ml', fullName: 'Amadou COULIBALY (Armateur Flotte — S/4HANA)', initials: 'AC', jobTitle: 'Directeur Exploitation & Chef de Parc', role: 'ARMATEUR_FLOTTE', organization: 'Sogetra Hydrocarbures & Conteneurs Mali', sapErpType: 'S4HANA', corridorFocus: 'DKR-BKO / ABJ-BKO' },
  { id: 'usr-arm-02', email: 'parc@mali-corridor.ml', fullName: 'Moussa DIARRA (Armateur Régional — SAP B1)', initials: 'MD', jobTitle: 'Responsable Flotte & Conformité HSE', role: 'ARMATEUR_FLOTTE', organization: 'Mali Corridor Containers SA', sapErpType: 'SAP_B1', corridorFocus: 'ABJ-BKO / LFW-BKO' },
  { id: 'usr-do-01', email: 'f.keita@totalenergies.ml', fullName: 'Fatoumata KEÏTA (Donneur d’Ordre — S/4HANA)', initials: 'FK', jobTitle: 'Directrice Supply Chain & Dépôts', role: 'DONNEUR_ORDRE', organization: 'TotalEnergies Marketing Mali', sapErpType: 'S4HANA', corridorFocus: 'DKR-BKO / ABJ-BKO' },
  { id: 'usr-do-02', email: 'logistique@barrick-loulo.ml', fullName: 'Cheick Oumar SYLLA (Mine & Industrie — SAP B1)', initials: 'CS', jobTitle: 'Responsable Transit & Import Minier', role: 'DONNEUR_ORDRE', organization: 'Barrick Mining Loulo-Gounkoto', sapErpType: 'SAP_B1', corridorFocus: 'DKR-BKO / CKY-BKO' },
  { id: 'usr-pwa-01', email: 'poste.kidira@safir-transport.ml', fullName: 'Oumar TRAORÉ (Poste Contrôle & Chauffeur PWA)', initials: 'OT', jobTitle: 'Contrôleur Corridor / Tablette Piste & Douane', role: 'AGENT_TERRAIN', organization: 'Poste Frontière Kidira / Hub Sotuba', sapErpType: 'S4HANA', corridorFocus: 'DKR-BKO / ABJ-BKO' },
];

const addDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

const CORRIDORS = [
  { code: 'DKR-BKO', name: 'Corridor Dakar — Bamako', originPort: 'Port Autonome de Dakar', originCountry: 'Sénégal', destinationHub: 'Hub Bamako (Sotuba)', distanceKm: 1280, estimatedDays: 4, borderPost: 'Kidira / Diboli', originCoords: { lat: 14.6928, lng: -17.4467, label: 'Dakar' }, borderCoords: { lat: 14.4567, lng: -12.2145, label: 'Kidira / Diboli' }, destinationCoords: { lat: 12.6392, lng: -8.0029, label: 'Bamako' }, tollEstimateXof: 85000, portFeeEstimateXof: 145000 },
  { code: 'ABJ-BKO', name: 'Corridor Abidjan — Bamako', originPort: 'Port Autonome d’Abidjan', originCountry: 'Côte d’Ivoire', destinationHub: 'Hub Bamako (Sotuba)', distanceKm: 1150, estimatedDays: 3, borderPost: 'Pogo / Zégoua', originCoords: { lat: 5.3097, lng: -4.0127, label: 'Abidjan' }, borderCoords: { lat: 10.4833, lng: -5.6667, label: 'Pogo / Zégoua' }, destinationCoords: { lat: 12.6392, lng: -8.0029, label: 'Bamako' }, tollEstimateXof: 78000, portFeeEstimateXof: 135000 },
  { code: 'CKY-BKO', name: 'Corridor Conakry — Bamako', originPort: 'Port Autonome de Conakry', originCountry: 'Guinée', destinationHub: 'Hub Bamako (Sotuba)', distanceKm: 980, estimatedDays: 3, borderPost: 'Kourémalé', originCoords: { lat: 9.5092, lng: -13.7122, label: 'Conakry' }, borderCoords: { lat: 11.9667, lng: -8.7833, label: 'Kourémalé' }, destinationCoords: { lat: 12.6392, lng: -8.0029, label: 'Bamako' }, tollEstimateXof: 65000, portFeeEstimateXof: 120000 },
  { code: 'LFW-BKO', name: 'Corridor Lomé — Bamako', originPort: 'Port Autonome de Lomé', originCountry: 'Togo', destinationHub: 'Hub Bamako (Sotuba)', distanceKm: 1920, estimatedDays: 6, borderPost: 'Cinkassé / Hérémakono', originCoords: { lat: 6.1375, lng: 1.2123, label: 'Lomé' }, borderCoords: { lat: 11.1, lng: 0.0167, label: 'Cinkassé' }, destinationCoords: { lat: 12.6392, lng: -8.0029, label: 'Bamako' }, tollEstimateXof: 125000, portFeeEstimateXof: 150000 },
  { code: 'COO-BKO', name: 'Corridor Cotonou — Bamako', originPort: 'Port Autonome de Cotonou', originCountry: 'Bénin', destinationHub: 'Hub Bamako (Sotuba)', distanceKm: 2050, estimatedDays: 6, borderPost: 'Porga / Koury', originCoords: { lat: 6.3556, lng: 2.4333, label: 'Cotonou' }, borderCoords: { lat: 11.05, lng: 0.9667, label: 'Porga' }, destinationCoords: { lat: 12.6392, lng: -8.0029, label: 'Bamako' }, tollEstimateXof: 135000, portFeeEstimateXof: 155000 },
];

const state = {
  vehicles: [
    { id: 'veh-hydro-01', plateNumber: 'CE 4821 MD', carrierName: 'Sogetra Hydrocarbures Mali', driverName: 'Oumar Traoré', driverPhone: '+223 76 11 22 33', vector: 'HYDROCARBURES', capacityTons: 42, capacityLiters: 48000, compartments: [{ compartmentNumber: 1, capacityLiters: 12000 }, { compartmentNumber: 2, capacityLiters: 12000 }, { compartmentNumber: 3, capacityLiters: 12000 }, { compartmentNumber: 4, capacityLiters: 12000 }], axleCount: 6, tareTons: 15.5, maxGvwTons: 51, hseCertificates: [{ type: 'CERTIFICAT_JAUGEAGE', label: 'Certificat de jaugeage officiel (ONAP)', number: 'JAU-2026-8841', expiresAt: addDays(180) }, { type: 'TEST_ETANCHEITE', label: "Test d'étanchéité cuves", number: 'ETA-2026-1029', expiresAt: addDays(140) }, { type: 'AGREMENT_MATIERES_DANGEREUSES', label: 'Agrément transport matières dangereuses', number: 'ADR-ML-4412', expiresAt: addDays(220) }, { type: 'PERMIS_CHAUFFEUR_HSE', label: 'Permis chauffeur HSE', number: 'HSE-OT-9921', expiresAt: addDays(95) }], currentCoords: { lat: 14.4567, lng: -12.2145, label: 'Frontière Kidira / Diboli' }, isAvailable: false, driverRole: 'CHAUFFEUR_FLOTTE', trackingMode: 'GPS_EMBARQUE', rating: 4.9, ratingCount: 28, completedTrips: 42, reviews: [] },
    { id: 'veh-hydro-02', plateNumber: 'DK 9904 BG', carrierName: 'Sahel Fuel Logistics Sénégal', driverName: 'Ibrahima Diallo', driverPhone: '+221 77 450 12 90', vector: 'HYDROCARBURES', capacityTons: 45, capacityLiters: 54000, compartments: [{ compartmentNumber: 1, capacityLiters: 15000 }, { compartmentNumber: 2, capacityLiters: 15000 }, { compartmentNumber: 3, capacityLiters: 12000 }, { compartmentNumber: 4, capacityLiters: 12000 }], axleCount: 6, tareTons: 16, maxGvwTons: 51, hseCertificates: [{ type: 'CERTIFICAT_JAUGEAGE', label: 'Certificat de jaugeage officiel', number: 'JAU-2025-1102', expiresAt: addDays(-12) }, { type: 'TEST_ETANCHEITE', label: "Test d'étanchéité cuves", number: 'ETA-2026-3310', expiresAt: addDays(120) }, { type: 'AGREMENT_MATIERES_DANGEREUSES', label: 'Agrément transport matières dangereuses', number: 'ADR-SN-7781', expiresAt: addDays(110) }, { type: 'PERMIS_CHAUFFEUR_HSE', label: 'Permis chauffeur HSE', number: 'HSE-ID-4410', expiresAt: addDays(60) }], currentCoords: { lat: 14.6928, lng: -17.4467, label: 'Dépôt SAR Mbao (Dakar)' }, isAvailable: true, driverRole: 'CHAUFFEUR_FLOTTE', trackingMode: 'GPS_EMBARQUE', rating: 3.6, ratingCount: 9, completedTrips: 14, reviews: [] },
    { id: 'veh-hydro-03', plateNumber: '7741 JZ 01', carrierName: 'Ivoire Citernes Express', driverName: 'Moussa Coulibaly', driverPhone: '+225 07 88 21 09', vector: 'HYDROCARBURES', capacityTons: 38, capacityLiters: 45000, compartments: [{ compartmentNumber: 1, capacityLiters: 15000 }, { compartmentNumber: 2, capacityLiters: 15000 }, { compartmentNumber: 3, capacityLiters: 15000 }], axleCount: 6, tareTons: 15, maxGvwTons: 51, hseCertificates: [{ type: 'CERTIFICAT_JAUGEAGE', label: 'Certificat de jaugeage officiel', number: 'JAU-2026-5501', expiresAt: addDays(240) }, { type: 'TEST_ETANCHEITE', label: "Test d'étanchéité cuves", number: 'ETA-2026-5502', expiresAt: addDays(200) }, { type: 'AGREMENT_MATIERES_DANGEREUSES', label: 'Agrément transport matières dangereuses', number: 'ADR-CI-5503', expiresAt: addDays(300) }, { type: 'PERMIS_CHAUFFEUR_HSE', label: 'Permis chauffeur HSE', number: 'HSE-MC-5504', expiresAt: addDays(150) }], currentCoords: { lat: 5.3097, lng: -4.0127, label: 'Dépôt SIR Vridi (Abidjan)' }, isAvailable: true, driverRole: 'CHAUFFEUR_FLOTTE', trackingMode: 'GPS_EMBARQUE', rating: 4.7, ratingCount: 18, completedTrips: 29, reviews: [] },
    { id: 'veh-cont-01', plateNumber: 'BM 2093 MD', carrierName: 'Mali Corridor Containers', driverName: 'Sékou Konaté', driverPhone: '+223 70 33 44 55', vector: 'CONTENEURS', capacityTons: 36, axleCount: 6, tareTons: 14.5, maxGvwTons: 51, hasGenset: true, hseCertificates: [], currentCoords: { lat: 10.4833, lng: -5.6667, label: 'Poste Frontière Pogo / Zégoua' }, isAvailable: false, driverRole: 'CHAUFFEUR_FLOTTE', trackingMode: 'GPS_EMBARQUE', rating: 4.8, ratingCount: 31, completedTrips: 47, reviews: [] },
    { id: 'veh-cont-02', plateNumber: 'TG 5120 AZ', carrierName: 'Atlantique Intermodal Lomé', driverName: 'Koffi Mensah', driverPhone: '+228 90 12 34 56', vector: 'CONTENEURS', capacityTons: 35, axleCount: 6, tareTons: 14.8, maxGvwTons: 51, hasGenset: false, hseCertificates: [], currentCoords: { lat: 6.1375, lng: 1.2123, label: 'Port Autonome de Lomé' }, isAvailable: true, driverRole: 'CHAUFFEUR_FLOTTE', trackingMode: 'APP_MOBILE', rating: 4.3, ratingCount: 12, completedTrips: 19, reviews: [] },
    { id: 'veh-dry-01', plateNumber: 'AK 6612 MD', carrierName: 'Trans-Bamako Mines & Fret', driverName: 'Bakary Sangaré', driverPhone: '+223 79 20 88 11', vector: 'FRET_SEC', capacityTons: 35, axleCount: 6, tareTons: 15, maxGvwTons: 51, hseCertificates: [], currentCoords: { lat: 12.6392, lng: -8.0029, label: 'Hub Bamako (Sotuba)' }, isAvailable: true, driverRole: 'PROPRIETAIRE_CHAUFFEUR', trackingMode: 'APP_MOBILE', rating: 4.6, ratingCount: 15, completedTrips: 23, reviews: [] },
  ],
  missions: [
    signQr({
      id: 'mis-hydro-001', reference: 'SAF-HYD-2026-0104', vector: 'HYDROCARBURES', shipperName: 'TotalEnergies Marketing Mali', corridorCode: 'DKR-BKO', vehicleId: 'veh-hydro-01', status: 'IN_TRANSIT', initialDocumentRef: 'BCD-DKR-88412',
      hydrocarbon: { depotLoadingSlip: 'BCD-DKR-88412', compartments: [{ compartmentNumber: 1, product: 'GASOIL', loadedLitersObs: 12000, loadingTempC: 32, loadedLiters15C: 11826.6, sealNumber: 'SCL-9901A' }, { compartmentNumber: 2, product: 'GASOIL', loadedLitersObs: 12000, loadingTempC: 32, loadedLiters15C: 11826.6, sealNumber: 'SCL-9902B' }, { compartmentNumber: 3, product: 'SUPER', loadedLitersObs: 12000, loadingTempC: 31, loadedLiters15C: 11798.4, sealNumber: 'SCL-9903C' }, { compartmentNumber: 4, product: 'JET_A1', loadedLitersObs: 12000, loadingTempC: 30, loadedLiters15C: 11800.2, sealNumber: 'SCL-9904D' }], totalLoadedLiters15C: 47251.8, tolerancePercent: 0.3 },
      milestones: [{ id: 'ms-1', code: 'CHARGEMENT_DEPOT', label: 'Bon Chargement Dépôt + Scellés Cuves', completed: true }, { id: 'ms-2', code: 'GEOFENCING_TRACKING', label: 'Geofencing Corridor Actif', completed: true }, { id: 'ms-3', code: 'CONTROLE_SCELLES_FRONTIERE', label: 'Contrôle Scellés Frontière', completed: true }, { id: 'ms-4', code: 'PV_DEPOTAGE_15C', label: 'PV Dépotage + Jaugeage 15°C + Scellés Intacts', completed: false }],
      pricing: { model: 'LITRE_KM', unitRateXof: 0.06, baseFreightXof: 3628938, tollsXof: 85000, portFeesXof: 145000, demurrageDetentionXof: 0, grossTotalXof: 3858938, penaltiesXof: 0, netPayableXof: 3858938, advancePercent: 40, advanceAmountXof: 1543575, balanceRemainingXof: 2315363 },
      sapErp: { purchaseOrderNumber: 'PO-4500089120', downPaymentDocNumber: 'F47-ADV-89120', advanceStatus: 'DISBURSED', advanceMethod: 'BON_GASOIL', paymentStatus: 'PENDING_EXECUTION' },
      attachments: [{ id: 'att-seed-1', docType: 'SCELLE', label: 'Bordereau Scellés Dépôt SAR Mbao', fileName: 'scelles_sar_mbao_88412.pdf', uploadedBy: 'Oumar Traoré', uploadedAt: new Date().toISOString() }], incidents: [], createdAt: new Date().toISOString(),
    }, 'CE 4821 MD'),
    signQr({
      id: 'mis-cont-002', reference: 'SAF-CNT-2026-0219', vector: 'CONTENEURS', shipperName: 'Barrick Mining Loulo-Gounkoto', corridorCode: 'ABJ-BKO', vehicleId: 'veh-cont-01', status: 'EIR_PENDING', initialDocumentRef: 'BAD-ABJ-55210 / BL-MSC-99812',
      container: { containerNumber: 'MSCU1234566', iso6346Valid: true, containerType: "40' Reefer", shippingLine: 'MSC', requiresGenset: true, badNumber: 'BAD-ABJ-55210', billOfLading: 'BL-MSC-99812', carrierSealNumber: 'MSC-SL-77219', vgmTons: 29.4, uemoaCompliant: true, freeTimeDeadline: addDays(1), freeTimeAlertLevel: 'ALERT_J1', daysRemainingFreeTime: 1, podSigned: true, eirUploaded: false },
      milestones: [{ id: 'ms-1', code: 'SORTIE_PORT', label: 'Sortie Port (BAD + B/L + BSC + Scellé Armateur)', completed: true }, { id: 'ms-2', code: 'TRANSIT_DOUANE_T1', label: 'Transit Douane T1 / TRIE CEDEAO', completed: true }, { id: 'ms-3', code: 'DEPOTAGE_CLIENT', label: 'Dépotage Client + POD Signé', completed: true }, { id: 'ms-4', code: 'RECU_EIR_PARC', label: 'Reçu EIR (Restitution Vide au Parc Agréé)', completed: false }],
      pricing: { model: 'FORFAIT_BOITE', unitRateXof: 2950000, baseFreightXof: 2950000, tollsXof: 78000, portFeesXof: 135000, demurrageDetentionXof: 0, grossTotalXof: 3163000, penaltiesXof: 0, netPayableXof: 3163000, advancePercent: 40, advanceAmountXof: 1265200, balanceRemainingXof: 1897800 },
      sapErp: { purchaseOrderNumber: 'PO-4500089144', downPaymentDocNumber: 'F47-ADV-89144', advanceStatus: 'DISBURSED', advanceMethod: 'ORANGE_MONEY_PRO', paymentStatus: 'BLOCKED_EIR' },
      attachments: [], incidents: [{ id: 'inc-seed-1', type: 'BLOCAGE_DOUANE', severity: 'MAJEUR', location: 'Poste Frontière Pogo / Zégoua', description: 'File d’attente scanner douanier T1 (6h de ralentissement).', immobilizationHours: 6, reportedBy: 'Sékou Konaté', resolved: false, createdAt: new Date().toISOString() }], createdAt: new Date().toISOString(),
    }, 'BM 2093 MD'),
    signQr({
      id: 'mis-dry-003', reference: 'SAF-SEC-2026-0307', vector: 'FRET_SEC', shipperName: 'Diamond Cement Mali (DCM) — Bamako', corridorCode: 'CKY-BKO', status: 'PUBLISHED', initialDocumentRef: 'eCMR-CKY-2026-771',
      dryFreight: { cargoDescription: 'Clinker & Équipements Miniers (32 Tonnes)', ecmrNumber: 'eCMR-CKY-2026-771', declaredWeightTons: 32 },
      milestones: [{ id: 'ms-1', code: 'GUERITE_DEPART', label: 'Guérite Départ (e-CMR validé)', completed: false }, { id: 'ms-2', code: 'PASSAGE_FRONTIERE', label: 'Passage Frontière (Geofencing)', completed: false }, { id: 'ms-3', code: 'ARRIVEE_DESTINATION', label: 'Arrivée Destination (Hub Bamako)', completed: false }, { id: 'ms-4', code: 'POD_PESEE', label: 'POD Signé + Poids Net Pesée', completed: false }],
      pricing: { model: 'TONNE_KM', unitRateXof: 48, baseFreightXof: 1505280, tollsXof: 65000, portFeesXof: 120000, demurrageDetentionXof: 0, grossTotalXof: 1690280, penaltiesXof: 0, netPayableXof: 1690280, advancePercent: 40, advanceAmountXof: 676112, balanceRemainingXof: 1014168 },
      sapErp: { advanceStatus: 'PENDING_DEPARTURE', paymentStatus: 'PENDING_EXECUTION' },
      attachments: [], incidents: [], createdAt: new Date().toISOString(),
    }),
  ],
  sapLogs: [
    { id: 'sap-log-seed-1', flowName: 'CreatePurchaseOrder_Out', missionRef: 'SAF-CNT-2026-0219', sapErpType: 'S4HANA', exchangeMode: 'SYNCHRONOUS', executionMode: 'ODATA_V4', status: 'SUCCESS', replayCount: 0, latencyMs: 19, createdAt: new Date().toISOString(), endpoint: 'https://s4hana.safir.cloud/sap/opu/odata4/sap/api_purchaseorder_2/srvd_a2x/sap/purchaseorder/0001/PurchaseOrder', request: { CompanyCode: 'ML10', PurchaseOrderType: 'ZFRT', Corridor: 'ABJ-BKO', ContainerISO6346: 'MSCU1234566', GrossAmountXof: 3163000 }, response: { PurchaseOrder: 'PO-4500089144', ReleaseStatus: 'APPROVED', PaymentBlockReason: 'EIR_REQUIRED_AT_CLOSURE' } },
    { id: 'sap-log-seed-2', flowName: 'PostDownPayment_F47_Out', missionRef: 'SAF-CNT-2026-0219', sapErpType: 'S4HANA', exchangeMode: 'SYNCHRONOUS', executionMode: 'ODATA_V4', status: 'SUCCESS', replayCount: 0, latencyMs: 24, createdAt: new Date().toISOString(), endpoint: 'https://s4hana.safir.cloud/sap/opu/odata4/sap/api_journalentry_cntrl/srvd_a2x/sap/journalentry/0001/DownPaymentRequest', request: { ReferencePurchaseOrder: 'PO-4500089144', AdvanceRatioPct: 40, DownPaymentXof: 1265200 }, response: { AccountingDocument: 'F47-ADV-89144', ClearingStatus: 'DISBURSED_TO_CARRIER' } },
    { id: 'sap-log-seed-3', flowName: 'CreatePurchaseOrder_Out', missionRef: 'SAF-HYD-2026-0104', sapErpType: 'SAP_B1', exchangeMode: 'SYNCHRONOUS', executionMode: 'SERVICE_LAYER_V2', status: 'SUCCESS', replayCount: 0, latencyMs: 31, createdAt: new Date().toISOString(), endpoint: 'https://sapb1.safir.cloud:50000/b1s/v2/PurchaseOrders', request: { CardCode: 'V-SOGETRA-ML', U_SafirMissionRef: 'SAF-HYD-2026-0104', DocTotal: 3858938 }, response: { DocEntry: 88412, DocNum: 'PO-4500089120', DocStatus: 'bost_Open' } },
  ],
  sapEvents: [
    { id: 'evt-1', timestamp: new Date().toISOString(), eventType: 'SAFIR_COMMERCE_ORDER_RECEIVED', missionRef: 'SAF-CNT-2026-0219', sapDocNumber: 'EVT-MESH-9012', targetSystem: 'SAP Event Mesh', summary: 'Demande transport Conteneur 40\' Reefer + Genset consommée depuis Safir Commerce' },
    { id: 'evt-2', timestamp: new Date().toISOString(), eventType: 'SAP_PO_CREATED', missionRef: 'SAF-CNT-2026-0219', sapDocNumber: 'PO-4500089144', targetSystem: 'SAP S/4HANA', amountXof: 3163000, summary: 'Ordre d’achat transport généré automatiquement dans S/4HANA' },
  ],
  eventMesh: [
    { id: 'em-seed-1', eventType: 'SafirCommerce.Order.TransportRequired', status: 'CONSUMED', publishedAt: new Date().toISOString(), payload: { sourceSystem: 'Safir Commerce', salesOrderS4: '400657695', corridorCode: 'CKY-BKO', vector: 'FRET_SEC', tonnage: 32, generatedMissionRef: 'SAF-SEC-2026-0307' } },
    { id: 'em-seed-2', eventType: 'SafirTransport.Geofence.BorderCrossed', status: 'PUBLISHED', publishedAt: new Date().toISOString(), payload: { missionRef: 'SAF-HYD-2026-0104', plateNumber: 'CE 4821 MD', checkpoint: 'Kidira / Diboli (TRIE CEDEAO)' } },
  ],
  idemCache: new Map<string, any>(),
};

function enrichVehicle(v: any) {
  const expired = (v.hseCertificates || []).filter((c: any) => new Date(c.expiresAt).getTime() < Date.now());
  const compliant = expired.length === 0;
  const certificationLevel = !compliant || v.rating < 3.8 ? 'SOUS_SURVEILLANCE' : v.rating >= 4.5 ? 'CERTIFIE_OR' : 'VERIFIE';
  return { ...v, hseCompliance: { compliant, status: compliant ? 'COMPLIANT' : 'BLOCKED_EXPIRED', expiredCertificates: expired }, certificationLevel };
}

function validateIso6346(raw: string) {
  const normalized = (raw || '').trim().toUpperCase().replace(/[\s-]/g, '');
  if (!/^[A-Z]{3}[UJZ][0-9]{7}$/.test(normalized)) {
    return { valid: false, normalized, expectedCheckDigit: null, reason: 'Format ISO 6346 attendu : 4 lettres + 7 chiffres (ex. MSCU1234566).' };
  }
  const map: Record<string, number> = { A: 10, B: 12, C: 13, D: 14, E: 15, F: 16, G: 17, H: 18, I: 19, J: 20, K: 21, L: 23, M: 24, N: 25, O: 26, P: 27, Q: 28, R: 29, S: 30, T: 31, U: 32, V: 34, W: 35, X: 36, Y: 37, Z: 38 };
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const val = i < 4 ? map[normalized[i]] : Number(normalized[i]);
    sum += val * Math.pow(2, i);
  }
  const expected = (sum % 11) % 10;
  const actual = Number(normalized[10]);
  return { valid: expected === actual, normalized, expectedCheckDigit: expected, reason: expected === actual ? undefined : `Clé de contrôle invalide (${actual} au lieu de ${expected}).` };
}

function calcPricing(vector: string, corridor: any, opts: any = {}) {
  let baseFreightXof = 2250000;
  let model = 'FORFAIT_BOITE';
  if (vector === 'FRET_SEC') {
    model = 'TONNE_KM';
    baseFreightXof = Math.round((opts.tonnage || 32) * corridor.distanceKm * 48);
  } else if (vector === 'HYDROCARBURES') {
    model = 'LITRE_KM';
    baseFreightXof = Math.round((opts.liters15C || 45000) * corridor.distanceKm * 0.06);
  } else {
    baseFreightXof = (opts.containerType === "20' DC" ? 1650000 : 2450000) + (opts.requiresGenset ? 350000 : 0);
  }
  const gross = baseFreightXof + corridor.tollEstimateXof + corridor.portFeeEstimateXof + (opts.demurrageDetentionXof || 0);
  const net = Math.max(0, gross - (opts.penaltiesXof || 0));
  const adv = Math.round(gross * 0.4);
  return { model, unitRateXof: 48, baseFreightXof, tollsXof: corridor.tollEstimateXof, portFeesXof: corridor.portFeeEstimateXof, demurrageDetentionXof: opts.demurrageDetentionXof || 0, grossTotalXof: gross, penaltiesXof: opts.penaltiesXof || 0, netPayableXof: net, advancePercent: 40, advanceAmountXof: adv, balanceRemainingXof: net };
}

export function handleStandaloneRequest(method: string, subPath: string, body: any, headers: Headers): { status: number; data: any; replayed?: string } {
  const idemKey = headers.get('x-idempotency-key');
  if (['POST', 'PATCH', 'PUT'].includes(method) && idemKey) {
    const k = `${method}:${subPath}:${idemKey}`;
    if (state.idemCache.has(k)) return { status: 200, data: state.idemCache.get(k), replayed: 'true' };
  }

  const finish = (status: number, data: any) => {
    if (status < 400 && ['POST', 'PATCH', 'PUT'].includes(method) && idemKey) {
      state.idemCache.set(`${method}:${subPath}:${idemKey}`, data);
    }
    return { status, data, replayed: idemKey ? 'false' : undefined };
  };

  if (subPath === 'health') return finish(200, { status: 'OK', service: 'Safir Transport Standalone Serverless (Vercel)', postgisReady: true, sapBtpLive: true, latencyMs: 18 });
  if (subPath === 'auth/demo-accounts') return finish(200, DEMO_ACCOUNTS);
  if (subPath === 'auth/login' && method === 'POST') {
    const acc = DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === (body?.email || '').trim().toLowerCase());
    if (!acc || (body?.password !== 'Safir2026!' && body?.password !== 'safir2026')) {
      return finish(401, { message: 'Identifiants invalides. Mot de passe démo standard : Safir2026!' });
    }
    return finish(200, { accessToken: signToken({ sub: acc.id, email: acc.email, role: acc.role }), tokenType: 'Bearer', expiresIn: 43200, user: acc });
  }
  if (subPath === 'auth/me') {
    const auth = headers.get('authorization') || '';
    const dec = auth.startsWith('Bearer ') ? verifyToken(auth.slice(7).trim()) : null;
    const acc = dec ? DEMO_ACCOUNTS.find((a) => a.email === dec.email) : null;
    return acc ? finish(200, acc) : finish(401, { message: 'Session expirée ou jeton invalide.' });
  }

  if (subPath === 'corridors') return finish(200, CORRIDORS);
  if (subPath === 'fleet') return finish(200, state.vehicles.map(enrichVehicle));
  if (subPath === 'sap/events') return finish(200, state.sapEvents);
  if (subPath === 'sap/logs') return finish(200, state.sapLogs);
  if (subPath === 'sap/event-mesh') return finish(200, state.eventMesh);

  if (subPath === 'dashboard') {
    const fleet = state.vehicles.map(enrichVehicle);
    const hseBlocked = fleet.filter((v) => !v.hseCompliance.compliant);
    const ftAlerts = state.missions.filter((m) => m.vector === 'CONTENEURS' && m.container && !m.container.eirUploaded).map((m) => ({ missionId: m.id, reference: m.reference, containerNumber: m.container.containerNumber, shippingLine: m.container.shippingLine, freeTimeDeadline: m.container.freeTimeDeadline, alertLevel: 'ALERT_J1' }));
    return finish(200, {
      kpis: { totalMissions: state.missions.length, activeMissions: state.missions.filter((m) => m.status !== 'CLOSED_SAP').length, eirBlockedPayments: state.missions.filter((m) => m.sapErp.paymentStatus === 'BLOCKED_EIR').length, hseBlockedTrucks: hseBlocked.length, freeTimeAlertsCount: ftAlerts.length, totalFreightVolumeXof: state.missions.reduce((s, m) => s + m.pricing.grossTotalXof, 0), totalPenaltiesXof: state.missions.reduce((s, m) => s + m.pricing.penaltiesXof, 0) },
      byVector: { FRET_SEC: state.missions.filter((m) => m.vector === 'FRET_SEC').length, HYDROCARBURES: state.missions.filter((m) => m.vector === 'HYDROCARBURES').length, CONTENEURS: state.missions.filter((m) => m.vector === 'CONTENEURS').length },
      freeTimeAlerts: ftAlerts, hseBlockedVehicles: hseBlocked, corridors: CORRIDORS, recentSapEvents: state.sapEvents.slice(0, 10),
    });
  }

  if (subPath === 'missions' && method === 'GET') {
    return finish(200, state.missions.map((m) => ({ ...m, vehicle: m.vehicleId ? state.vehicles.find((v) => v.id === m.vehicleId) : undefined })));
  }

  if (subPath === 'missions' && method === 'POST') {
    const corridor = CORRIDORS.find((c) => c.code === body?.corridorCode) || CORRIDORS[0];
    if (body?.vector === 'CONTENEURS') {
      const iso = validateIso6346(body.containerNumber || '');
      if (!iso.valid) return finish(400, { message: iso.reason });
      if ((Number(body.vgmTons || 26) + 14.5) > 51) return finish(400, { message: 'Dépassement Règlement 14 UEMOA (PTRA > 51 t).' });
    }
    const seq = 300 + state.missions.length + 1;
    const prefix = body?.vector === 'HYDROCARBURES' ? 'HYD' : body?.vector === 'CONTENEURS' ? 'CNT' : 'SEC';
    const created: any = signQr({
      id: `mis-${Date.now()}`, reference: `SAF-${prefix}-2026-0${seq}`, vector: body?.vector || 'FRET_SEC', shipperName: body?.shipperName || 'Donneur d’Ordre Safir', corridorCode: corridor.code, status: 'PUBLISHED', initialDocumentRef: `DOC-${seq}`,
      milestones: [{ id: 'ms-1', code: 'DEPART', label: 'Guérite / Dépôt Départ', completed: false }, { id: 'ms-2', code: 'FRONTIERE', label: 'Passage Frontière TRIE', completed: false }, { id: 'ms-3', code: 'ARRIVEE', label: 'Arrivée Hub Bamako', completed: false }, { id: 'ms-4', code: 'CLOTURE', label: 'POD / EIR / PV 15 °C', completed: false }],
      pricing: calcPricing(body?.vector || 'FRET_SEC', corridor, body), sapErp: { advanceStatus: 'PENDING_DEPARTURE', paymentStatus: 'PENDING_EXECUTION' }, attachments: [], incidents: [], createdAt: new Date().toISOString(),
    });
    if (body?.vector === 'CONTENEURS') created.container = { containerNumber: body.containerNumber, iso6346Valid: true, containerType: body.containerType || "40' HC", shippingLine: body.shippingLine || 'Maersk', requiresGenset: Boolean(body.requiresGenset), vgmTons: Number(body.vgmTons || 28), uemoaCompliant: true, freeTimeDeadline: addDays(5), freeTimeAlertLevel: 'OK', eirUploaded: false };
    state.missions.unshift(created);
    return finish(201, created);
  }

  if (subPath === 'missions/verify-qr' && method === 'POST') {
    const res = verifyQr(body?.qrToken || '');
    if (!res.valid) return finish(400, { message: res.reason });
    const m = state.missions.find((x) => x.id === res.envelope.missionId || x.reference === res.envelope.reference);
    let validatedMilestone: string | null = null;
    if (m && body?.autoValidateNextMilestone) {
      const next = m.milestones.find((s: any) => !s.completed && s.code !== 'PV_DEPOTAGE_15C' && s.code !== 'RECU_EIR_PARC');
      if (next) { next.completed = true; validatedMilestone = next.label; }
    }
    return finish(200, { authentic: true, algorithm: 'HMAC-SHA256', signaturePrefix: res.signaturePrefix, validatedMilestone, envelope: res.envelope, mission: m });
  }

  if (subPath.startsWith('sap/logs/') && subPath.endsWith('/replay') && method === 'POST') {
    const id = subPath.split('/')[2];
    const log = state.sapLogs.find((l) => l.id === id);
    if (!log) return finish(404, { message: 'Journal SAP introuvable' });
    log.replayCount += 1;
    return finish(200, { logId: log.id, flowName: log.flowName, replayCount: log.replayCount, replayedResult: { erpType: log.sapErpType, latencyMs: 18, status: 'SUCCESS' } });
  }

  if (subPath === 'validators/iso6346') return finish(200, validateIso6346(body?.containerNumber || ''));
  if (subPath === 'pricing/simulate') return finish(200, calcPricing(body?.vector || 'CONTENEURS', CORRIDORS.find((c) => c.code === body?.corridorCode) || CORRIDORS[0], body));
  if (subPath === 'tracking/gps') return finish(200, { status: 'TRACKED', vehicleId: body?.vehicleId });
  if (subPath === 'integrations/safir-commerce/webhook') return handleStandaloneRequest('POST', 'missions', { vector: 'FRET_SEC', shipperName: 'SOCIM Mali (Commande Safir Commerce)', corridorCode: 'ABJ-BKO', tonnage: 34 }, headers);

  // Dynamic mission / fleet actions fallback
  const mMatch = subPath.match(/^missions\/([^/]+)\/(.+)$/);
  if (mMatch) {
    const [, mId, action] = mMatch;
    const m: any = state.missions.find((x) => x.id === mId);
    if (!m) return finish(404, { message: 'Mission introuvable' });
    if (action === 'assign') {
      const v: any = state.vehicles.find((x) => x.id === body?.vehicleId);
      if (!v) return finish(404, { message: 'Véhicule introuvable' });
      const ev = enrichVehicle(v);
      if (!ev.hseCompliance.compliant) return finish(400, { message: `BLOCAGE AUTOMATIQUE HSE : ${v.plateNumber} non conforme.` });
      m.vehicleId = v.id; m.status = 'IN_TRANSIT'; m.sapErp.purchaseOrderNumber = `PO-45000${Math.floor(10000 + Math.random() * 89999)}`;
      signQr(m, v.plateNumber);
      return finish(200, m);
    }
    if (action === 'advance/disburse') { m.sapErp.advanceStatus = 'DISBURSED'; m.sapErp.advanceMethod = body?.method || 'BON_GASOIL'; m.sapErp.downPaymentDocNumber = 'F47-ADV-99102'; return finish(200, m); }
    if (action === 'containers/eir' && m.container) { m.container.eirUploaded = true; m.container.eirReceiptNumber = body?.eirReceiptNumber || 'EIR-OK'; m.status = 'DELIVERED'; m.sapErp.paymentStatus = 'READY_FOR_SAP'; return finish(200, m); }
    if (action === 'hydrocarbons/discharge' && m.hydrocarbon) {
      const u15 = Math.round(Number(body?.unloadedLitersObs || 47000) * (1 - 0.00085 * (Number(body?.unloadingTempC || 28) - 15)) * 100) / 100;
      const loss = Math.max(0, m.hydrocarbon.totalLoadedLiters15C - u15);
      const pct = Math.round((loss / m.hydrocarbon.totalLoadedLiters15C) * 10000) / 100;
      const excess = Math.max(0, loss - m.hydrocarbon.totalLoadedLiters15C * 0.003);
      const pen = pct > 0.3 ? Math.round(excess * 785) : 0;
      m.hydrocarbon.totalUnloadedLiters15C = u15; m.hydrocarbon.freintePercent = pct; m.hydrocarbon.penaltyDebitNoteXof = pen;
      m.pricing.penaltiesXof = pen; m.pricing.netPayableXof = Math.max(0, m.pricing.grossTotalXof - pen); m.status = 'DELIVERED'; m.sapErp.paymentStatus = 'READY_FOR_SAP';
      return finish(200, { mission: m, metrology: { unloadedLiters15C: u15, freintePercent: pct, exceedsTolerance: pct > 0.3, penaltyDebitNoteXof: pen } });
    }
    if (action === 'sap/close') {
      if (m.vector === 'CONTENEURS' && !m.container?.eirUploaded) return finish(400, { message: 'BLOCAGE SAP : Reçu EIR obligatoire.' });
      m.status = 'CLOSED_SAP'; m.sapErp.paymentStatus = 'POSTED_S4HANA'; m.sapErp.freightInvoiceNumber = `INV-FRET-${Math.floor(100000 + Math.random() * 899999)}`;
      return finish(200, m);
    }
    if (action.startsWith('milestones/')) { const sId = action.split('/')[1]; const st = m.milestones.find((s: any) => s.id === sId); if (st) st.completed = true; return finish(200, m); }
    if (action === 'attachments') { m.attachments.unshift({ id: `att-${Date.now()}`, ...body, uploadedAt: new Date().toISOString() }); return finish(200, m); }
    if (action === 'incidents') { m.incidents.unshift({ id: `inc-${Date.now()}`, ...body, resolved: false, createdAt: new Date().toISOString() }); return finish(200, m); }
  }

  if (subPath.startsWith('fleet/') && subPath.endsWith('/hse')) {
    const v = state.vehicles.find((x) => x.id === subPath.split('/')[1]);
    if (v) v.hseCertificates = v.hseCertificates.map((c: any) => ({ ...c, expiresAt: addDays(180) }));
    return finish(200, v ? enrichVehicle(v) : {});
  }

  return finish(200, { ok: true });
}
