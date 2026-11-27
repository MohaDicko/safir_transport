import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { StoreService } from '../data/store.service';
import { SapAdapterService } from '../sap/sap-adapter.service';
import { verifySignedWaybillQr } from '../security/crypto.util';
import {
  ContainerType,
  FuelProduct,
  LogisticsVector,
  Mission,
  ShippingLine,
} from '../domain/types';
import {
  calculateMissionPricing,
  computeIso6346CheckDigit,
  evaluateContainerFreeTime,
  evaluateHydrocarbonFreinte,
  evaluateUemoaReglement14,
  evaluateVehicleHseCompliance,
  normalizeVolumeTo15C,
  validateIso6346,
} from '../domain/validators';

@Controller()
export class SafirController {
  constructor(
    private readonly store: StoreService,
    private readonly sapAdapter: SapAdapterService,
  ) {}

  @Get('health')
  health() {
    return {
      status: 'OK',
      service: 'Safir Transport API (NestJS / SAP BTP Kyma Runtime)',
      postgisReady: true,
      sapBtpLive: true,
      latencyMs: 18,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('dashboard')
  getDashboard() {
    const vehiclesWithHse = this.store.vehicles.map((v) =>
      this.store.getVehicleWithHseStatus(v),
    );
    const hseBlockedVehicles = vehiclesWithHse.filter(
      (v) => !v.hseCompliance.compliant,
    );

    const freeTimeAlerts = this.store.missions
      .filter((m) => m.vector === 'CONTENEURS' && m.container && !m.container.eirUploaded)
      .map((m) => {
        const evalFt = evaluateContainerFreeTime(m.container!.freeTimeDeadline);
        return {
          missionId: m.id,
          reference: m.reference,
          containerNumber: m.container!.containerNumber,
          shippingLine: m.container!.shippingLine,
          freeTimeDeadline: m.container!.freeTimeDeadline,
          ...evalFt,
        };
      })
      .filter((a) => a.alertLevel !== 'OK');

    const totalFreightVolumeXof = this.store.missions.reduce(
      (acc, m) => acc + m.pricing.grossTotalXof,
      0,
    );
    const totalPenaltiesXof = this.store.missions.reduce(
      (acc, m) => acc + m.pricing.penaltiesXof,
      0,
    );
    const activeIncidents = this.store.missions.flatMap((m) =>
      (m.incidents || [])
        .filter((inc) => !inc.resolved)
        .map((inc) => ({ ...inc, missionId: m.id, missionRef: m.reference, corridorCode: m.corridorCode })),
    );

    return {
      kpis: {
        totalMissions: this.store.missions.length,
        activeMissions: this.store.missions.filter((m) => m.status !== 'CLOSED_SAP').length,
        eirBlockedPayments: this.store.missions.filter(
          (m) => m.sapErp.paymentStatus === 'BLOCKED_EIR',
        ).length,
        hseBlockedTrucks: hseBlockedVehicles.length,
        freeTimeAlertsCount: freeTimeAlerts.length,
        openIncidentsCount: activeIncidents.length,
        totalFreightVolumeXof,
        totalPenaltiesXof,
      },
      byVector: {
        FRET_SEC: this.store.missions.filter((m) => m.vector === 'FRET_SEC').length,
        HYDROCARBURES: this.store.missions.filter((m) => m.vector === 'HYDROCARBURES').length,
        CONTENEURS: this.store.missions.filter((m) => m.vector === 'CONTENEURS').length,
      },
      freeTimeAlerts,
      hseBlockedVehicles,
      activeIncidents,
      corridors: this.store.corridors,
      recentSapEvents: this.store.sapEvents.slice(0, 10),
    };
  }

  @Get('corridors')
  getCorridors() {
    return this.store.corridors;
  }

  @Get('fleet')
  getFleet() {
    return this.store.vehicles.map((v) => this.store.getVehicleWithHseStatus(v));
  }

  @Patch('fleet/:id/hse')
  renewVehicleHse(@Param('id') id: string, @Body() body: { extendDays?: number }) {
    const vehicle = this.store.vehicles.find((v) => v.id === id);
    if (!vehicle) throw new NotFoundException('Véhicule introuvable');
    const days = body.extendDays ?? 180;
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);
    const iso = futureDate.toISOString().slice(0, 10);

    vehicle.hseCertificates = vehicle.hseCertificates.map((c) =>
      new Date(c.expiresAt).getTime() < Date.now() ? { ...c, expiresAt: iso } : c,
    );
    return this.store.getVehicleWithHseStatus(vehicle);
  }

  @Post('fleet/:id/rate')
  rateVehicle(
    @Param('id') id: string,
    @Body()
    body: {
      punctuality: number;
      cargoIntegrity: number;
      hseDiscipline: number;
      raterName?: string;
      missionRef?: string;
      comment?: string;
    },
  ) {
    const vehicle = this.store.vehicles.find((v) => v.id === id);
    if (!vehicle) throw new NotFoundException('Véhicule introuvable');

    const clamp = (n: number) => Math.max(1, Math.min(5, Number(n) || 5));
    const punctuality = clamp(body.punctuality);
    const cargoIntegrity = clamp(body.cargoIntegrity);
    const hseDiscipline = clamp(body.hseDiscipline);
    const overallScore =
      Math.round(((punctuality + cargoIntegrity + hseDiscipline) / 3) * 10) / 10;

    const totalBefore = vehicle.rating * vehicle.ratingCount;
    vehicle.ratingCount += 1;
    vehicle.rating = Math.round(((totalBefore + overallScore) / vehicle.ratingCount) * 10) / 10;

    vehicle.reviews.unshift({
      id: `rev-${Date.now()}`,
      missionRef: body.missionRef,
      raterName: body.raterName || 'Donneur d’Ordre Safir',
      overallScore,
      punctuality,
      cargoIntegrity,
      hseDiscipline,
      comment: body.comment?.trim() || undefined,
      createdAt: new Date().toISOString(),
    });

    return this.store.getVehicleWithHseStatus(vehicle);
  }

  @Post('matching/candidates')
  findMatchingCandidates(
    @Body()
    body: {
      vector: LogisticsVector;
      requiredTons?: number;
      requiredLiters?: number;
      requiresGenset?: boolean;
      vgmTons?: number;
    },
  ) {
    const candidates = this.store.vehicles
      .filter((v) => v.vector === body.vector)
      .map((v) => {
        const hse = evaluateVehicleHseCompliance(v);
        const reasons: string[] = [];

        if (!v.isAvailable) reasons.push('Véhicule actuellement en mission');
        if (!hse.compliant) {
          const expiredLabels = hse.expiredCertificates.map((c) => c.label).join(', ');
          reasons.push(`BLOCAGE AUTO HSE : Certificat(s) expiré(s) (${expiredLabels})`);
        }
        if (body.requiredTons && v.capacityTons < body.requiredTons) {
          reasons.push(`Capacité insuffisante (${v.capacityTons}t < ${body.requiredTons}t)`);
        }
        if (body.requiredLiters && (v.capacityLiters ?? 0) < body.requiredLiters) {
          reasons.push(`Capacité citerne insuffisante (${v.capacityLiters ?? 0}L < ${body.requiredLiters}L)`);
        }
        if (body.requiresGenset && !v.hasGenset) {
          reasons.push('Option Genset (Groupe Électrogène Reefer) requise');
        }
        if (body.vgmTons) {
          const uemoa = evaluateUemoaReglement14({
            vgmTons: body.vgmTons,
            tareTons: v.tareTons,
            axleCount: v.axleCount,
          });
          if (!uemoa.compliant) reasons.push(uemoa.reason);
        }

        return {
          vehicle: this.store.getVehicleWithHseStatus(v),
          eligible: reasons.length === 0,
          blockingReasons: reasons,
        };
      });

    return { vector: body.vector, candidates };
  }

  @Get('missions')
  getMissions() {
    return this.store.missions.map((m) => {
      if (m.vector === 'CONTENEURS' && m.container) {
        const ft = evaluateContainerFreeTime(m.container.freeTimeDeadline);
        m.container.freeTimeAlertLevel = ft.alertLevel;
        m.container.daysRemainingFreeTime = ft.daysRemaining;
      }
      const vehicle = m.vehicleId
        ? this.store.vehicles.find((v) => v.id === m.vehicleId)
        : undefined;
      return { ...m, vehicle };
    });
  }

  @Post('missions')
  createMission(@Body() body: any) {
    const corridor = this.store.corridors.find((c) => c.code === body.corridorCode);
    if (!corridor) throw new BadRequestException('Corridor inconnu');

    const vector: LogisticsVector = body.vector;
    const seq = 300 + this.store.missions.length + 1;
    const prefix = vector === 'HYDROCARBURES' ? 'HYD' : vector === 'CONTENEURS' ? 'CNT' : 'SEC';
    const reference = `SAF-${prefix}-2026-0${seq}`;

    let pricing = calculateMissionPricing({ vector, corridor });
    const mission: Mission = {
      id: `mis-${Date.now()}`,
      reference,
      vector,
      shipperName: body.shipperName || 'Donneur d’Ordre Safir',
      corridorCode: corridor.code,
      status: 'PUBLISHED',
      initialDocumentRef: body.initialDocumentRef || `DOC-${seq}`,
      milestones: this.store.getDefaultMilestones(vector),
      pricing,
      sapErp: { advanceStatus: 'PENDING_DEPARTURE', paymentStatus: 'PENDING_EXECUTION' },
      attachments: [],
      incidents: [],
      createdAt: new Date().toISOString(),
    };

    if (vector === 'FRET_SEC') {
      const tons = Number(body.declaredWeightTons ?? 30);
      mission.dryFreight = {
        cargoDescription: body.cargoDescription || 'Fret Industriel Sec',
        ecmrNumber: body.ecmrNumber || `eCMR-${seq}`,
        declaredWeightTons: tons,
      };
      mission.initialDocumentRef = mission.dryFreight.ecmrNumber;
      mission.pricing = calculateMissionPricing({ vector, corridor, tonnage: tons });
    } else if (vector === 'HYDROCARBURES') {
      const rawComps: any[] = body.compartments ?? [
        { compartmentNumber: 1, product: 'GASOIL', loadedLitersObs: 15000, loadingTempC: 31, sealNumber: `SCL-${seq}A` },
        { compartmentNumber: 2, product: 'SUPER', loadedLitersObs: 15000, loadingTempC: 31, sealNumber: `SCL-${seq}B` },
        { compartmentNumber: 3, product: 'JET_A1', loadedLitersObs: 15000, loadingTempC: 30, sealNumber: `SCL-${seq}C` },
      ];
      const compartments = rawComps.map((c) => ({
        compartmentNumber: Number(c.compartmentNumber),
        product: c.product as FuelProduct,
        loadedLitersObs: Number(c.loadedLitersObs),
        loadingTempC: Number(c.loadingTempC ?? 30),
        loadedLiters15C: normalizeVolumeTo15C(
          Number(c.loadedLitersObs),
          Number(c.loadingTempC ?? 30),
          c.product as FuelProduct,
        ),
        sealNumber: c.sealNumber || `SCL-${seq}-${c.compartmentNumber}`,
      }));
      const totalLoadedLiters15C =
        Math.round(compartments.reduce((s, c) => s + c.loadedLiters15C, 0) * 100) / 100;

      mission.hydrocarbon = {
        depotLoadingSlip: body.depotLoadingSlip || `BCD-${corridor.code}-${seq}`,
        compartments,
        totalLoadedLiters15C,
        tolerancePercent: 0.3,
      };
      mission.initialDocumentRef = mission.hydrocarbon.depotLoadingSlip;
      mission.pricing = calculateMissionPricing({
        vector,
        corridor,
        liters15C: totalLoadedLiters15C,
      });
    } else if (vector === 'CONTENEURS') {
      const iso = validateIso6346(body.containerNumber || '');
      if (!iso.valid) {
        throw new BadRequestException(iso.reason || 'Matricule conteneur ISO 6346 invalide');
      }
      const vgmTons = Number(body.vgmTons ?? 26);
      const uemoa = evaluateUemoaReglement14({ vgmTons, tareTons: 14.5, axleCount: 6 });
      if (!uemoa.compliant) {
        throw new BadRequestException(uemoa.reason);
      }
      const freeTimeDeadline =
        body.freeTimeDeadline ||
        new Date(Date.now() + 86400000 * 5).toISOString().slice(0, 10);
      const ft = evaluateContainerFreeTime(freeTimeDeadline);
      const containerType = (body.containerType || "40' HC") as ContainerType;
      const requiresGenset = Boolean(body.requiresGenset);

      mission.container = {
        containerNumber: iso.normalized,
        iso6346Valid: true,
        containerType,
        shippingLine: (body.shippingLine || 'Maersk') as ShippingLine,
        requiresGenset,
        badNumber: body.badNumber || `BAD-${seq}`,
        billOfLading: body.billOfLading || `BL-${seq}`,
        carrierSealNumber: body.carrierSealNumber || `SL-${seq}`,
        vgmTons,
        uemoaCompliant: uemoa.compliant,
        freeTimeDeadline,
        freeTimeAlertLevel: ft.alertLevel,
        daysRemainingFreeTime: ft.daysRemaining,
        eirUploaded: false,
      };
      mission.initialDocumentRef = `${mission.container.badNumber} / ${mission.container.billOfLading}`;
      mission.pricing = calculateMissionPricing({
        vector,
        corridor,
        containerType,
        requiresGenset,
      });
    }

    this.store.attachSignedQr(mission);
    this.store.missions.unshift(mission);
    this.store.sapEvents.unshift({
      id: `evt-${Date.now()}`,
      timestamp: new Date().toISOString(),
      eventType: 'SAFIR_COMMERCE_ORDER_RECEIVED',
      missionRef: mission.reference,
      sapDocNumber: `EVT-MESH-${seq}`,
      targetSystem: 'SAP Event Mesh',
      amountXof: mission.pricing.grossTotalXof,
      summary: `Nouvelle mission ${vector} créée (${mission.shipperName}) sur ${corridor.name}`,
    });
    this.sapAdapter.publishEventMesh('SafirTransport.Mission.Published', {
      missionRef: mission.reference,
      vector: mission.vector,
      shipperName: mission.shipperName,
      corridorCode: mission.corridorCode,
      grossTotalXof: mission.pricing.grossTotalXof,
      qrTokenPrefix: mission.qrToken?.slice(0, 36),
    });
    this.store.saveState();

    return mission;
  }

  @Post('missions/:id/assign')
  assignVehicle(
    @Param('id') id: string,
    @Body() body: { vehicleId: string; source?: 'WEB_PORTAL' | 'MOBILE_APP' },
  ) {
    const mission = this.store.missions.find((m) => m.id === id);
    if (!mission) throw new NotFoundException('Mission introuvable');
    const vehicle = this.store.vehicles.find((v) => v.id === body.vehicleId);
    if (!vehicle) throw new NotFoundException('Véhicule introuvable');

    // RBAC Mali : un chauffeur salarié d'une flotte ne peut pas accepter une offre depuis le mobile
    if (body.source === 'MOBILE_APP' && vehicle.driverRole === 'CHAUFFEUR_FLOTTE') {
      throw new BadRequestException(
        `HABILITATION RBAC : ${vehicle.driverName} (${vehicle.plateNumber}) est un Chauffeur Salarié de flotte (${vehicle.carrierName}). Seul l'Armateur / Chef de Parc sur le Portail Web est habilité à accepter et affecter cette mission.`,
      );
    }

    if (vehicle.vector !== mission.vector) {
      throw new BadRequestException('Vecteur véhicule incompatible avec la mission.');
    }

    const hse = evaluateVehicleHseCompliance(vehicle);
    if (!hse.compliant) {
      throw new BadRequestException(
        `BLOCAGE AUTOMATIQUE HSE : ${vehicle.plateNumber} ne peut pas être affecté (certificats expirés : ${hse.expiredCertificates.map((c) => c.label).join(', ')}).`,
      );
    }

    if (mission.vector === 'CONTENEURS' && mission.container) {
      if (mission.container.requiresGenset && !vehicle.hasGenset) {
        throw new BadRequestException('Ce conteneur Reefer exige un châssis équipé Genset.');
      }
      const uemoa = evaluateUemoaReglement14({
        vgmTons: mission.container.vgmTons,
        tareTons: vehicle.tareTons,
        axleCount: vehicle.axleCount,
      });
      if (!uemoa.compliant) throw new BadRequestException(uemoa.reason);
    }

    mission.vehicleId = vehicle.id;
    mission.status = 'IN_TRANSIT';
    vehicle.isAvailable = false;

    const poNumber = `PO-45000${Math.floor(10000 + Math.random() * 89999)}`;
    mission.sapErp.purchaseOrderNumber = poNumber;
    mission.sapErp.lastSyncAt = new Date().toISOString();
    this.store.attachSignedQr(mission);

    const erpType = vehicle.driverRole === 'PROPRIETAIRE_CHAUFFEUR' ? 'SAP_B1' : 'S4HANA';
    this.sapAdapter.recordSapCall({
      flowName: 'CreatePurchaseOrder_Out',
      missionRef: mission.reference,
      sapErpType: erpType,
      request: {
        CompanyCode: 'ML10',
        DocumentNumber: poNumber,
        CarrierName: vehicle.carrierName,
        PlateNumber: vehicle.plateNumber,
        CorridorCode: mission.corridorCode,
        AmountXof: mission.pricing.grossTotalXof,
      },
      customResponse: {
        PurchaseOrder: poNumber,
        AssignedVehicle: vehicle.plateNumber,
      },
    });

    this.store.sapEvents.unshift({
      id: `evt-${Date.now()}`,
      timestamp: new Date().toISOString(),
      eventType: 'SAP_PO_CREATED',
      missionRef: mission.reference,
      sapDocNumber: poNumber,
      targetSystem: erpType === 'SAP_B1' ? 'SAP B1 Service Layer' : 'SAP S/4HANA',
      amountXof: mission.pricing.grossTotalXof,
      summary: `Affectation ${vehicle.plateNumber} (${vehicle.carrierName}) — Purchase Order ${poNumber} créé`,
    });
    this.store.saveState();

    return mission;
  }

  @Post('missions/:id/milestones/:stepId/complete')
  completeMilestone(
    @Param('id') id: string,
    @Param('stepId') stepId: string,
    @Body() body: { evidenceRef?: string; netWeighbridgeTons?: number; podSignedBy?: string },
  ) {
    const mission = this.store.missions.find((m) => m.id === id);
    if (!mission) throw new NotFoundException('Mission introuvable');
    const step = mission.milestones.find((s) => s.id === stepId);
    if (!step) throw new NotFoundException('Jalon introuvable');

    step.completed = true;
    step.completedAt = new Date().toISOString();
    step.evidenceRef = body.evidenceRef;

    if (mission.vector === 'FRET_SEC' && step.code === 'POD_PESEE' && mission.dryFreight) {
      mission.dryFreight.netWeighbridgeTons =
        body.netWeighbridgeTons ?? mission.dryFreight.declaredWeightTons;
      mission.dryFreight.podSignedBy = body.podSignedBy || 'Responsable Réception Bamako';
      mission.dryFreight.podSignedAt = new Date().toISOString();
      mission.status = 'DELIVERED';
      mission.sapErp.paymentStatus = 'READY_FOR_SAP';
    }

    if (mission.vector === 'CONTENEURS' && step.code === 'DEPOTAGE_CLIENT' && mission.container) {
      mission.container.podSigned = true;
      mission.status = 'EIR_PENDING';
      mission.sapErp.paymentStatus = 'BLOCKED_EIR';
    }

    return mission;
  }

  @Post('missions/:id/hydrocarbons/discharge')
  recordHydrocarbonDischarge(
    @Param('id') id: string,
    @Body()
    body: {
      unloadedLitersObs: number;
      unloadingTempC: number;
      sealsIntact: boolean;
      pvDepotRef?: string;
    },
  ) {
    const mission = this.store.missions.find((m) => m.id === id);
    if (!mission || mission.vector !== 'HYDROCARBURES' || !mission.hydrocarbon) {
      throw new NotFoundException('Mission Hydrocarbures introuvable');
    }

    const mainProduct = mission.hydrocarbon.compartments[0]?.product ?? 'GASOIL';
    const evalResult = evaluateHydrocarbonFreinte({
      loadedLiters15C: mission.hydrocarbon.totalLoadedLiters15C,
      unloadedLitersObs: Number(body.unloadedLitersObs),
      unloadingTempC: Number(body.unloadingTempC),
      product: mainProduct,
      tolerancePercent: mission.hydrocarbon.tolerancePercent,
    });

    mission.hydrocarbon.unloadedLitersObs = Number(body.unloadedLitersObs);
    mission.hydrocarbon.unloadingTempC = Number(body.unloadingTempC);
    mission.hydrocarbon.totalUnloadedLiters15C = evalResult.unloadedLiters15C;
    mission.hydrocarbon.freinteLiters = evalResult.freinteLiters;
    mission.hydrocarbon.freintePercent = evalResult.freintePercent;
    mission.hydrocarbon.excessLossLiters = evalResult.excessLossLiters;
    mission.hydrocarbon.penaltyDebitNoteXof = evalResult.penaltyDebitNoteXof;
    mission.hydrocarbon.pvDepotRef = body.pvDepotRef || `PV-DEP-${Date.now().toString().slice(-5)}`;
    mission.hydrocarbon.compartments = mission.hydrocarbon.compartments.map((c) => ({
      ...c,
      sealIntactAtArrival: body.sealsIntact,
    }));

    // Update pricing with automatic penalty netting & 40/60 balance
    mission.pricing.penaltiesXof = evalResult.penaltyDebitNoteXof;
    mission.pricing.netPayableXof = Math.max(
      0,
      mission.pricing.grossTotalXof - mission.pricing.penaltiesXof,
    );
    const paidAdvance =
      mission.sapErp.advanceStatus === 'DISBURSED' ? mission.pricing.advanceAmountXof : 0;
    mission.pricing.balanceRemainingXof = Math.max(
      0,
      mission.pricing.netPayableXof - paidAdvance,
    );

    // Mark final milestone complete
    const finalMs = mission.milestones.find((m) => m.code === 'PV_DEPOTAGE_15C');
    if (finalMs) {
      finalMs.completed = true;
      finalMs.completedAt = new Date().toISOString();
      finalMs.evidenceRef = mission.hydrocarbon.pvDepotRef;
    }

    mission.status = 'DELIVERED';
    mission.sapErp.paymentStatus = 'READY_FOR_SAP';

    if (evalResult.exceedsTolerance && evalResult.penaltyDebitNoteXof > 0) {
      const debitNote = `DN-SAP-${Math.floor(100000 + Math.random() * 899999)}`;
      mission.sapErp.debitNoteNumber = debitNote;
      this.sapAdapter.recordSapCall({
        flowName: 'PostDebitNote_Penalty_Out',
        missionRef: mission.reference,
        sapErpType: 'S4HANA',
        request: {
          CompanyCode: 'ML10',
          DocumentNumber: debitNote,
          LoadedLiters15C: mission.hydrocarbon.totalLoadedLiters15C,
          UnloadedLiters15C: evalResult.unloadedLiters15C,
          FreintePct: evalResult.freintePercent,
          ExcessLossLiters: evalResult.excessLossLiters,
          AmountXof: evalResult.penaltyDebitNoteXof,
        },
        customResponse: {
          DebitMemoDocument: debitNote,
          PenaltyAppliedXof: evalResult.penaltyDebitNoteXof,
        },
      });
      this.store.sapEvents.unshift({
        id: `evt-${Date.now()}`,
        timestamp: new Date().toISOString(),
        eventType: 'SAP_DEBIT_NOTE_PENALTY',
        missionRef: mission.reference,
        sapDocNumber: debitNote,
        targetSystem: 'SAP S/4HANA',
        amountXof: -evalResult.penaltyDebitNoteXof,
        summary: `Freinte ${evalResult.freintePercent}% > tolérance 0,3% (${evalResult.excessLossLiters} L excédentaires) — Note de débit pénalité émise`,
      });
    }
    this.store.saveState();

    return { mission, metrology: evalResult };
  }

  @Post('missions/:id/containers/eir')
  uploadContainerEir(
    @Param('id') id: string,
    @Body() body: { eirReceiptNumber: string; hasDamage?: boolean; damagePenaltyXof?: number },
  ) {
    const mission = this.store.missions.find((m) => m.id === id);
    if (!mission || mission.vector !== 'CONTENEURS' || !mission.container) {
      throw new NotFoundException('Mission Conteneur introuvable');
    }

    const penalty = body.hasDamage ? Number(body.damagePenaltyXof ?? 185000) : 0;
    mission.container.eirUploaded = true;
    mission.container.eirReceiptNumber =
      body.eirReceiptNumber || `EIR-PARC-${Date.now().toString().slice(-5)}`;
    mission.container.eirHasDamage = Boolean(body.hasDamage);
    mission.container.eirDamagePenaltyXof = penalty;
    mission.container.eirUploadedAt = new Date().toISOString();

    mission.pricing.penaltiesXof = penalty;
    mission.pricing.netPayableXof = Math.max(0, mission.pricing.grossTotalXof - penalty);
    const paidAdvance =
      mission.sapErp.advanceStatus === 'DISBURSED' ? mission.pricing.advanceAmountXof : 0;
    mission.pricing.balanceRemainingXof = Math.max(
      0,
      mission.pricing.netPayableXof - paidAdvance,
    );

    const eirMs = mission.milestones.find((m) => m.code === 'RECU_EIR_PARC');
    if (eirMs) {
      eirMs.completed = true;
      eirMs.completedAt = new Date().toISOString();
      eirMs.evidenceRef = mission.container.eirReceiptNumber;
    }

    mission.status = 'DELIVERED';
    mission.sapErp.paymentStatus = 'READY_FOR_SAP';

    if (penalty > 0) {
      const debitNote = `DN-EIR-${Math.floor(10000 + Math.random() * 89999)}`;
      mission.sapErp.debitNoteNumber = debitNote;
      this.store.sapEvents.unshift({
        id: `evt-${Date.now()}`,
        timestamp: new Date().toISOString(),
        eventType: 'SAP_DEBIT_NOTE_PENALTY',
        missionRef: mission.reference,
        sapDocNumber: debitNote,
        targetSystem: 'SAP S/4HANA',
        amountXof: -penalty,
        summary: `Avarie conteneur constatée sur EIR (${mission.container.eirReceiptNumber}) — Pénalité nettingée`,
      });
    }

    return mission;
  }

  @Post('missions/:id/sap/close')
  closeMissionInSap(@Param('id') id: string) {
    const mission = this.store.missions.find((m) => m.id === id);
    if (!mission) throw new NotFoundException('Mission introuvable');

    // Strict EIR gate for Containers
    if (mission.vector === 'CONTENEURS' && (!mission.container || !mission.container.eirUploaded)) {
      throw new BadRequestException(
        'BLOCAGE SAP : Le téléversement du reçu EIR (Equipment Interchange Receipt) prouvant la restitution du conteneur vide au parc agréé est strictement obligatoire avant clôture et paiement.',
      );
    }

    // Strict 15°C PV gate for Hydrocarbons
    if (
      mission.vector === 'HYDROCARBURES' &&
      (!mission.hydrocarbon || mission.hydrocarbon.totalUnloadedLiters15C === undefined)
    ) {
      throw new BadRequestException(
        'BLOCAGE SAP : Le PV de dépotage avec jaugeage ramené à 15°C et contrôle des scellés est obligatoire avant facturation.',
      );
    }

    const sesNumber = `SES-1000${Math.floor(1000 + Math.random() * 8999)}`;
    const invNumber = `INV-FRET-${Math.floor(100000 + Math.random() * 899999)}`;

    mission.sapErp.serviceEntrySheetNumber = sesNumber;
    mission.sapErp.freightInvoiceNumber = invNumber;
    mission.sapErp.paymentStatus = 'POSTED_S4HANA';
    mission.sapErp.lastSyncAt = new Date().toISOString();
    mission.status = 'CLOSED_SAP';

    if (mission.vehicleId) {
      const veh = this.store.vehicles.find((v) => v.id === mission.vehicleId);
      if (veh) veh.isAvailable = true;
    }

    this.sapAdapter.recordSapCall({
      flowName: 'PostServiceEntryAndNetInvoice_In',
      missionRef: mission.reference,
      sapErpType: 'S4HANA',
      request: {
        CompanyCode: 'ML10',
        PurchaseOrder: mission.sapErp.purchaseOrderNumber,
        ServiceEntrySheet: sesNumber,
        DocumentNumber: invNumber,
        GrossAmountXof: mission.pricing.grossTotalXof,
        PenaltiesNettedXof: mission.pricing.penaltiesXof,
        AmountXof: mission.pricing.netPayableXof,
      },
      customResponse: {
        ServiceEntrySheet: sesNumber,
        SupplierInvoice: invNumber,
        NetPayableXof: mission.pricing.netPayableXof,
      },
    });
    this.sapAdapter.publishEventMesh('SafirTransport.Invoice.NettedAndClosed', {
      missionRef: mission.reference,
      serviceEntrySheet: sesNumber,
      freightInvoice: invNumber,
      netPayableXof: mission.pricing.netPayableXof,
    });

    this.store.sapEvents.unshift({
      id: `evt-inv-${Date.now()}`,
      timestamp: new Date().toISOString(),
      eventType: 'SAP_FREIGHT_INVOICE_NETTED',
      missionRef: mission.reference,
      sapDocNumber: invNumber,
      targetSystem: 'SAP S/4HANA',
      amountXof: mission.pricing.netPayableXof,
      summary: `Clôture comptable : SES ${sesNumber} + Facture fret ${invNumber} nettingée (Net à payer : ${mission.pricing.netPayableXof.toLocaleString('fr-FR')} FCFA)`,
    });
    this.store.saveState();

    return mission;
  }

  @Post('pricing/simulate')
  simulatePricing(
    @Body()
    body: {
      vector: LogisticsVector;
      corridorCode: string;
      tonnage?: number;
      liters15C?: number;
      containerType?: ContainerType;
      requiresGenset?: boolean;
      demurrageDetentionXof?: number;
      penaltiesXof?: number;
    },
  ) {
    const corridor = this.store.corridors.find((c) => c.code === body.corridorCode);
    if (!corridor) throw new BadRequestException('Corridor inconnu');
    return calculateMissionPricing({ ...body, corridor });
  }

  @Post('validators/iso6346')
  checkIso6346(@Body() body: { containerNumber: string }) {
    const result = validateIso6346(body.containerNumber || '');
    const sampleSuggestion =
      body.containerNumber && body.containerNumber.length >= 10
        ? computeIso6346CheckDigit(body.containerNumber.slice(0, 10))
        : null;
    return { ...result, sampleSuggestion };
  }

  @Post('validators/hydrocarbon-15c')
  checkHydrocarbon15C(
    @Body()
    body: {
      loadedLiters15C: number;
      unloadedLitersObs: number;
      unloadingTempC: number;
      product: FuelProduct;
    },
  ) {
    return evaluateHydrocarbonFreinte(body);
  }

  @Get('sap/events')
  getSapEvents() {
    return this.store.sapEvents;
  }

  @Get('sap/logs')
  getSapAdapterLogs(@Query('limit') limit?: string) {
    const n = Math.min(100, Math.max(1, Number(limit) || 40));
    return this.sapAdapter.logs.slice(0, n);
  }

  @Post('sap/logs/:id/replay')
  replaySapAdapterLog(@Param('id') id: string) {
    return this.sapAdapter.replayLog(id);
  }

  @Get('sap/event-mesh')
  getSapEventMesh(@Query('limit') limit?: string) {
    const n = Math.min(100, Math.max(1, Number(limit) || 40));
    return this.sapAdapter.eventMeshMessages.slice(0, n);
  }

  @Post('missions/verify-qr')
  verifyWaybillQr(
    @Body()
    body: {
      qrToken?: string;
      checkpointName?: string;
      autoValidateNextMilestone?: boolean;
    },
  ) {
    const verification = verifySignedWaybillQr(body?.qrToken || '');
    if (!verification.valid || !verification.envelope) {
      throw new BadRequestException(verification.reason || 'QR Code invalide');
    }

    const mission = this.store.missions.find(
      (m) =>
        m.id === verification.envelope!.missionId ||
        m.reference === verification.envelope!.reference,
    );

    let validatedMilestone: string | null = null;
    if (mission && body?.autoValidateNextMilestone) {
      const nextStep = mission.milestones.find(
        (ms) =>
          !ms.completed &&
          ms.code !== 'PV_DEPOTAGE_15C' &&
          ms.code !== 'RECU_EIR_PARC',
      );
      if (nextStep) {
        nextStep.completed = true;
        nextStep.completedAt = new Date().toISOString();
        nextStep.evidenceRef = `QR-HMAC-OK (${body.checkpointName || 'Poste Corridor'})`;
        validatedMilestone = nextStep.label;
        this.store.saveState();
      }
    }

    const vehicle = mission?.vehicleId
      ? this.store.vehicles.find((v) => v.id === mission.vehicleId)
      : undefined;

    return {
      authentic: true,
      algorithm: 'HMAC-SHA256',
      signaturePrefix: verification.signaturePrefix,
      checkedAt: new Date().toISOString(),
      checkpointName: body?.checkpointName || 'Poste de Contrôle Safir',
      validatedMilestone,
      envelope: verification.envelope,
      mission: mission ? { ...mission, vehicle } : null,
    };
  }

  @Post('tracking/gps')
  ingestGps(@Body() body: { vehicleId: string; lat: number; lng: number; label?: string }) {
    const vehicle = this.store.vehicles.find((v) => v.id === body.vehicleId);
    if (!vehicle) throw new NotFoundException('Véhicule introuvable');
    vehicle.currentCoords = { lat: body.lat, lng: body.lng, label: body.label || 'GPS Live' };
    return { status: 'TRACKED', vehicleId: vehicle.id, coords: vehicle.currentCoords };
  }

  // 1. AVANCE FRAIS DE ROUTE / BON GASOIL (40% Départ — SAP F-47 Down Payment)
  @Post('missions/:id/advance/disburse')
  disburseAdvance(
    @Param('id') id: string,
    @Body() body: { method?: 'BON_GASOIL' | 'ORANGE_MONEY_PRO' | 'VIREMENT_BANCAIRE' },
  ) {
    const mission = this.store.missions.find((m) => m.id === id);
    if (!mission) throw new NotFoundException('Mission introuvable');
    if (!mission.vehicleId) {
      throw new BadRequestException('Affectez un transporteur avant de débloquer l’avance départ.');
    }
    if (mission.sapErp.advanceStatus === 'DISBURSED') {
      return mission;
    }

    const method = body.method || 'BON_GASOIL';
    const docNo = `F47-ADV-${Math.floor(10000 + Math.random() * 89999)}`;
    mission.sapErp.advanceStatus = 'DISBURSED';
    mission.sapErp.advanceMethod = method;
    mission.sapErp.downPaymentDocNumber = docNo;
    mission.sapErp.advanceDisbursedAt = new Date().toISOString();
    mission.pricing.balanceRemainingXof = Math.max(
      0,
      mission.pricing.netPayableXof - mission.pricing.advanceAmountXof,
    );

    this.sapAdapter.recordSapCall({
      flowName: 'PostDownPayment_F47_Out',
      missionRef: mission.reference,
      sapErpType: 'S4HANA',
      request: {
        CompanyCode: 'ML10',
        PurchaseOrder: mission.sapErp.purchaseOrderNumber,
        DocumentNumber: docNo,
        AdvancePercent: mission.pricing.advancePercent,
        DisbursementMethod: method,
        AmountXof: mission.pricing.advanceAmountXof,
      },
      customResponse: {
        DownPaymentDocument: docNo,
        DisbursementStatus: 'DISBURSED',
      },
    });

    this.store.sapEvents.unshift({
      id: `evt-adv-${Date.now()}`,
      timestamp: new Date().toISOString(),
      eventType: 'SAP_DOWN_PAYMENT_POSTED',
      missionRef: mission.reference,
      sapDocNumber: docNo,
      targetSystem: 'SAP S/4HANA',
      amountXof: mission.pricing.advanceAmountXof,
      summary: `Avance frais de route (${mission.pricing.advancePercent}% via ${method.replace(/_/g, ' ')}) débloquée — Solde restant à l'EIR/POD : ${mission.pricing.balanceRemainingXof.toLocaleString('fr-FR')} FCFA`,
    });
    this.store.saveState();

    return mission;
  }

  // 2. TÉLÉVERSEMENT PIÈCES JUSTIFICATIVES (Photo / PDF EIR, PV 15°C, POD, Scellés)
  @Post('missions/:id/attachments')
  addAttachment(
    @Param('id') id: string,
    @Body()
    body: {
      docType: 'EIR' | 'PV_15C' | 'POD' | 'SCELLE' | 'AUTRE';
      label: string;
      fileName: string;
      uploadedBy?: string;
      dataUrl?: string;
    },
  ) {
    const mission = this.store.missions.find((m) => m.id === id);
    if (!mission) throw new NotFoundException('Mission introuvable');
    const att = {
      id: `att-${Date.now()}`,
      docType: body.docType || 'AUTRE',
      label: body.label || body.docType,
      fileName: body.fileName || `scan_${Date.now()}.jpg`,
      uploadedBy: body.uploadedBy || 'Exploitation Terrain',
      uploadedAt: new Date().toISOString(),
      dataUrl: body.dataUrl,
    };
    mission.attachments = mission.attachments || [];
    mission.attachments.unshift(att);
    return mission;
  }

  // 3. DÉCLARATION D'INCIDENTS & IMMOBILISATIONS CORRIDOR
  @Post('missions/:id/incidents')
  reportIncident(
    @Param('id') id: string,
    @Body()
    body: {
      type: 'PANNE_MECANIQUE' | 'BLOCAGE_DOUANE' | 'ATTENTE_DEPOTAGE' | 'CONTROLE_ESSIEU';
      severity?: 'MINEUR' | 'MAJEUR' | 'CRITIQUE';
      location?: string;
      description: string;
      immobilizationHours?: number;
      reportedBy?: string;
    },
  ) {
    const mission = this.store.missions.find((m) => m.id === id);
    if (!mission) throw new NotFoundException('Mission introuvable');

    const hours = Number(body.immobilizationHours || 0);
    // Si attente dépotage client > 24h, indemnité d'immobilisation automatique (75 000 FCFA / tranche)
    const addedDemurrageXof =
      body.type === 'ATTENTE_DEPOTAGE' && hours > 24
        ? Math.round(((hours - 24) / 24) * 75000)
        : 0;

    const inc = {
      id: `inc-${Date.now()}`,
      type: body.type,
      severity: body.severity || (hours >= 24 ? 'CRITIQUE' : 'MAJEUR'),
      location: body.location || mission.corridorCode,
      description: body.description || 'Incident signalé sur corridor',
      immobilizationHours: hours || undefined,
      addedDemurrageXof: addedDemurrageXof || undefined,
      reportedBy: body.reportedBy || 'Chauffeur / Terrain',
      resolved: false,
      createdAt: new Date().toISOString(),
    };

    mission.incidents = mission.incidents || [];
    mission.incidents.unshift(inc);

    if (addedDemurrageXof > 0) {
      mission.pricing.demurrageDetentionXof += addedDemurrageXof;
      mission.pricing.grossTotalXof += addedDemurrageXof;
      mission.pricing.netPayableXof += addedDemurrageXof;
      const paidAdv =
        mission.sapErp.advanceStatus === 'DISBURSED' ? mission.pricing.advanceAmountXof : 0;
      mission.pricing.balanceRemainingXof = Math.max(0, mission.pricing.netPayableXof - paidAdv);
    }

    this.store.sapEvents.unshift({
      id: `evt-inc-${Date.now()}`,
      timestamp: new Date().toISOString(),
      eventType: 'CORRIDOR_INCIDENT_ALERT',
      missionRef: mission.reference,
      sapDocNumber: `ALT-${inc.id.slice(-5)}`,
      targetSystem: 'SAP Event Mesh',
      amountXof: addedDemurrageXof > 0 ? addedDemurrageXof : undefined,
      summary: `Alerte Corridor (${inc.type.replace(/_/g, ' ')}) à ${inc.location} : ${inc.description}`,
    });

    return mission;
  }

  @Patch('missions/:id/incidents/:incId/resolve')
  resolveIncident(@Param('id') id: string, @Param('incId') incId: string) {
    const mission = this.store.missions.find((m) => m.id === id);
    if (!mission) throw new NotFoundException('Mission introuvable');
    const inc = (mission.incidents || []).find((i) => i.id === incId);
    if (!inc) throw new NotFoundException('Incident introuvable');
    inc.resolved = true;
    return mission;
  }

  // 4. PASSERELLE EDA EN DIRECT DEPUIS SAFIR COMMERCE (SafirCommerce.Order.TransportRequired)
  @Post('integrations/safir-commerce/webhook')
  ingestSafirCommerceOrder(
    @Body()
    body?: {
      salesOrderRef?: string;
      customerName?: string;
      plantName?: string;
      vector?: LogisticsVector;
      corridorCode?: string;
      quantity?: number;
    },
  ) {
    const vector = body?.vector || 'FRET_SEC';
    const corridorCode = body?.corridorCode || 'ABJ-BKO';
    const soRef = body?.salesOrderRef || `SO-S4-${Math.floor(100000 + Math.random() * 899999)}`;
    const customer = body?.customerName || 'SOCIM Mali (Commande Safir Commerce)';
    const qty = Number(body?.quantity || 34);

    return this.createMission({
      vector,
      shipperName: customer,
      corridorCode,
      ecmrNumber: `eCMR-${soRef}`,
      declaredWeightTons: qty,
      cargoDescription: `Commande Industrielle Safir Commerce (${soRef} · ${qty} T)`,
    });
  }
}
