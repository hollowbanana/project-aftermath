import { BlackboxRuntimeState } from './blackboxQuest';
import { GenesisRuntimeSnapshot } from './protocolGenesis';

/**
 * PROJECT AFTERMATH — PHASE 6.7.12
 * PROGRESSIVE 3-TIER EASTER EGG HINT SYSTEM
 *
 * Design philosophy:
 * - Preserves exploration, discovery, and puzzle-solving (zero giant glowing markers,
 *   never auto-solves puzzles, never spoils randomized frequency answers).
 * - Tier 0: Hidden (default; clean HUD).
 * - Tier 1: Subtle environmental clue.
 * - Tier 2: Direct contextual guidance (sectors & landmarks).
 * - Tier 3: Explicit next objective & interaction instructions.
 */

export type QuestHintTier = 0 | 1 | 2 | 3;

export interface QuestHintBundle {
  questId: 'project_echo' | 'blackbox' | 'protocol_genesis';
  questLabel: string;
  stageKey: string;
  tier1: string;
  tier2: string;
  tier3: string;
}

export interface QuestHintContext {
  powerOn: boolean;
  echoStarted: boolean;
  echoCompleted: boolean;
  echoCluesFoundIds: string[];
  blackbox: BlackboxRuntimeState;
  genesis: GenesisRuntimeSnapshot | null;
  vanceDefeated: boolean;
  thorneDefeated: boolean;
}

