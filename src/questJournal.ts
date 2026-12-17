import { BlackboxRuntimeState, getBlackboxStageLabel } from './blackboxQuest';
import { GenesisRuntimeSnapshot } from './protocolGenesis';
import { QuestHintBundle, QuestHintTier } from './questHints';
import {
  AUDIO_LOG_DEFS,
  AudioLogDef,
  DossierCategoryId,
  FACILITY_DOCUMENT_DEFS,
  FacilityDocumentDef,
} from './worldStorytelling';

/**
 * PROJECT AFTERMATH — PHASE 6.7.14 & PHASE 6.7.18
 * EXPANDED RECOVERED RESEARCH DOSSIER (QUEST JOURNAL) & DOCUMENT VIEWER
 *
 * Preserves 100% of existing Easter Egg progression tracking & 3-tier hints while
 * expanding the Quest Journal into an organized Cold-War research dossier covering:
 * - Active Protocols & 3-Tier Hints
 * - Recovered Audio Logs (chronological, with inline Play/Stop replay)
 * - Classified Documents (chronological, opens full Document Viewer)
 * - Personnel Records
 * - Facility History
 * - Project Chimera-0
 * - XR-9 Research
 * - Subject 04 — Vance
 * - Subject 07 — Julian
 * - Dr. Aris Thorne
 * - Completed Easter Egg Records
 */

export interface QuestJournalEntry {
  id: 'project_echo' | 'blackbox' | 'protocol_genesis';
  code: string;
  title: string;
  tierTag: string;
  status: 'locked' | 'available' | 'active' | 'completed';
  stageLabel: string;
  progressCurrent: number;
  progressMax: number;
  summary: string;
}

export interface QuestJournalInput {
  powerOn: boolean;
  echoStarted: boolean;
  echoCompleted: boolean;
  echoCluesFound: number;
  echoCluesTotal: number;
  blackbox: BlackboxRuntimeState;
  genesis: GenesisRuntimeSnapshot | null;
  vanceDefeated: boolean;
  thorneDefeated: boolean;
  hintBundle: QuestHintBundle | null;
  hintTier: QuestHintTier;
  hudTrackerVisible: boolean;
  // Phase 6.7.18 dossier state
  activeTab: DossierCategoryId;
  discoveredAudioLogIds: ReadonlySet<string>;
  discoveredDocumentIds: ReadonlySet<string>;
  activeAudioLogId: string | null;
}

export interface QuestJournalCallbacks {
  onSelectTier: (tier: QuestHintTier) => void;
  onSelectTab: (tab: DossierCategoryId) => void;
  onPlayOrStopAudioLog: (logId: string) => void;
  onOpenDocument: (docId: string) => void;
}

export const DOSSIER_TABS: ReadonlyArray<{ id: DossierCategoryId; label: string; shortLabel: string }> = [
  { id: 'protocols', label: 'ACTIVE PROTOCOLS', shortLabel: 'PROTOCOLS' },
  { id: 'audio_logs', label: 'RECOVERED AUDIO LOGS', shortLabel: 'AUDIO LOGS' },
  { id: 'documents', label: 'CLASSIFIED DOCUMENTS', shortLabel: 'DOCUMENTS' },
  { id: 'personnel', label: 'PERSONNEL RECORDS', shortLabel: 'PERSONNEL' },
  { id: 'facility_history', label: 'FACILITY HISTORY', shortLabel: 'HISTORY' },
  { id: 'chimera', label: 'PROJECT CHIMERA-0', shortLabel: 'CHIMERA-0' },
  { id: 'xr9', label: 'XR-9 RESEARCH', shortLabel: 'XR-9' },
  { id: 'vance', label: 'SUBJECT 04 — VANCE', shortLabel: 'VANCE' },
  { id: 'julian', label: 'SUBJECT 07 — JULIAN', shortLabel: 'JULIAN' },
  { id: 'thorne', label: 'DR. ARIS THORNE', shortLabel: 'THORNE' },
  { id: 'easter_eggs', label: 'EASTER EGG RECORDS', shortLabel: 'RECORDS' },
];

