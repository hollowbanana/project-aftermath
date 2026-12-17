import * as THREE from 'three';
import { GraphicsPresetId, ZoneId } from './types';
import { CaptionSpeakerId, DialogueCaptionController } from './captionSystem';
import { SoundEngine } from './audio';

/**
 * PROJECT AFTERMATH — PHASE 6.7.18
 * ENVIRONMENTAL STORYTELLING & WORLD IMMERSION
 *
 * Implements:
 * 1. 10 Optional Interactable Audio Logs (with real voice recordings, synchronized
 *    modern captions, anti-overlap playback control, and Quest Journal tracking).
 * 2. 14 Optional Classified Documents & Physical Records (period-appropriate folders,
 *    readable text viewer with authentic redactions, and Quest Journal tracking).
 * 3. Controlled Facility Reactivity & Environmental Events (6 atmospheric event types
 *    with cooldowns, round-based subtle escalation, zero new dynamic lights, and
 *    full 4-preset Ultra/Medium/Low/Potato scaling).
 * 4. Purposeful, non-blocking Cold-War micro-details across audited sectors.
 */

export type DossierCategoryId =
  | 'protocols'
  | 'audio_logs'
  | 'documents'
  | 'personnel'
  | 'facility_history'
  | 'chimera'
  | 'xr9'
  | 'vance'
  | 'julian'
  | 'thorne'
  | 'easter_eggs';

export interface AudioLogCaptionSegment {
  startSec: number;
  endSec: number;
  text: string;
}

export interface AudioLogDef {
  id: string;
  code: string;
  title: string;
  speaker: CaptionSpeakerId;
  speakerName: string;
  role: string;
  timestamp: string;
  chronologicalOrder: number;
  zone: ZoneId;
  sectorLabel: string;
  audioUrl: string;
  durationSec: number;
  x: number;
  y: number;
  z: number;
  facing: number;
  needsShelf?: boolean;
  teleportPos: { x: number; z: number; yaw: number };
  dossierTags: DossierCategoryId[];
  summary: string;
  segments: AudioLogCaptionSegment[];
}

export type DocumentClassification =
  | 'RESTRICTED'
  | 'CONFIDENTIAL'
  | 'SECRET // CHIMERA-0'
  | 'EYES ONLY'
  | 'MAINTENANCE LOG'
  | 'MEDICAL ALERT';

export interface FacilityDocumentDef {
  id: string;
  code: string;
  title: string;
  docType: string;
  classification: DocumentClassification;
  department: string;
  author: string;
  date: string;
  chronologicalOrder: number;
  zone: ZoneId;
  sectorLabel: string;
  folderColorHex: number;
  x: number;
  y: number;
  z: number;
  facing: number;
  needsShelf?: boolean;
  teleportPos: { x: number; z: number; yaw: number };
  dossierTags: DossierCategoryId[];
  /** Each paragraph may include [[REDACTED]] tokens rendered as authentic black ink bars. */
  paragraphs: string[];
  footnote?: string;
}

export type EnvironmentalEventKind =
  | 'distant_machinery'
  | 'fluorescent_flicker'
  | 'emergency_indicator'
  | 'pa_radio_fragment'
  | 'display_state_shift'
  | 'sealed_bulkhead_knock';

export interface EnvironmentalEventRecord {
  kind: EnvironmentalEventKind;
  zone: ZoneId;
  round: number;
  timestampSec: number;
  description: string;
}

export interface StorytellingDiscoverySnapshot {
  discoveredAudioLogIds: string[];
  discoveredDocumentIds: string[];
  totalAudioLogs: number;
  totalDocuments: number;
  activeAudioLogId: string | null;
  activeAudioLogProgress: number;
  activeAudioLogDuration: number;
  activeDocumentId: string | null;
  lastEvent: EnvironmentalEventRecord | null;
  eventHistoryCount: number;
  nextEventCooldownSec: number;
  autoEventsEnabled: boolean;
}

