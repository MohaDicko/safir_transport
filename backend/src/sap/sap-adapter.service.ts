import { Injectable, NotFoundException } from '@nestjs/common';

export type SapErpType = 'S4HANA' | 'SAP_B1';

export interface SapAdapterLog {
  id: string;
  flowName: string;
  missionRef: string;
  sapErpType: SapErpType;
  exchangeMode: 'SYNCHRONOUS' | 'ASYNCHRONOUS_EDA';
  executionMode: 'ODATA_V4' | 'SERVICE_LAYER_V2';
  status: 'SUCCESS' | 'WARNING';
  replayCount: number;
  latencyMs: number;
  createdAt: string;
  lastReplayedAt?: string;
  endpoint: string;
  request: Record<string, any>;
  response: Record<string, any>;
}

export interface EventMeshMessage {
  id: string;
  eventType: string;
  status: 'PUBLISHED' | 'CONSUMED';
  publishedAt: string;
  payload: Record<string, any>;
}

export interface ErpAdapter {
  readonly erpType: SapErpType;
  execute(flowName: string, request: Record<string, any>): {
    endpoint: string;
    executionMode: 'ODATA_V4' | 'SERVICE_LAYER_V2';
    latencyMs: number;
    response: Record<string, any>;
  };
}

export class SapS4HanaODataV4Adapter implements ErpAdapter {
  readonly erpType: SapErpType = 'S4HANA';

  execute(flowName: string, request: Record<string, any>) {
    const latencyMs = 16 + Math.floor(Math.random() * 22);
    const endpoints: Record<string, string> = {
      CreatePurchaseOrder_Out:
        'https://s4hana.safir.cloud/sap/opu/odata4/sap/api_purchaseorder_2/srvd_a2x/sap/purchaseorder/0001/PurchaseOrder',
      PostDownPayment_F47_Out:
        'https://s4hana.safir.cloud/sap/opu/odata4/sap/api_journalentry_cntrl/srvd_a2x/sap/journalentry/0001/DownPaymentRequest',
      PostDebitNote_Penalty_Out:
        'https://s4hana.safir.cloud/sap/opu/odata4/sap/api_debitmemorequest/srvd_a2x/sap/debitmemorequest/0001/DebitMemoRequest',
      PostServiceEntryAndNetInvoice_In:
        'https://s4hana.safir.cloud/sap/opu/odata4/sap/api_supplierinvoice_2/srvd_a2x/sap/supplierinvoice/0001/SupplierInvoice',
    };

    return {
      endpoint:
        endpoints[flowName] ||
        `https://s4hana.safir.cloud/sap/opu/odata4/sap/safir_transport/0001/${flowName}`,
      executionMode: 'ODATA_V4' as const,
      latencyMs,
      response: {
        '@odata.context': '$metadata#SafirTransportDocument/$entity',
        SapCompanyCode: request.CompanyCode || 'ML10',
        PurchasingOrganization: 'PO-BKO-1000',
        DocumentNumber:
          request.DocumentNumber || `45000${Math.floor(10000 + Math.random() * 89999)}`,
        TransactionCurrency: 'XOF',
        NetAmountXof: request.AmountXof ?? 0,
        PostingStatus: 'POSTED_S4HANA_ACDOCA',
        Timestamp: new Date().toISOString(),
      },
    };
  }
}

export class SapBusinessOneServiceLayerAdapter implements ErpAdapter {
  readonly erpType: SapErpType = 'SAP_B1';

  execute(flowName: string, request: Record<string, any>) {
    const latencyMs = 24 + Math.floor(Math.random() * 26);
    const endpoints: Record<string, string> = {
      CreatePurchaseOrder_Out: 'https://sapb1.safir.cloud:50000/b1s/v2/PurchaseOrders',
      PostDownPayment_F47_Out: 'https://sapb1.safir.cloud:50000/b1s/v2/VendorPayments',
      PostDebitNote_Penalty_Out: 'https://sapb1.safir.cloud:50000/b1s/v2/PurchaseCreditNotes',
      PostServiceEntryAndNetInvoice_In: 'https://sapb1.safir.cloud:50000/b1s/v2/PurchaseInvoices',
    };

    return {
      endpoint:
        endpoints[flowName] || `https://sapb1.safir.cloud:50000/b1s/v2/${flowName}`,
      executionMode: 'SERVICE_LAYER_V2' as const,
      latencyMs,
      response: {
        DocEntry: Math.floor(80000 + Math.random() * 19000),
        DocNum: request.DocumentNumber || `B1-${Math.floor(50000 + Math.random() * 49999)}`,
        DocCurrency: 'XOF',
        DocTotalFc: request.AmountXof ?? 0,
        DocStatus: 'bost_Close',
        U_SafirMissionRef: request.MissionRef,
      },
    };
  }
}

