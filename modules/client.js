/**
 * client.js
 * Client data model. Defines the shape of a client record and provides
 * helpers to read from / write to the HTML form.
 */

const Client = {

  // Returns a blank client object with all fields at default values
  createEmpty() {
    return {
      id: null,
      createdAt: null,
      updatedAt: null,

      profile: {
        fullName: '', age: '', sex: '', height: '', weight: '',
        bodyFat: '', restingHR: '', trainingAge: '',
        clientType: '', occupation: '', goals: '', injuryHistory: ''
      },

      metrics: {
        squat1RM: '', bench1RM: '', deadlift1RM: '',
        vo2max: '', mileTime: ''
      },

      movement: {
        mobilityRestrictions: '', stabilityDeficits: '',
        coordinationLiteracy: '', painWithMovement: '', balanceNotes: ''
      },

      diagnostics: {
        forceDecks: {
          cmjHeight: '', peakPower: '', asymmetry: '',
          brakingRFD: '', brakingImpulse: ''
        },
        nordBord: { leftForce: '', rightForce: '', imbalance: '' },
        forceFrame: {
          hipAdduction: '', hipAbduction: '',
          shoulderIR: '', shoulderER: '', asymmetry: ''
        },
        smartSpeed: { tenMeter: '', twentyMeter: '', cod: '' },
        dynaMo:     { romNotes: '', strengthNotes: '' },
        vbt:        { meanVelocity: '', velocityLoss: '', fvNotes: '' }
      }
    };
  },

  // Read all form fields into a client object
  fromForm() {
    const g = id => {
      const el = document.getElementById(id);
      return el ? el.value.trim() : '';
    };
    const c = this.createEmpty();

    // Profile
    c.profile.fullName      = g('fullName');
    c.profile.age           = g('age');
    c.profile.sex           = g('sex');
    c.profile.height        = g('height');
    c.profile.weight        = g('weight');
    c.profile.bodyFat       = g('bodyFat');
    c.profile.restingHR     = g('restingHR');
    c.profile.trainingAge   = g('trainingAge');
    c.profile.clientType    = g('clientType');
    c.profile.occupation    = g('occupation');
    c.profile.goals         = g('goals');
    c.profile.injuryHistory = g('injuryHistory');

    // Metrics
    c.metrics.squat1RM    = g('squat1RM');
    c.metrics.bench1RM    = g('bench1RM');
    c.metrics.deadlift1RM = g('deadlift1RM');
    c.metrics.vo2max      = g('vo2max');
    c.metrics.mileTime    = g('mileTime');

    // Movement
    c.movement.mobilityRestrictions = g('mobilityRestrictions');
    c.movement.stabilityDeficits    = g('stabilityDeficits');
    c.movement.coordinationLiteracy = g('coordinationLiteracy');
    c.movement.painWithMovement     = g('painWithMovement');
    c.movement.balanceNotes         = g('balanceNotes');

    // Diagnostics — ForceDecks
    c.diagnostics.forceDecks.cmjHeight      = g('cmjHeight');
    c.diagnostics.forceDecks.peakPower      = g('peakPower');
    c.diagnostics.forceDecks.asymmetry      = g('fdAsymmetry');
    c.diagnostics.forceDecks.brakingRFD     = g('brakingRFD');
    c.diagnostics.forceDecks.brakingImpulse = g('brakingImpulse');

    // Diagnostics — NordBord
    c.diagnostics.nordBord.leftForce  = g('nbLeft');
    c.diagnostics.nordBord.rightForce = g('nbRight');
    c.diagnostics.nordBord.imbalance  = g('nbImbalance');

    // Diagnostics — ForceFrame
    c.diagnostics.forceFrame.hipAdduction = g('ffHipAdd');
    c.diagnostics.forceFrame.hipAbduction = g('ffHipAbd');
    c.diagnostics.forceFrame.shoulderIR   = g('ffShoulderIR');
    c.diagnostics.forceFrame.shoulderER   = g('ffShoulderER');
    c.diagnostics.forceFrame.asymmetry    = g('ffAsymmetry');

    // Diagnostics — SmartSpeed
    c.diagnostics.smartSpeed.tenMeter    = g('ss10m');
    c.diagnostics.smartSpeed.twentyMeter = g('ss20m');
    c.diagnostics.smartSpeed.cod         = g('ssCOD');

    // Diagnostics — DynaMo
    c.diagnostics.dynaMo.romNotes      = g('dynaROM');
    c.diagnostics.dynaMo.strengthNotes = g('dynaStrength');

    // Diagnostics — VBT / GymAware
    c.diagnostics.vbt.meanVelocity = g('vbtMeanVel');
    c.diagnostics.vbt.velocityLoss = g('vbtVelLoss');
    c.diagnostics.vbt.fvNotes      = g('vbtFVNotes');

    return c;
  },

  // Populate form fields from a stored client object
  toForm(client) {
    const s = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val == null ? '' : val;
    };

    const p = client.profile || {};
    s('fullName', p.fullName);  s('age', p.age);          s('sex', p.sex);
    s('height',   p.height);    s('weight', p.weight);    s('bodyFat', p.bodyFat);
    s('restingHR', p.restingHR); s('trainingAge', p.trainingAge);
    s('clientType', p.clientType);  s('occupation', p.occupation);
    s('goals', p.goals);  s('injuryHistory', p.injuryHistory);

    const m = client.metrics || {};
    s('squat1RM', m.squat1RM);   s('bench1RM', m.bench1RM);
    s('deadlift1RM', m.deadlift1RM);
    s('vo2max', m.vo2max);       s('mileTime', m.mileTime);

    const mv = client.movement || {};
    s('mobilityRestrictions', mv.mobilityRestrictions);
    s('stabilityDeficits',    mv.stabilityDeficits);
    s('coordinationLiteracy', mv.coordinationLiteracy);
    s('painWithMovement',     mv.painWithMovement);
    s('balanceNotes',         mv.balanceNotes);

    const d = client.diagnostics || {};

    const fd = d.forceDecks || {};
    s('cmjHeight',      fd.cmjHeight);
    s('peakPower',      fd.peakPower);
    s('fdAsymmetry',    fd.asymmetry);
    s('brakingRFD',     fd.brakingRFD);
    s('brakingImpulse', fd.brakingImpulse);

    const nb = d.nordBord || {};
    s('nbLeft',      nb.leftForce);
    s('nbRight',     nb.rightForce);
    s('nbImbalance', nb.imbalance);

    const ff = d.forceFrame || {};
    s('ffHipAdd',     ff.hipAdduction);
    s('ffHipAbd',     ff.hipAbduction);
    s('ffShoulderIR', ff.shoulderIR);
    s('ffShoulderER', ff.shoulderER);
    s('ffAsymmetry',  ff.asymmetry);

    const ss = d.smartSpeed || {};
    s('ss10m',  ss.tenMeter);
    s('ss20m',  ss.twentyMeter);
    s('ssCOD',  ss.cod);

    const dm = d.dynaMo || {};
    s('dynaROM',      dm.romNotes);
    s('dynaStrength', dm.strengthNotes);

    const vb = d.vbt || {};
    s('vbtMeanVel', vb.meanVelocity);
    s('vbtVelLoss', vb.velocityLoss);
    s('vbtFVNotes', vb.fvNotes);
  },

  // Return an array of error strings; empty means valid
  validate(client) {
    const errors = [];
    if (!client.profile.fullName)   errors.push('Full name is required');
    if (!client.profile.clientType) errors.push('Client type is required');
    if (!client.profile.goals)      errors.push('Goals field is required');
    return errors;
  }
};