export function buildQuestJournalEntries(input: QuestJournalInput): QuestJournalEntry[] {
  // 1. PROJECT ECHO (Tier I — Archive Reconstruction)
  const echoStatus: QuestJournalEntry['status'] = input.echoCompleted
    ? 'completed'
    : input.echoStarted
      ? 'active'
      : 'available';
  const echoStageLabel = input.echoCompleted
    ? 'ARCHIVE RESTORED'
    : input.echoStarted
      ? input.echoCluesFound >= input.echoCluesTotal
        ? 'RETURN TO RESEARCH TERMINAL'
        : `RECOVER DOSSIERS (${input.echoCluesFound}/${input.echoCluesTotal})`
      : 'UNINITIATED // RESEARCH WING';

  const echoEntry: QuestJournalEntry = {
    id: 'project_echo',
    code: 'PROTOCOL 01',
    title: 'PROJECT ECHO',
    tierTag: 'ARCHIVE',
    status: echoStatus,
    stageLabel: echoStageLabel,
    progressCurrent: input.echoCompleted ? 3 : input.echoCluesFound,
    progressMax: Math.max(1, input.echoCluesTotal),
    summary: input.echoCompleted
      ? '03:17 shutdown record verified. Secondary archive channel unlocked.'
      : 'Investigate the Research Wing Archive Terminal to trace the 03:17 facility blackout.',
  };

  // 2. PROJECT ECHO: BLACKBOX (Tier II — Deep Telemetry)
  const bb = input.blackbox;
  const bbStatus: QuestJournalEntry['status'] = bb.completed
    ? 'completed'
    : bb.started
      ? 'active'
      : input.echoCompleted && input.powerOn
        ? 'available'
        : 'locked';
  const bbStageLabel = bb.completed
    ? 'BLACKBOX: DECRYPTED'
    : bb.started
      ? `STAGE ${bb.stage}/6 // ${getBlackboxStageLabel(bb)}`
      : input.echoCompleted
        ? input.powerOn
          ? 'READY AT RESEARCH TERMINAL'
          : 'REQUIRES MAIN FACILITY POWER'
        : 'LOCKED // COMPLETE PROJECT ECHO';

  const bbEntry: QuestJournalEntry = {
    id: 'blackbox',
    code: 'PROTOCOL 02',
    title: 'PROJECT ECHO: BLACKBOX',
    tierTag: 'TELEMETRY',
    status: bbStatus,
    stageLabel: bbStageLabel,
    progressCurrent: bb.completed ? 6 : bb.started ? bb.stage : 0,
    progressMax: 6,
    summary: bb.completed
      ? 'Transmission 03:16:42 decrypted. Sub-Level Zero operations channel verified.'
      : 'Trace Band 09 analog telemetry across the industrial wings to uncover diverted core power.',
  };

  // 3. PROTOCOL: GENESIS (Tier III — Main Easter Egg)
  const g = input.genesis;
  const genCompleted = Boolean(g && (g.stage >= 8 || input.thorneDefeated));
  const genActive = Boolean(g && g.activated && !genCompleted);
  const genAvailable = Boolean(bb.completed && input.powerOn && input.echoCompleted && !genActive && !genCompleted);
  const genStatus: QuestJournalEntry['status'] = genCompleted
    ? 'completed'
    : genActive
      ? 'active'
      : genAvailable
        ? 'available'
        : 'locked';
  const genStageNum = genCompleted ? 8 : g ? g.stage : 0;
  const genStageLabel = genCompleted
    ? 'SANCTUM STABILIZED // FINAL CHOICE READY'
    : genActive && g
      ? `STAGE ${Math.min(7, g.stage)}/7 // ${g.objectiveText.toUpperCase()}`
      : genAvailable
        ? 'READY // SUB-LEVEL ZERO MAIN TERMINAL'
        : 'LOCKED // DECRYPT BLACKBOX FIRST';

  const genEntry: QuestJournalEntry = {
    id: 'protocol_genesis',
    code: 'PROTOCOL 03',
    title: 'PROTOCOL: GENESIS',
    tierTag: 'CHIMERA-0',
    status: genStatus,
    stageLabel: genStageLabel,
    progressCurrent: genStageNum,
    progressMax: 8,
    summary: genCompleted
      ? 'CHIMERA-0 containment stabilized. Final Sanctum directive available.'
      : 'Descend into Sub-Level Zero, charge the Bio-Kinetic Harvesters, and confront the CHIMERA-0 directive.',
  };

  return [echoEntry, bbEntry, genEntry];
}

