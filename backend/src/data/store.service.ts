import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import {
  Corridor,
  LogisticsVector,
  Milestone,
  Mission,
  SapEvent,
  Vehicle,
} from '../domain/types';
import {
  calculateMissionPricing,
  evaluateContainerFreeTime,
  evaluateVehicleHseCompliance,
  normalizeVolumeTo15C,
  validateIso6346,
} from '../domain/validators';
import { generateSignedWaybillQr } from '../security/crypto.util';

@Injectable()
export class StoreService {
  public corridors: Corridor[] = [
    {
      code: 'DKR-BKO',
      name: 'Corridor Dakar — Bamako',
      originPort: 'Port Autonome de Dakar',
      originCountry: 'Sénégal',
      destinationHub: 'Hub Bamako (Sotuba)',
      distanceKm: 1280,
      estimatedDays: 4,
      borderPost: 'Kidira / Diboli',
      originCoords: { lat: 14.6928, lng: -17.4467, label: 'Dakar' },
      borderCoords: { lat: 14.4567, lng: -12.2145, label: 'Kidira / Diboli' },
      destinationCoords: { lat: 12.6392, lng: -8.0029, label: 'Bamako' },
      tollEstimateXof: 85000,
      portFeeEstimateXof: 145000,
    },
    {
      code: 'ABJ-BKO',
      name: 'Corridor Abidjan — Bamako',
      originPort: 'Port Autonome d’Abidjan',
      originCountry: 'Côte d’Ivoire',
      destinationHub: 'Hub Bamako (Sotuba)',
      distanceKm: 1150,
      estimatedDays: 3,
      borderPost: 'Pogo / Zégoua',
      originCoords: { lat: 5.3097, lng: -4.0127, label: 'Abidjan' },
      borderCoords: { lat: 10.4833, lng: -5.6667, label: 'Pogo / Zégoua' },
      destinationCoords: { lat: 12.6392, lng: -8.0029, label: 'Bamako' },
      tollEstimateXof: 78000,
      portFeeEstimateXof: 135000,
    },
    {
      code: 'CKY-BKO',
      name: 'Corridor Conakry — Bamako',
      originPort: 'Port Autonome de Conakry',
      originCountry: 'Guinée',
      destinationHub: 'Hub Bamako (Sotuba)',
      distanceKm: 980,
      estimatedDays: 3,
      borderPost: 'Kourémalé',
      originCoords: { lat: 9.5092, lng: -13.7122, label: 'Conakry' },
      borderCoords: { lat: 11.9667, lng: -8.7833, label: 'Kourémalé' },
      destinationCoords: { lat: 12.6392, lng: -8.0029, label: 'Bamako' },
      tollEstimateXof: 65000,
      portFeeEstimateXof: 120000,
    },
    {
      code: 'LFW-BKO',
      name: 'Corridor Lomé — Bamako',
      originPort: 'Port Autonome de Lomé',
      originCountry: 'Togo',
      destinationHub: 'Hub Bamako (Sotuba)',
      distanceKm: 1920,
      estimatedDays: 6,
      borderPost: 'Cinkassé / Hérémakono',
      originCoords: { lat: 6.1375, lng: 1.2123, label: 'Lomé' },
      borderCoords: { lat: 11.1, lng: 0.0167, label: 'Cinkassé' },
      destinationCoords: { lat: 12.6392, lng: -8.0029, label: 'Bamako' },
      tollEstimateXof: 125000,
      portFeeEstimateXof: 150000,
    },
    {
      code: 'COO-BKO',
      name: 'Corridor Cotonou — Bamako',
      originPort: 'Port Autonome de Cotonou',
      originCountry: 'Bénin',
      destinationHub: 'Hub Bamako (Sotuba)',
      distanceKm: 2050,
      estimatedDays: 6,
      borderPost: 'Porga / Koury',
      originCoords: { lat: 6.3556, lng: 2.4333, label: 'Cotonou' },
      borderCoords: { lat: 11.05, lng: 0.9667, label: 'Porga' },
      destinationCoords: { lat: 12.6392, lng: -8.0029, label: 'Bamako' },
      tollEstimateXof: 135000,
      portFeeEstimateXof: 155000,
    },
  ];