// =============================================================================
// 10 OPTIONAL RECOVERED AUDIO LOGS (CHRONOLOGICAL TIMELINE)
// =============================================================================
export const AUDIO_LOG_DEFS: readonly AudioLogDef[] = [
  {
    id: 'log_01_kowalski',
    code: 'TAPE 01 // LAB-A',
    title: 'Routine Shift & Midnight Voltage Dip',
    speaker: 'RESEARCH',
    speakerName: 'M. KOWALSKI (LAB TECH)',
    role: 'Research Assistant',
    timestamp: '1989-10-14 // 01:40',
    chronologicalOrder: 1,
    zone: 'lab',
    sectorLabel: 'Starting Laboratory',
    audioUrl: 'assets/audio/log_01_kowalski.mp3',
    durationSec: 26.5,
    x: -5.3,
    y: 0.96,
    z: -3.55,
    facing: 0,
    teleportPos: { x: -4.4, z: -2.2, yaw: 0 },
    dossierTags: ['audio_logs', 'personnel', 'facility_history'],
    summary: 'Early routine lab shift log noting unexplained post-midnight voltage dips while upper labs were idle.',
    segments: [
      {
        startSec: 0,
        endSec: 8.5,
        text: 'Shift log, October 14th, 01:40 hours. Starting Lab airlocks verified green. Specimen trays cataloged and sealed.',
      },
      {
        startSec: 8.5,
        endSec: 18.5,
        text: 'Note for morning maintenance: the corridor voltage meters dipped twice after midnight, even though the upper lab rigs are idle.',
      },
      {
        startSec: 18.5,
        endSec: 26.5,
        text: 'Probably just another breaker test down in Power.',
      },
    ],
  },
  {
    id: 'log_02_mercer_watch',
    code: 'TAPE 02 // SEC-B',
    title: 'Unmanifested Night Deliveries',
    speaker: 'SECURITY',
    speakerName: 'SGT. D. MERCER',
    role: 'Security Personnel',
    timestamp: '1989-10-15 // 23:15',
    chronologicalOrder: 2,
    zone: 'barracks',
    sectorLabel: 'Military Barracks',
    audioUrl: 'assets/audio/log_02_mercer_watch.mp3',
    durationSec: 18.9,
    x: 3.1,
    y: 1.38,
    z: -7.55,
    facing: Math.PI,
    teleportPos: { x: 3.1, z: -9.2, yaw: Math.PI },
    dossierTags: ['audio_logs', 'personnel', 'facility_history'],
    summary: 'Guard watch addendum reporting freight elevators bypassing Barracks without signed manifests.',
    segments: [
      {
        startSec: 0,
        endSec: 7.2,
        text: 'Sergeant Mercer, night watch addendum. Third time this week a freight elevator bypassed Barracks level without a signed manifest.',
      },
      {
        startSec: 7.2,
        endSec: 14.2,
        text: 'Loading Bay swears it is a clerical lag, but my men saw hazmat crates going straight down past Containment.',
      },
      {
        startSec: 14.2,
        endSec: 18.9,
        text: 'Nobody tells the guard detail anything anymore.',
      },
    ],
  },
  {
    id: 'log_03_harrow_directive',
    code: 'TAPE 03 // OPS-09C',
    title: 'Directive 09-C: Compartmentation',
    speaker: 'MILITARY',
    speakerName: 'COL. R. HARROW',
    role: 'Military Officer',
    timestamp: '1989-10-16 // 08:05',
    chronologicalOrder: 3,
    zone: 'ops',
    sectorLabel: 'Military Operations Center',
    audioUrl: 'assets/audio/log_03_harrow_directive.mp3',
    durationSec: 22.6,
    x: 15.65,
    y: 0.87,
    z: -6.78,
    facing: 0,
    teleportPos: { x: 15.65, z: -5.2, yaw: 0 },
    dossierTags: ['audio_logs', 'personnel', 'facility_history', 'chimera', 'thorne'],
    summary: 'Colonel Harrow seals Chimera-0 transit manifests under Director Thorne and forbids security from logging elevator weights.',
    segments: [
      {
        startSec: 0,
        endSec: 8.5,
        text: 'Colonel Harrow, Operations Directive 09-C. Effective immediately, Project Chimera-0 transit manifests are compartmented under Director Thorne’s seal.',
      },
      {
        startSec: 8.5,
        endSec: 15.0,
        text: 'Barracks security will stop logging elevator weight reports.',
      },
      {
        startSec: 15.0,
        endSec: 22.6,
        text: 'If civilian staff ask why the surface gate stays locked after dusk, remind them of their clearance terms.',
      },
    ],
  },
  {
    id: 'log_04_lindqvist_grid',
    code: 'TAPE 04 // PWR-BUS',
    title: 'Unlisted Sub-Floor Power Siphon',
    speaker: 'MAINTENANCE',
    speakerName: 'H. LINDQVIST (MAINT.)',
    role: 'Maintenance Technician',
    timestamp: '1989-10-17 // 14:22',
    chronologicalOrder: 4,
    zone: 'power',
    sectorLabel: 'Underground Power Station',
    audioUrl: 'assets/audio/log_04_lindqvist_grid.mp3',
    durationSec: 23.0,
    x: -23.25,
    y: 0.94,
    z: -24.05,
    facing: Math.PI / 2,
    teleportPos: { x: -21.6, z: -24.05, yaw: Math.PI / 2 },
    dossierTags: ['audio_logs', 'personnel', 'facility_history'],
    summary: 'Chief technician reports turbines running 18% past thermal load to feed an unlisted conduit below the Reactor.',
    segments: [
      {
        startSec: 0,
        endSec: 8.0,
        text: 'Maintenance log, Lindqvist. Both primary turbines are running eighteen percent past rated thermal load.',
      },
      {
        startSec: 8.0,
        endSec: 16.0,
        text: 'I traced the excess draw past the Reactor bus into an unlisted conduit feeding straight down under the floor slab.',
      },
      {
        startSec: 16.0,
        endSec: 23.0,
        text: 'Operations marked my repair ticket closed without sending a single inspector.',
      },
    ],
  },
  {
    id: 'log_05_sato_chimera',
    code: 'TAPE 05 // RES-CH0',
    title: 'Altered Baseline & Subject Transfers',
    speaker: 'RESEARCH',
    speakerName: 'DR. CLARA SATO',
    role: 'Research Assistant',
    timestamp: '1989-10-18 // 19:50',
    chronologicalOrder: 5,
    zone: 'research',
    sectorLabel: 'Research Wing',
    audioUrl: 'assets/audio/log_05_sato_chimera.mp3',
    durationSec: 23.2,
    x: 11.75,
    y: 0.92,
    z: -14.75,
    facing: Math.PI,
    teleportPos: { x: 11.75, z: -16.4, yaw: Math.PI },
    dossierTags: ['audio_logs', 'personnel', 'chimera', 'vance', 'julian', 'thorne'],
    summary: 'Dr. Sato discovers her Chimera-0 cellular drift charts were altered and Subjects 04 & 07 were removed from medical review.',
    segments: [
      {
        startSec: 0,
        endSec: 8.0,
        text: 'Doctor Clara Sato, personal addendum. I checked the Chimera-0 baseline files this morning. Someone altered my cellular drift charts from Tuesday.',
      },
      {
        startSec: 8.0,
        endSec: 15.5,
        text: 'Subject 04 and Subject 07 were moved out of standard medical review overnight.',
      },
      {
        startSec: 15.5,
        endSec: 23.2,
        text: 'Doctor Thorne says the variance is expected, but the readings are accelerating.',
      },
    ],
  },
  {
    id: 'log_06_okafor_quarantine',
    code: 'TAPE 06 // MED-Q4',
    title: 'Quarantine Wing Intake Escalation',
    speaker: 'MEDICAL',
    speakerName: 'DR. N. OKAFOR',
    role: 'Medical Officer',
    timestamp: '1989-10-19 // 01:12',
    chronologicalOrder: 6,
    zone: 'containment',
    sectorLabel: 'Containment Wing',
    audioUrl: 'assets/audio/log_06_okafor_quarantine.mp3',
    durationSec: 21.3,
    x: 24.55,
    y: 0.92,
    z: -46.05,
    facing: 0,
    teleportPos: { x: 24.55, z: -44.5, yaw: 0 },
    dossierTags: ['audio_logs', 'personnel', 'facility_history', 'chimera', 'thorne'],
    summary: 'Dr. Okafor contradicts Thorne’s claim of benign fatigue, warning neural telemetry is spiking off-scale in Quarantine.',
    segments: [
      {
        startSec: 0,
        endSec: 8.0,
        text: 'Doctor Okafor, Containment Wing. Contrary to Director Thorne’s memorandum, the exposure cases in Quarantine are not mild metabolic fatigue.',
      },
      {
        startSec: 8.0,
        endSec: 15.0,
        text: 'Neural telemetry is spiking off-scale after ninety minutes. I have requested an immediate Level Four lockdown.',
      },
      {
        startSec: 15.0,
        endSec: 21.3,
        text: 'If Command overrides this again, we lose the entire floor.',
      },
    ],
  },
  {
    id: 'log_07_lindqvist_bulkheads',
    code: 'TAPE 07 // TUN-0310',
    title: 'Welding Orders at 03:10',
    speaker: 'MAINTENANCE',
    speakerName: 'H. LINDQVIST (MAINT.)',
    role: 'Maintenance Technician',
    timestamp: '1989-10-19 // 03:10',
    chronologicalOrder: 7,
    zone: 'tunnels',
    sectorLabel: 'Maintenance Tunnels',
    audioUrl: 'assets/audio/log_07_lindqvist_bulkheads.mp3',
    durationSec: 19.8,
    x: -35.2,
    y: 1.02,
    z: -34.6,
    facing: Math.PI / 2,
    needsShelf: true,
    teleportPos: { x: -33.4, z: -34.6, yaw: Math.PI / 2 },
    dossierTags: ['audio_logs', 'personnel', 'facility_history'],
    summary: 'Minutes before the 03:17 blackout, maintenance crews were ordered to weld lower hatches shut as something struck the bulkhead.',
    segments: [
      {
        startSec: 0,
        endSec: 7.5,
        text: 'Lindqvist again. It is 03:10. They ordered my crew to weld the lower service hatches shut and pull back to the tunnels.',
      },
      {
        startSec: 7.5,
        endSec: 14.5,
        text: 'Something heavy hit the far side of the Sub-Level bulkhead three times while we were packing the torches.',
      },
      {
        startSec: 14.5,
        endSec: 19.8,
        text: 'Whatever is down there, it is not a coolant hammer.',
      },
    ],
  },
  {
    id: 'log_08_sato_xr9',
    code: 'TAPE 08 // XR9-CAL',
    title: 'XR-9 Counter-Measure Calibration',
    speaker: 'RESEARCH',
    speakerName: 'DR. CLARA SATO',
    role: 'Research Assistant',
    timestamp: '1989-10-19 // 02:35',
    chronologicalOrder: 8,
    zone: 'testing',
    sectorLabel: 'Central Testing Chamber',
    audioUrl: 'assets/audio/log_08_sato_xr9.mp3',
    durationSec: 16.7,
    x: -8.35,
    y: 0.88,
    z: -34.65,
    facing: Math.PI / 2,
    teleportPos: { x: -6.7, z: -34.65, yaw: Math.PI / 2 },
    dossierTags: ['audio_logs', 'xr9', 'chimera'],
    summary: 'Dr. Sato clarifies that the XR-9 Resonance Emitter and its four harmonic paths were engineered to dampen unstable Chimera fields.',
    segments: [
      {
        startSec: 0,
        endSec: 6.2,
        text: 'Testing Chamber calibration log, Sato. For the record, the XR-9 Resonance Emitter was never supposed to be a weapon.',
      },
      {
        startSec: 6.2,
        endSec: 12.0,
        text: 'We tuned the four harmonic paths—cryo, voltaic, thermal, and singularity—to dampen unstable Chimera fields.',
      },
      {
        startSec: 12.0,
        endSec: 16.7,
        text: 'If the containment grid collapses, those emitters are the only thing that can cut through it.',
      },
    ],
  },
  {
    id: 'log_09_mercer_missing',
    code: 'TAPE 09 // SEC-X09',
    title: 'Wiped CCTV & Canisters X-09 / X-12',
    speaker: 'SECURITY',
    speakerName: 'SGT. D. MERCER',
    role: 'Security Personnel',
    timestamp: '1989-10-19 // 03:04',
    chronologicalOrder: 9,
    zone: 'security_annex',
    sectorLabel: 'Security Annex',
    audioUrl: 'assets/audio/log_09_mercer_missing.mp3',
    durationSec: 17.3,
    x: -25.15,
    y: 1.02,
    z: 13.75,
    facing: -Math.PI / 2,
    teleportPos: { x: -27.0, z: 13.75, yaw: -Math.PI / 2 },
    dossierTags: ['audio_logs', 'personnel', 'facility_history', 'chimera', 'thorne'],
    summary: 'Mercer finds east CCTV reels erased and X-09/X-12 transfer canisters signed out under Director clearance.',
    segments: [
      {
        startSec: 0,
        endSec: 6.0,
        text: 'Mercer, Security Annex. The east CCTV reels from 02:30 to 03:00 were wiped clean from the console.',
      },
      {
        startSec: 6.0,
        endSec: 12.2,
        text: 'Armory log shows two sealed transfer canisters—marked X-09 and X-12—signed out under Director-level authorization.',
      },
      {
        startSec: 12.2,
        endSec: 17.3,
        text: 'Half my squad went down to Research ten minutes ago and stopped answering radio checks.',
      },
    ],
  },
  {
    id: 'log_10_thorne_final',
    code: 'TAPE 10 // SLZ-FINAL',
    title: 'Director’s Seal — Threshold Protocol',
    speaker: 'THORNE',
    speakerName: 'DR. ARIS THORNE',
    role: 'Facility Director',
    timestamp: '1989-10-19 // 03:16',
    chronologicalOrder: 10,
    zone: 'sublevel_zero',
    sectorLabel: 'Sub-Level Zero',
    audioUrl: 'assets/audio/log_10_thorne_final.mp3',
    durationSec: 32.8,
    x: 33.2,
    y: -6.88,
    z: -85.55,
    facing: -Math.PI / 2,
    teleportPos: { x: 31.4, z: -85.55, yaw: -Math.PI / 2 },
    dossierTags: ['audio_logs', 'thorne', 'chimera', 'vance', 'julian', 'facility_history'],
    summary: 'Director Thorne dismisses the evacuation order, contrasting Subject 04’s X-09 instability with Subject 07’s X-12 viability.',
    segments: [
      {
        startSec: 0,
        endSec: 9.5,
        text: 'Director Aris Thorne, Sub-Level Zero archive. Command has issued a premature evacuation order.',
      },
      {
        startSec: 9.5,
        endSec: 18.0,
        text: 'They see a containment failure; I see the threshold we spent eleven years building toward.',
      },
      {
        startSec: 18.0,
        endSec: 26.5,
        text: 'Subject 04 cannot stabilize X-09, but Subject 07’s harmonic profile confirms X-12 is viable.',
      },
      {
        startSec: 26.5,
        endSec: 32.8,
        text: 'I am sealing the vault. History does not wait for committees.',
      },
    ],
  },
];