function appendRedactedParagraph(parent: HTMLElement, text: string): void {
  const p = document.createElement('p');
  p.className = 'doc-viewer-para';
  const parts = text.split('[[REDACTED]]');
  for (let i = 0; i < parts.length; i++) {
    if (parts[i]) {
      p.appendChild(document.createTextNode(parts[i]));
    }
    if (i < parts.length - 1) {
      const bar = document.createElement('span');
      bar.className = 'doc-redacted';
      bar.textContent = 'REDACTED';
      p.appendChild(bar);
    }
  }
  parent.appendChild(p);
}

export function renderDocumentViewerDom(doc: FacilityDocumentDef | null): void {
  const overlay = document.getElementById('doc-viewer-overlay');
  if (!overlay) return;
  if (!doc) {
    overlay.classList.remove('visible');
    return;
  }

  const elCode = document.getElementById('doc-v-code');
  const elStamp = document.getElementById('doc-v-stamp');
  const elTitle = document.getElementById('doc-v-title');
  const elMeta = document.getElementById('doc-v-meta');
  const elBody = document.getElementById('doc-v-body');
  const elFoot = document.getElementById('doc-v-foot');

  if (elCode) elCode.textContent = `${doc.code} // ${doc.docType.toUpperCase()}`;
  if (elStamp) {
    elStamp.textContent = doc.classification;
    const isCritical =
      doc.classification === 'EYES ONLY' ||
      doc.classification === 'SECRET // CHIMERA-0' ||
      doc.classification === 'MEDICAL ALERT';
    elStamp.classList.toggle('critical', isCritical);
  }
  if (elTitle) elTitle.textContent = doc.title;
  if (elMeta) {
    elMeta.textContent = `DEPT: ${doc.department}  |  AUTHOR: ${doc.author}  |  DATE: ${doc.date}`;
  }
  if (elBody) {
    elBody.innerHTML = '';
    for (const para of doc.paragraphs) {
      appendRedactedParagraph(elBody, para);
    }
  }
  if (elFoot) {
    elFoot.textContent = doc.footnote ?? 'SITE 09 // RECOVERED PHYSICAL RECORD';
  }

  overlay.classList.add('visible');
}

function renderAudioLogCard(
  log: AudioLogDef,
  discovered: boolean,
  isPlaying: boolean,
  onPlayOrStop: (id: string) => void
): HTMLElement {
  const card = document.createElement('div');
  card.className = `qj-card ${discovered ? (isPlaying ? 'status-active' : 'status-completed') : 'status-locked'}`;

  const head = document.createElement('div');
  head.className = 'qj-card-head';

  const left = document.createElement('div');
  left.className = 'qj-card-id';
  const code = document.createElement('span');
  code.className = 'qj-code';
  code.textContent = log.code;
  const title = document.createElement('span');
  title.className = 'qj-title';
  title.textContent = discovered ? log.title : '[UNRECOVERED AUDIO TAPE]';
  left.appendChild(code);
  left.appendChild(title);

  const right = document.createElement('div');
  right.className = 'qj-dossier-actions';

  if (discovered) {
    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = `dev-btn sm ${isPlaying ? 'accent' : ''}`;
    playBtn.textContent = isPlaying ? 'STOP TAPE' : 'PLAY TAPE';
    playBtn.onclick = (e) => {
      e.stopPropagation();
      onPlayOrStop(log.id);
    };
    right.appendChild(playBtn);
  } else {
    const badge = document.createElement('span');
    badge.className = 'qj-status-badge status-locked';
    badge.textContent = 'LOCKED';
    right.appendChild(badge);
  }

  head.appendChild(left);
  head.appendChild(right);
  card.appendChild(head);

  const stage = document.createElement('div');
  stage.className = 'qj-stage';
  stage.textContent = discovered
    ? `${log.speakerName} // ${log.role.toUpperCase()} // ${log.timestamp} // ${log.sectorLabel.toUpperCase()}`
    : `SECTOR SIGNAL DETECTED // ${log.sectorLabel.toUpperCase()}`;
  card.appendChild(stage);

  const summary = document.createElement('div');
  summary.className = 'qj-summary';
  summary.textContent = discovered
    ? log.summary
    : 'Locate and play this magnetic tape recorder in the facility to decrypt its contents.';
  card.appendChild(summary);

  return card;
}