  public vehicles: Vehicle[] = [];
  public missions: Mission[] = [];
  public sapEvents: SapEvent[] = [];
  private readonly persistPath = path.join(process.cwd(), 'data', 'safir-state.json');

  constructor() {
    this.seedInitialData();
    this.loadPersistedStateIfAny();
  }

  public attachSignedQr(mission: Mission): Mission {
    const veh = mission.vehicleId
      ? this.vehicles.find((v) => v.id === mission.vehicleId)
      : undefined;
    const signed = generateSignedWaybillQr({
      missionId: mission.id,
      reference: mission.reference,
      vector: mission.vector,
      corridorCode: mission.corridorCode,
      shipperName: mission.shipperName,
      documentRef: mission.initialDocumentRef,
      plateNumber: veh?.plateNumber || 'PENDING-ASSIGN',
      issuedAt: mission.createdAt.slice(0, 10),
    });
    mission.qrToken = signed.qrToken;
    mission.signatureHash = signed.signatureHash;
    return mission;
  }

  private loadPersistedStateIfAny() {
    if (process.env.NODE_ENV === 'test') return;
    try {
      if (fs.existsSync(this.persistPath)) {
        const raw = JSON.parse(fs.readFileSync(this.persistPath, 'utf8'));
        if (Array.isArray(raw.vehicles) && raw.vehicles.length > 0) {
          this.vehicles = raw.vehicles;
        }
        if (Array.isArray(raw.missions) && raw.missions.length > 0) {
          this.missions = raw.missions.map((m: Mission) =>
            m.qrToken ? m : this.attachSignedQr(m),
          );
        }
        if (Array.isArray(raw.sapEvents) && raw.sapEvents.length > 0) {
          this.sapEvents = raw.sapEvents;
        }
      } else {
        this.saveState();
      }
    } catch {
      // Keep clean seed data if state file is unreadable
    }
  }

