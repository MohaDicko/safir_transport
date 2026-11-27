export type LogisticsVector = 'FRET_SEC' | 'HYDROCARBURES' | 'CONTENEURS';

export type MissionStatus =
  | 'PUBLISHED'
  | 'MATCHED'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'EIR_PENDING'
  | 'CLOSED_SAP';

export type FuelProduct = 'GASOIL' | 'SUPER' | 'JET_A1';
export type ContainerType = "20' DC" | "40' HC" | 'Open Top' | 'Flat Rack' | "40' Reefer";
export type ShippingLine = 'Maersk' | 'MSC' | 'CMA CGM';

export interface GeoPoint {
  lat: number;
  lng: number;
  label?: string;
}

export interface Corridor {
  code: string;
  name: string;
  originPort: string;
  originCountry: string;
  destinationHub: string;
  distanceKm: number;
  estimatedDays: number;
  borderPost: string;
  originCoords: GeoPoint;
  borderCoords: GeoPoint;
  destinationCoords: GeoPoint;
  tollEstimateXof: number;
  portFeeEstimateXof: number;
}

export type HseCertificateType =
  | 'CERTIFICAT_JAUGEAGE'
  | 'TEST_ETANCHEITE'
  | 'AGREMENT_MATIERES_DANGEREUSES'
  | 'PERMIS_CHAUFFEUR_HSE';

export interface HseCertificate {
  type: HseCertificateType;
  label: string;
  number: string;
  expiresAt: string; // ISO date YYYY-MM-DD
}

export interface TankerCompartment {
  compartmentNumber: number;
  capacityLiters: number;
  product?: FuelProduct;
  sealNumber?: string;
}

export type CertificationLevel = 'CERTIFIE_OR' | 'VERIFIE' | 'SOUS_SURVEILLANCE';
export type TrackingMode = 'GPS_EMBARQUE' | 'APP_MOBILE';
export type DriverRole = 'CHAUFFEUR_FLOTTE' | 'PROPRIETAIRE_CHAUFFEUR';

export interface VehicleReview {
  id: string;
  missionRef?: string;
  raterName: string;
  overallScore: number; // 1..5
  punctuality: number; // 1..5
  cargoIntegrity: number; // 1..5
  hseDiscipline: number; // 1..5
  comment?: string;
  createdAt: string;
}

export interface Vehicle {
  id: string;
  plateNumber: string;
  carrierName: string;
  driverName: string;
  driverPhone: string;
  vector: LogisticsVector;
  capacityTons: number;
  capacityLiters?: number;
  compartments?: TankerCompartment[];
  axleCount: number;
  tareTons: number;
  maxGvwTons: number; // UEMOA Règlement 14
  hasGenset?: boolean;
  hseCertificates: HseCertificate[];
  currentCoords: GeoPoint;
  isAvailable: boolean;
  driverRole: DriverRole;
  trackingMode: TrackingMode;
  rating: number;
  ratingCount: number;
  completedTrips: number;
  reviews: VehicleReview[];
}

export interface Milestone {
  id: string;
  code: string;
  label: string;
  completed: boolean;
  completedAt?: string;
  evidenceRef?: string;
  gpsCoords?: GeoPoint;
}

export interface DryFreightPayload {
  cargoDescription: string;
  ecmrNumber: string;
  declaredWeightTons: number;
  netWeighbridgeTons?: number;
  podSignedBy?: string;
  podSignedAt?: string;
}

export interface HydrocarbonPayload {
  depotLoadingSlip: string;
  compartments: {
    compartmentNumber: number;
    product: FuelProduct;
    loadedLitersObs: number;
    loadingTempC: number;
    loadedLiters15C: number;
    sealNumber: string;
    sealIntactAtArrival?: boolean;
  }[];
  totalLoadedLiters15C: number;
  unloadedLitersObs?: number;
  unloadingTempC?: number;
  totalUnloadedLiters15C?: number;
  freinteLiters?: number;
  freintePercent?: number;
  tolerancePercent: number; // default 0.3%
  excessLossLiters?: number;
  penaltyDebitNoteXof?: number;
  pvDepotRef?: string;
}