@Injectable()
export class SapAdapterService {
  private readonly s4Adapter = new SapS4HanaODataV4Adapter();
  private readonly b1Adapter = new SapBusinessOneServiceLayerAdapter();

  public logs: SapAdapterLog[] = [];
  public eventMeshMessages: EventMeshMessage[] = [];

  constructor() {
    this.seedInitialAdapterTraces();
  }

  private getAdapter(erpType: SapErpType): ErpAdapter {
    return erpType === 'SAP_B1' ? this.b1Adapter : this.s4Adapter;
  }

  public recordSapCall(params: {
    flowName: string;
    missionRef: string;
    sapErpType: SapErpType;
    request: Record<string, any>;
    customResponse?: Record<string, any>;
  }): SapAdapterLog {
    const adapter = this.getAdapter(params.sapErpType);
    const exec = adapter.execute(params.flowName, {
      ...params.request,
      MissionRef: params.missionRef,
    });

    const entry: SapAdapterLog = {
      id: `sap-log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      flowName: params.flowName,
      missionRef: params.missionRef,
      sapErpType: params.sapErpType,
      exchangeMode: 'SYNCHRONOUS',
      executionMode: exec.executionMode,
      status: 'SUCCESS',
      replayCount: 0,
      latencyMs: exec.latencyMs,
      createdAt: new Date().toISOString(),
      endpoint: exec.endpoint,
      request: params.request,
      response: params.customResponse
        ? { ...exec.response, ...params.customResponse }
        : exec.response,
    };

    this.logs.unshift(entry);
    return entry;
  }

  public replayLog(logId: string) {
    const existing = this.logs.find((l) => l.id === logId);
    if (!existing) {
      throw new NotFoundException(`Journal SAP ${logId} introuvable`);
    }
    const adapter = this.getAdapter(existing.sapErpType);
    const exec = adapter.execute(existing.flowName, {
      ...existing.request,
      IdempotentReplay: true,
    });

    existing.replayCount += 1;
    existing.latencyMs = exec.latencyMs;
    existing.lastReplayedAt = new Date().toISOString();
    existing.response = {
      ...existing.response,
      LastIdempotentReplayAt: existing.lastReplayedAt,
      ReplaySequence: existing.replayCount,
    };

    return {
      logId: existing.id,
      flowName: existing.flowName,
      replayCount: existing.replayCount,
      replayedResult: {
        erpType: existing.sapErpType,
        executionMode: existing.executionMode,
        latencyMs: existing.latencyMs,
        status: existing.status,
      },
    };
  }

  public publishEventMesh(
    eventType: string,
    payload: Record<string, any>,
    status: 'PUBLISHED' | 'CONSUMED' = 'PUBLISHED',
  ): EventMeshMessage {
    const msg: EventMeshMessage = {
      id: `em-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      eventType,
      status,
      publishedAt: new Date().toISOString(),
      payload,
    };
    this.eventMeshMessages.unshift(msg);
    return msg;
  }