  public saveState() {
    if (process.env.NODE_ENV === 'test') return;
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(
        this.persistPath,
        JSON.stringify(
          {
            updatedAt: new Date().toISOString(),
            vehicles: this.vehicles,
            missions: this.missions,
            sapEvents: this.sapEvents,
          },
          null,
          2,
        ),
        'utf8',
      );
    } catch {
      // Ignore write failures on read-only fs
    }
  }

  public getDefaultMilestones(vector: LogisticsVector): Milestone[] {
    if (vector === 'FRET_SEC') {
      return [
        { id: 'ms-1', code: 'GUERITE_DEPART', label: 'Guérite Départ (e-CMR validé)', completed: false },
        { id: 'ms-2', code: 'PASSAGE_FRONTIERE', label: 'Passage Frontière (Geofencing)', completed: false },
        { id: 'ms-3', code: 'ARRIVEE_DESTINATION', label: 'Arrivée Destination (Hub Bamako)', completed: false },
        { id: 'ms-4', code: 'POD_PESEE', label: 'POD Signé + Poids Net Pesée', completed: false },
      ];
    }
    if (vector === 'HYDROCARBURES') {
      return [
        { id: 'ms-1', code: 'CHARGEMENT_DEPOT', label: 'Bon Chargement Dépôt + Scellés Cuves', completed: false },
        { id: 'ms-2', code: 'GEOFENCING_TRACKING', label: 'Geofencing Corridor Actif', completed: false },
        { id: 'ms-3', code: 'CONTROLE_SCELLES_FRONTIERE', label: 'Contrôle Scellés Frontière', completed: false },
        { id: 'ms-4', code: 'PV_DEPOTAGE_15C', label: 'PV Dépotage + Jaugeage 15°C + Scellés Intacts', completed: false },
      ];
    }
    return [
      { id: 'ms-1', code: 'SORTIE_PORT', label: 'Sortie Port (BAD + B/L + BSC + Scellé Armateur)', completed: false },
      { id: 'ms-2', code: 'TRANSIT_DOUANE_T1', label: 'Transit Douane T1 / TRIE CEDEAO', completed: false },
      { id: 'ms-3', code: 'DEPOTAGE_CLIENT', label: 'Dépotage Client + POD Signé', completed: false },
      { id: 'ms-4', code: 'RECU_EIR_PARC', label: 'Reçu EIR (Restitution Vide au Parc Agréé)', completed: false },
    ];
  }

  private addDaysIso(days: number): string {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  private seedInitialData() {
    this.vehicles = [
      {
        id: 'veh-hydro-01',
        plateNumber: 'CE 4821 MD',
        carrierName: 'Sogetra Hydrocarbures Mali',
        driverName: 'Oumar Traoré',
        driverPhone: '+223 76 11 22 33',
        vector: 'HYDROCARBURES',
        capacityTons: 42,
        capacityLiters: 48000,
        compartments: [
          { compartmentNumber: 1, capacityLiters: 12000 },
          { compartmentNumber: 2, capacityLiters: 12000 },
          { compartmentNumber: 3, capacityLiters: 12000 },
          { compartmentNumber: 4, capacityLiters: 12000 },
        ],
        axleCount: 6,
        tareTons: 15.5,
        maxGvwTons: 51,
        hseCertificates: [
          { type: 'CERTIFICAT_JAUGEAGE', label: 'Certificat de jaugeage officiel (ONAP)', number: 'JAU-2026-8841', expiresAt: this.addDaysIso(180) },
          { type: 'TEST_ETANCHEITE', label: "Test d'étanchéité cuves", number: 'ETA-2026-1029', expiresAt: this.addDaysIso(140) },
          { type: 'AGREMENT_MATIERES_DANGEREUSES', label: 'Agrément transport matières dangereuses', number: 'ADR-ML-4412', expiresAt: this.addDaysIso(220) },
          { type: 'PERMIS_CHAUFFEUR_HSE', label: 'Permis chauffeur HSE', number: 'HSE-OT-9921', expiresAt: this.addDaysIso(95) },
        ],
        currentCoords: { lat: 14.4567, lng: -12.2145, label: 'Frontière Kidira / Diboli' },
        isAvailable: false,
        driverRole: 'CHAUFFEUR_FLOTTE',
        trackingMode: 'GPS_EMBARQUE',
        rating: 4.9,
        ratingCount: 28,
        completedTrips: 42,
        reviews: [
          {
            id: 'rev-1',
            missionRef: 'SAF-HYD-2026-0088',
            raterName: 'TotalEnergies Marketing Mali',
            overallScore: 5,
            punctuality: 5,
            cargoIntegrity: 5,
            hseDiscipline: 5,
            comment: 'Scellés intacts, freinte 0,12% à 15°C, respect strict HSE.',
            createdAt: new Date(Date.now() - 86400000 * 8).toISOString(),
          },
        ],
      },
      {
        id: 'veh-hydro-02',
        plateNumber: 'DK 9904 BG',
        carrierName: 'Sahel Fuel Logistics Sénégal',
        driverName: 'Ibrahima Diallo',
        driverPhone: '+221 77 450 12 90',
        vector: 'HYDROCARBURES',
        capacityTons: 45,
        capacityLiters: 54000,
        compartments: [
          { compartmentNumber: 1, capacityLiters: 15000 },
          { compartmentNumber: 2, capacityLiters: 15000 },
          { compartmentNumber: 3, capacityLiters: 12000 },
          { compartmentNumber: 4, capacityLiters: 12000 },
        ],
        axleCount: 6,
        tareTons: 16,
        maxGvwTons: 51,
        hseCertificates: [
          { type: 'CERTIFICAT_JAUGEAGE', label: 'Certificat de jaugeage officiel', number: 'JAU-2025-1102', expiresAt: this.addDaysIso(-12) }, // EXPIRED -> AUTO BLOCKED!
          { type: 'TEST_ETANCHEITE', label: "Test d'étanchéité cuves", number: 'ETA-2026-3310', expiresAt: this.addDaysIso(120) },
          { type: 'AGREMENT_MATIERES_DANGEREUSES', label: 'Agrément transport matières dangereuses', number: 'ADR-SN-7781', expiresAt: this.addDaysIso(110) },
          { type: 'PERMIS_CHAUFFEUR_HSE', label: 'Permis chauffeur HSE', number: 'HSE-ID-4410', expiresAt: this.addDaysIso(60) },
        ],
        currentCoords: { lat: 14.6928, lng: -17.4467, label: 'Dépôt SAR Mbao (Dakar)' },
        isAvailable: true,
        driverRole: 'CHAUFFEUR_FLOTTE',
        trackingMode: 'GPS_EMBARQUE',
        rating: 3.6,
        ratingCount: 9,
        completedTrips: 14,
        reviews: [
          {
            id: 'rev-2',
            missionRef: 'SAF-HYD-2026-0054',
            raterName: 'Star Oil Mali',
            overallScore: 3.5,
            punctuality: 4,
            cargoIntegrity: 3,
            hseDiscipline: 3,
            comment: 'Retard renouvellement certificat de jaugeage.',
            createdAt: new Date(Date.now() - 86400000 * 19).toISOString(),
          },
        ],
      },
      {
        id: 'veh-hydro-03',
        plateNumber: '7741 JZ 01',
        carrierName: 'Ivoire Citernes Express',
        driverName: 'Moussa Coulibaly',
        driverPhone: '+225 07 88 21 09',
        vector: 'HYDROCARBURES',
        capacityTons: 38,
        capacityLiters: 45000,
        compartments: [
          { compartmentNumber: 1, capacityLiters: 15000 },
          { compartmentNumber: 2, capacityLiters: 15000 },
          { compartmentNumber: 3, capacityLiters: 15000 },
        ],
        axleCount: 6,
        tareTons: 15,
        maxGvwTons: 51,
        hseCertificates: [
          { type: 'CERTIFICAT_JAUGEAGE', label: 'Certificat de jaugeage officiel', number: 'JAU-2026-5501', expiresAt: this.addDaysIso(240) },
          { type: 'TEST_ETANCHEITE', label: "Test d'étanchéité cuves", number: 'ETA-2026-5502', expiresAt: this.addDaysIso(200) },
          { type: 'AGREMENT_MATIERES_DANGEREUSES', label: 'Agrément transport matières dangereuses', number: 'ADR-CI-5503', expiresAt: this.addDaysIso(300) },
          { type: 'PERMIS_CHAUFFEUR_HSE', label: 'Permis chauffeur HSE', number: 'HSE-MC-5504', expiresAt: this.addDaysIso(150) },
        ],
        currentCoords: { lat: 5.3097, lng: -4.0127, label: 'Dépôt SIR Vridi (Abidjan)' },
        isAvailable: true,
        driverRole: 'CHAUFFEUR_FLOTTE',
        trackingMode: 'GPS_EMBARQUE',
        rating: 4.7,
        ratingCount: 18,
        completedTrips: 29,
        reviews: [],
      },
      {
        id: 'veh-cont-01',
        plateNumber: 'BM 2093 MD',
        carrierName: 'Mali Corridor Containers',
        driverName: 'Sékou Konaté',
        driverPhone: '+223 70 33 44 55',
        vector: 'CONTENEURS',
        capacityTons: 36,
        axleCount: 6,
        tareTons: 14.5,
        maxGvwTons: 51,
        hasGenset: true,
        hseCertificates: [],
        currentCoords: { lat: 10.4833, lng: -5.6667, label: 'Poste Frontière Pogo / Zégoua' },
        isAvailable: false,
        driverRole: 'CHAUFFEUR_FLOTTE',
        trackingMode: 'GPS_EMBARQUE',
        rating: 4.8,
        ratingCount: 31,
        completedTrips: 47,
        reviews: [
          {
            id: 'rev-3',
            missionRef: 'SAF-CNT-2026-0190',
            raterName: 'Barrick Mining Loulo-Gounkoto',
            overallScore: 5,
            punctuality: 5,
            cargoIntegrity: 5,
            hseDiscipline: 4.5,
            comment: 'Genset Reefer impeccable, restitution vide EIR avant échéance Free Time.',
            createdAt: new Date(Date.now() - 86400000 * 6).toISOString(),
          },
        ],
      },
      {
        id: 'veh-cont-02',
        plateNumber: 'TG 5120 AZ',
        carrierName: 'Atlantique Intermodal Lomé',
        driverName: 'Koffi Mensah',
        driverPhone: '+228 90 12 34 56',
        vector: 'CONTENEURS',
        capacityTons: 35,
        axleCount: 6,
        tareTons: 14.8,
        maxGvwTons: 51,
        hasGenset: false,
        hseCertificates: [],
        currentCoords: { lat: 6.1375, lng: 1.2123, label: 'Port Autonome de Lomé' },
        isAvailable: true,
        driverRole: 'CHAUFFEUR_FLOTTE',
        trackingMode: 'APP_MOBILE',
        rating: 4.3,
        ratingCount: 12,
        completedTrips: 19,
        reviews: [],
      },
      {
        id: 'veh-dry-01',
        plateNumber: 'AK 6612 MD',
        carrierName: 'Trans-Bamako Mines & Fret',
        driverName: 'Bakary Sangaré',
        driverPhone: '+223 79 20 88 11',
        vector: 'FRET_SEC',
        capacityTons: 35,
        axleCount: 6,
        tareTons: 15,
        maxGvwTons: 51,
        hseCertificates: [],
        currentCoords: { lat: 12.6392, lng: -8.0029, label: 'Hub Bamako (Sotuba)' },
        isAvailable: true,
        driverRole: 'PROPRIETAIRE_CHAUFFEUR',
        trackingMode: 'APP_MOBILE',
        rating: 4.6,
        ratingCount: 15,
        completedTrips: 23,
        reviews: [],
      },
    ];

    const dkr = this.corridors[0];
    const abj = this.corridors[1];
    const cky = this.corridors[2];

    // Mission 1: Hydrocarbures (In transit Dakar -> Bamako, ready for unloading/15°C demo)
    const c1v15 = normalizeVolumeTo15C(12000, 32, 'GASOIL');
    const c2v15 = normalizeVolumeTo15C(12000, 32, 'GASOIL');
    const c3v15 = normalizeVolumeTo15C(12000, 31, 'SUPER');
    const c4v15 = normalizeVolumeTo15C(12000, 30, 'JET_A1');
    const total15 = Math.round((c1v15 + c2v15 + c3v15 + c4v15) * 100) / 100;
    const hydroMilestones = this.getDefaultMilestones('HYDROCARBURES');
    hydroMilestones[0].completed = true;
    hydroMilestones[0].completedAt = new Date(Date.now() - 86400000 * 2).toISOString();
    hydroMilestones[1].completed = true;
    hydroMilestones[1].completedAt = new Date(Date.now() - 86400000).toISOString();
    hydroMilestones[2].completed = true;
    hydroMilestones[2].completedAt = new Date(Date.now() - 3600000 * 6).toISOString();

    const m1: Mission = {
      id: 'mis-hydro-001',
      reference: 'SAF-HYD-2026-0104',
      vector: 'HYDROCARBURES',
      shipperName: 'TotalEnergies Marketing Mali',
      corridorCode: 'DKR-BKO',
      vehicleId: 'veh-hydro-01',
      status: 'IN_TRANSIT',
      initialDocumentRef: 'BCD-DKR-88412',
      hydrocarbon: {
        depotLoadingSlip: 'BCD-DKR-88412',
        compartments: [
          { compartmentNumber: 1, product: 'GASOIL', loadedLitersObs: 12000, loadingTempC: 32, loadedLiters15C: c1v15, sealNumber: 'SCL-9901A' },
          { compartmentNumber: 2, product: 'GASOIL', loadedLitersObs: 12000, loadingTempC: 32, loadedLiters15C: c2v15, sealNumber: 'SCL-9902B' },
          { compartmentNumber: 3, product: 'SUPER', loadedLitersObs: 12000, loadingTempC: 31, loadedLiters15C: c3v15, sealNumber: 'SCL-9903C' },
          { compartmentNumber: 4, product: 'JET_A1', loadedLitersObs: 12000, loadingTempC: 30, loadedLiters15C: c4v15, sealNumber: 'SCL-9904D' },
        ],
        totalLoadedLiters15C: total15,
        tolerancePercent: 0.3,
      },
      milestones: hydroMilestones,
      pricing: calculateMissionPricing({ vector: 'HYDROCARBURES', corridor: dkr, liters15C: total15 }),
      sapErp: {
        purchaseOrderNumber: 'PO-4500089120',
        downPaymentDocNumber: 'F47-ADV-89120',
        advanceStatus: 'DISBURSED',
        advanceMethod: 'BON_GASOIL',
        advanceDisbursedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        paymentStatus: 'PENDING_EXECUTION',
        lastSyncAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
      attachments: [
        {
          id: 'att-seed-1',
          docType: 'SCELLE',
          label: 'Bordereau Scellés Dépôt SAR Mbao',
          fileName: 'scelles_sar_mbao_88412.pdf',
          uploadedBy: 'Oumar Traoré (Chauffeur)',
          uploadedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        },
      ],
      incidents: [],
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    };

    // Mission 2: Conteneur (EIR_PENDING with J-1 Free Time alert! Demonstrates EIR gate)
    const freeTimeDeadline = this.addDaysIso(1);
    const ftEval = evaluateContainerFreeTime(freeTimeDeadline);
    const isoCheck = validateIso6346('MSCU1234566'); // valid ISO 6346 check digit
    const contMilestones = this.getDefaultMilestones('CONTENEURS');
    contMilestones[0].completed = true;
    contMilestones[0].completedAt = new Date(Date.now() - 86400000 * 3).toISOString();
    contMilestones[1].completed = true;
    contMilestones[1].completedAt = new Date(Date.now() - 86400000 * 2).toISOString();
    contMilestones[2].completed = true;
    contMilestones[2].completedAt = new Date(Date.now() - 3600000 * 4).toISOString();

    const m2: Mission = {
      id: 'mis-cont-002',
      reference: 'SAF-CNT-2026-0219',
      vector: 'CONTENEURS',
      shipperName: 'Barrick Mining Loulo-Gounkoto',
      corridorCode: 'ABJ-BKO',
      vehicleId: 'veh-cont-01',
      status: 'EIR_PENDING',
      initialDocumentRef: 'BAD-ABJ-55210 / BL-MSC-99812',
      container: {
        containerNumber: 'MSCU1234566',
        iso6346Valid: isoCheck.valid,
        containerType: "40' Reefer",
        shippingLine: 'MSC',
        requiresGenset: true,
        badNumber: 'BAD-ABJ-55210',
        billOfLading: 'BL-MSC-99812',
        carrierSealNumber: 'MSC-SL-77219',
        vgmTons: 29.4,
        uemoaCompliant: true,
        freeTimeDeadline,
        freeTimeAlertLevel: ftEval.alertLevel,
        daysRemainingFreeTime: ftEval.daysRemaining,
        podSigned: true,
        eirUploaded: false,
      },
      milestones: contMilestones,
      pricing: calculateMissionPricing({
        vector: 'CONTENEURS',
        corridor: abj,
        containerType: "40' Reefer",
        requiresGenset: true,
      }),
      sapErp: {
        purchaseOrderNumber: 'PO-4500089144',
        downPaymentDocNumber: 'F47-ADV-89144',
        advanceStatus: 'DISBURSED',
        advanceMethod: 'ORANGE_MONEY_PRO',
        advanceDisbursedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        paymentStatus: 'BLOCKED_EIR',
        lastSyncAt: new Date(Date.now() - 3600000 * 4).toISOString(),
      },
      attachments: [],
      incidents: [
        {
          id: 'inc-seed-1',
          type: 'BLOCAGE_DOUANE',
          severity: 'MAJEUR',
          location: 'Poste Frontière Pogo / Zégoua',
          description: 'File d’attente scanner douanier T1 (6h de ralentissement signalé par le chauffeur).',
          immobilizationHours: 6,
          reportedBy: 'Sékou Konaté (BM 2093 MD)',
          resolved: false,
          createdAt: new Date(Date.now() - 3600000 * 10).toISOString(),
        },
      ],
      createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    };

    // Mission 3: Fret Sec (Published, waiting for matching)
    const m3: Mission = {
      id: 'mis-dry-003',
      reference: 'SAF-SEC-2026-0307',
      vector: 'FRET_SEC',
      shipperName: 'Diamond Cement Mali (DCM) — Bamako',
      corridorCode: 'CKY-BKO',
      status: 'PUBLISHED',
      initialDocumentRef: 'eCMR-CKY-2026-771',
      dryFreight: {
        cargoDescription: 'Clinker & Équipements Miniers (32 Tonnes)',
        ecmrNumber: 'eCMR-CKY-2026-771',
        declaredWeightTons: 32,
      },
      milestones: this.getDefaultMilestones('FRET_SEC'),
      pricing: calculateMissionPricing({ vector: 'FRET_SEC', corridor: cky, tonnage: 32 }),
      sapErp: {
        advanceStatus: 'PENDING_DEPARTURE',
        paymentStatus: 'PENDING_EXECUTION',
      },
      attachments: [],
      incidents: [],
      createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    };

    this.missions = [m1, m2, m3].map((m) => this.attachSignedQr(m));

    this.sapEvents = [
      {
        id: 'evt-1',
        timestamp: new Date(Date.now() - 86400000 * 3).toISOString(),
        eventType: 'SAFIR_COMMERCE_ORDER_RECEIVED',
        missionRef: m2.reference,
        sapDocNumber: 'EVT-MESH-9012',
        targetSystem: 'SAP Event Mesh',
        summary: 'Demande transport Conteneur 40\' Reefer + Genset consommée depuis Safir Commerce',
      },
      {
        id: 'evt-2',
        timestamp: new Date(Date.now() - 86400000 * 3).toISOString(),
        eventType: 'SAP_PO_CREATED',
        missionRef: m2.reference,
        sapDocNumber: 'PO-4500089144',
        targetSystem: 'SAP S/4HANA',
        amountXof: m2.pricing.grossTotalXof,
        summary: 'Ordre d’achat transport (Purchase Order) généré automatiquement dans S/4HANA',
      },
      {
        id: 'evt-3',
        timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
        eventType: 'SAP_PO_CREATED',
        missionRef: m1.reference,
        sapDocNumber: 'PO-4500089120',
        targetSystem: 'SAP B1 Service Layer',
        amountXof: m1.pricing.grossTotalXof,
        summary: 'Ordre d’achat transport Citerne 48 000 L synchronisé vers SAP Business One',
      },
      {
        id: 'evt-4',
        timestamp: new Date(Date.now() - 3600000 * 6).toISOString(),
        eventType: 'GEOFENCE_BORDER_CROSSED',
        missionRef: m1.reference,
        sapDocNumber: 'GEO-KIDIRA-01',
        targetSystem: 'SAP Event Mesh',
        summary: 'Passage frontière Kidira/Diboli détecté par PostGIS Geofencing — scellés conformes',
      },
    ];
  }

  public getVehicleWithHseStatus(v: Vehicle) {
    const hseCompliance = evaluateVehicleHseCompliance(v);
    let certificationLevel: 'CERTIFIE_OR' | 'VERIFIE' | 'SOUS_SURVEILLANCE' = 'VERIFIE';
    if (!hseCompliance.compliant || v.rating < 3.8) {
      certificationLevel = 'SOUS_SURVEILLANCE';
    } else if (v.rating >= 4.5 && (v.trackingMode === 'GPS_EMBARQUE' || v.completedTrips >= 20)) {
      certificationLevel = 'CERTIFIE_OR';
    }
    return {
      ...v,
      hseCompliance,
      certificationLevel,
    };
  }
}