// =============================================================================
// 14 OPTIONAL CLASSIFIED DOCUMENTS & PHYSICAL RECORDS
// =============================================================================
export const FACILITY_DOCUMENT_DEFS: readonly FacilityDocumentDef[] = [
  {
    id: 'doc_01_lab_shift',
    code: 'DOC-01 // LAB-014',
    title: 'Bio-Containment Baseline & Shift Anomaly',
    docType: 'Experiment Report',
    classification: 'RESTRICTED',
    department: 'Starting Laboratory — Sector 01',
    author: 'M. Kowalski, Research Assistant',
    date: '1989-10-14',
    chronologicalOrder: 1,
    zone: 'lab',
    sectorLabel: 'Starting Laboratory',
    folderColorHex: 0xb69c68,
    x: 3.1,
    y: 0.96,
    z: 6.08,
    facing: Math.PI,
    teleportPos: { x: 3.1, z: 4.5, yaw: Math.PI },
    dossierTags: ['documents', 'facility_history'],
    paragraphs: [
      'AIRLOCK TELEMETRY: Seals 01-A through 01-C held positive pressure across 00:00–04:00 cycle. Ambient particulate count within standard clean-room tolerance.',
      'ANOMALY NOTE: Unscheduled 14-volt bus drop logged at 02:03 and 02:19. Upper centrifuge and sterilizer bays were powered down. Diagnostic query forwarded to Power Station — [[REDACTED]] instructed desk clerk to close ticket without filing.',
      'PERSONAL MARGIN NOTE (handwritten): "Left my spare locker key by the west CRT. If the night shift sees the lights dim again, do not cycle the north blast door manually."',
    ],
    footnote: 'FORM 88-B // SITE 09 INTERNAL LAB ARCHIVE',
  },
  {
    id: 'doc_02_barracks_roster',
    code: 'DOC-02 // MIL-042',
    title: 'Barracks Personnel Roster & Rotation',
    docType: 'Personnel Record',
    classification: 'RESTRICTED',
    department: 'Military Barracks — Sector 02',
    author: 'Sgt. D. Mercer, Watch Commander',
    date: '1989-10-15',
    chronologicalOrder: 2,
    zone: 'barracks',
    sectorLabel: 'Military Barracks',
    folderColorHex: 0x5c6852,
    x: 7.45,
    y: 0.82,
    z: -8.35,
    facing: Math.PI,
    teleportPos: { x: 6.0, z: -8.35, yaw: -Math.PI / 2 },
    dossierTags: ['documents', 'personnel'],
    paragraphs: [
      'ACTIVE WATCH DETAIL: Squad Alpha (4 personnel) assigned to Perimeter & Security Annex. Squad Bravo (4 personnel) assigned to Containment Escort.',
      'REASSIGNMENT NOTICE: Cpl. Reyes and Pvt. Halvorsen transferred to [[REDACTED]] escort duty effective 22:00. Barracks quarters remain untouched; personal footlockers sealed by Operations.',
      'COMMAND ENDORSEMENT: Guard rotation through Sub-Level access elevator suspended until further notice. Direct all inquiries to Col. R. Harrow.',
    ],
    footnote: 'GARRISON LOG // SITE 09 SECURITY DETACHMENT',
  },
  {
    id: 'doc_03_loading_manifest',
    code: 'DOC-03 // FRT-609',
    title: 'Bay 06 Freight Manifest — Unscheduled Descent',
    docType: 'Shipping Manifest',
    classification: 'CONFIDENTIAL',
    department: 'Underground Loading Bay — Sector 03',
    author: 'Logistics Desk 06',
    date: '1989-10-15',
    chronologicalOrder: 3,
    zone: 'loading',
    sectorLabel: 'Underground Loading Bay',
    folderColorHex: 0xa88a56,
    x: -13.0,
    y: 0.94,
    z: -12.25,
    facing: 0,
    teleportPos: { x: -13.0, z: -10.6, yaw: 0 },
    dossierTags: ['documents', 'facility_history', 'chimera'],
    paragraphs: [
      'SHIPMENT #89-411: Four lead-lined cylindrical containers (Gross Weight: 1,420 kg). Origin: [[REDACTED]]. Destination listed as "SUB-LEVEL UTILITY — PRIORITY ONE".',
      'INSPECTION WAIVER: Standard radiological & biological intake swab waived by written authorization of Director A. Thorne. Counter-signed: Col. R. Harrow.',
      'DOCK FOREMAN REMARK: "Third night shipment this month with no return bill of lading. Elevator cables groaned the whole way down past Reactor level."',
    ],
    footnote: 'BAY 06 FREIGHT LEDGER // DO NOT COPY',
  },
  {
    id: 'doc_04_ops_memo',
    code: 'DOC-04 // OPS-09C',
    title: 'Classified Memorandum — Chimera-0 Oversight',
    docType: 'Classified Memorandum',
    classification: 'SECRET // CHIMERA-0',
    department: 'Military Operations Center — Sector 04',
    author: 'Col. R. Harrow',
    date: '1989-10-16',
    chronologicalOrder: 4,
    zone: 'ops',
    sectorLabel: 'Military Operations Center',
    folderColorHex: 0x4c5848,
    x: 17.25,
    y: 0.87,
    z: -7.55,
    facing: 0,
    teleportPos: { x: 17.25, z: -5.6, yaw: 0 },
    dossierTags: ['documents', 'personnel', 'chimera', 'thorne'],
    paragraphs: [
      'TO: SENIOR WATCH OFFICERS // FROM: COL. R. HARROW // SUBJECT: PROJECT CHIMERA-0 INFORMATION CONTROL.',
      'Civilian research assistants have begun comparing power consumption logs with quarantine admissions. Effective immediately, all references to [[REDACTED]] and Sub-Level Zero are struck from upper-level shift binders.',
      'Director Thorne retains sole scientific authority over Subjects 04 and 07. Military Operations will maintain surface perimeter seal regardless of internal medical objections.',
    ],
    footnote: 'EYES ONLY // DESTROY UPON EVACUATION',
  },
  {
    id: 'doc_05_power_maintenance',
    code: 'DOC-05 // PWR-118',
    title: 'Turbine Overload & Emergency Shutdown Log',
    docType: 'Maintenance Record',
    classification: 'MAINTENANCE LOG',
    department: 'Underground Power Station — Sector 05',
    author: 'H. Lindqvist, Lead Electrical Tech',
    date: '1989-10-17',
    chronologicalOrder: 5,
    zone: 'power',
    sectorLabel: 'Underground Power Station',
    folderColorHex: 0x9b7a48,
    x: -23.25,
    y: 0.94,
    z: -23.15,
    facing: Math.PI / 2,
    teleportPos: { x: -21.6, z: -23.15, yaw: Math.PI / 2 },
    dossierTags: ['documents', 'personnel', 'facility_history'],
    paragraphs: [
      'TURBINE BUS A/B: Sustained output at 118% nominal capacity for 36 consecutive hours. Stator temperature warning tripped three times; automatic breaker trip was manually jumpered by [[REDACTED]].',
      'EMERGENCY SHUTDOWN PROTOCOL: If main breaker is thrown during active core draw, auxiliary lighting will fail across Sectors 01–14 while deep-level containment batteries hold Sub-Level Zero for 45 minutes.',
      'ENGINEER NOTE: "Someone wired a bypass right around my safety interlock. If this grid goes dark at 03:00, nobody is walking out cleanly."',
    ],
    footnote: 'POWER DIVISION // HIGH-VOLTAGE ARCHIVE',
  },
  {
    id: 'doc_06_research_observation',
    code: 'DOC-06 // RES-204',
    title: 'Subject Observation Sheet — Bio-Resonance Drift',
    docType: 'Subject Observation Sheet',
    classification: 'SECRET // CHIMERA-0',
    department: 'Research Wing — Sector 06',
    author: 'Dr. Clara Sato',
    date: '1989-10-18',
    chronologicalOrder: 6,
    zone: 'research',
    sectorLabel: 'Research Wing',
    folderColorHex: 0x8ea0a8,
    x: 23.15,
    y: 0.88,
    z: -18.55,
    facing: -Math.PI / 2,
    teleportPos: { x: 21.5, z: -18.55, yaw: -Math.PI / 2 },
    dossierTags: ['documents', 'chimera', 'vance', 'julian'],
    paragraphs: [
      'OBSERVATION CYCLE 19: Exposure to Chimera-0 harmonic carrier induces rapid cellular hyper-metabolism followed by acute neural destabilization in 94% of test cohorts.',
      'OUTLIER COMPARISON: Subject 04 (Vance) exhibits extreme kinetic output under X-09 load but suffers cascading tissue stress. Subject 07 (Julian) exhibits rare phase-locked stability — [[REDACTED]] recommends halting X-09 trials immediately.',
      'MARGIN STAMP (RED INK — A. THORNE): "RECOMMENDATION OVERRULED. PROCEED TO SUB-LEVEL ZERO PROTOCOL."',
    ],
    footnote: 'BIO-LAB DIVISION // PROJECT CHIMERA-0',
  },
  {
    id: 'doc_07_archives_thorne',
    code: 'DOC-07 // ARC-001',
    title: 'Personnel Dossier — Dr. Aris Thorne',
    docType: 'Personnel File',
    classification: 'EYES ONLY',
    department: 'Research Archives — Sector 07',
    author: 'Facility Oversight Board',
    date: '1986-04-09',
    chronologicalOrder: 7,
    zone: 'archives',
    sectorLabel: 'Research Archives',
    folderColorHex: 0x7e4238,
    x: 29.7,
    y: 0.92,
    z: -13.85,
    facing: Math.PI,
    teleportPos: { x: 29.7, z: -15.6, yaw: Math.PI },
    dossierTags: ['documents', 'personnel', 'thorne', 'facility_history'],
    paragraphs: [
      'SUBJECT: THORNE, ARIS (Ph.D., Biophysics & High-Energy Resonance). Appointed Site 09 Facility Director in 1984 following the closure of [[REDACTED]] Directorate.',
      'PSYCHOLOGICAL EVALUATION (1988): Brilliant systems architect with exceptional tolerance for isolation. Evaluator notes "pronounced detachment from ethical review boards and willingness to treat containment incidents as acceptable experimental variables."',
      'CLEARANCE NOTE: Holds independent override keys to Sub-Level Zero Observation Sanctum and Vault Bulkhead Controls.',
    ],
    footnote: 'ARCHIVES MEZZANINE // CLASSIFIED PERSONNEL RECORD',
  },
  {
    id: 'doc_08_containment_incident',
    code: 'DOC-08 // CON-404',
    title: 'Security Incident Report — Level 4 Breach',
    docType: 'Security Incident Report',
    classification: 'MEDICAL ALERT',
    department: 'Containment Wing — Sector 08',
    author: 'Dr. N. Okafor, Chief Medical Officer',
    date: '1989-10-19',
    chronologicalOrder: 8,
    zone: 'containment',
    sectorLabel: 'Containment Wing',
    folderColorHex: 0x944038,
    x: 11.45,
    y: 2.48,
    z: -36.5,
    facing: Math.PI / 2,
    teleportPos: { x: 12.8, z: -36.5, yaw: Math.PI / 2 },
    dossierTags: ['documents', 'personnel', 'facility_history', 'chimera'],
    paragraphs: [
      'INCIDENT TIME: 01:18 HOURS. Three quarantine orderlies exposed during specimen transfer from Research Wing. Symptoms progressed from disorientation to violent motor hyperactivity in under 40 minutes.',
      'CONTAINMENT FAILURE: Positive-pressure air curtain dropped for 19 seconds during the 01:22 power surge. Secondary glass bulkhead held, but ventilation ducts connecting to [[REDACTED]] were not sealed in time.',
      'MEDICAL DIRECTIVE: Immediate facility-wide evacuation and thermal sterilization recommended. Awaiting Command confirmation.',
    ],
    footnote: 'LEVEL 4 QUARANTINE // MEDICAL LOG',
  },
  {
    id: 'doc_09_testing_xr9',
    code: 'DOC-09 // XR9-004',
    title: 'XR-9 Emitter — Four Harmonic Upgrade Paths',
    docType: 'Experiment Report',
    classification: 'CONFIDENTIAL',
    department: 'Central Testing Chamber — Sector 10',
    author: 'Dr. Clara Sato & Prototype Team',
    date: '1989-10-18',
    chronologicalOrder: 9,
    zone: 'testing',
    sectorLabel: 'Central Testing Chamber',
    folderColorHex: 0x4c7a88,
    x: 8.35,
    y: 0.88,
    z: -30.15,
    facing: -Math.PI / 2,
    teleportPos: { x: 6.7, z: -30.15, yaw: -Math.PI / 2 },
    dossierTags: ['documents', 'xr9'],
    paragraphs: [
      'PROTOTYPE DESIGNATION: XR-9 Resonance Emitter. Designed to counter unstable Chimera-0 bio-fields using modular harmonic crystal cores.',
      'FOUR EXPERIMENTAL TUNING PATHS: (1) BOREALIS — Cryogenic field dampener; (2) VOLTAIC — Arc-chain neural disruptor; (3) HELIOS — Thermal cauterization pulse; (4) SINGULARITY — Localized gravitational containment well.',
      'CALIBRATION NOTE: Final crystal alignment requires Bio-Kinetic Harvester charge cycles in Sub-Level Zero before assembly at the Testing Workbench.',
    ],
    footnote: 'PROTOTYPE BAY // XR-9 DEVELOPMENT ARCHIVE',
  },
  {
    id: 'doc_10_reactor_containment',
    code: 'DOC-10 // RCT-077',
    title: 'Reactor Fluctuation & Emergency Containment',
    docType: 'Maintenance Record',
    classification: 'MAINTENANCE LOG',
    department: 'Reactor Complex — Sector 11',
    author: 'Reactor Control Shift B',
    date: '1989-10-19',
    chronologicalOrder: 10,
    zone: 'reactor',
    sectorLabel: 'Reactor Complex',
    folderColorHex: 0x9c6b36,
    x: -8.1,
    y: 2.38,
    z: -51.3,
    facing: 0,
    teleportPos: { x: -8.1, z: -49.8, yaw: 0 },
    dossierTags: ['documents', 'facility_history'],
    paragraphs: [
      'CORE TELEMETRY (02:45): Harmonic feedback spikes detected on Lower Bus 09. Coolant flow pressure oscillating between 82% and 134% without operator input.',
      'CONTAINMENT PROCEDURE: Manual coolant purge valves along the Maintenance Tunnels must remain accessible. Do NOT allow lower-level siphons to exceed 125% draw during lockdown.',
      'FINAL ENTRY (03:15): "Sub-Level Zero just pulled full bus load. Automatic scram rejected by Sanctum Override. God help us."',
    ],
    footnote: 'REACTOR CONTROL WEST // THERMAL ARCHIVE',
  },
  {
    id: 'doc_11_exterior_evac',
    code: 'DOC-11 // EVAC-09',
    title: 'Facility Evacuation & Surface Lockdown Order',
    docType: 'Evacuation Procedure',
    classification: 'CONFIDENTIAL',
    department: 'Surface Compound — Sector 12',
    author: 'Site 09 Command',
    date: '1989-10-19',
    chronologicalOrder: 11,
    zone: 'exterior',
    sectorLabel: 'Surface Compound',
    folderColorHex: 0x626c58,
    x: -0.45,
    y: 2.63,
    z: 28.75,
    facing: Math.PI,
    teleportPos: { x: 0.0, z: 27.1, yaw: Math.PI },
    dossierTags: ['documents', 'facility_history'],
    paragraphs: [
      'PROTOCOL BLACKOUT (03:14): Surface convoy departure halted by order of [[REDACTED]]. All perimeter gates sealed; transport trucks immobilized at Checkpoint North.',
      'EVACUATION STANDING ORDER: Surviving surface personnel are to hold the exterior watchtower until extraction team arrives. Do NOT re-enter the subterranean shafts without full breathing apparatus.',
      'UNSENT RADIO DRAFT: "Comms mast damaged in the power surge. No response from Barracks or Lab 01 since 03:17."',
    ],
    footnote: 'SURFACE CHECKPOINT // EMERGENCY DIRECTIVE',
  },
  {
    id: 'doc_12_warehouse_transfer',
    code: 'DOC-12 // LOG-X12',
    title: 'Missing Equipment Report — Canisters X-09 & X-12',
    docType: 'Security Incident Report',
    classification: 'SECRET // CHIMERA-0',
    department: 'Industrial Warehouse — Sector 14',
    author: 'Sgt. D. Mercer & Warehouse Clerk',
    date: '1989-10-19',
    chronologicalOrder: 12,
    zone: 'warehouse',
    sectorLabel: 'Industrial Warehouse',
    folderColorHex: 0x8e6b44,
    x: 42.15,
    y: 2.88,
    z: 12.6,
    facing: -Math.PI / 2,
    teleportPos: { x: 40.5, z: 12.6, yaw: -Math.PI / 2 },
    dossierTags: ['documents', 'chimera', 'thorne'],
    paragraphs: [
      'INVENTORY DISCREPANCY (02:50): Two reinforced cryogenic stasis canisters — Serial X-09 (Kinetic Catalyst) and Serial X-12 (Harmonic Stabilizer) — missing from Cage B-4.',
      'CHAIN OF CUSTODY: Security lock bypassed using Master Override Key #001 (Assigned: Dr. Aris Thorne). No armed escort logged.',
      'CLERK NOTE: "Crate seals were cut with a maintenance torch. Whoever took X-09 and X-12 headed straight for the lower freight corridor."',
    ],
    footnote: 'WAREHOUSE CATWALK // LOGISTICS AUDIT',
  },
  {
    id: 'doc_13_slz_vance',
    code: 'DOC-13 // SLZ-04',
    title: 'Subject 04 — Vance (X-09 Containment Record)',
    docType: 'Subject Observation Sheet',
    classification: 'EYES ONLY',
    department: 'Sub-Level Zero — Cell A',
    author: 'Dr. Aris Thorne',
    date: '1989-10-19',
    chronologicalOrder: 13,
    zone: 'sublevel_zero',
    sectorLabel: 'Sub-Level Zero (Cell A)',
    folderColorHex: 0x8a4832,
    x: 28.8,
    y: -7.02,
    z: -73.05,
    facing: Math.PI,
    needsShelf: true,
    teleportPos: { x: 28.8, z: -74.6, yaw: 0 },
    dossierTags: ['documents', 'vance', 'chimera', 'thorne'],
    paragraphs: [
      'SUBJECT 04 (VANCE): Former facility security specialist voluntarily—later involuntarily—assigned to X-09 kinetic infusion trials after resisting [[REDACTED]].',
      'CONTAINMENT STATUS: Cell A reinforced polycarbonate locks holding at 84% tolerance. Subject remains lucid between surge episodes and repeatedly warns personnel away from Dr. Thorne’s Sanctum.',
      'THORNE ANNOTATION: "X-09 resonance exceeds biological equilibrium. Should Cell A interlocks fail during Harvester discharge, Subject 04 will enter irreversible kinetic overload."',
    ],
    footnote: 'SUB-LEVEL ZERO // CONTAINMENT CELL A',
  },
  {
    id: 'doc_14_slz_julian',
    code: 'DOC-14 // SLZ-07',
    title: 'Subject 07 — Julian (X-12 Harmonic Profile)',
    docType: 'Subject Observation Sheet',
    classification: 'EYES ONLY',
    department: 'Sub-Level Zero — Cell B',
    author: 'Dr. Aris Thorne',
    date: '1989-10-19',
    chronologicalOrder: 14,
    zone: 'sublevel_zero',
    sectorLabel: 'Sub-Level Zero (Cell B)',
    folderColorHex: 0x3b6c7a,
    x: 13.5,
    y: -7.02,
    z: -73.05,
    facing: Math.PI,
    needsShelf: true,
    teleportPos: { x: 13.5, z: -74.6, yaw: 0 },
    dossierTags: ['documents', 'julian', 'chimera', 'thorne'],
    paragraphs: [
      'SUBJECT 07 (JULIAN): Unique neural harmonic baseline discovered during initial Chimera-0 screening. Unlike Subject 04, Julian suppresses cascade drift without external dampeners.',
      'OBSERVATION NOTE: Cell B intercom left active at low gain. Subject 07 has deduced the connection between the Bio-Kinetic Harvesters and the Sanctum containment pylon.',
      'THORNE ANNOTATION: "Subject 07 proves X-12 ascension is achievable without cognitive collapse. Keep Cell B sealed until the Observation Sanctum apparatus reaches full charge."',
    ],
    footnote: 'SUB-LEVEL ZERO // CONTAINMENT CELL B',
  },
];