  private seedInitialAdapterTraces() {
    this.logs = [
      {
        id: 'sap-log-seed-1',
        flowName: 'CreatePurchaseOrder_Out',
        missionRef: 'SAF-CNT-2026-0219',
        sapErpType: 'S4HANA',
        exchangeMode: 'SYNCHRONOUS',
        executionMode: 'ODATA_V4',
        status: 'SUCCESS',
        replayCount: 0,
        latencyMs: 19,
        createdAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
        endpoint:
          'https://s4hana.safir.cloud/sap/opu/odata4/sap/api_purchaseorder_2/srvd_a2x/sap/purchaseorder/0001/PurchaseOrder',
        request: {
          CompanyCode: 'ML10',
          PurchaseOrderType: 'ZFRT',
          Supplier: 'BP-CARRIER-MCC-01',
          Corridor: 'ABJ-BKO',
          ContainerISO6346: 'MSCU1234566',
          GrossAmountXof: 3163000,
          Currency: 'XOF',
        },
        response: {
          PurchaseOrder: 'PO-4500089144',
          CompanyCode: 'ML10',
          ReleaseStatus: 'APPROVED',
          PaymentBlockReason: 'EIR_REQUIRED_AT_CLOSURE',
          TransactionCurrency: 'XOF',
        },
      },
      {
        id: 'sap-log-seed-2',
        flowName: 'PostDownPayment_F47_Out',
        missionRef: 'SAF-CNT-2026-0219',
        sapErpType: 'S4HANA',
        exchangeMode: 'SYNCHRONOUS',
        executionMode: 'ODATA_V4',
        status: 'SUCCESS',
        replayCount: 0,
        latencyMs: 24,
        createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
        endpoint:
          'https://s4hana.safir.cloud/sap/opu/odata4/sap/api_journalentry_cntrl/srvd_a2x/sap/journalentry/0001/DownPaymentRequest',
        request: {
          ReferencePurchaseOrder: 'PO-4500089144',
          SpecialGLIndicator: 'A',
          AdvanceRatioPct: 40,
          DownPaymentXof: 1265200,
          DisbursementChannel: 'ORANGE_MONEY_PRO',
        },
        response: {
          AccountingDocument: 'F47-ADV-89144',
          FiscalYear: '2026',
          ClearingStatus: 'DISBURSED_TO_CARRIER',
          RemainingBalanceLockedOnEirXof: 1897800,
        },
      },
      {
        id: 'sap-log-seed-3',
        flowName: 'CreatePurchaseOrder_Out',
        missionRef: 'SAF-HYD-2026-0104',
        sapErpType: 'SAP_B1',
        exchangeMode: 'SYNCHRONOUS',
        executionMode: 'SERVICE_LAYER_V2',
        status: 'SUCCESS',
        replayCount: 0,
        latencyMs: 31,
        createdAt: new Date(Date.now() - 1000 * 60 * 50).toISOString(),
        endpoint: 'https://sapb1.safir.cloud:50000/b1s/v2/PurchaseOrders',
        request: {
          CardCode: 'V-SOGETRA-ML',
          U_SafirMissionRef: 'SAF-HYD-2026-0104',
          U_Corridor: 'DKR-BKO',
          U_Volume15CLiters: 47329.8,
          DocCurrency: 'XOF',
          DocTotal: 3915730,
        },
        response: {
          DocEntry: 88412,
          DocNum: 'PO-4500089120',
          DocStatus: 'bost_Open',
          U_ToleranceFreintePct: 0.3,
        },
      },
    ];

    this.eventMeshMessages = [
      {
        id: 'em-seed-1',
        eventType: 'SafirCommerce.Order.TransportRequired',
        status: 'CONSUMED',
        publishedAt: new Date(Date.now() - 1000 * 60 * 55).toISOString(),
        payload: {
          sourceSystem: 'Safir Commerce (B2B Industrial Ordering)',
          salesOrderS4: '400657695',
          shipper: 'Diamond Cement Mali (DCM) — Bamako',
          corridorCode: 'CKY-BKO',
          vector: 'FRET_SEC',
          tonnage: 32,
          generatedMissionRef: 'SAF-SEC-2026-0307',
        },
      },
      {
        id: 'em-seed-2',
        eventType: 'SafirTransport.Geofence.BorderCrossed',
        status: 'PUBLISHED',
        publishedAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
        payload: {
          missionRef: 'SAF-HYD-2026-0104',
          plateNumber: 'CE 4821 MD',
          checkpoint: 'Poste Frontière Kidira / Diboli (TRIE CEDEAO)',
          coords: { lat: 14.4567, lng: -12.2145 },
          tankSealsVerified: ['SCL-9901A', 'SCL-9902B', 'SCL-9903C', 'SCL-9904D'],
        },
      },
    ];
  }
}