export interface ContainerPayload {
  containerNumber: string; // ISO 6346 e.g. MSCU1234567
  iso6346Valid: boolean;
  containerType: ContainerType;
  shippingLine: ShippingLine;
  requiresGenset: boolean;
  badNumber: string;
  billOfLading: string;
  carrierSealNumber: string;
  vgmTons: number;
  uemoaCompliant: boolean;
  freeTimeDeadline: string; // ISO date YYYY-MM-DD
  freeTimeAlertLevel?: 'OK' | 'ALERT_J3' | 'ALERT_J1' | 'OVERDUE_DETENTION';
  daysRemainingFreeTime?: number;
  podSigned?: boolean;
  eirUploaded: boolean;
  eirReceiptNumber?: string;
  eirHasDamage?: boolean;
  eirDamagePenaltyXof?: number;
  eirUploadedAt?: string;
}

export interface MissionPricing {
  model: 'FORFAIT_BOITE' | 'LITRE_KM' | 'TONNE_KM';
  unitRateXof: number;
  baseFreightXof: number;
  tollsXof: number;
  portFeesXof: number;
  demurrageDetentionXof: number;
  grossTotalXof: number;
  penaltiesXof: number;
  netPayableXof: number;
  advancePercent: number; // default 40%
  advanceAmountXof: number; // 40% advance fuel / road allowance
  balanceRemainingXof: number; // Net remaining after advance & penalties
}

export interface SapErpSync {
  purchaseOrderNumber?: string;
  downPaymentDocNumber?: string; // SAP F-47 / F-48 Avance frais de route
  advanceStatus?: 'PENDING_DEPARTURE' | 'DISBURSED';
  advanceMethod?: 'BON_GASOIL' | 'ORANGE_MONEY_PRO' | 'VIREMENT_BANCAIRE';
  advanceDisbursedAt?: string;
  serviceEntrySheetNumber?: string;
  freightInvoiceNumber?: string;
  debitNoteNumber?: string;
  paymentStatus: 'PENDING_EXECUTION' | 'BLOCKED_EIR' | 'READY_FOR_SAP' | 'POSTED_S4HANA';
  lastSyncAt?: string;
}

export interface MissionAttachment {
  id: string;
  docType: 'EIR' | 'PV_15C' | 'POD' | 'SCELLE' | 'AUTRE';
  label: string;
  fileName: string;
  uploadedBy: string;
  uploadedAt: string;
  dataUrl?: string;
}

export type IncidentType =
  | 'PANNE_MECANIQUE'
  | 'BLOCAGE_DOUANE'
  | 'ATTENTE_DEPOTAGE'
  | 'CONTROLE_ESSIEU';

export interface MissionIncident {
  id: string;
  type: IncidentType;
  severity: 'MINEUR' | 'MAJEUR' | 'CRITIQUE';
  location: string;
  description: string;
  immobilizationHours?: number;
  addedDemurrageXof?: number;
  reportedBy: string;
  resolved: boolean;
  createdAt: string;
}

export interface Mission {
  id: string;
  reference: string;
  vector: LogisticsVector;
  shipperName: string;
  corridorCode: string;
  vehicleId?: string;
  status: MissionStatus;
  initialDocumentRef: string;
  dryFreight?: DryFreightPayload;
  hydrocarbon?: HydrocarbonPayload;
  container?: ContainerPayload;
  milestones: Milestone[];
  pricing: MissionPricing;
  sapErp: SapErpSync;
  qrToken?: string;
  signatureHash?: string;
  attachments: MissionAttachment[];
  incidents: MissionIncident[];
  createdAt: string;
}

export interface SapEvent {
  id: string;
  timestamp: string;
  eventType:
    | 'SAFIR_COMMERCE_ORDER_RECEIVED'
    | 'SAP_PO_CREATED'
    | 'SAP_DOWN_PAYMENT_POSTED'
    | 'SAP_SES_POSTED'
    | 'SAP_DEBIT_NOTE_PENALTY'
    | 'SAP_FREIGHT_INVOICE_NETTED'
    | 'GEOFENCE_BORDER_CROSSED'
    | 'CORRIDOR_INCIDENT_ALERT';
  missionRef: string;
  sapDocNumber: string;
  targetSystem: 'SAP Event Mesh' | 'SAP S/4HANA' | 'SAP B1 Service Layer';
  amountXof?: number;
  summary: string;
}