export function resolveActiveQuestHint(ctx: QuestHintContext): QuestHintBundle | null {
  // 1. PROTOCOL: GENESIS (Main Easter Egg) — active or ready once Blackbox is completed
  if (ctx.genesis && (ctx.genesis.activated || (ctx.blackbox.completed && ctx.powerOn && ctx.echoCompleted))) {
    const g = ctx.genesis;
    if (!g.activated && g.stage === 0) {
      return {
        questId: 'protocol_genesis',
        questLabel: 'PROTOCOL: GENESIS',
        stageKey: 'genesis_s0',
        tier1: 'Encrypted telemetry points to a sealed bulkhead beneath Containment Wing.',
        tier2: 'Descend into Sub-Level Zero via Containment Wing and locate the Research Operations mainframe.',
        tier3: 'Open the Sub-Level Zero bulkhead on the north wall of Containment Wing, descend to Research Operations, and press F at the Main Terminal.',
      };
    }
    if (g.stage === 1) {
      return {
        questId: 'protocol_genesis',
        questLabel: 'PROTOCOL: GENESIS',
        stageKey: 'genesis_s1',
        tier1: 'The Sub-Level Zero containment intercoms are transmitting live audio.',
        tier2: 'Listen to Vance (Cell A) and Julian (Cell B) along the Observation Corridor.',
        tier3: 'Wait for the Containment Debrief transmission to finish, or inspect Cell A & Cell B intercoms in the Observation Corridor.',
      };
    }
    if (g.stage === 2) {
      const hCount = g.progress.harvestersCompletedCount;
      const xr9Ready = g.progress.teamHasUpgradedXr9;
      return {
        questId: 'protocol_genesis',
        questLabel: 'PROTOCOL: GENESIS',
        stageKey: `genesis_s2_${hCount}_${xr9Ready ? 1 : 0}`,
        tier1: 'Containment pressure requires bio-kinetic charge across three facility sectors and a resonant emitter.',
        tier2: `Eliminate hostiles near the three Bio-Kinetic Harvesters (${hCount}/3 charged) and calibrate an XR-9 upgrade at the Sub-Level Workbench (${xr9Ready ? 'READY' : 'PENDING'}).`,
        tier3:
          hCount < 3
            ? `Charge BKH-01 (Research Wing), BKH-02 (Reactor Complex), and BKH-03 (Central Testing Chamber) by defeating zombies inside their glowing rings (${hCount}/3), then upgrade an XR-9 at the Sub-Level Zero Workbench.`
            : 'All 3 Harvesters are charged! Upgrade any XR-9 Resonance Emitter at the Sub-Level Zero Workbench (Borealis, Voltaic, Helios, or Singularity).',
      };
    }
    if (g.stage === 3) {
      return {
        questId: 'protocol_genesis',
        questLabel: 'PROTOCOL: GENESIS',
        stageKey: 'genesis_s3',
        tier1: 'The resonance key is assembled; the Sub-Level mainframe is awaiting manual routing.',
        tier2: 'Return to the Research Operations Main Terminal in Sub-Level Zero.',
        tier3: 'Interact (F) with the Sub-Level Zero Main Terminal in Research Operations to initiate Stabilization Routing.',
      };
    }
    if (g.stage === 4) {
      return {
        questId: 'protocol_genesis',
        questLabel: 'PROTOCOL: GENESIS',
        stageKey: 'genesis_s4',
        tier1: 'Conduit pressure is surging toward Containment Cell A — hold clear of the bulkhead.',
        tier2: 'Monitor Julian’s emergency broadcast while the X-09 diversion runs its course.',
        tier3: 'Wait for the betrayal transmission to complete, then regroup and prepare for the Central Testing Chamber.',
      };
    }
    if (g.stage === 5) {
      return {
        questId: 'protocol_genesis',
        questLabel: 'PROTOCOL: GENESIS',
        stageKey: 'genesis_s5',
        tier1: 'The preparation window is open; check your ammo, Bio-Stims, and XR-9 charge before advancing.',
        tier2: 'Move to the Sub-Level Central Testing Chamber overlook console when your squad is ready.',
        tier3: 'Reload and gear up, then press F at the Central Testing Chamber Staging Console (west overlook) to begin the encounter.',
      };
    }
    if (g.stage === 6 && !ctx.vanceDefeated) {
      return {
        questId: 'protocol_genesis',
        questLabel: 'THE OVERLOADED',
        stageKey: 'genesis_s6_vance',
        tier1: 'Vance’s containment rig destabilizes periodically — use the chamber pylons when he winds up.',
        tier2: 'Take cover from X-09 surges and arc barrages, then focus fire on his glowing chest and shoulder Containment Nodes during Instability windows.',
        tier3: 'Wait for Containment Instability (glowing cyan chest & shoulder nodes) for high-multiplier weak-spot damage and staggers; keep moving out of orange Surge hazard zones.',
      };
    }
    if (g.stage === 7 && !ctx.thorneDefeated) {
      return {
        questId: 'protocol_genesis',
        questLabel: 'ASCENDANT',
        stageKey: 'genesis_s7_thorne',
        tier1: 'The Observation Sanctum bulkhead is unsealed; Thorne’s desk console controls his kinetic barrier.',
        tier2: 'Enter the Observation Sanctum, disrupt Thorne’s Kinetic Shield via the desk disruptor or heavy fire, and watch for both Emergency Purge Relays at low health.',
        tier3: 'Activate the Sanctum Override Console to engage Dr. Thorne. Break Phase A Kinetic Shield using the desk disruptor, dodge Phase B/C Reactor Surges, and at 25% HP activate both NW & SE Emergency Purge Relays to expose his Chest Core for 4.0s.',
      };
    }
    if (g.stage === 8 || ctx.thorneDefeated) {
      return {
        questId: 'protocol_genesis',
        questLabel: 'PROTOCOL: GENESIS',
        stageKey: 'genesis_s8_complete',
        tier1: 'The CHIMERA-0 pylon is stabilized and the Sanctum terminal awaits your final command.',
        tier2: 'Access the Observation Sanctum Console to choose between completing the story or continuing survival.',
        tier3: 'Interact (F) with the Observation Sanctum Console to finalize PROTOCOL: GENESIS.',
      };
    }
  }

  // 2. PROJECT ECHO: BLACKBOX (Medium Easter Egg)
  if (ctx.blackbox.started && !ctx.blackbox.completed) {
    const bb = ctx.blackbox;
    if (bb.stage === 1) {
      const n = bb.tapesCollected.length;
      if (n < 3) {
        const missing: string[] = [];
        if (!bb.tapesCollected.includes('bb_tape_archives')) missing.push('Research Archives mezzanine');
        if (!bb.tapesCollected.includes('bb_tape_annex')) missing.push('Security Annex guard desk');
        if (!bb.tapesCollected.includes('bb_tape_ops')) missing.push('Military Ops upper console');
        return {
          questId: 'blackbox',
          questLabel: 'BLACKBOX // STAGE 2',
          stageKey: `bb_s1_tapes_${n}`,
          tier1: 'Magnetic telemetry reels with faint amber status LEDs were stored in archive, security, and command rooms.',
          tier2: `Search the remaining sector(s) for analog reels (${n}/3): ${missing.join(', ')}.`,
          tier3: `Recover the remaining Telemetry Reel(s) at: ${missing.join(' • ')}, then return to the Research Wing Tape Deck.`,
        };
      }
      return {
        questId: 'blackbox',
        questLabel: 'BLACKBOX // STAGE 2',
        stageKey: 'bb_s1_deck',
        tier1: 'An analog reel-to-reel deck sits beside the Research Wing terminal.',
        tier2: 'Bring all three recovered reels to the Research Wing Tape Deck west of the main terminal.',
        tier3: 'Press F at the Research Wing Analog Tape Deck (just west of the PROJECT ECHO terminal) to load and decode the valve order.',
      };
    }
    if (bb.stage === 2) {
      const gCount = bb.gaugesInspected.length;
      return {
        questId: 'blackbox',
        questLabel: 'BLACKBOX // STAGE 3',
        stageKey: `bb_s2_freq_${gCount}`,
        tier1: 'Three wall-mounted analog frequency gauges are now powered across the industrial core; a matching calibrator sits in Auxiliary Research.',
        tier2: `Read the 3 channel digits from Power Station [CH-1], Reactor Complex [CH-2], and Maintenance Tunnels [CH-3] (${gCount}/3 read), then calibrate in Auxiliary Research.`,
        tier3: 'Inspect the wall gauges in Power Station (west wall), Reactor Complex (south wall), and Maintenance Tunnels (south wall), then enter those 3 digits on the Auxiliary Research Frequency Console (south wall) and press Transmit.',
      };
    }
    if (bb.stage === 3) {
      const vCount = bb.valvesActivated.length;
      return {
        questId: 'blackbox',
        questLabel: 'BLACKBOX // STAGE 4',
        stageKey: `bb_s3_valves_${vCount}`,
        tier1: 'The decoded tape order specifies three red containment handwheels that must be sealed sequentially within 90 seconds.',
        tier2: `Engage the Containment Lockdown Valves in exact department order (${vCount}/3): Containment Wing → Loading Bay → Exterior Checkpoint 04.`,
        tier3:
          vCount === 0
            ? 'Turn Valve #1 on the south wall of Containment Wing, then sprint to Loading Bay (Valve #2) and Exterior Checkpoint 04 (Valve #3) within 90s.'
            : vCount === 1
              ? 'Valve #1 engaged! Turn Valve #2 on the north wall of Loading Bay, then Exterior Checkpoint 04 (Valve #3).'
              : 'Valves #1 & #2 engaged! Turn Valve #3 at Exterior Checkpoint 04 before the 90s timer expires.',
      };
    }
    if (bb.stage === 4) {
      return {
        questId: 'blackbox',
        questLabel: 'BLACKBOX // STAGE 5',
        stageKey: bb.uploadActive ? 'bb_s4_uploading' : 'bb_s4_start',
        tier1: 'The Blackbox telemetry uplink module is armed inside the Central Testing Chamber.',
        tier2: bb.uploadActive
          ? 'Stay inside the Central Testing Chamber to keep the 60-second telemetry upload advancing.'
          : 'Locate the Blackbox Upload Console near the Overclock Station in the Central Testing Chamber.',
        tier3: bb.uploadActive
          ? 'Defend the Central Testing Chamber until the upload reaches 100% (leaving pauses progress without resetting).'
          : 'Press F at the Blackbox Upload Console in Central Testing Chamber (north wall) and hold the room for 60 seconds.',
      };
    }
    if (bb.stage === 5) {
      return {
        questId: 'blackbox',
        questLabel: 'BLACKBOX // STAGE 6',
        stageKey: 'bb_s5_final',
        tier1: 'Decrypted telemetry is waiting back at the original archive relay.',
        tier2: 'Return to the Research Wing Terminal for final Blackbox playback.',
        tier3: 'Press F at the Research Wing Terminal to complete PROJECT ECHO: BLACKBOX and claim your reward (+2,500 PTS & free Bio-Stim).',
      };
    }
  }

  // 3. PROJECT ECHO (Easy Easter Egg)
  if (!ctx.echoCompleted) {
    if (!ctx.echoStarted) {
      return {
        questId: 'project_echo',
        questLabel: 'PROJECT ECHO',
        stageKey: 'echo_s0',
        tier1: 'A humming green archive terminal remains active inside the Research Wing.',
        tier2: 'Open a route to the Research Wing (east of Military Barracks) and inspect the Archive Terminal.',
        tier3: 'Navigate to the Research Wing north console and press F at the PROJECT ECHO Terminal to begin the investigation.',
      };
    }
    const found = ctx.echoCluesFoundIds.length;
    if (found < 3) {
      const missing: string[] = [];
      if (!ctx.echoCluesFoundIds.includes('echo_clue_research')) missing.push('Research Wing lab desk');
      if (!ctx.echoCluesFoundIds.includes('echo_clue_barracks')) missing.push('Military Barracks mess table');
      if (!ctx.echoCluesFoundIds.includes('echo_clue_power')) missing.push('Power Station field crate');
      return {
        questId: 'project_echo',
        questLabel: 'PROJECT ECHO',
        stageKey: `echo_s1_${found}`,
        tier1: 'Three sealed dossier folders with subtle status lights were left on desks and crates across the core facility.',
        tier2: `Search the remaining sector(s) for dossier clues (${found}/3): ${missing.join(', ')}.`,
        tier3: `Collect the remaining dossier folder(s) at: ${missing.join(' • ')}, then return to the Research Wing Terminal.`,
      };
    }
    return {
      questId: 'project_echo',
      questLabel: 'PROJECT ECHO',
      stageKey: 'echo_s2_return',
      tier1: 'All three archival dossiers are recovered; the Research Wing terminal is ready for compilation.',
      tier2: 'Return to the Research Wing Archive Terminal.',
      tier3: 'Press F at the Research Wing Terminal to complete PROJECT ECHO and unlock BLACKBOX.',
    };
  }

  // Easy Echo complete, waiting for Power / Blackbox start
  if (ctx.echoCompleted && !ctx.blackbox.started) {
    return {
      questId: 'blackbox',
      questLabel: 'PROJECT ECHO: BLACKBOX',
      stageKey: ctx.powerOn ? 'bb_ready' : 'bb_needs_power',
      tier1: ctx.powerOn
        ? 'With Main Power restored, a secondary encrypted channel is active on the Research Wing Terminal.'
        : 'Deep archive relays require Main Facility Power before they can initialize.',
      tier2: ctx.powerOn
        ? 'Return to the Research Wing Terminal to initiate PROJECT ECHO: BLACKBOX.'
        : 'Restore Main Power in the Underground Power Station, then check the Research Wing Terminal.',
      tier3: ctx.powerOn
        ? 'Press F at the Research Wing Terminal to start PROJECT ECHO: BLACKBOX (Medium Easter Egg).'
        : 'Pull the Main Power Breaker in Underground Power Station, then press F at the Research Wing Terminal.',
    };
  }

  return null;
}