// =============================================================================
// 3D VISUAL BUILDERS & WORLD STORYTELLING MANAGER
// =============================================================================

interface AudioLogStationRuntime {
  def: AudioLogDef;
  group: THREE.Group;
  reelLeft: THREE.Mesh;
  reelRight: THREE.Mesh;
  ledMat: THREE.MeshStandardMaterial;
}

interface DocumentPropRuntime {
  def: FacilityDocumentDef;
  group: THREE.Group;
  accentMat: THREE.MeshStandardMaterial;
}

function makeDocumentCoverTexture(code: string, classification: DocumentClassification): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Aged Cold-War paper/manila face
    ctx.fillStyle = '#ddd3b8';
    ctx.fillRect(0, 0, 256, 320);

    // Subtle wear border & stain
    ctx.strokeStyle = 'rgba(42, 34, 24, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 240, 304);

    // Top header band
    ctx.fillStyle = '#20262b';
    ctx.fillRect(16, 18, 224, 30);
    ctx.fillStyle = '#e8eef2';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('SITE 09 // ARCHIVE', 24, 38);

    // Classification stamp
    const isRed =
      classification === 'EYES ONLY' ||
      classification === 'SECRET // CHIMERA-0' ||
      classification === 'MEDICAL ALERT';
    ctx.save();
    ctx.translate(128, 92);
    ctx.rotate(-0.08);
    ctx.strokeStyle = isRed ? '#a82620' : '#3a4a58';
    ctx.lineWidth = 3;
    ctx.strokeRect(-96, -18, 192, 36);
    ctx.fillStyle = isRed ? '#a82620' : '#3a4a58';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(classification, 0, 5);
    ctx.restore();

    // Code line
    ctx.fillStyle = '#262b30';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(code, 20, 142);

    // Clean typed-text line blocks + one redaction bar
    ctx.fillStyle = 'rgba(36, 40, 44, 0.55)';
    for (let i = 0; i < 7; i++) {
      const y = 164 + i * 18;
      if (i === 3) {
        ctx.fillStyle = '#15181c';
        ctx.fillRect(20, y - 8, 148, 11);
        ctx.fillStyle = 'rgba(36, 40, 44, 0.55)';
      } else {
        ctx.fillRect(20, y - 5, 190 - (i % 3) * 28, 5);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class WorldStorytellingManager {
  private readonly scene: THREE.Scene;
  private readonly sound: SoundEngine;
  private readonly captions: DialogueCaptionController;

  private readonly rootGroup: THREE.Group;
  private readonly microDetailGroup: THREE.Group;
  private readonly audioStations: AudioLogStationRuntime[] = [];
  private readonly docProps: DocumentPropRuntime[] = [];

  // Shared lightweight geometries & materials (minimizes draw calls & memory)
  private readonly tapeDeckMat: THREE.MeshStandardMaterial;
  private readonly tapeFaceMat: THREE.MeshStandardMaterial;
  private readonly tapeReelMat: THREE.MeshStandardMaterial;
  private readonly shelfMat: THREE.MeshStandardMaterial;

  // Discovery & Playback state
  private readonly discoveredAudioLogs = new Set<string>();
  private readonly discoveredDocuments = new Set<string>();
  private activeAudioLog: AudioLogDef | null = null;
  private activeAudioElement: HTMLAudioElement | null = null;
  private activeAudioElapsed = 0;
  private activeSegmentIndex = -1;
  private activeDocument: FacilityDocumentDef | null = null;

  // Facility Reactivity & Environmental Events state
  private autoEventsEnabled = true;
  private nextEventCooldown = 24.0;
  private lastEventKind: EnvironmentalEventKind | null = null;
  private lastEvent: EnvironmentalEventRecord | null = null;
  private readonly eventHistory: EnvironmentalEventRecord[] = [];
  private elapsedMatchSec = 0;
  private flickerPulseTimer = 0;
  private currentPreset: GraphicsPresetId = 'ultra';

  // HUD / UI callbacks
  private onDiscoveryChanged: (() => void) | null = null;
  private onDocumentOpenRequest: ((doc: FacilityDocumentDef) => void) | null = null;

  // Compact Audio Log HUD DOM refs
  private elAudioHud: HTMLElement | null = null;
  private elAudioSpeaker: HTMLElement | null = null;
  private elAudioTitle: HTMLElement | null = null;
  private elAudioBar: HTMLElement | null = null;
  private elAudioTime: HTMLElement | null = null;

  constructor(opts: {
    scene: THREE.Scene;
    sound: SoundEngine;
    captions: DialogueCaptionController;
    onDiscoveryChanged?: () => void;
    onDocumentOpenRequest?: (doc: FacilityDocumentDef) => void;
  }) {
    this.scene = opts.scene;
    this.sound = opts.sound;
    this.captions = opts.captions;
    this.onDiscoveryChanged = opts.onDiscoveryChanged ?? null;
    this.onDocumentOpenRequest = opts.onDocumentOpenRequest ?? null;

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'Phase6718_WorldStorytelling';
    this.scene.add(this.rootGroup);

    this.microDetailGroup = new THREE.Group();
    this.microDetailGroup.name = 'Phase6718_GroundedMicroDetails';
    this.rootGroup.add(this.microDetailGroup);

    this.tapeDeckMat = new THREE.MeshStandardMaterial({
      color: 0x262c32,
      roughness: 0.58,
      metalness: 0.52,
    });
    this.tapeFaceMat = new THREE.MeshStandardMaterial({
      color: 0x3b4248,
      roughness: 0.48,
      metalness: 0.42,
    });
    this.tapeReelMat = new THREE.MeshStandardMaterial({
      color: 0xb8a682,
      roughness: 0.45,
      metalness: 0.35,
    });
    this.shelfMat = new THREE.MeshStandardMaterial({
      color: 0x2b3138,
      roughness: 0.65,
      metalness: 0.55,
    });

    this.buildAudioLogStations();
    this.buildDocumentProps();
    this.buildPurposefulMicroDetails();
    this.bindAudioHudDom();
  }

  private bindAudioHudDom(): void {
    this.elAudioHud = document.getElementById('audio-log-hud');
    this.elAudioSpeaker = document.getElementById('audio-log-hud-speaker');
    this.elAudioTitle = document.getElementById('audio-log-hud-title');
    this.elAudioBar = document.getElementById('audio-log-hud-bar');
    this.elAudioTime = document.getElementById('audio-log-hud-time');
    const stopBtn = document.getElementById('audio-log-hud-stop');
    if (stopBtn) {
      stopBtn.onclick = (e) => {
        e.stopPropagation();
        this.stopActiveAudioLog(true);
      };
    }
  }

  private buildAudioLogStations(): void {
    const bodyGeo = new THREE.BoxGeometry(0.36, 0.12, 0.24);
    const faceGeo = new THREE.BoxGeometry(0.32, 0.02, 0.18);
    const reelGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.022, 12);
    const ledGeo = new THREE.BoxGeometry(0.036, 0.022, 0.022);
    const shelfGeo = new THREE.BoxGeometry(0.54, 0.04, 0.36);

    for (const def of AUDIO_LOG_DEFS) {
      const g = new THREE.Group();
      g.name = `AudioLog_${def.id}`;
      g.position.set(def.x, def.y, def.z);
      g.rotation.y = def.facing;

      if (def.needsShelf) {
        const shelf = new THREE.Mesh(shelfGeo, this.shelfMat);
        shelf.position.set(0, -0.02, 0);
        g.add(shelf);
      }

      const body = new THREE.Mesh(bodyGeo, this.tapeDeckMat);
      body.position.set(0, 0.06, 0);
      g.add(body);

      const face = new THREE.Mesh(faceGeo, this.tapeFaceMat);
      face.position.set(0, 0.125, 0.01);
      g.add(face);

      const reelL = new THREE.Mesh(reelGeo, this.tapeReelMat);
      reelL.position.set(-0.075, 0.14, -0.01);
      const reelR = new THREE.Mesh(reelGeo, this.tapeReelMat);
      reelR.position.set(0.075, 0.14, -0.01);
      g.add(reelL, reelR);

      // Subtle, grounded indicator LED (warm amber when undiscovered, muted green once played)
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xe6a63c,
        emissive: 0xc98424,
        emissiveIntensity: 0.72,
        roughness: 0.3,
      });
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(0.125, 0.085, 0.122);
      g.add(led);

      this.rootGroup.add(g);
      this.audioStations.push({
        def,
        group: g,
        reelLeft: reelL,
        reelRight: reelR,
        ledMat,
      });
    }
  }

  private buildDocumentProps(): void {
    const folderGeo = new THREE.BoxGeometry(0.28, 0.018, 0.35);
    const pageGeo = new THREE.PlaneGeometry(0.24, 0.30);
    const shelfGeo = new THREE.BoxGeometry(0.50, 0.036, 0.42);

    for (const def of FACILITY_DOCUMENT_DEFS) {
      const g = new THREE.Group();
      g.name = `FacilityDoc_${def.id}`;
      g.position.set(def.x, def.y, def.z);
      g.rotation.y = def.facing + 0.12;

      if (def.needsShelf) {
        const shelf = new THREE.Mesh(shelfGeo, this.shelfMat);
        shelf.position.set(0, -0.02, 0);
        g.add(shelf);
      }

      const folderMat = new THREE.MeshStandardMaterial({
        color: def.folderColorHex,
        roughness: 0.86,
        metalness: 0.04,
      });
      const folder = new THREE.Mesh(folderGeo, folderMat);
      folder.position.set(0, 0.009, 0);
      g.add(folder);

      const coverTex = makeDocumentCoverTexture(def.code, def.classification);
      const pageMat = new THREE.MeshStandardMaterial({
        map: coverTex,
        emissive: 0x302b20,
        emissiveIntensity: 0.18,
        roughness: 0.88,
        metalness: 0.02,
      });
      const page = new THREE.Mesh(pageGeo, pageMat);
      page.rotation.x = -Math.PI / 2;
      page.position.set(0, 0.02, 0);
      g.add(page);

      this.rootGroup.add(g);
      this.docProps.push({
        def,
        group: g,
        accentMat: pageMat,
      });
    }
  }

  /**
   * Adds restrained, grounded Cold-War micro-details on existing benches & shelves
   * (abandoned thermos, field clipboard, ID lanyard tray, calibration calipers)
   * with zero collision and hidden automatically on Potato preset to save draw calls.
   */
  private buildPurposefulMicroDetails(): void {
    const thermosMat = new THREE.MeshStandardMaterial({ color: 0x3b4d42, roughness: 0.55, metalness: 0.45 });
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xc8c2b4, roughness: 0.72, metalness: 0.08 });
    const badgeMat = new THREE.MeshStandardMaterial({ color: 0xd8d4c6, roughness: 0.65, metalness: 0.05 });
    const toolboxMat = new THREE.MeshStandardMaterial({ color: 0x8a3228, roughness: 0.58, metalness: 0.42 });

    const thermosGeo = new THREE.CylinderGeometry(0.042, 0.044, 0.22, 10);
    const cupGeo = new THREE.CylinderGeometry(0.036, 0.032, 0.075, 10);
    const badgeGeo = new THREE.BoxGeometry(0.08, 0.006, 0.055);
    const toolboxGeo = new THREE.BoxGeometry(0.38, 0.16, 0.18);

    // 1. Starting Lab — abandoned steel thermos & staff ID badge on west bench
    const labThermos = new THREE.Mesh(thermosGeo, thermosMat);
    labThermos.position.set(-4.05, 0.96 + 0.11, -3.52);
    const labBadge = new THREE.Mesh(badgeGeo, badgeMat);
    labBadge.position.set(-4.22, 0.96 + 0.004, -3.45);
    labBadge.rotation.y = 0.38;
    this.microDetailGroup.add(labThermos, labBadge);

    // 2. Barracks — abandoned mess cup on mess table
    const barCup = new THREE.Mesh(cupGeo, cupMat);
    barCup.position.set(8.15, 0.82 + 0.038, -8.22);
    this.microDetailGroup.add(barCup);

    // 3. Auxiliary Research — specimen folder & thermos on NW bench
    const auxThermos = new THREE.Mesh(thermosGeo, thermosMat);
    auxThermos.position.set(-14.2, 0.90 + 0.11, 45.75);
    this.microDetailGroup.add(auxThermos);

    // 4. Reactor Complex — maintenance toolbox next to west control console (elevated platform y=1.50)
    const rctBox = new THREE.Mesh(toolboxGeo, toolboxMat);
    rctBox.position.set(-6.85, 1.50 + 0.08, -51.65);
    rctBox.rotation.y = 0.18;
    this.microDetailGroup.add(rctBox);

    // 5. Sub-Level Zero Ops — abandoned director's mug near tape core
    const slzCup = new THREE.Mesh(cupGeo, cupMat);
    slzCup.position.set(33.25, -6.88 + 0.038, -86.18);
    this.microDetailGroup.add(slzCup);
  }

  public setGraphicsPreset(preset: GraphicsPresetId): void {
    this.currentPreset = preset;
    // Hide secondary non-essential micro-details on Potato to preserve maximum frame rate
    this.microDetailGroup.visible = preset !== 'potato';
  }

  // ===========================================================================
  // INTERACTION QUERIES
  // ===========================================================================

  public getAudioStations(): ReadonlyArray<AudioLogDef> {
    return AUDIO_LOG_DEFS;
  }

  public getDocuments(): ReadonlyArray<FacilityDocumentDef> {
    return FACILITY_DOCUMENT_DEFS;
  }

  public isAudioLogDiscovered(id: string): boolean {
    return this.discoveredAudioLogs.has(id);
  }

  public isDocumentDiscovered(id: string): boolean {
    return this.discoveredDocuments.has(id);
  }

  public getActiveAudioLog(): AudioLogDef | null {
    return this.activeAudioLog;
  }

  public getActiveDocument(): FacilityDocumentDef | null {
    return this.activeDocument;
  }

  // ===========================================================================
  // AUDIO LOG PLAYBACK (NON-OVERLAPPING, NON-BLOCKING, CAPTION-SYNCHRONIZED)
  // ===========================================================================

  public interactWithAudioLog(id: string): boolean {
    const def = AUDIO_LOG_DEFS.find((l) => l.id === id);
    if (!def) return false;

    // Prevent restarting or overlapping an active recording:
    // If this exact tape is already playing, allow toggling stop cleanly;
    // if a different tape is playing, stop it first cleanly before starting the new one.
    if (this.activeAudioLog) {
      if (this.activeAudioLog.id === def.id) {
        this.stopActiveAudioLog(true);
        return true;
      }
      this.stopActiveAudioLog(false);
    }

    return this.playAudioLog(def.id);
  }

  public playAudioLog(id: string): boolean {
    const def = AUDIO_LOG_DEFS.find((l) => l.id === id);
    if (!def) return false;

    // Guarantee zero overlap
    if (this.activeAudioLog) {
      this.stopActiveAudioLog(false);
    }

    const newlyDiscovered = !this.discoveredAudioLogs.has(def.id);
    this.discoveredAudioLogs.add(def.id);
    this.updateStationVisualState(def.id);

    this.activeAudioLog = def;
    this.activeAudioElapsed = 0;
    this.activeSegmentIndex = -1;

    this.sound.playTapeClick(true);
    this.sound.setDialogueDucking(true);

    // Start HTMLAudioElement playback (respects Master/Dialogue/Muted settings)
    try {
      const audio = new Audio(def.audioUrl);
      audio.preload = 'auto';
      const vol = this.sound.isMuted()
        ? 0
        : Math.max(0, Math.min(1, this.sound.getDialogueVolume() * this.sound.getMasterVolume()));
      audio.volume = vol;
      audio.muted = this.sound.isMuted();
      this.activeAudioElement = audio;
      audio.play().catch(() => {
        // Headless/autoplay fallback: caption timeline still progresses cleanly via dt
      });
    } catch {
      this.activeAudioElement = null;
    }

    // Immediately show first subtitle segment
    this.syncActiveAudioCaptions();
    this.updateAudioHudDom();

    if (newlyDiscovered) {
      this.onDiscoveryChanged?.();
    }
    return true;
  }

  public stopActiveAudioLog(playClick = false): void {
    if (!this.activeAudioLog) return;
    const prevId = this.activeAudioLog.id;
    this.activeAudioLog = null;
    this.activeAudioElapsed = 0;
    this.activeSegmentIndex = -1;

    if (this.activeAudioElement) {
      try {
        this.activeAudioElement.pause();
        this.activeAudioElement.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeAudioElement = null;
    }

    this.sound.setDialogueDucking(false);
    if (playClick) {
      this.sound.playTapeClick(false);
    }

    // Clear only gameplay captions if the currently shown caption belongs to this audio log
    const snap = this.captions.getSnapshot();
    if (snap.activeId && snap.activeId.startsWith(`audiolog_${prevId}`)) {
      this.captions.clear('gameplay');
    }
    this.updateAudioHudDom();
  }

  public setPaused(paused: boolean): void {
    if (!this.activeAudioElement) return;
    try {
      if (paused) {
        if (!this.activeAudioElement.paused) this.activeAudioElement.pause();
      } else if (this.activeAudioLog && !this.sound.isMuted()) {
        this.activeAudioElement.play().catch(() => {});
      }
    } catch {
      // ignore
    }
  }

  public syncAudioVolume(): void {
    if (!this.activeAudioElement) return;
    const muted = this.sound.isMuted();
    this.activeAudioElement.muted = muted;
    this.activeAudioElement.volume = muted
      ? 0
      : Math.max(0, Math.min(1, this.sound.getDialogueVolume() * this.sound.getMasterVolume()));
  }

  private syncActiveAudioCaptions(): void {
    if (!this.activeAudioLog) return;
    const def = this.activeAudioLog;
    const t = this.activeAudioElapsed;

    for (let i = 0; i < def.segments.length; i++) {
      const seg = def.segments[i];
      if (t >= seg.startSec && t < seg.endSec) {
        if (this.activeSegmentIndex !== i) {
          this.activeSegmentIndex = i;
          this.captions.show({
            id: `audiolog_${def.id}_${i}`,
            speaker: def.speaker,
            speakerName: def.speakerName,
            text: seg.text,
            durationSec: Math.max(1.5, seg.endSec - t + 0.35),
            context: 'gameplay',
            priority: 2, // Higher than ambient (1), lower than cinematics/bosses (3+)
          });
        }
        return;
      }
    }
  }

  private updateAudioHudDom(): void {
    if (!this.elAudioHud) return;
    if (!this.activeAudioLog) {
      this.elAudioHud.classList.remove('visible');
      return;
    }
    this.elAudioHud.classList.add('visible');
    if (this.elAudioSpeaker) {
      this.elAudioSpeaker.textContent = `${this.activeAudioLog.code} // ${this.activeAudioLog.speakerName}`;
    }
    if (this.elAudioTitle) {
      this.elAudioTitle.textContent = this.activeAudioLog.title;
    }
    const pct = Math.max(0, Math.min(100, (this.activeAudioElapsed / Math.max(1, this.activeAudioLog.durationSec)) * 100));
    if (this.elAudioBar) {
      this.elAudioBar.style.width = `${pct.toFixed(1)}%`;
    }
    if (this.elAudioTime) {
      const cur = Math.min(this.activeAudioLog.durationSec, this.activeAudioElapsed);
      const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
      this.elAudioTime.textContent = `${fmt(cur)} / ${fmt(this.activeAudioLog.durationSec)}`;
    }
  }

  private updateStationVisualState(id: string): void {
    const st = this.audioStations.find((s) => s.def.id === id);
    if (!st) return;
    const discovered = this.discoveredAudioLogs.has(id);
    if (discovered) {
      st.ledMat.color.setHex(0x64d89a);
      st.ledMat.emissive.setHex(0x2e8c5c);
      st.ledMat.emissiveIntensity = 0.55;
    } else {
      st.ledMat.color.setHex(0xe6a63c);
      st.ledMat.emissive.setHex(0xc98424);
      st.ledMat.emissiveIntensity = 0.72;
    }
  }

  // ===========================================================================
  // CLASSIFIED DOCUMENTS
  // ===========================================================================

  public interactWithDocument(id: string): FacilityDocumentDef | null {
    const def = FACILITY_DOCUMENT_DEFS.find((d) => d.id === id);
    if (!def) return null;

    const newlyDiscovered = !this.discoveredDocuments.has(def.id);
    this.discoveredDocuments.add(def.id);
    this.activeDocument = def;
    this.sound.playPaperRustle();

    if (newlyDiscovered) {
      this.onDiscoveryChanged?.();
    }
    this.onDocumentOpenRequest?.(def);
    return def;
  }

  public closeDocumentViewer(): void {
    if (!this.activeDocument) return;
    this.activeDocument = null;
    this.sound.playPaperRustle();
  }

  public unlockAllDiscoveriesDev(): void {
    for (const log of AUDIO_LOG_DEFS) {
      this.discoveredAudioLogs.add(log.id);
      this.updateStationVisualState(log.id);
    }
    for (const doc of FACILITY_DOCUMENT_DEFS) {
      this.discoveredDocuments.add(doc.id);
    }
    this.onDiscoveryChanged?.();
  }

  // ===========================================================================
  // CONTROLLED FACILITY REACTIVITY & ENVIRONMENTAL EVENTS
  // ===========================================================================

  public setAutoEventsEnabled(enabled: boolean): void {
    this.autoEventsEnabled = Boolean(enabled);
  }

  public triggerEnvironmentalEvent(
    kind: EnvironmentalEventKind,
    zone: ZoneId,
    round: number,
    manual = false
  ): EnvironmentalEventRecord {
    const pan = (Math.random() * 2 - 1) * 0.65;
    const roundIntensity = Math.min(1.15, 0.78 + Math.max(0, round - 1) * 0.04);

    this.sound.playSpatialEnvironmentalCue(kind, pan, roundIntensity);

    if (kind === 'fluorescent_flicker' && this.currentPreset !== 'potato' && this.currentPreset !== 'low') {
      this.flickerPulseTimer = 0.42;
    }

    const descriptions: Record<EnvironmentalEventKind, string> = {
      distant_machinery: 'Distant industrial machinery cycling behind facility walls',
      fluorescent_flicker: 'Subtle overhead ballast flicker',
      emergency_indicator: 'Low-priority status relay pulse',
      pa_radio_fragment: 'Distant muffled PA chime & radio carrier static',
      display_state_shift: 'CRT console degauss & telemetry shift',
      sealed_bulkhead_knock: 'Muffled mechanical impact behind sealed lower bulkhead',
    };

    const rec: EnvironmentalEventRecord = {
      kind,
      zone,
      round,
      timestampSec: Number(this.elapsedMatchSec.toFixed(1)),
      description: descriptions[kind],
    };

    this.lastEventKind = kind;
    this.lastEvent = rec;
    this.eventHistory.push(rec);
    if (this.eventHistory.length > 24) {
      this.eventHistory.shift();
    }

    if (!manual) {
      // Round-scaled cooldown with variation to prevent obvious loops
      const presetMult =
        this.currentPreset === 'potato'
          ? 1.45
          : this.currentPreset === 'low'
            ? 1.25
            : this.currentPreset === 'medium'
              ? 1.1
              : 1.0;
      const baseMin = Math.max(15, 30 - round * 1.3);
      const baseSpan = Math.max(10, 18 - round * 0.5);
      this.nextEventCooldown = (baseMin + Math.random() * baseSpan) * presetMult;
    }

    return rec;
  }

  private pickContextualEventForZone(zone: ZoneId, round: number): EnvironmentalEventKind {
    let pool: EnvironmentalEventKind[];
    switch (zone) {
      case 'power':
      case 'reactor':
      case 'loading':
      case 'warehouse':
        pool = ['distant_machinery', 'fluorescent_flicker', 'emergency_indicator'];
        break;
      case 'tunnels':
      case 'service_tunnel':
        pool = round >= 3
          ? ['distant_machinery', 'sealed_bulkhead_knock', 'fluorescent_flicker']
          : ['distant_machinery', 'fluorescent_flicker'];
        break;
      case 'barracks':
      case 'ops':
      case 'security_annex':
      case 'exterior':
        pool = ['pa_radio_fragment', 'fluorescent_flicker', 'emergency_indicator'];
        break;
      case 'research':
      case 'lab':
      case 'archives':
      case 'aux_research':
      case 'testing':
        pool = ['display_state_shift', 'fluorescent_flicker', 'emergency_indicator'];
        break;
      case 'containment':
      case 'sublevel_zero':
        pool = round >= 2
          ? ['sealed_bulkhead_knock', 'display_state_shift', 'emergency_indicator']
          : ['display_state_shift', 'emergency_indicator'];
        break;
      default:
        pool = ['fluorescent_flicker', 'distant_machinery'];
        break;
    }

    // Avoid repeating the exact same event back-to-back
    const filtered = pool.filter((k) => k !== this.lastEventKind);
    const candidates = filtered.length > 0 ? filtered : pool;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  // ===========================================================================
  // PER-FRAME UPDATE (LIGHTWEIGHT, PRESET-SCALED)
  // ===========================================================================

  public update(
    dt: number,
    zone: ZoneId,
    round: number,
    cinematicActive: boolean
  ): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.elapsedMatchSec += dt;

    // 1. Update active Audio Log playback & synchronized subtitles
    if (this.activeAudioLog) {
      // Stop cleanly if a full cinematic takes over
      if (cinematicActive) {
        this.stopActiveAudioLog(false);
      } else {
        if (this.activeAudioElement && !this.activeAudioElement.paused && Number.isFinite(this.activeAudioElement.currentTime)) {
          this.activeAudioElapsed = Math.max(this.activeAudioElapsed + dt, this.activeAudioElement.currentTime);
        } else {
          this.activeAudioElapsed += dt;
        }
        this.syncAudioVolume();
        this.syncActiveAudioCaptions();
        this.updateAudioHudDom();

        // Spin tape reels on Ultra & Medium presets while this recorder is active
        if (this.currentPreset === 'ultra' || this.currentPreset === 'medium') {
          const st = this.audioStations.find((s) => s.def.id === this.activeAudioLog?.id);
          if (st) {
            st.reelLeft.rotation.y += dt * 3.4;
            st.reelRight.rotation.y += dt * 3.4;
          }
        }

        if (this.activeAudioElapsed >= this.activeAudioLog.durationSec + 0.35) {
          this.stopActiveAudioLog(true);
        }
      }
    }

    // 2. Subtle atmospheric flicker timer (no dynamic lights, no shader recompile)
    if (this.flickerPulseTimer > 0) {
      this.flickerPulseTimer = Math.max(0, this.flickerPulseTimer - dt);
    }

    // 3. Controlled Facility Reactivity cooldown tick (paused during cinematics or active audio log)
    if (this.autoEventsEnabled && !cinematicActive && !this.activeAudioLog) {
      this.nextEventCooldown -= dt;
      if (this.nextEventCooldown <= 0) {
        const kind = this.pickContextualEventForZone(zone, round);
        this.triggerEnvironmentalEvent(kind, zone, round, false);
      }
    }
  }

  public getSnapshot(): StorytellingDiscoverySnapshot {
    return {
      discoveredAudioLogIds: Array.from(this.discoveredAudioLogs),
      discoveredDocumentIds: Array.from(this.discoveredDocuments),
      totalAudioLogs: AUDIO_LOG_DEFS.length,
      totalDocuments: FACILITY_DOCUMENT_DEFS.length,
      activeAudioLogId: this.activeAudioLog?.id ?? null,
      activeAudioLogProgress: Number(this.activeAudioElapsed.toFixed(1)),
      activeAudioLogDuration: this.activeAudioLog?.durationSec ?? 0,
      activeDocumentId: this.activeDocument?.id ?? null,
      lastEvent: this.lastEvent,
      eventHistoryCount: this.eventHistory.length,
      nextEventCooldownSec: Number(Math.max(0, this.nextEventCooldown).toFixed(1)),
      autoEventsEnabled: this.autoEventsEnabled,
    };
  }

  public getEventHistory(): ReadonlyArray<EnvironmentalEventRecord> {
    return this.eventHistory;
  }

  /**
   * Clean match restart: stops any active recording, clears playback timers & event loops,
   * resets discoveries for a fresh run with zero audio or listener leaks.
   */
  public resetForNewMatch(): void {
    this.stopActiveAudioLog(false);
    this.activeDocument = null;
    this.discoveredAudioLogs.clear();
    this.discoveredDocuments.clear();
    for (const st of this.audioStations) {
      this.updateStationVisualState(st.def.id);
    }
    this.elapsedMatchSec = 0;
    this.nextEventCooldown = 24.0;
    this.lastEventKind = null;
    this.lastEvent = null;
    this.eventHistory.length = 0;
    this.flickerPulseTimer = 0;
    this.updateAudioHudDom();
  }
}
