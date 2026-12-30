/**
 * classification.js
 * Pathway classification engine.
 *
 * Assigns a client to one of seven pathways and one of four rehab/training
 * phases based on client type, goals, strength levels, conditioning,
 * movement quality, and diagnostic data.
 *
 * Pathways
 * --------
 * General:  Return to ADLs | Return to Work/Occupation |
 *           Return to Light Recreational Activity | Return to Fitness
 * Athlete:  Return to Participation | Return to Sport | Return to Performance
 *
 * Phases
 * ------
 * Initial / Clinical Rehab -> Functional Reconditioning ->
 * Strength / Capacity Development -> Performance Reintegration
 */

const Classification = {

  // Entry point — returns a full classification result object
  classify(client) {
    const pathway           = this.getPathway(client);
    const phase             = this.getPhase(client, pathway);
    const strengthLevel     = this.getStrengthLevel(client);
    const conditioningLevel = this.getConditioningLevel(client);
    const limiters          = this.identifyLimiters(client);

    return {
      pathway,
      phase,
      limiters,
      strengthLevel,
      conditioningLevel,
      rationale: this._buildRationale(client, pathway, phase, limiters)
    };
  },

  // -----------------------------------------------------------------------
  // Pathway
  // -----------------------------------------------------------------------

  getPathway(client) {
    const ct    = client.profile.clientType || '';
    const goals = (client.profile.goals || '').toLowerCase();

    const hasPain          = this._hasPain(client);
    const strengthLevel    = this.getStrengthLevel(client);
    const isAthlete        = ct.startsWith('athlete_');

    // Athlete pathways — client type is the primary driver.
    if (isAthlete) {
      if (ct === 'athlete_performance'
          && !['very_low', 'low'].includes(strengthLevel)
          && !hasPain) {
        return 'Return to Performance';
      }
      if (ct === 'athlete_sport'
          || (ct === 'athlete_performance' && strengthLevel === 'moderate')) {
        return 'Return to Sport';
      }
      return 'Return to Participation';
    }

    // Occupational — explicit type, or goal text about work/job/occupation.
    if (ct === 'occupational'
        || /\b(work|job|occupation|manual|return to work|lifting)\b/.test(goals)) {
      return 'Return to Work / Occupation';
    }

    // Rehabilitation — explicit type, or goals about daily living/independence.
    if (ct === 'rehabilitation'
        || /\b(adl|daily living|independence|basic function)\b/.test(goals)) {
      return 'Return to ADLs';
    }

    // Light recreational — goal language signals leisure/hobby activity.
    if (/\b(recreational|leisure|light activity|hobby|hike|hiking|walking|casual)\b/.test(goals)) {
      return 'Return to Light Recreational Activity';
    }

    // Default — general fitness (also catches youth without specific goal cues).
    return 'Return to Fitness';
  },

  // -----------------------------------------------------------------------
  // Phase
  // -----------------------------------------------------------------------

  getPhase(client, pathway) {
    const hasPain           = this._hasPain(client);
    const hasMobilityIssue  = (client.movement.mobilityRestrictions || '').trim().length > 8;
    const hasStabilityIssue = (client.movement.stabilityDeficits    || '').trim().length > 8;
    const strengthLevel     = this.getStrengthLevel(client);
    const conditioningLevel = this.getConditioningLevel(client);

    // Active pain always routes to Initial / Clinical Rehab regardless of pathway.
    if (hasPain) return 'Initial / Clinical Rehab';

    // Low strength + significant movement quality concerns = functional reconditioning.
    if ((hasMobilityIssue || hasStabilityIssue)
        && ['very_low', 'low'].includes(strengthLevel)) {
      return 'Functional Reconditioning';
    }

    // Low strength or poor conditioning without pain = build capacity first.
    if (['very_low', 'low'].includes(strengthLevel)
        || conditioningLevel === 'poor') {
      return 'Strength / Capacity Development';
    }

    // Athlete pathway clients with adequate capacity enter performance reintegration.
    if (pathway === 'Return to Performance' || pathway === 'Return to Sport') {
      return 'Performance Reintegration';
    }

    // Default phase for cleared, capacity-developed clients.
    return 'Strength / Capacity Development';
  },

  // -----------------------------------------------------------------------
  // Strength level — relative to bodyweight across squat / bench / deadlift
  // -----------------------------------------------------------------------

  getStrengthLevel(client) {
    const wt = parseFloat(client.profile.weight);
    const sq = parseFloat(client.metrics.squat1RM);
    const dl = parseFloat(client.metrics.deadlift1RM);
    const bp = parseFloat(client.metrics.bench1RM);

    if (!wt || (!sq && !dl && !bp)) return 'unknown';

    // Each lift scores 1 (very low) to 5 (elite). Average -> band.
    let score = 0, count = 0;

    if (sq && wt) {
      const r = sq / wt;
      score += r < 0.5  ? 1
             : r < 0.85 ? 2
             : r < 1.25 ? 3
             : r < 1.75 ? 4
             : 5;
      count++;
    }
    if (dl && wt) {
      const r = dl / wt;
      score += r < 0.75 ? 1
             : r < 1.1  ? 2
             : r < 1.6  ? 3
             : r < 2.25 ? 4
             : 5;
      count++;
    }
    if (bp && wt) {
      const r = bp / wt;
      score += r < 0.4  ? 1
             : r < 0.65 ? 2
             : r < 1.0  ? 3
             : r < 1.35 ? 4
             : 5;
      count++;
    }

    if (!count) return 'unknown';
    const avg = score / count;
    if (avg < 1.5) return 'very_low';
    if (avg < 2.5) return 'low';
    if (avg < 3.5) return 'moderate';
    if (avg < 4.5) return 'advanced';
    return 'elite';
  },

  // -----------------------------------------------------------------------
  // Conditioning level — VO2 max (preferred) or mile time fallback
  // -----------------------------------------------------------------------

  getConditioningLevel(client) {
    const vo2 = parseFloat(client.metrics.vo2max);
    const mt  = (client.metrics.mileTime || '').trim();

    if (vo2) {
      if (vo2 < 30) return 'poor';
      if (vo2 < 38) return 'below_average';
      if (vo2 < 45) return 'average';
      if (vo2 < 54) return 'good';
      return 'excellent';
    }

    if (mt && /^\d+:\d{2}$/.test(mt)) {
      const [m, s] = mt.split(':').map(Number);
      const secs   = m * 60 + s;
      if (secs > 720) return 'poor';            // > 12:00
      if (secs > 600) return 'below_average';   // > 10:00
      if (secs > 480) return 'average';         // > 8:00
      if (secs > 360) return 'good';            // > 6:00
      return 'excellent';
    }

    return 'unknown';
  },

  // -----------------------------------------------------------------------
  // Limiters — ranked by priority
  //   0 = CRITICAL (pain / clinical)
  //   1 = HIGH     (foundational quality/strength/asymmetry)
  //   2 = MODERATE (conditioning / secondary strength)
  //   3 = LOW      (lifestyle / cardiovascular baseline)
  // -----------------------------------------------------------------------

  identifyLimiters(client) {
    const limiters = [];
    const mv = client.movement;
    const d  = client.diagnostics;

    // Pain (priority 0) — route to clinical oversight.
    if (this._hasPain(client)) {
      limiters.push({
        category: 'Pain / Tissue Tolerance',
        priority: 0,
        finding: `Active pain reported with movement: ${mv.painWithMovement}`,
        recommendation: 'Clinical clearance and pain-free range must be confirmed before any progressive loading is introduced.'
      });
    }

    // Mobility (priority 1).
    if (mv.mobilityRestrictions && mv.mobilityRestrictions.trim().length > 5) {
      limiters.push({
        category: 'Mobility Restrictions',
        priority: 1,
        finding: `Mobility limitations identified: ${mv.mobilityRestrictions}`,
        recommendation: 'Address joint ROM deficits through targeted mobility work before loading end ranges under progressive load.'
      });
    }

    // Stability / motor control (priority 1).
    if (mv.stabilityDeficits && mv.stabilityDeficits.trim().length > 5) {
      limiters.push({
        category: 'Stability / Motor Control',
        priority: 1,
        finding: `Stability and motor control deficits noted: ${mv.stabilityDeficits}`,
        recommendation: 'Neuromuscular stabilisation work must precede dynamic and loaded progressions.'
      });
    }

    // Strength (priority 1 or 2 depending on severity).
    const strengthLevel = this.getStrengthLevel(client);
    if (strengthLevel === 'very_low') {
      limiters.push({
        category: 'Foundational Strength Deficit',
        priority: 1,
        finding: 'Relative strength is significantly below age-matched norms across primary movement patterns.',
        recommendation: 'Progressive compound loading is the primary training stimulus. Foundational strength development precedes all other modalities.'
      });
    } else if (strengthLevel === 'low') {
      limiters.push({
        category: 'Below-Average Strength Levels',
        priority: 2,
        finding: 'Relative strength is below expected levels for training age and population norms.',
        recommendation: 'Structured progressive overload across squat, hinge, push, and pull patterns should be the core of Phase 1 programming.'
      });
    }

    // Conditioning (priority 2 or 3).
    const conditioningLevel = this.getConditioningLevel(client);
    if (conditioningLevel === 'poor') {
      limiters.push({
        category: 'Aerobic Capacity — Significantly Low',
        priority: 2,
        finding: 'Aerobic base is significantly below general population norms.',
        recommendation: 'Concurrent aerobic development is required alongside resistance training. Zone 2 work must be integrated from Phase 1.'
      });
    } else if (conditioningLevel === 'below_average') {
      limiters.push({
        category: 'Below-Average Aerobic Capacity',
        priority: 3,
        finding: 'Aerobic capacity is below average for age and activity level.',
        recommendation: 'Include 2-3 Zone 2 conditioning sessions weekly. Prioritise aerobic base before increasing intensity.'
      });
    }

    // Body composition (priority 3).
    const bf = parseFloat(client.profile.bodyFat);
    if (bf && bf > 30) {
      limiters.push({
        category: 'Body Composition',
        priority: 3,
        finding: `Body fat of ${bf}% places additional joint load and cardiovascular demand on daily function and training response.`,
        recommendation: 'Concurrent training approach with structured caloric management. Avoid extreme restriction — prioritise protein retention.'
      });
    }

    // Resting HR (priority 3).
    const rhr = parseFloat(client.profile.restingHR);
    if (rhr && rhr > 80) {
      limiters.push({
        category: 'Cardiovascular Baseline',
        priority: 3,
        finding: `Resting HR of ${rhr} bpm suggests autonomic stress or baseline deconditioning.`,
        recommendation: 'Progressive low-intensity aerobic work and recovery optimisation (sleep, stress management) are primary interventions.'
      });
    }

    // Training age / movement literacy (priority 2).
    const ta = parseFloat(client.profile.trainingAge);
    if ((!isNaN(ta) && ta === 0) || client.profile.clientType === 'youth') {
      limiters.push({
        category: 'Movement Literacy / Training Experience',
        priority: 2,
        finding: 'Limited or no prior structured training history. Movement skill acquisition is a primary need.',
        recommendation: 'Pattern coaching precedes progressive loading. Bodyweight competence in squat, hinge, push, and pull before adding external load.'
      });
    }

    // Diagnostic asymmetries (priority 1).
    const nbImbalance = parseFloat(d.nordBord && d.nordBord.imbalance);
    if (nbImbalance && nbImbalance > 15) {
      limiters.push({
        category: 'Hamstring Strength Asymmetry (NordBord)',
        priority: 1,
        finding: `NordBord hamstring imbalance of ${nbImbalance}% exceeds the 15% clinical threshold for injury risk.`,
        recommendation: 'Unilateral hamstring loading required. Nordic curl progression with volume bias toward the weaker limb. Do not progress sprint intensity until imbalance reduces below 10%.'
      });
    }

    const fdAsym = parseFloat(d.forceDecks && d.forceDecks.asymmetry);
    if (fdAsym && fdAsym > 15) {
      limiters.push({
        category: 'Ground Reaction Force Asymmetry (ForceDecks)',
        priority: 1,
        finding: `CMJ bilateral asymmetry of ${fdAsym}% indicates a compensatory loading strategy under reactive demand.`,
        recommendation: 'Unilateral strength and plyometric work to correct GRF asymmetry. Split squats, single-leg RDL, and reactive asymmetry drills are priority.'
      });
    }

    const ffAsym = parseFloat(d.forceFrame && d.forceFrame.asymmetry);
    if (ffAsym && ffAsym > 15) {
      limiters.push({
        category: 'Isometric Strength Asymmetry (ForceFrame)',
        priority: 2,
        finding: `ForceFrame isometric profile shows ${ffAsym}% asymmetry across hip and shoulder strength.`,
        recommendation: 'Targeted unilateral strengthening required before advancing bilateral loading progressions.'
      });
    }

    // Sort stably by priority (lower number = more severe).
    limiters.sort((a, b) => a.priority - b.priority);
    return limiters;
  },

  // -----------------------------------------------------------------------
  // Internal helpers
  // -----------------------------------------------------------------------

  // True if client reports active pain with movement.
  // Accepts any text that starts with "none", "no pain", "nil", "n/a"
  // (or is blank / "0") as a pain-free entry.
  _hasPain(client) {
    const p = (client.movement.painWithMovement || '').toLowerCase().trim();
    if (!p || p === '0') return false;
    if (/^(none|no|n\/a|nil)\b/.test(p)) return false;
    return p.length > 2;
  },

  _buildRationale(client, pathway, phase, limiters) {
    const name  = client.profile.fullName || 'This client';
    const label = this.clientTypeLabel(client.profile.clientType);
    const top3  = limiters.slice(0, 3).map(l => l.category).join(', ');

    let r = `${name} has been classified as ${label} and assigned to the `;
    r += `${pathway} pathway, currently entering the ${phase} phase. `;
    if (top3) r += `The primary limiting factors identified are: ${top3}. `;
    r += 'This classification reflects the intersection of current physical ';
    r += 'capacity, movement quality, stated goals, and clinical status.';
    return r;
  },

  // Human-readable labels
  clientTypeLabel(ct) {
    const map = {
      general_population:    'a general population adult',
      youth:                 'a youth / first-time gym user',
      rehabilitation:        'a rehabilitation client',
      occupational:          'an occupational / return-to-work case',
      athlete_participation: 'an athlete targeting return to participation',
      athlete_sport:         'an athlete targeting return to sport',
      athlete_performance:   'an athlete targeting return to full performance'
    };
    return map[ct] || 'a client';
  },

  strengthLabel(level) {
    return {
      very_low: 'Very Low', low: 'Low', moderate: 'Moderate',
      advanced: 'Advanced', elite: 'Elite', unknown: 'Not Assessed'
    }[level] || level;
  },

  conditioningLabel(level) {
    return {
      poor: 'Poor', below_average: 'Below Average', average: 'Average',
      good: 'Good', excellent: 'Excellent', unknown: 'Not Assessed'
    }[level] || level;
  }
};
