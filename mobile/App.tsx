import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

const API_BASE = 'http://localhost:4000/api';

type DriverTab = 'mission' | 'preuves' | 'hse' | 'bourse';

function formatFcfa(amount?: number) {
  if (amount === undefined || amount === null) return '0 FCFA';
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}

function getPlateCountry(plate: string) {
  if (plate.endsWith('MD')) return 'ML';
  if (plate.startsWith('DK')) return 'SN';
  if (plate.startsWith('TG')) return 'TG';
  return 'CI';
}

function getInitials(name?: string) {
  if (!name) return 'CH';
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function App() {
  const [activeTab, setActiveTab] = useState<DriverTab>('mission');
  const [missions, setMissions] = useState<any[]>([]);
  const [fleet, setFleet] = useState<any[]>([]);
  const [corridors, setCorridors] = useState<any[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('veh-hydro-01');
  const [driverOnline, setDriverOnline] = useState(true);

  const [gpsStatus, setGpsStatus] = useState('Geofencing PostGIS actif');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 14.4567,
    lng: -12.2145,
  });
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Hydrocarbon discharge field inputs
  const [unloadedObs, setUnloadedObs] = useState('47050');
  const [unloadingTemp, setUnloadingTemp] = useState('29');
  const [sealsIntact, setSealsIntact] = useState(true);
  const [checkedSeals, setCheckedSeals] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: true,
    4: true,
  });

  // Container EIR field inputs
  const [eirNumber, setEirNumber] = useState('EIR-PARC-BKO-9042');
  const [eirDamage, setEirDamage] = useState(false);
  const [eirPenalty, setEirPenalty] = useState('185000');

  // Dry freight POD inputs
  const [netWeight, setNetWeight] = useState('32');
  const [receiverName, setReceiverName] = useState('Chef Magasin Sotuba Bamako');

  const notify = (type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 5000);
  };

  const loadData = useCallback(async () => {
    try {
      const [mRes, fRes, cRes] = await Promise.all([
        fetch(`${API_BASE}/missions`),
        fetch(`${API_BASE}/fleet`),
        fetch(`${API_BASE}/corridors`),
      ]);
      const [mData, fData, cData] = await Promise.all([mRes.json(), fRes.json(), cRes.json()]);
      if (Array.isArray(mData)) setMissions(mData);
      if (Array.isArray(fData)) setFleet(fData);
      if (Array.isArray(cData)) setCorridors(cData);
    } catch {
      setGpsStatus('Mode hors-ligne · File d’attente locale');
    }
  }, []);

  useEffect(() => {
    loadData();
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({});
          setCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude });
          setGpsStatus('GPS Satellite actif · Geofence Douane');
        }
      } catch {
        // Fallback corridor coords
      }
    })();
  }, [loadData]);

  const currentVehicle = useMemo(
    () => fleet.find((v) => v.id === selectedVehicleId) || fleet[0] || null,
    [fleet, selectedVehicleId],
  );

  const currentMission = useMemo(
    () => missions.find((m) => m.vehicleId === currentVehicle?.id && m.status !== 'CLOSED_SAP') || null,
    [missions, currentVehicle],
  );

  const currentCorridor = useMemo(
    () => corridors.find((c) => c.code === currentMission?.corridorCode) || null,
    [corridors, currentMission],
  );

  const publishedMissions = useMemo(
    () => missions.filter((m) => m.status === 'PUBLISHED'),
    [missions],
  );

  const hydroPreview = useMemo(() => {
    const loaded15 = currentMission?.hydrocarbon?.totalLoadedLiters15C ?? 0;
    const obs = Number(unloadedObs) || 0;
    const temp = Number(unloadingTemp) || 15;
    const v15 = Math.round(obs * (1 - 0.00085 * (temp - 15)) * 100) / 100;
    const lossL = Math.max(0, Math.round((loaded15 - v15) * 100) / 100);
    const lossPct = loaded15 > 0 ? Math.round((lossL / loaded15) * 10000) / 100 : 0;
    return { loaded15, v15, lossL, lossPct, exceeds: lossPct > 0.3 };
  }, [currentMission, unloadedObs, unloadingTemp]);

  const sendGpsPing = async (customLabel?: string, customLat?: number, customLng?: number) => {
    if (!currentVehicle) return;
    try {
      const res = await fetch(`${API_BASE}/tracking/gps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicleId: currentVehicle.id,
          lat: customLat ?? coords.lat,
          lng: customLng ?? coords.lng,
          label: customLabel || `GPS Mobile (${new Date().toLocaleTimeString('fr-FR')})`,
        }),
      });
      if (!res.ok) throw new Error();
      notify('ok', `Position transmise à PostGIS (${customLabel || 'GPS Live'}).`);
      await loadData();
    } catch {
      notify('err', 'Position enregistrée hors-ligne.');
    }
  };

  const reportFieldIncident = async (type: string, label: string) => {
    if (!currentMission) return;
    try {
      const res = await fetch(`${API_BASE}/missions/${currentMission.id}/incidents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          location: currentVehicle?.currentCoords?.label || currentMission.corridorCode,
          immobilizationHours: type === 'ATTENTE_DEPOTAGE' ? 30 : 6,
          description: `${label} signalé par le chauffeur depuis l’application mobile.`,
          reportedBy: `${currentVehicle?.driverName} (${currentVehicle?.plateNumber})`,
        }),
      });
      if (!res.ok) throw new Error();
      notify('err', `Alerte "${label}" transmise immédiatement à la Tour de Contrôle DSI.`);
      await loadData();
    } catch {
      notify('err', 'Alerte sauvegardée hors-ligne.');
    }
  };

  const completeStep = async (stepId: string, extraBody?: any) => {
    if (!currentMission) return;
    try {
      const res = await fetch(`${API_BASE}/missions/${currentMission.id}/milestones/${stepId}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ evidenceRef: 'APP-CHAUFFEUR-RN', ...(extraBody || {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erreur validation jalon');
      notify('ok', 'Jalon validé et synchronisé avec la Tour de Contrôle.');
      await loadData();
    } catch (e: any) {
      notify('err', e.message);
    }
  };

  const submitHydroDischarge = async () => {
    if (!currentMission) return;
    try {
      const res = await fetch(`${API_BASE}/missions/${currentMission.id}/hydrocarbons/discharge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          unloadedLitersObs: Number(unloadedObs),
          unloadingTempC: Number(unloadingTemp),
          sealsIntact,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erreur PV dépotage');
      if (data.metrology?.exceedsTolerance) {
        notify(
          'err',
          `PV 15 °C transmis : freinte ${data.metrology.freintePercent}% (> 0,3%) — Note de débit SAP de ${formatFcfa(data.metrology.penaltyDebitNoteXof)} émise.`,
        );
      } else {
        notify('ok', `PV 15 °C validé : freinte ${data.metrology?.freintePercent}% conforme.`);
      }
      await loadData();
    } catch (e: any) {
      notify('err', e.message);
    }
  };

  const submitContainerEir = async () => {
    if (!currentMission) return;
    try {
      const res = await fetch(`${API_BASE}/missions/${currentMission.id}/containers/eir`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eirReceiptNumber: eirNumber,
          hasDamage: eirDamage,
          damagePenaltyXof: eirDamage ? Number(eirPenalty) : 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Erreur EIR');
      notify('ok', `Reçu ${eirNumber} transmis — Blocage SAP levé !`);
      await loadData();
    } catch (e: any) {
      notify('err', e.message);
    }
  };

  const acceptPublishedMission = async (missionId: string) => {
    if (!currentVehicle) return;
    try {
      const res = await fetch(`${API_BASE}/missions/${missionId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vehicleId: currentVehicle.id, source: 'MOBILE_APP' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Affectation refusée');
      notify('ok', 'Mission acceptée — Purchase Order SAP S/4HANA généré.');
      await loadData();
      setActiveTab('mission');
    } catch (e: any) {
      notify('err', e.message);
    }
  };

  const isIndependentDriver = currentVehicle?.driverRole === 'PROPRIETAIRE_CHAUFFEUR';

  useEffect(() => {
    if (!isIndependentDriver && activeTab === 'bourse') {
      setActiveTab('mission');
    }
  }, [isIndependentDriver, activeTab]);

  const completedSteps = currentMission
    ? currentMission.milestones.filter((ms: any) => ms.completed).length
    : 0;
  const totalSteps = currentMission?.milestones?.length || 4;

  const needsProofAction =
    Boolean(currentMission) &&
    ((currentMission.vector === 'CONTENEURS' && !currentMission.container?.eirUploaded) ||
      (currentMission.vector === 'HYDROCARBURES' &&
        currentMission.hydrocarbon?.totalUnloadedLiters15C === undefined));

  return (
    <SafeAreaView style={styles.outerBg}>
      <View style={styles.phoneFrame}>
        {/* NATIVE ANDROID STATUS BAR SIMULATION (WEB PREVIEW) */}
        {Platform.OS === 'web' && (
          <View style={styles.fakeStatusBar}>
            <Text style={styles.fakeStatusTime}>14:58</Text>
            <View style={styles.fakeStatusIcons}>
              <Ionicons name="cellular" size={12} color="#E2E8F0" />
              <Ionicons name="wifi" size={12} color="#E2E8F0" />
              <Ionicons name="battery-full" size={14} color="#34D399" />
            </View>
          </View>
        )}

        {/* EXECUTIVE DRIVER HEADER */}
        <View style={styles.header}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 10,
              paddingBottom: 8,
              borderBottomWidth: 1,
              borderBottomColor: 'rgba(255,255,255,0.1)',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ color: '#0084EA', fontWeight: '900', fontSize: 15, letterSpacing: 0.5 }}>
                S▲FIR
              </Text>
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>
                Transport
              </Text>
              <Text style={{ color: '#F37021', fontWeight: '800', fontSize: 9, letterSpacing: 1.5 }}>
                CONSULTING
              </Text>
            </View>
            <Text style={{ color: '#94A3B8', fontSize: 10, fontWeight: '700' }}>
              SAP BTP · PostGIS
            </Text>
          </View>

          <View style={styles.headerTopRow}>
            <View style={styles.driverProfile}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{getInitials(currentVehicle?.driverName)}</Text>
                <View style={[styles.onlineDot, !driverOnline && styles.offlineDot]} />
              </View>
              <View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={styles.driverName}>
                    {currentVehicle?.driverName || 'Chauffeur Safir'}
                  </Text>
                  {currentVehicle?.rating && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: 'rgba(217,155,38,0.22)', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 99 }}>
                      <Ionicons name="star" size={10} color="#D99B26" />
                      <Text style={{ color: '#F9ECCB', fontSize: 10, fontWeight: '800' }}>
                        {currentVehicle.rating.toFixed(1)}
                      </Text>
                    </View>
                  )}
                </View>
                <View style={styles.carrierSubRow}>
                  <Ionicons name="location-sharp" size={11} color="#D99B26" />
                  <Text style={styles.carrierSubText} numberOfLines={1}>
                    {currentVehicle?.currentCoords?.label || gpsStatus}
                  </Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => setDriverOnline(!driverOnline)}
              style={[styles.serviceToggle, driverOnline ? styles.serviceOn : styles.serviceOff]}
            >
              <View style={[styles.serviceDot, driverOnline ? styles.dotOn : styles.dotOff]} />
              <Text style={styles.serviceText}>{driverOnline ? 'EN SERVICE' : 'PAUSE'}</Text>
            </TouchableOpacity>
          </View>

          {/* Realistic West African License Plate Switcher */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.truckScroll}>
            {fleet.map((v) => {
              const active = v.id === currentVehicle?.id;
              const blocked = !v.hseCompliance?.compliant;
              return (
                <TouchableOpacity
                  key={v.id}
                  onPress={() => setSelectedVehicleId(v.id)}
                  style={[styles.plateChip, active && styles.plateChipActive]}
                >
                  <View style={[styles.plateBand, active && styles.plateBandActive]}>
                    <Text style={styles.plateBandText}>{getPlateCountry(v.plateNumber)}</Text>
                  </View>
                  <Text style={[styles.plateText, active && styles.plateTextActive]}>
                    {v.plateNumber}
                  </Text>
                  {blocked && (
                    <MaterialCommunityIcons
                      name="shield-alert"
                      size={13}
                      color="#EF4444"
                      style={{ marginLeft: 4 }}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* FLOATING NOTIFICATION TOAST */}
        {banner && (
          <View style={[styles.toast, banner.type === 'err' ? styles.toastErr : styles.toastOk]}>
            <Ionicons
              name={banner.type === 'err' ? 'alert-circle' : 'checkmark-circle'}
              size={18}
              color={banner.type === 'err' ? '#DC2626' : '#0E7C5B'}
            />
            <Text style={[styles.toastText, banner.type === 'err' ? styles.toastTextErr : styles.toastTextOk]}>
              {banner.text}
            </Text>
          </View>
        )}

        {/* MAIN CONTENT */}
        <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          {/* ==================== TAB 1: MISSION ==================== */}
          {activeTab === 'mission' && (
            <>
              {currentMission ? (
                <>
                  {/* HERO ROUTE & EARNINGS CARD */}
                  <View style={styles.heroCard}>
                    <View style={styles.heroHeaderRow}>
                      <View style={styles.vectorBadge}>
                        <MaterialCommunityIcons
                          name={
                            currentMission.vector === 'HYDROCARBURES'
                              ? 'tanker-truck'
                              : currentMission.vector === 'CONTENEURS'
                              ? 'truck-cargo-container'
                              : 'package-variant-closed'
                          }
                          size={14}
                          color="#133C6B"
                        />
                        <Text style={styles.vectorBadgeText}>
                          {currentMission.vector.replace('_', ' ')}
                        </Text>
                      </View>
                      <Text style={styles.refMono}>{currentMission.reference}</Text>
                    </View>

                    <Text style={styles.clientTitle}>{currentMission.shipperName}</Text>

                    {/* Visual Vertical Corridor Route Timeline */}
                    {currentCorridor && (
                      <View style={styles.routeTimeline}>
                        <View style={styles.routeNode}>
                          <View style={styles.routeCol}>
                            <View style={styles.dotOrigin} />
                            <View style={styles.routeLine} />
                          </View>
                          <View style={styles.routeInfo}>
                            <Text style={styles.routeCity}>{currentCorridor.originPort}</Text>
                            <Text style={styles.routeMeta}>
                              Enlèvement · {currentMission.initialDocumentRef}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.routeNode}>
                          <View style={styles.routeCol}>
                            <View style={styles.dotBorder} />
                            <View style={styles.routeLine} />
                          </View>
                          <View style={styles.routeInfo}>
                            <Text style={styles.routeBorder}>
                              Douane : {currentCorridor.borderPost}
                            </Text>
                            <Text style={styles.routeMeta}>
                              Geofence PostGIS · Contrôle scellés & TRIE
                            </Text>
                          </View>
                        </View>

                        <View style={styles.routeNode}>
                          <View style={styles.routeCol}>
                            <View style={styles.dotDest} />
                          </View>
                          <View style={styles.routeInfo}>
                            <Text style={styles.routeCity}>{currentCorridor.destinationHub}</Text>
                            <Text style={styles.routeMeta}>
                              {currentCorridor.distanceKm} km · Délai estimé {currentCorridor.estimatedDays} j
                            </Text>
                          </View>
                        </View>
                      </View>
                    )}

                    {/* Bottom Metrics Strip */}
                    <View style={styles.heroMetricsRow}>
                      <View style={styles.heroMetric}>
                        <Text style={styles.heroMetricLabel}>
                          {isIndependentDriver ? 'NET À PAYER SAP' : 'TARIF COMMERCIAL SAP'}
                        </Text>
                        <Text style={styles.heroMetricVal}>
                          {isIndependentDriver
                            ? formatFcfa(currentMission.pricing?.netPayableXof)
                            : 'Confidentiel Armateur'}
                        </Text>
                      </View>
                      <View style={styles.heroMetricDivider} />
                      <View style={styles.heroMetric}>
                        <Text style={styles.heroMetricLabel}>AVANCEMENT</Text>
                        <Text style={styles.heroMetricVal}>
                          {completedSteps} / {totalSteps} jalons
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* QUICK GPS TELEMETRY ACTION BAR */}
                  <View style={styles.card}>
                    <View style={styles.cardTitleRow}>
                      <MaterialCommunityIcons name="crosshairs-gps" size={17} color="#133C6B" />
                      <Text style={styles.cardTitle}>Télémétrie GPS & Geofencing</Text>
                    </View>

                    <TouchableOpacity style={styles.primaryCta} onPress={() => sendGpsPing()}>
                      <Ionicons name="navigate" size={16} color="#FFFFFF" />
                      <Text style={styles.primaryCtaText}>Envoyer Position GPS Live</Text>
                    </TouchableOpacity>

                    {currentCorridor && (
                      <View style={styles.quickGeoRow}>
                        <TouchableOpacity
                          style={styles.quickGeoBtn}
                          onPress={() =>
                            sendGpsPing(
                              `Douane ${currentCorridor.borderPost}`,
                              currentCorridor.borderCoords.lat,
                              currentCorridor.borderCoords.lng,
                            )
                          }
                        >
                          <MaterialCommunityIcons name="boom-gate-outline" size={15} color="#9E6B14" />
                          <Text style={styles.quickGeoText}>Frontière</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.quickGeoBtn}
                          onPress={() =>
                            sendGpsPing(
                              'Hub Bamako (Sotuba)',
                              currentCorridor.destinationCoords.lat,
                              currentCorridor.destinationCoords.lng,
                            )
                          }
                        >
                          <MaterialCommunityIcons name="flag-checkered" size={15} color="#0E7C5B" />
                          <Text style={styles.quickGeoText}>Arrivée Bamako</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>

                  {/* QUICK INCIDENT SOS BAR FOR DRIVER */}
                  <View style={styles.card}>
                    <View style={styles.cardTitleRow}>
                      <Ionicons name="warning" size={17} color="#DC2626" />
                      <Text style={styles.cardTitle}>Signaler un Incident Corridor (1 clic)</Text>
                    </View>
                    <View style={styles.quickGeoRow}>
                      <TouchableOpacity
                        style={styles.quickGeoBtn}
                        onPress={() => reportFieldIncident('PANNE_MECANIQUE', 'Panne mécanique')}
                      >
                        <MaterialCommunityIcons name="car-wrench" size={15} color="#DC2626" />
                        <Text style={styles.quickGeoText}>Panne</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.quickGeoBtn}
                        onPress={() => reportFieldIncident('BLOCAGE_DOUANE', 'Blocage douane')}
                      >
                        <MaterialCommunityIcons name="boom-gate-alert" size={15} color="#D97706" />
                        <Text style={styles.quickGeoText}>Douane</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.quickGeoBtn}
                        onPress={() => reportFieldIncident('ATTENTE_DEPOTAGE', 'Attente client > 24h')}
                      >
                        <Ionicons name="timer-outline" size={15} color="#1260EC" />
                        <Text style={styles.quickGeoText}>Attente &gt;24h</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* MILESTONES CHECKLIST CARD */}
                  <View style={styles.card}>
                    <View style={styles.cardTitleRow}>
                      <MaterialCommunityIcons name="clipboard-check-outline" size={17} color="#133C6B" />
                      <Text style={styles.cardTitle}>Jalons d’exécution terrain</Text>
                    </View>

                    {currentMission.milestones.map((ms: any, idx: number) => (
                      <View key={ms.id} style={styles.stepRow}>
                        <View style={[styles.stepBadge, ms.completed && styles.stepBadgeDone]}>
                          {ms.completed ? (
                            <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                          ) : (
                            <Text style={styles.stepIndex}>{idx + 1}</Text>
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.stepText, ms.completed && styles.stepTextDone]}>
                            {ms.label}
                          </Text>
                          {ms.evidenceRef && (
                            <Text style={styles.stepSub}>Preuve : {ms.evidenceRef}</Text>
                          )}
                        </View>
                        {!ms.completed &&
                          (ms.code === 'PV_DEPOTAGE_15C' || ms.code === 'RECU_EIR_PARC' ? (
                            <TouchableOpacity
                              style={styles.stepGoldBtn}
                              onPress={() => setActiveTab('preuves')}
                            >
                              <Text style={styles.stepGoldText}>Saisir</Text>
                              <Ionicons name="chevron-forward" size={12} color="#9E6B14" />
                            </TouchableOpacity>
                          ) : (
                            <TouchableOpacity
                              style={styles.stepBlueBtn}
                              onPress={() => completeStep(ms.id)}
                            >
                              <Text style={styles.stepBlueText}>Valider</Text>
                            </TouchableOpacity>
                          ))}
                      </View>
                    ))}
                  </View>
                </>
              ) : (
                <View style={styles.emptyCard}>
                  <MaterialCommunityIcons name="truck-fast-outline" size={40} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>En attente d’ordre de mission</Text>
                  <Text style={styles.emptySub}>
                    {isIndependentDriver
                      ? `Aucune mission active pour ${currentVehicle?.plateNumber}. Consultez la Bourse de Fret pour prendre un chargement.`
                      : `Profil Chauffeur Salarié (${currentVehicle?.carrierName}). Votre Chef de Parc vous affectera votre prochaine feuille de route depuis le Portail Armateur.`}
                  </Text>
                  {isIndependentDriver && (
                    <TouchableOpacity
                      style={[styles.primaryCta, { marginTop: 14, paddingHorizontal: 20 }]}
                      onPress={() => setActiveTab('bourse')}
                    >
                      <Text style={styles.primaryCtaText}>Voir la Bourse de Fret</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </>
          )}

          {/* ==================== TAB 2: PREUVES MÉTIER ==================== */}
          {activeTab === 'preuves' && (
            <>
              {!currentMission ? (
                <View style={styles.emptyCard}>
                  <MaterialCommunityIcons name="file-document-outline" size={38} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>Aucune preuve à saisir</Text>
                  <Text style={styles.emptySub}>
                    Sélectionnez un camion en mission dans le bandeau supérieur.
                  </Text>
                </View>
              ) : currentMission.vector === 'HYDROCARBURES' && currentMission.hydrocarbon ? (
                <>
                  {/* VISUAL 4-COMPARTMENT TANKER SCHEMATIC */}
                  <View style={styles.card}>
                    <View style={styles.cardTitleRow}>
                      <MaterialCommunityIcons name="gas-station" size={17} color="#C88A1E" />
                      <Text style={styles.cardTitle}>Schéma Citerne & Scellés Cuves</Text>
                    </View>

                    <View style={styles.tankGrid}>
                      {currentMission.hydrocarbon.compartments.map((c: any) => {
                        const intact = checkedSeals[c.compartmentNumber] ?? true;
                        return (
                          <TouchableOpacity
                            key={c.compartmentNumber}
                            onPress={() =>
                              setCheckedSeals((prev) => ({
                                ...prev,
                                [c.compartmentNumber]: !intact,
                              }))
                            }
                            style={[styles.tankCell, !intact && styles.tankCellWarn]}
                          >
                            <Text style={styles.tankNum}>CUVE {c.compartmentNumber}</Text>
                            <Text style={styles.tankProd}>{c.product}</Text>
                            <View style={styles.tankBarBg}>
                              <View style={styles.tankBarFill} />
                            </View>
                            <Text style={styles.tankVol}>
                              {(c.loadedLiters15C / 1000).toFixed(1)}k L
                            </Text>
                            <View style={styles.sealPill}>
                              <Ionicons
                                name={intact ? 'lock-closed' : 'lock-open'}
                                size={10}
                                color={intact ? '#0E7C5B' : '#DC2626'}
                              />
                              <Text
                                style={[
                                  styles.sealPillText,
                                  { color: intact ? '#0E7C5B' : '#DC2626' },
                                ]}
                              >
                                {c.sealNumber}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    <Text style={styles.tinyHint}>
                      Touchez une cuve pour basculer le contrôle d’intégrité du scellé.
                    </Text>
                  </View>

                  {/* 15°C METROLOGY FORM */}
                  <View style={styles.card}>
                    <View style={styles.cardTitleRow}>
                      <MaterialCommunityIcons name="thermometer-lines" size={17} color="#133C6B" />
                      <Text style={styles.cardTitle}>PV de Dépotage & Jaugeage 15 °C</Text>
                    </View>

                    {currentMission.hydrocarbon.totalUnloadedLiters15C !== undefined ? (
                      <View style={styles.verifiedBox}>
                        <Ionicons name="checkmark-done-circle" size={22} color="#0E7C5B" />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.verifiedTitle}>
                            PV {currentMission.hydrocarbon.pvDepotRef} transmis à SAP
                          </Text>
                          <Text style={styles.verifiedSub}>
                            15 °C :{' '}
                            {currentMission.hydrocarbon.totalUnloadedLiters15C.toLocaleString('fr-FR')} L ·
                            Freinte : {currentMission.hydrocarbon.freintePercent}%
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <>
                        <View style={styles.dualInputRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.fieldLabel}>Volume dépoté (L)</Text>
                            <TextInput
                              value={unloadedObs}
                              onChangeText={setUnloadedObs}
                              keyboardType="numeric"
                              style={styles.input}
                            />
                          </View>
                          <View style={{ width: 110 }}>
                            <Text style={styles.fieldLabel}>Temp. (°C)</Text>
                            <TextInput
                              value={unloadingTemp}
                              onChangeText={setUnloadingTemp}
                              keyboardType="numeric"
                              style={styles.input}
                            />
                          </View>
                        </View>

                        <View
                          style={[
                            styles.liveCalcCard,
                            hydroPreview.exceeds ? styles.liveCalcErr : styles.liveCalcOk,
                          ]}
                        >
                          <View style={styles.heroHeaderRow}>
                            <Text style={styles.liveCalcTitle}>
                              Volume 15 °C : {hydroPreview.v15.toLocaleString('fr-FR')} L
                            </Text>
                            <Text
                              style={[
                                styles.liveCalcPct,
                                { color: hydroPreview.exceeds ? '#DC2626' : '#0E7C5B' },
                              ]}
                            >
                              Freinte {hydroPreview.lossPct}%
                            </Text>
                          </View>
                          <Text style={styles.liveCalcSub}>
                            {hydroPreview.exceeds
                              ? `Excédent au-delà de 0,3 % (${hydroPreview.lossL} L) → Note de débit pénalité SAP`
                              : 'Conforme à la tolérance contractuelle (≤ 0,3 %)'}
                          </Text>
                        </View>

                        <View style={styles.switchRow}>
                          <Text style={styles.switchText}>Tous les scellés intacts au dépotage</Text>
                          <Switch
                            value={sealsIntact}
                            onValueChange={setSealsIntact}
                            trackColor={{ false: '#CBD5E1', true: '#0E7C5B' }}
                          />
                        </View>

                        <TouchableOpacity style={styles.primaryCta} onPress={submitHydroDischarge}>
                          <MaterialCommunityIcons name="file-check" size={16} color="#FFFFFF" />
                          <Text style={styles.primaryCtaText}>Valider PV 15 °C & Synchroniser SAP</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </>
              ) : currentMission.vector === 'CONTENEURS' && currentMission.container ? (
                <>
                  {/* PHYSICAL ISO 6346 CONTAINER STENCIL CARD */}
                  <View style={styles.containerStencilCard}>
                    <View style={styles.heroHeaderRow}>
                      <Text style={styles.stencilBrand}>{currentMission.container.shippingLine}</Text>
                      <Text style={styles.stencilType}>{currentMission.container.containerType}</Text>
                    </View>
                    <Text style={styles.stencilNumber}>
                      {currentMission.container.containerNumber}
                    </Text>
                    <View style={styles.stencilFooter}>
                      <Text style={styles.stencilMeta}>
                        VGM {currentMission.container.vgmTons} T · UEMOA Règl. 14 ✓
                      </Text>
                      {currentMission.container.requiresGenset && (
                        <View style={styles.gensetTag}>
                          <Ionicons name="flash" size={11} color="#071930" />
                          <Text style={styles.gensetText}>GENSET</Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* FREE TIME ALERT */}
                  <View style={styles.freeTimeAlert}>
                    <Ionicons name="time" size={20} color="#9E6B14" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.freeTimeTitle}>
                        Free Time : {currentMission.container.freeTimeDeadline} (
                        {currentMission.container.freeTimeAlertLevel})
                      </Text>
                      <Text style={styles.freeTimeSub}>
                        Restituez le conteneur vide au parc agréé avant expiration pour éviter les
                        surestaries.
                      </Text>
                    </View>
                  </View>

                  {/* EIR UPLOAD CARD */}
                  <View style={styles.card}>
                    <View style={styles.cardTitleRow}>
                      <MaterialCommunityIcons name="file-certificate-outline" size={17} color="#0E7C5B" />
                      <Text style={styles.cardTitle}>Reçu EIR (Restitution Parc Vide)</Text>
                    </View>

                    {currentMission.container.eirUploaded ? (
                      <View style={styles.verifiedBox}>
                        <Ionicons name="checkmark-done-circle" size={22} color="#0E7C5B" />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.verifiedTitle}>
                            EIR {currentMission.container.eirReceiptNumber} validé
                          </Text>
                          <Text style={styles.verifiedSub}>
                            Verrou comptable SAP levé — Paiement transporteur autorisé.
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <>
                        <Text style={styles.fieldLabel}>Numéro de reçu EIR Parc Agréé</Text>
                        <TextInput
                          value={eirNumber}
                          onChangeText={setEirNumber}
                          style={styles.input}
                        />

                        <View style={styles.switchRow}>
                          <Text style={styles.switchText}>Réserve / avarie constatée sur EIR</Text>
                          <Switch
                            value={eirDamage}
                            onValueChange={setEirDamage}
                            trackColor={{ false: '#CBD5E1', true: '#DC2626' }}
                          />
                        </View>

                        {eirDamage && (
                          <>
                            <Text style={styles.fieldLabel}>Montant réserve avarie (FCFA)</Text>
                            <TextInput
                              value={eirPenalty}
                              onChangeText={setEirPenalty}
                              keyboardType="numeric"
                              style={styles.input}
                            />
                          </>
                        )}

                        <TouchableOpacity style={styles.emeraldCta} onPress={submitContainerEir}>
                          <MaterialCommunityIcons name="upload" size={16} color="#FFFFFF" />
                          <Text style={styles.primaryCtaText}>Téléverser EIR & Débloquer SAP</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </>
              ) : (
                <View style={styles.card}>
                  <View style={styles.cardTitleRow}>
                    <MaterialCommunityIcons name="scale-balance" size={17} color="#133C6B" />
                    <Text style={styles.cardTitle}>Signature POD & Pesée Pont-Bascule</Text>
                  </View>
                  <Text style={styles.fieldLabel}>Poids Net Pesé (Tonnes)</Text>
                  <TextInput
                    value={netWeight}
                    onChangeText={setNetWeight}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                  <Text style={styles.fieldLabel}>Destinataire / Réceptionnaire</Text>
                  <TextInput
                    value={receiverName}
                    onChangeText={setReceiverName}
                    style={styles.input}
                  />
                  <TouchableOpacity
                    style={[styles.emeraldCta, { marginTop: 12 }]}
                    onPress={() =>
                      completeStep('ms-4', {
                        netWeighbridgeTons: Number(netWeight),
                        podSignedBy: receiverName,
                      })
                    }
                  >
                    <Ionicons name="checkmark-done" size={16} color="#FFFFFF" />
                    <Text style={styles.primaryCtaText}>Signer POD & Clôturer Livraison</Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}

          {/* ==================== TAB 3: HSE & CAMION ==================== */}
          {activeTab === 'hse' && currentVehicle && (
            <View style={styles.card}>
              <View style={styles.heroHeaderRow}>
                <View style={styles.plateChipDark}>
                  <View style={styles.plateBandActive}>
                    <Text style={styles.plateBandText}>
                      {getPlateCountry(currentVehicle.plateNumber)}
                    </Text>
                  </View>
                  <Text style={styles.plateTextDark}>{currentVehicle.plateNumber}</Text>
                </View>
                <View
                  style={[
                    styles.hsePill,
                    currentVehicle.hseCompliance?.compliant ? styles.hsePillOk : styles.hsePillErr,
                  ]}
                >
                  <MaterialCommunityIcons
                    name={currentVehicle.hseCompliance?.compliant ? 'shield-check' : 'shield-alert'}
                    size={13}
                    color={currentVehicle.hseCompliance?.compliant ? '#0E7C5B' : '#DC2626'}
                  />
                  <Text
                    style={[
                      styles.hsePillText,
                      { color: currentVehicle.hseCompliance?.compliant ? '#0E7C5B' : '#DC2626' },
                    ]}
                  >
                    {currentVehicle.hseCompliance?.compliant ? 'CONFORME HSE' : 'BLOQUÉ AUTO'}
                  </Text>
                </View>
              </View>

              <Text style={styles.clientTitle}>{currentVehicle.carrierName}</Text>
              <Text style={styles.tinyHint}>
                {currentVehicle.driverName} · {currentVehicle.driverPhone} ·{' '}
                {currentVehicle.axleCount} essieux (PTRA {currentVehicle.maxGvwTons} t)
              </Text>

              <View style={[styles.cardTitleRow, { marginTop: 14 }]}>
                <MaterialCommunityIcons name="file-certificate" size={16} color="#133C6B" />
                <Text style={styles.cardTitle}>Dossier HSE & Barémage (Contrôle Routier)</Text>
              </View>

              {currentVehicle.hseCertificates?.length > 0 ? (
                currentVehicle.hseCertificates.map((c: any) => {
                  const expired = new Date(c.expiresAt).getTime() < Date.now();
                  return (
                    <View key={c.type} style={[styles.certItem, expired && styles.certItemErr]}>
                      <Ionicons
                        name={expired ? 'close-circle' : 'checkmark-circle'}
                        size={18}
                        color={expired ? '#DC2626' : '#0E7C5B'}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.certName}>{c.label}</Text>
                        <Text style={styles.certMeta}>
                          N° {c.number} · {expired ? 'EXPIRÉ le ' : 'Valide jusqu’au '}
                          {c.expiresAt}
                        </Text>
                      </View>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.tinyHint}>
                  Véhicule {currentVehicle.vector.replace('_', ' ')} — Contrôle poids Règlement 14
                  UEMOA actif.
                </Text>
              )}
            </View>
          )}

          {/* ==================== TAB 4: BOURSE DE FRET ==================== */}
          {activeTab === 'bourse' && (
            <>
              {publishedMissions.length === 0 ? (
                <View style={styles.emptyCard}>
                  <MaterialCommunityIcons name="store-search-outline" size={38} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>Aucune offre en attente</Text>
                  <Text style={styles.emptySub}>
                    Publiez une nouvelle mission depuis le Portail Web DSI pour la recevoir en temps
                    réel ici.
                  </Text>
                </View>
              ) : (
                publishedMissions.map((m) => (
                  <View key={m.id} style={styles.card}>
                    <View style={styles.heroHeaderRow}>
                      <View style={styles.vectorBadge}>
                        <Text style={styles.vectorBadgeText}>{m.vector.replace('_', ' ')}</Text>
                      </View>
                      <Text style={styles.refMono}>{m.corridorCode}</Text>
                    </View>
                    <Text style={styles.clientTitle}>{m.shipperName}</Text>
                    <Text style={styles.tinyHint}>
                      Réf {m.reference} · Doc {m.initialDocumentRef}
                    </Text>
                    <View style={styles.bourseFooter}>
                      <View>
                        <Text style={styles.heroMetricLabel}>TARIF ESTIMÉ</Text>
                        <Text style={styles.heroMetricVal}>
                          {formatFcfa(m.pricing?.grossTotalXof)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.acceptBtn}
                        onPress={() => acceptPublishedMission(m.id)}
                      >
                        <Text style={styles.primaryCtaText}>Accepter</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </>
          )}
        </ScrollView>

        {/* NATIVE ICON BOTTOM TAB BAR (RBAC-AWARE) */}
        <View style={styles.tabBar}>
          {[
            { key: 'mission', label: 'Mission', icon: 'map-marker-path' },
            { key: 'preuves', label: 'Preuves', icon: 'file-document-edit-outline', dot: needsProofAction },
            { key: 'hse', label: 'HSE / Camion', icon: 'shield-check-outline', dot: !currentVehicle?.hseCompliance?.compliant },
            ...(isIndependentDriver
              ? [{ key: 'bourse', label: 'Bourse', icon: 'briefcase-outline', badge: publishedMissions.length }]
              : []),
          ].map((t: any) => {
            const active = activeTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => setActiveTab(t.key as DriverTab)}
                style={styles.tabBtn}
              >
                <View style={styles.tabIconWrap}>
                  <MaterialCommunityIcons
                    name={t.icon as any}
                    size={21}
                    color={active ? '#0B2545' : '#94A3B8'}
                  />
                  {t.dot && <View style={styles.tabDot} />}
                  {t.badge !== undefined && t.badge > 0 && (
                    <View style={styles.tabBadge}>
                      <Text style={styles.tabBadgeText}>{t.badge}</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
                {active && <View style={styles.tabIndicator} />}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  outerBg: { flex: 1, backgroundColor: '#DCE4EE', alignItems: 'center', justifyContent: 'center' },
  phoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#F2F5F9',
    ...(Platform.OS === 'web'
      ? {
          marginVertical: 12,
          borderRadius: 34,
          borderWidth: 8,
          borderColor: '#071930',
          overflow: 'hidden' as any,
          shadowColor: '#071930',
          shadowOpacity: 0.28,
          shadowRadius: 30,
        }
      : {}),
  },
  fakeStatusBar: {
    backgroundColor: '#071930',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fakeStatusTime: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  fakeStatusIcons: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  header: {
    backgroundColor: '#0A1F44',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    borderBottomWidth: 3,
    borderBottomColor: '#F58220',
  },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  driverProfile: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 99,
    backgroundColor: '#1B5596',
    borderWidth: 2,
    borderColor: '#D99B26',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  onlineDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 11,
    height: 11,
    borderRadius: 99,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#0B2545',
  },
  offlineDot: { backgroundColor: '#94A3B8' },
  driverName: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  carrierSubRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1 },
  carrierSubText: { color: '#B0CBE8', fontSize: 11, maxWidth: 190 },
  serviceToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
  },
  serviceOn: { backgroundColor: 'rgba(14,124,91,0.25)', borderColor: '#10B981' },
  serviceOff: { backgroundColor: 'rgba(148,163,184,0.2)', borderColor: '#64748B' },
  serviceDot: { width: 6, height: 6, borderRadius: 99 },
  dotOn: { backgroundColor: '#34D399' },
  dotOff: { backgroundColor: '#94A3B8' },
  serviceText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  truckScroll: { marginTop: 12 },
  plateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#133C6B',
    borderRadius: 6,
    marginRight: 8,
    paddingRight: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#1B5596',
  },
  plateChipActive: { backgroundColor: '#FFFFFF', borderColor: '#D99B26' },
  plateBand: { backgroundColor: '#071930', paddingHorizontal: 5, paddingVertical: 5, marginRight: 6 },
  plateBandActive: { backgroundColor: '#133C6B', paddingHorizontal: 5, paddingVertical: 5, marginRight: 6 },
  plateBandText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  plateText: { color: '#D7E5F4', fontSize: 11, fontWeight: '700' },
  plateTextActive: { color: '#0B2545' },
  toast: {
    marginHorizontal: 14,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderLeftWidth: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toastOk: { backgroundColor: '#ECF8F4', borderLeftColor: '#0E7C5B' },
  toastErr: { backgroundColor: '#FEF2F2', borderLeftColor: '#DC2626' },
  toastText: { flex: 1, fontSize: 11, fontWeight: '700' },
  toastTextOk: { color: '#0A6147' },
  toastTextErr: { color: '#991B1B' },
  scrollBody: { padding: 14, gap: 12, paddingBottom: 24 },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DDE3EC',
    padding: 15,
    shadowColor: '#0B2545',
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  heroHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  vectorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EEF4FA',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  vectorBadgeText: { color: '#133C6B', fontSize: 10, fontWeight: '800' },
  refMono: { color: '#64748B', fontSize: 11, fontWeight: '700' },
  clientTitle: { color: '#0B2545', fontSize: 16, fontWeight: '800', marginTop: 8 },
  routeTimeline: { marginTop: 14, paddingLeft: 2 },
  routeNode: { flexDirection: 'row', gap: 10 },
  routeCol: { alignItems: 'center', width: 14 },
  dotOrigin: { width: 10, height: 10, borderRadius: 99, backgroundColor: '#133C6B', marginTop: 3 },
  dotBorder: {
    width: 10,
    height: 10,
    borderRadius: 99,
    borderWidth: 2,
    borderColor: '#D99B26',
    backgroundColor: '#FDF8EC',
    marginTop: 3,
  },
  dotDest: { width: 10, height: 10, borderRadius: 99, backgroundColor: '#0E7C5B', marginTop: 3 },
  routeLine: { width: 2, flex: 1, backgroundColor: '#CBD5E1', minHeight: 22, marginVertical: 2 },
  routeInfo: { flex: 1, paddingBottom: 10 },
  routeCity: { fontSize: 12, fontWeight: '700', color: '#0F1D2E' },
  routeBorder: { fontSize: 12, fontWeight: '700', color: '#9E6B14' },
  routeMeta: { fontSize: 10, color: '#64748B', marginTop: 1 },
  heroMetricsRow: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F6',
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroMetric: { flex: 1 },
  heroMetricDivider: { width: 1, height: 28, backgroundColor: '#E2E8F0', marginHorizontal: 12 },
  heroMetricLabel: { fontSize: 9, fontWeight: '800', color: '#64748B', letterSpacing: 0.5 },
  heroMetricVal: { fontSize: 14, fontWeight: '800', color: '#0B2545', marginTop: 2 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DDE3EC',
    padding: 15,
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 10 },
  cardTitle: { fontSize: 13, fontWeight: '800', color: '#0B2545' },
  primaryCta: {
    backgroundColor: '#0078FF',
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emeraldCta: {
    backgroundColor: '#0E7C5B',
    paddingVertical: 12,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryCtaText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  quickGeoRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  quickGeoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#F7F9FC',
    borderWidth: 1,
    borderColor: '#DDE3EC',
    paddingVertical: 9,
    borderRadius: 8,
  },
  quickGeoText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 99,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeDone: { backgroundColor: '#0E7C5B', borderColor: '#0E7C5B' },
  stepIndex: { fontSize: 11, fontWeight: '800', color: '#64748B' },
  stepText: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  stepTextDone: { color: '#0F1D2E', fontWeight: '700' },
  stepSub: { fontSize: 10, color: '#94A3B8', marginTop: 1 },
  stepBlueBtn: {
    backgroundColor: '#EEF4FA',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  stepBlueText: { color: '#133C6B', fontSize: 11, fontWeight: '800' },
  stepGoldBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FDF8EC',
    borderWidth: 1,
    borderColor: '#D99B26',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  stepGoldText: { color: '#9E6B14', fontSize: 11, fontWeight: '800' },
  tankGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tankCell: {
    width: '48%',
    backgroundColor: '#F7F9FC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDE3EC',
    padding: 10,
  },
  tankCellWarn: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' },
  tankNum: { fontSize: 9, fontWeight: '800', color: '#64748B' },
  tankProd: { fontSize: 13, fontWeight: '800', color: '#0B2545', marginTop: 1 },
  tankBarBg: { height: 5, backgroundColor: '#E2E8F0', borderRadius: 99, marginVertical: 6 },
  tankBarFill: { width: '88%', height: '100%', backgroundColor: '#D99B26', borderRadius: 99 },
  tankVol: { fontSize: 11, fontWeight: '700', color: '#334155' },
  sealPill: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  sealPillText: { fontSize: 10, fontWeight: '700' },
  tinyHint: { fontSize: 11, color: '#64748B', marginTop: 6 },
  dualInputRow: { flexDirection: 'row', gap: 10 },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: '#334155', marginBottom: 4, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 13,
    fontWeight: '600',
    backgroundColor: '#FFFFFF',
    color: '#0F1D2E',
  },
  liveCalcCard: { marginTop: 10, padding: 11, borderRadius: 10, borderWidth: 1 },
  liveCalcOk: { backgroundColor: '#ECF8F4', borderColor: '#D0EFE4' },
  liveCalcErr: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  liveCalcTitle: { fontSize: 12, fontWeight: '800', color: '#0F1D2E' },
  liveCalcPct: { fontSize: 12, fontWeight: '800' },
  liveCalcSub: { fontSize: 11, color: '#475569', marginTop: 3 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 10,
  },
  switchText: { fontSize: 12, fontWeight: '600', color: '#334155', flex: 1 },
  verifiedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECF8F4',
    borderWidth: 1,
    borderColor: '#0E7C5B',
    borderRadius: 10,
    padding: 12,
  },
  verifiedTitle: { fontSize: 12, fontWeight: '800', color: '#0A6147' },
  verifiedSub: { fontSize: 11, color: '#0E7C5B', marginTop: 2 },
  containerStencilCard: {
    backgroundColor: '#0B2545',
    borderRadius: 14,
    padding: 16,
    borderLeftWidth: 5,
    borderLeftColor: '#D99B26',
  },
  stencilBrand: { color: '#D99B26', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  stencilType: { color: '#B0CBE8', fontSize: 11, fontWeight: '700' },
  stencilNumber: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 2,
    marginVertical: 8,
  },
  stencilFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stencilMeta: { color: '#CBD5E1', fontSize: 11, fontWeight: '600' },
  gensetTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#D99B26',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
  },
  gensetText: { color: '#071930', fontSize: 9, fontWeight: '900' },
  freeTimeAlert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FDF8EC',
    borderWidth: 1,
    borderColor: '#D99B26',
    borderRadius: 12,
    padding: 12,
  },
  freeTimeTitle: { fontSize: 12, fontWeight: '800', color: '#9E6B14' },
  freeTimeSub: { fontSize: 11, color: '#78500D', marginTop: 2 },
  plateChipDark: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    overflow: 'hidden',
    paddingRight: 8,
    backgroundColor: '#FFFFFF',
  },
  plateTextDark: { color: '#0B2545', fontSize: 13, fontWeight: '800' },
  hsePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 99,
  },
  hsePillOk: { backgroundColor: '#ECF8F4' },
  hsePillErr: { backgroundColor: '#FEF2F2' },
  hsePillText: { fontSize: 10, fontWeight: '800' },
  certItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#F7F9FC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
  },
  certItemErr: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  certName: { fontSize: 12, fontWeight: '700', color: '#0F1D2E' },
  certMeta: { fontSize: 10, color: '#64748B', marginTop: 2 },
  bourseFooter: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F6',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  acceptBtn: {
    backgroundColor: '#133C6B',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DDE3EC',
    padding: 28,
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#0B2545', marginTop: 10 },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 4, lineHeight: 18 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#DDE3EC',
    paddingTop: 6,
    paddingBottom: 8,
  },
  tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  tabIconWrap: { position: 'relative' },
  tabDot: {
    position: 'absolute',
    top: -1,
    right: -3,
    width: 8,
    height: 8,
    borderRadius: 99,
    backgroundColor: '#D99B26',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  tabBadge: {
    position: 'absolute',
    top: -4,
    right: -9,
    backgroundColor: '#DC2626',
    borderRadius: 99,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  tabBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  tabLabel: { fontSize: 10, fontWeight: '600', color: '#94A3B8', marginTop: 2 },
  tabLabelActive: { color: '#0B2545', fontWeight: '800' },
  tabIndicator: {
    position: 'absolute',
    top: -6,
    width: 28,
    height: 2.5,
    borderRadius: 99,
    backgroundColor: '#D99B26',
  },
});
