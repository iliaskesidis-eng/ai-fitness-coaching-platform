/**
 * diagnostics.js
 * Processes data from diagnostic devices and produces structured findings.
 *
 * Devices supported
 * -----------------
 * ForceDecks   — CMJ height, peak power, asymmetry %, braking metrics
 * NordBord     — left/right hamstring force, imbalance %
 * ForceFrame   — hip ADD/ABD, shoulder IR/ER, asymmetry %
 * SmartSpeed   — 10 m, 20 m, COD
 * DynaMo       — ROM notes, isolated strength notes
 * VBT/GymAware — mean velocity, velocity loss %, force-velocity notes
 *
 * Clinical thresholds used throughout
 * -----------------------------------
 *   >15% L/R asymmetry                -> high severity flag
 *   10-15% L/R asymmetry              -> medium severity flag
 *   Braking RFD < 5000 N/s            -> medium (deceleration deficit)
 *   Shoulder ER:IR ratio < 60%        -> medium (posterior shoulder weak)
 *   Hip ADD:ABD ratio < 75%           -> medium (adductor weakness)
 *   VBT intra-set velocity loss > 25% -> medium (excess fatigue)
 */

const Diagnostics = {

  // Returns true if any diagnostic field has been populated
  hasDiagnostics(client) {
    const d = client.diagnostics || {};
    const fd = d.forceDecks || {};
    const nb = d.nordBord   || {};
    const ff = d.forceFrame || {};
    const ss = d.smartSpeed || {};
    const dm = d.dynaMo     || {};
    const vb = d.vbt        || {};

    return !!(
      fd.cmjHeight    || fd.peakPower  || fd.asymmetry ||
      fd.brakingRFD   || fd.brakingImpulse ||
      nb.leftForce    || nb.rightForce || nb.imbalance ||
      ff.hipAdduction || ff.hipAbduction ||
      ff.shoulderIR   || ff.shoulderER || ff.asymmetry ||
      ss.tenMeter     || ss.twentyMeter || ss.cod ||
      dm.romNotes     || dm.strengthNotes ||
      vb.meanVelocity || vb.velocityLoss  || vb.fvNotes
    );
  },

  // Main entry point — returns a processed diagnostics result object
  process(client) {
    if (!this.hasDiagnostics(client)) {
      return {
        available:       false,
        flags:           [],
        findings:        [],
        recommendations: [],
        summary:         'Advanced diagnostic data is not available for this assessment. ' +
                         'Where relevant to the pathway, the following assessments are recommended: ' +
                         'ForceDecks CMJ protocol, NordBord eccentric hamstring assessment, ' +
                         'ForceFrame isometric hip and shoulder profile, and SmartSpeed linear ' +
                         'acceleration and change-of-direction timing.'
      };
    }

    const flags           = [];
    const findings        = [];
    const recommendations = [];
    const d = client.diagnostics || {};

    this._processForceDecks(d.forceDecks || {}, flags, findings, recommendations);
    this._processNordBord  (d.nordBord   || {}, flags, findings, recommendations);
    this._processForceFrame(d.forceFrame || {}, flags, findings, recommendations);
    this._processSmartSpeed(d.smartSpeed || {}, flags, findings, recommendations);
    this._processDynaMo    (d.dynaMo     || {}, flags, findings, recommendations);
    this._processVBT       (d.vbt        || {}, flags, findings, recommendations);

    return {
      available: true,
      flags,
      findings,
      recommendations,
      summary: findings.join('\n\n')
    };
  },

  // -----------------------------------------------------------------------
  // Device-level processors
  // -----------------------------------------------------------------------

  // ForceDecks — CMJ force plate
  _processForceDecks(fd, flags, findings, recs) {
    if (!(fd.cmjHeight || fd.peakPower || fd.asymmetry ||
          fd.brakingRFD || fd.brakingImpulse)) return;

    const cmj       = parseFloat(fd.cmjHeight);
    const power     = parseFloat(fd.peakPower);
    const asym      = parseFloat(fd.asymmetry);
    const brakeRFD  = parseFloat(fd.brakingRFD);
    const brakeImp  = parseFloat(fd.brakingImpulse);

    let line = 'ForceDecks CMJ assessment: ';
    const parts = [];
    if (cmj)      parts.push(`jump height ${cmj} cm`);
    if (power)    parts.push(`peak power ${power.toLocaleString()} W`);
    if (brakeRFD) parts.push(`braking RFD ${brakeRFD.toLocaleString()} N/s`);
    if (brakeImp) parts.push(`braking impulse ${brakeImp} N·s`);

    if (asym > 15) {
      flags.push({
        device: 'ForceDecks', severity: 'high',
        flag: `CMJ asymmetry ${asym}% — exceeds 15% clinical threshold; compensatory bilateral strategy present.`
      });
      parts.push(`FLAGGED asymmetry ${asym}%`);
      recs.push(
        'ForceDecks: Address bilateral GRF asymmetry through unilateral plyometric and strength work. ' +
        'Single-leg drop landings, lateral bounds, and split-stance reactive drills before progressing bilateral power.'
      );
    } else if (asym >= 10) {
      flags.push({
        device: 'ForceDecks', severity: 'medium',
        flag: `CMJ asymmetry ${asym}% — above 10% monitoring threshold.`
      });
      parts.push(`asymmetry ${asym}% (monitor)`);
    } else if (asym) {
      parts.push(`asymmetry ${asym}% (within acceptable range)`);
    }

    if (brakeRFD && brakeRFD < 5000) {
      flags.push({
        device: 'ForceDecks', severity: 'medium',
        flag: `Braking RFD ${brakeRFD} N/s — below threshold for safe high-speed deceleration demands.`
      });
      recs.push(
        'ForceDecks: Low braking RFD indicates deceleration capacity deficit. ' +
        'Eccentric overload, Nordic variations, and progressive deceleration drills are indicated before return to field sport.'
      );
    }

    findings.push(line + parts.join('; ') + '.');
  },

  // NordBord — eccentric hamstring
  _processNordBord(nb, flags, findings, recs) {
    if (!(nb.leftForce || nb.rightForce || nb.imbalance)) return;

    const left  = parseFloat(nb.leftForce);
    const right = parseFloat(nb.rightForce);
    let imbalance = parseFloat(nb.imbalance);

    // Compute imbalance if left+right given and value not supplied.
    if (!imbalance && left && right) {
      imbalance = Math.abs(left - right) / Math.max(left, right) * 100;
    }

    const parts = [];
    if (left)  parts.push(`left ${left} N`);
    if (right) parts.push(`right ${right} N`);

    if (imbalance != null && !isNaN(imbalance)) {
      const im = parseFloat(imbalance.toFixed(1));
      if (im > 15) {
        flags.push({
          device: 'NordBord', severity: 'high',
          flag: `Hamstring side-to-side imbalance ${im}% — exceeds 15% clinical threshold for hamstring strain risk.`
        });
        parts.push(`FLAGGED imbalance ${im}%`);
        recs.push(
          `NordBord: Hamstring imbalance of ${im}% requires targeted correction. ` +
          'Nordic curl progression with 1–2 additional sets on the weaker limb per session. ' +
          'Do not progress sprint intensity above 75% until imbalance reduces to below 10%.'
        );
      } else if (im > 10) {
        flags.push({
          device: 'NordBord', severity: 'medium',
          flag: `Hamstring imbalance ${im}% — above 10% monitoring threshold.`
        });
        parts.push(`imbalance ${im}% (monitor)`);
      } else {
        parts.push(`imbalance ${im}% (within clinical range)`);
      }
    }

    findings.push('NordBord hamstring assessment: ' + parts.join('; ') + '.');
  },

  // ForceFrame — isometric hip/shoulder profile
  _processForceFrame(ff, flags, findings, recs) {
    if (!(ff.hipAdduction || ff.hipAbduction ||
          ff.shoulderIR  || ff.shoulderER  || ff.asymmetry)) return;

    const hipAdd  = parseFloat(ff.hipAdduction);
    const hipAbd  = parseFloat(ff.hipAbduction);
    const shldrIR = parseFloat(ff.shoulderIR);
    const shldrER = parseFloat(ff.shoulderER);
    const asym    = parseFloat(ff.asymmetry);

    const parts = [];
    if (hipAdd)  parts.push(`hip adduction ${hipAdd} N`);
    if (hipAbd)  parts.push(`hip abduction ${hipAbd} N`);
    if (shldrIR) parts.push(`shoulder IR ${shldrIR} N`);
    if (shldrER) parts.push(`shoulder ER ${shldrER} N`);

    // Shoulder ER:IR ratio — posterior shoulder balance
    if (shldrIR && shldrER) {
      const erIR = (shldrER / shldrIR) * 100;
      parts.push(`ER:IR ratio ${erIR.toFixed(0)}%`);
      if (erIR < 60) {
        flags.push({
          device: 'ForceFrame', severity: 'medium',
          flag: `Shoulder ER:IR ratio ${erIR.toFixed(0)}% — external rotation weakness relative to internal rotation.`
        });
        recs.push(
          `ForceFrame: ER:IR ratio of ${erIR.toFixed(0)}% indicates posterior shoulder deficiency. ` +
          'Band ER, face pulls, and prone Y/T/W patterns required. ' +
          'Do not advance overhead or throwing volume until ratio exceeds 66%.'
        );
      }
    }

    // Hip ADD:ABD ratio — adductor balance
    if (hipAdd && hipAbd) {
      const addAbd = (hipAdd / hipAbd) * 100;
      parts.push(`ADD:ABD ratio ${addAbd.toFixed(0)}%`);
      if (addAbd < 75) {
        flags.push({
          device: 'ForceFrame', severity: 'medium',
          flag: `Hip ADD:ABD ratio ${addAbd.toFixed(0)}% — adductor weakness relative to abductors.`
        });
        recs.push(
          'ForceFrame: Copenhagen adduction progressions and short-lever adductor work required. ' +
          'Relevant for groin load management in cutting and kicking sports.'
        );
      }
    }

    // Overall asymmetry
    if (asym > 15) {
      flags.push({
        device: 'ForceFrame', severity: 'high',
        flag: `Overall isometric asymmetry ${asym}% — bilateral strength imbalance across profile.`
      });
      parts.push(`FLAGGED overall asymmetry ${asym}%`);
      recs.push(
        'ForceFrame: Bilateral asymmetry across isometric profile requires targeted unilateral correction before advancing primary loading.'
      );
    } else if (asym) {
      parts.push(`overall asymmetry ${asym}%`);
    }

    findings.push('ForceFrame isometric profile: ' + parts.join('; ') + '.');
  },

  // SmartSpeed — linear acceleration & COD
  _processSmartSpeed(ss, flags, findings, recs) {
    if (!(ss.tenMeter || ss.twentyMeter || ss.cod)) return;

    const t10 = parseFloat(ss.tenMeter);
    const t20 = parseFloat(ss.twentyMeter);

    const parts = [];
    if (t10) parts.push(`10 m ${t10} s`);
    if (t20) parts.push(`20 m ${t20} s`);
    if (t10 && t20) {
      const split = (t20 - t10).toFixed(2);
      parts.push(`10–20 m split ${split} s (max-velocity contribution)`);
    }
    if (ss.cod) parts.push(`COD: ${ss.cod}`);

    findings.push('SmartSpeed timing: ' + parts.join('; ') + '.');
  },

  // DynaMo — ROM & isolated strength (free-text notes)
  _processDynaMo(dm, flags, findings, recs) {
    if (!(dm.romNotes || dm.strengthNotes)) return;

    const parts = [];
    if (dm.romNotes)      parts.push(`ROM: ${dm.romNotes}`);
    if (dm.strengthNotes) parts.push(`isolated strength: ${dm.strengthNotes}`);
    findings.push('DynaMo assessment — ' + parts.join('; ') + '.');
  },

  // VBT / GymAware — velocity-based training
  _processVBT(vb, flags, findings, recs) {
    if (!(vb.meanVelocity || vb.velocityLoss || vb.fvNotes)) return;

    const vel   = parseFloat(vb.meanVelocity);
    const vLoss = parseFloat(vb.velocityLoss);

    const parts = [];
    if (vel) {
      let zone;
      if (vel > 1.0)      zone = 'speed-strength zone';
      else if (vel > 0.75) zone = 'strength-speed zone';
      else if (vel > 0.5)  zone = 'hypertrophy zone';
      else                 zone = 'maximal strength zone';
      parts.push(`mean velocity ${vel} m/s (${zone})`);
    }

    if (vLoss) {
      parts.push(`velocity loss ${vLoss}%`);
      if (vLoss > 25) {
        flags.push({
          device: 'VBT', severity: 'medium',
          flag: `Intra-set velocity loss ${vLoss}% — high neuromuscular fatigue accumulation within set.`
        });
        recs.push(
          `VBT: Velocity loss of ${vLoss}% exceeds optimal range for power development. ` +
          'Reduce reps per set or increase inter-set rest. ' +
          'Target <20% loss for power-speed, <30% for hypertrophy-strength.'
        );
      }
    }

    if (vb.fvNotes) parts.push(vb.fvNotes);

    findings.push('VBT / GymAware data: ' + parts.join('; ') + '.');
  }
};