function renderDocumentCard(
  doc: FacilityDocumentDef,
  discovered: boolean,
  onOpenDoc: (id: string) => void
): HTMLElement {
  const card = document.createElement('div');
  card.className = `qj-card ${discovered ? 'status-available' : 'status-locked'}`;

  const head = document.createElement('div');
  head.className = 'qj-card-head';

  const left = document.createElement('div');
  left.className = 'qj-card-id';
  const code = document.createElement('span');
  code.className = 'qj-code';
  code.textContent = doc.code;
  const title = document.createElement('span');
  title.className = 'qj-title';
  title.textContent = discovered ? doc.title : '[CLASSIFIED RECORD // UNDISCOVERED]';
  left.appendChild(code);
  left.appendChild(title);

  const right = document.createElement('div');
  right.className = 'qj-dossier-actions';
  if (discovered) {
    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'dev-btn sm';
    openBtn.textContent = 'READ FILE';
    openBtn.onclick = (e) => {
      e.stopPropagation();
      onOpenDoc(doc.id);
    };
    right.appendChild(openBtn);
  } else {
    const badge = document.createElement('span');
    badge.className = 'qj-status-badge status-locked';
    badge.textContent = 'LOCKED';
    right.appendChild(badge);
  }

  head.appendChild(left);
  head.appendChild(right);
  card.appendChild(head);

  const stage = document.createElement('div');
  stage.className = 'qj-stage';
  stage.textContent = discovered
    ? `${doc.classification} // ${doc.date} // ${doc.department.toUpperCase()}`
    : `PHYSICAL RECORD // ${doc.sectorLabel.toUpperCase()}`;
  card.appendChild(stage);

  const summary = document.createElement('div');
  summary.className = 'qj-summary';
  summary.textContent = discovered
    ? `${doc.docType} — Authored by ${doc.author}. Select READ FILE to inspect the full record.`
    : 'Inspect physical folders and clipboards in this sector to recover this record.';
  card.appendChild(summary);

  return card;
}

