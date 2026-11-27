import {
  calculateMissionPricing,
  computeIso6346CheckDigit,
  evaluateContainerFreeTime,
  evaluateHydrocarbonFreinte,
  evaluateUemoaReglement14,
  evaluateVehicleHseCompliance,
  normalizeVolumeTo15C,
  validateIso6346,
} from './validators';
import { Corridor, Vehicle } from './types';
import {
  generateSignedWaybillQr,
  signAccessToken,
  verifyAccessToken,
  verifySignedWaybillQr,
} from '../security/crypto.util';
import { SapAdapterService } from '../sap/sap-adapter.service';

describe('Safir Transport DSI Domain Rules', () => {
  describe('ISO 6346 Container Number Validation', () => {
    it('computes valid check digit and validates MSCU1234566', () => {
      expect(computeIso6346CheckDigit('MSCU123456')).toBe(6);
      expect(validateIso6346('MSCU1234566').valid).toBe(true);
    });

    it('rejects invalid check digit on MSCU1234567', () => {
      const res = validateIso6346('MSCU1234567');
      expect(res.valid).toBe(false);
      expect(res.expectedCheckDigit).toBe(6);
    });
  });

  describe('Hydrocarbon 15°C Volume Normalization & Freinte Penalty (> 0.3%)', () => {
    it('normalizes hot fuel volume (32°C) down to 15°C standard volume', () => {
      const v15 = normalizeVolumeTo15C(45000, 32, 'GASOIL');
      expect(v15).toBeLessThan(45000);
      expect(v15).toBeCloseTo(44349.75, 1);
    });

    it('does not issue penalty when route loss is within 0.3% tolerance', () => {
      const res = evaluateHydrocarbonFreinte({
        loadedLiters15C: 45000,
        unloadedLitersObs: 44920,
        unloadingTempC: 15,
        product: 'GASOIL',
        tolerancePercent: 0.3,
      });
      expect(res.exceedsTolerance).toBe(false);
      expect(res.penaltyDebitNoteXof).toBe(0);
    });

    it('emits automatic SAP debit note penalty when freinte exceeds 0.3%', () => {
      const res = evaluateHydrocarbonFreinte({
        loadedLiters15C: 45000,
        unloadedLitersObs: 44500, // 500 L lost = 1.11% > 0.3%
        unloadingTempC: 15,
        product: 'GASOIL',
        tolerancePercent: 0.3,
      });
      expect(res.exceedsTolerance).toBe(true);
      expect(res.excessLossLiters).toBeCloseTo(365, 0);
      expect(res.penaltyDebitNoteXof).toBeGreaterThan(280000);
    });
  });

  describe('HSE Compliance Automatic Blocking for Tankers', () => {
    it('blocks tanker matching when any HSE certificate is expired', () => {
      const tanker: Vehicle = {
        id: 'v1',
        plateNumber: 'DK 9904 BG',
        carrierName: 'Sahel Fuel',
        driverName: 'Ibrahima',
        driverPhone: '+221',
        vector: 'HYDROCARBURES',
        capacityTons: 45,
        capacityLiters: 54000,
        axleCount: 6,
        tareTons: 16,
        maxGvwTons: 51,
        hseCertificates: [
          { type: 'CERTIFICAT_JAUGEAGE', label: 'Jaugeage', number: '1', expiresAt: '2020-01-01' },
          { type: 'TEST_ETANCHEITE', label: 'Etanchéité', number: '2', expiresAt: '2030-01-01' },
          { type: 'AGREMENT_MATIERES_DANGEREUSES', label: 'ADR', number: '3', expiresAt: '2030-01-01' },
          { type: 'PERMIS_CHAUFFEUR_HSE', label: 'Permis HSE', number: '4', expiresAt: '2030-01-01' },
        ],
        currentCoords: { lat: 14.69, lng: -17.44 },
        isAvailable: true,
        driverRole: 'CHAUFFEUR_FLOTTE',
        trackingMode: 'GPS_EMBARQUE',
        rating: 4.0,
        ratingCount: 5,
        completedTrips: 10,
        reviews: [],
      };
      const evalHse = evaluateVehicleHseCompliance(tanker, new Date('2026-11-23'));
      expect(evalHse.compliant).toBe(false);
      expect(evalHse.status).toBe('BLOCKED_EXPIRED');
      expect(evalHse.expiredCertificates).toHaveLength(1);
    });
  });

  describe('UEMOA Règlement 14 & Container Free Time Alerts', () => {
    it('rejects overweight container exceeding 51t PTRA on 6 axles', () => {
      const res = evaluateUemoaReglement14({ vgmTons: 39, tareTons: 14.5, axleCount: 6 });
      expect(res.compliant).toBe(false);
    });

    it('triggers J-1 alert when Free Time deadline is tomorrow', () => {
      const now = new Date('2026-11-23T12:00:00Z');
      const res = evaluateContainerFreeTime('2026-11-24', now);
      expect(res.alertLevel).toBe('ALERT_J1');
    });
  });

  describe('Multi-Vector Pricing Engine with SAP Netting', () => {
    const dkr: Corridor = {
      code: 'DKR-BKO',
      name: 'Dakar — Bamako',
      originPort: 'Dakar',
      originCountry: 'Sénégal',
      destinationHub: 'Bamako',
      distanceKm: 1280,
      estimatedDays: 4,
      borderPost: 'Kidira',
      originCoords: { lat: 14.69, lng: -17.44 },
      borderCoords: { lat: 14.45, lng: -12.21 },
      destinationCoords: { lat: 12.63, lng: -8.0 },
      tollEstimateXof: 85000,
      portFeeEstimateXof: 145000,
    };

    it('calculates netted invoice after hydrocarbon penalty deduction', () => {
      const pricing = calculateMissionPricing({
        vector: 'HYDROCARBURES',
        corridor: dkr,
        liters15C: 48000,
        penaltiesXof: 250000,
      });
      expect(pricing.model).toBe('LITRE_KM');
      expect(pricing.netPayableXof).toBe(pricing.grossTotalXof - 250000);
    });
  });

  describe('Security: HMAC-SHA256 JWT & Signed e-CMR / Waybill QR Anti-Fraud', () => {
    it('signs and verifies access tokens cleanly and rejects tampered tokens', () => {
      const token = signAccessToken({
        sub: 'usr-dsi-01',
        email: 'm.dicko@safirconsulting.net',
        role: 'DSI_ADMIN',
        fullName: 'Mohamed DICKO',
        organization: 'SAFIR Consulting',
        sapErpType: 'S4HANA',
      });
      const verified = verifyAccessToken(token);
      expect(verified).not.toBeNull();
      expect(verified?.email).toBe('m.dicko@safirconsulting.net');
      expect(verifyAccessToken(`${token}tampered`)).toBeNull();
    });

    it('generates verifiable HMAC-SHA256 QR waybill tokens and blocks falsified payloads', () => {
      const qr = generateSignedWaybillQr({
        missionId: 'mis-001',
        reference: 'SAF-HYD-2026-0104',
        vector: 'HYDROCARBURES',
        corridorCode: 'DKR-BKO',
        shipperName: 'TotalEnergies Marketing Mali',
        documentRef: 'BCD-DKR-88412',
        plateNumber: 'CE 4821 MD',
      });
      const ok = verifySignedWaybillQr(qr.qrToken);
      expect(ok.valid).toBe(true);
      expect(ok.envelope?.reference).toBe('SAF-HYD-2026-0104');

      const forged = qr.qrToken.slice(0, -4) + 'ffff';
      const rejected = verifySignedWaybillQr(forged);
      expect(rejected.valid).toBe(false);
      expect(rejected.reason).toContain('HMAC-SHA256');
    });
  });

  describe('SAP Integration Suite Adapters (S/4HANA OData v4 & SAP B1 Service Layer v2)', () => {
    it('records S/4HANA & SAP B1 calls and supports unitary DSI replay', () => {
      const sap = new SapAdapterService();
      const s4Log = sap.recordSapCall({
        flowName: 'CreatePurchaseOrder_Out',
        missionRef: 'SAF-CNT-2026-0999',
        sapErpType: 'S4HANA',
        request: { CompanyCode: 'ML10', AmountXof: 2950000 },
      });
      expect(s4Log.executionMode).toBe('ODATA_V4');
      expect(s4Log.replayCount).toBe(0);

      const b1Log = sap.recordSapCall({
        flowName: 'CreatePurchaseOrder_Out',
        missionRef: 'SAF-SEC-2026-0888',
        sapErpType: 'SAP_B1',
        request: { CardCode: 'V-BKO-01', AmountXof: 1850000 },
      });
      expect(b1Log.executionMode).toBe('SERVICE_LAYER_V2');

      const replayed = sap.replayLog(s4Log.id);
      expect(replayed.replayCount).toBe(1);
      expect(replayed.replayedResult.erpType).toBe('S4HANA');
    });
  });
});