export function renderQuestJournalDom(
  input: QuestJournalInput,
  callbacks: QuestJournalCallbacks
): void {
  const tabsEl = document.getElementById('qj-tabs');
  const dossierBodyEl = document.getElementById('qj-dossier-body');
  const protocolsWrapEl = document.getElementById('qj-protocols-wrap');
  const listEl = document.getElementById('qj-protocol-list');
  const hintQuestEl = document.getElementById('qj-hint-quest');
  const hintBodyEl = document.getElementById('qj-hint-body');
  const trackerToggleBtn = document.getElementById('qj-btn-hud-tracker');
  const discoveryCountEl = document.getElementById('qj-discovery-count');

  const audioFound = input.discoveredAudioLogIds.size;
  const docsFound = input.discoveredDocumentIds.size;
  if (discoveryCountEl) {
    discoveryCountEl.textContent = `TAPES ${audioFound}/${AUDIO_LOG_DEFS.length}  •  FILES ${docsFound}/${FACILITY_DOCUMENT_DEFS.length}`;
  }

  if (trackerToggleBtn) {
    trackerToggleBtn.textContent = input.hudTrackerVisible ? 'HUD TRACKER: ON' : 'HUD TRACKER: OFF';
    trackerToggleBtn.classList.toggle('active', input.hudTrackerVisible);
  }

  // Render Dossier category tabs
  if (tabsEl) {
    tabsEl.innerHTML = '';
    for (const tab of DOSSIER_TABS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `qj-tab-btn${tab.id === input.activeTab ? ' active' : ''}`;
      btn.textContent = tab.shortLabel;
      btn.title = tab.label;
      btn.onclick = (e) => {
        e.stopPropagation();
        callbacks.onSelectTab(tab.id);
      };
      tabsEl.appendChild(btn);
    }
  }

  const isProtocolsTab = input.activeTab === 'protocols';
  if (protocolsWrapEl) {
    protocolsWrapEl.style.display = isProtocolsTab ? 'flex' : 'none';
  }
  if (dossierBodyEl) {
    dossierBodyEl.style.display = isProtocolsTab ? 'none' : 'flex';
  }

  // Always update Protocols + 3-Tier Hints when on Protocols tab
  if (isProtocolsTab) {
    if (listEl) {
      const entries = buildQuestJournalEntries(input);
      listEl.innerHTML = '';
      for (const entry of entries) {
        const pct = Math.max(0, Math.min(100, Math.round((entry.progressCurrent / entry.progressMax) * 100)));
        const card = document.createElement('div');
        card.className = `qj-card status-${entry.status}`;

        const head = document.createElement('div');
        head.className = 'qj-card-head';

        const left = document.createElement('div');
        left.className = 'qj-card-id';
        const code = document.createElement('span');
        code.className = 'qj-code';
        code.textContent = entry.code;
        const title = document.createElement('span');
        title.className = 'qj-title';
        title.textContent = entry.title;
        left.appendChild(code);
        left.appendChild(title);

        const badge = document.createElement('span');
        badge.className = `qj-status-badge status-${entry.status}`;
        badge.textContent =
          entry.status === 'completed'
            ? 'COMPLETED'
            : entry.status === 'active'
              ? 'ACTIVE'
              : entry.status === 'available'
                ? 'AVAILABLE'
                : 'LOCKED';

        head.appendChild(left);
        head.appendChild(badge);

        const stage = document.createElement('div');
        stage.className = 'qj-stage';
        stage.textContent = entry.stageLabel;

        const barWrap = document.createElement('div');
        barWrap.className = 'qj-progress-track';
        const barFill = document.createElement('div');
        barFill.className = 'qj-progress-fill';
        barFill.style.width = `${pct}%`;
        barWrap.appendChild(barFill);

        const summary = document.createElement('div');
        summary.className = 'qj-summary';
        summary.textContent = entry.summary;

        card.appendChild(head);
        card.appendChild(stage);
        card.appendChild(barWrap);
        card.appendChild(summary);
        listEl.appendChild(card);
      }
    }

    // Render intact 3-tier hint selector
    const tierButtons = document.querySelectorAll<HTMLButtonElement>('[data-qj-hint-tier]');
    tierButtons.forEach((btn) => {
      const t = Number(btn.dataset.qjHintTier ?? '0') as QuestHintTier;
      btn.classList.toggle('active', t === input.hintTier);
      btn.onclick = (e) => {
        e.stopPropagation();
        callbacks.onSelectTier(t);
      };
    });

    if (hintQuestEl && hintBodyEl) {
      const b = input.hintBundle;
      if (!b) {
        hintQuestEl.textContent = 'NO ACTIVE INVESTIGATION HINTS';
        hintBodyEl.textContent = 'All facility protocols are complete or awaiting activation.';
      } else {
        hintQuestEl.textContent = `ACTIVE PROTOCOL // ${b.questLabel}`;
        if (input.hintTier === 0) {
          hintBodyEl.textContent =
            'Hints are currently hidden (OFF). Select Tier 1 (Subtle Clue), Tier 2 (Sector Guide), or Tier 3 (Direct Objective) — randomized puzzle answers are never spoiled.';
        } else if (input.hintTier === 1) {
          hintBodyEl.textContent = b.tier1;
        } else if (input.hintTier === 2) {
          hintBodyEl.textContent = b.tier2;
        } else {
          hintBodyEl.textContent = b.tier3;
        }
      }
    }
    return;
  }

  // Render Dossier Section Content
  if (!dossierBodyEl) return;
  dossierBodyEl.innerHTML = '';

  const tabMeta = DOSSIER_TABS.find((t) => t.id === input.activeTab);
  const heading = document.createElement('div');
  heading.className = 'qj-dossier-heading';
  heading.textContent = tabMeta ? tabMeta.label : 'RECOVERED ARCHIVE';
  dossierBodyEl.appendChild(heading);

  if (input.activeTab === 'audio_logs') {
    const sorted = [...AUDIO_LOG_DEFS].sort((a, b) => a.chronologicalOrder - b.chronologicalOrder);
    for (const log of sorted) {
      dossierBodyEl.appendChild(
        renderAudioLogCard(
          log,
          input.discoveredAudioLogIds.has(log.id),
          input.activeAudioLogId === log.id,
          callbacks.onPlayOrStopAudioLog
        )
      );
    }
    return;
  }

  if (input.activeTab === 'documents') {
    const sorted = [...FACILITY_DOCUMENT_DEFS].sort((a, b) => a.chronologicalOrder - b.chronologicalOrder);
    for (const doc of sorted) {
      dossierBodyEl.appendChild(
        renderDocumentCard(doc, input.discoveredDocumentIds.has(doc.id), callbacks.onOpenDocument)
      );
    }
    return;
  }

  if (input.activeTab === 'easter_eggs') {
    const entries = buildQuestJournalEntries(input);
    const completed = entries.filter((e) => e.status === 'completed');
    if (completed.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'qj-card status-locked';
      empty.innerHTML =
        '<div class="qj-title">NO COMPLETED PROTOCOL RECORDS YET</div><div class="qj-summary">Complete Project Echo, Blackbox, or Protocol: Genesis to archive verified operational records here.</div>';
      dossierBodyEl.appendChild(empty);
    } else {
      for (const e of completed) {
        const card = document.createElement('div');
        card.className = 'qj-card status-completed';
        card.innerHTML = `<div class="qj-card-head"><div class="qj-card-id"><span class="qj-code">${e.code}</span><span class="qj-title">${e.title}</span></div><span class="qj-status-badge status-completed">VERIFIED</span></div><div class="qj-stage">${e.stageLabel}</div><div class="qj-summary">${e.summary}</div>`;
        dossierBodyEl.appendChild(card);
      }
    }
    return;
  }

  // Thematic dossier tabs: combine matching Audio Logs & Documents chronologically
  const matchingLogs = AUDIO_LOG_DEFS.filter((l) => l.dossierTags.includes(input.activeTab)).sort(
    (a, b) => a.chronologicalOrder - b.chronologicalOrder
  );
  const matchingDocs = FACILITY_DOCUMENT_DEFS.filter((d) => d.dossierTags.includes(input.activeTab)).sort(
    (a, b) => a.chronologicalOrder - b.chronologicalOrder
  );

  for (const log of matchingLogs) {
    dossierBodyEl.appendChild(
      renderAudioLogCard(
        log,
        input.discoveredAudioLogIds.has(log.id),
        input.activeAudioLogId === log.id,
        callbacks.onPlayOrStopAudioLog
      )
    );
  }
  for (const doc of matchingDocs) {
    dossierBodyEl.appendChild(
      renderDocumentCard(doc, input.discoveredDocumentIds.has(doc.id), callbacks.onOpenDocument)
    );
  }
}
