/**
 * app.js
 * App controller — tabs, save/load, report orchestration.
 * No framework. All modules are loaded as plain <script> tags.
 */

const App = {
  currentClient: null,

  init() {
    this._bindTabs();
    this._bindActions();
    this._bindLiveHints();
    this._showPlaceholder();
  },

  // --- Navigation ---

  _bindTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });
  },

  switchTab(id) {
    document.querySelectorAll('.tab-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.tab === id)
    );
    document.querySelectorAll('.tab-panel').forEach(p =>
      p.classList.toggle('active', p.id === 'tab-' + id)
    );
  },

  // --- Header action bindings ---

  _bindActions() {
    document.getElementById('btn-sample').addEventListener('click',    () => this.loadSample());
    document.getElementById('btn-new').addEventListener('click',       () => this.newClient());
    document.getElementById('btn-load').addEventListener('click',      () => this.openLoadModal());
    document.getElementById('btn-save').addEventListener('click',      () => this.saveClient());
    document.getElementById('btn-generate').addEventListener('click',  () => this.generateReport());
    document.getElementById('btn-export-pdf').addEventListener('click',() => Report.exportPDF());
    document.getElementById('modal-close').addEventListener('click',   () => this.closeModal());
    document.getElementById('load-modal').addEventListener('click', e => {
      if (e.target === e.currentTarget) this.closeModal();
    });
  },

  // Fill the form with a realistic demo client. Shows off the full flow
  // (athlete pathway, diagnostic flags, cascaded priorities) in one tap.
  loadSample() {
    const sample = Client.createEmpty();

    sample.profile = {
      fullName:      'Pat Lewis',
      age:           '29',
      sex:           'Female',
      height:        '170',
      weight:        '68',
      bodyFat:       '22',
      restingHR:     '58',
      trainingAge:   '4',
      clientType:    'athlete_sport',
      occupation:    'Netball — goal shoot, state league',
      goals:         'Return to competitive netball after left ACL reconstruction (hamstring graft, 8 months post-op). Full match participation by week 10, with symmetrical lower-body power output. Secondary goal: squat 1.5× BW and complete pre-season conditioning block symptom-free.',
      injuryHistory: 'Left ACL reconstruction 8 months ago (hamstring graft) — cleared for progressive gym training. Previous right ankle sprain (grade II) 2024. No current pain.'
    };

    sample.metrics = {
      squat1RM:    '90',
      bench1RM:    '45',
      deadlift1RM: '115',
      vo2max:      '46',
      mileTime:    '7:45'
    };

    sample.movement = {
      mobilityRestrictions: 'Limited left ankle dorsiflexion (~5° less than right in weight-bearing lunge). Mildly restricted left hip IR in prone test.',
      stabilityDeficits:    'Single-leg stance L 12 s vs R 30 s. Mild Trendelenburg on single-leg squat eccentric phase on left.',
      coordinationLiteracy: 'Competent lifter — clean technique across main lifts. Reduced confidence on reactive cutting on left.',
      painWithMovement:     'None currently',
      balanceNotes:         'Single-leg balance deficit on left post-op. Proprioceptive confidence returning but asymmetrical.'
    };

    sample.diagnostics = {
      forceDecks: {
        cmjHeight: '34.2', peakPower: '3850', asymmetry: '17.2',
        brakingRFD: '4200', brakingImpulse: '162'
      },
      nordBord:   { leftForce: '280', rightForce: '345', imbalance: '' },
      forceFrame: {
        hipAdduction: '190', hipAbduction: '260',
        shoulderIR: '180', shoulderER: '98', asymmetry: '9'
      },
      smartSpeed: { tenMeter: '1.86', twentyMeter: '3.12', cod: '2.48 s (505 test)' },
      dynaMo:     { romNotes: '', strengthNotes: '' },
      vbt:        {
        meanVelocity: '0.82', velocityLoss: '28',
        fvNotes: 'F-V profile skewed to force end — speed-strength work indicated in Phase 2.'
      }
    };

    this.currentClient = null;
    Client.toForm(sample);
    this._showPlaceholder();
    this._setClientName(sample.profile.fullName + ' (sample)');
    this.switchTab('profile');
    this._toast('Sample client loaded. Tap Generate Report to see the output.', 'success');
  },

  // --- Live hints on the Metrics tab (strength ratios + VO2 band) ---

  _bindLiveHints() {
    const update = () => {
      const wt  = parseFloat(document.getElementById('weight').value);
      const sq  = parseFloat(document.getElementById('squat1RM').value);
      const bp  = parseFloat(document.getElementById('bench1RM').value);
      const dl  = parseFloat(document.getElementById('deadlift1RM').value);
      const vo2 = parseFloat(document.getElementById('vo2max').value);

      const hint = (id, lift) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (!wt || !lift) { el.textContent = ''; return; }
        const r = lift / wt;
        const label = r < 0.75 ? 'Below average'
                   : r < 1.25 ? 'Intermediate'
                   : r < 1.75 ? 'Advanced'
                              : 'Elite';
        el.textContent = `${r.toFixed(2)}× BW — ${label}`;
      };

      hint('squat-ratio', sq);
      hint('bench-ratio', bp);
      hint('dl-ratio',    dl);

      const vo2El = document.getElementById('vo2-level');
      if (vo2El) {
        if (!vo2) { vo2El.textContent = ''; }
        else {
          vo2El.textContent =
            vo2 < 30 ? 'Poor' :
            vo2 < 38 ? 'Below average' :
            vo2 < 45 ? 'Average' :
            vo2 < 54 ? 'Good' : 'Excellent';
        }
      }
    };

    ['weight', 'squat1RM', 'bench1RM', 'deadlift1RM', 'vo2max'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', update);
    });
  },

  // --- Client CRUD ---

  newClient() {
    if (!confirm('Start a new client? Any unsaved changes will be lost.')) return;
    this.currentClient = null;
    Client.toForm(Client.createEmpty());
    this._showPlaceholder();
    this._setClientName('New Client');
    this.switchTab('profile');
  },

  saveClient() {
    const client = Client.fromForm();
    const errors = Client.validate(client);
    if (errors.length) { this._toast(errors.join('. '), 'error'); return; }

    // Preserve id and createdAt across edits
    if (this.currentClient) {
      client.id        = this.currentClient.id;
      client.createdAt = this.currentClient.createdAt;
    }

    const id = Storage.saveClient(client);
    this.currentClient = { ...client, id };
    this._setClientName(client.profile.fullName);
    this._toast('Client saved', 'success');
  },

  // Step 4: full orchestration. Classification done; Diagnostics and Planning
  // return their scaffold objects, which Report handles gracefully.
  generateReport() {
    const client = Client.fromForm();
    const errors = Client.validate(client);
    if (errors.length) { this._toast(errors.join('. '), 'error'); return; }

    const classification = Classification.classify(client);
    const diagnostics    = Diagnostics.process(client);
    const plan           = Planning.generate(client, classification);
    const reportData     = Report.generate(client, classification, diagnostics, plan);

    Report.render(reportData, 'report-output');
    this.switchTab('report');
    this._toast(`Report generated: ${classification.pathway}`, 'success');
  },

  // --- Load modal ---

  openLoadModal() {
    const clients = Storage.listClients()
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    const list = document.getElementById('client-list-modal');

    if (!clients.length) {
      list.innerHTML = '<p class="modal-empty">No saved clients yet.</p>';
    } else {
      list.innerHTML = clients.map(c => `
        <div class="modal-client-row" data-id="${c.id}">
          <span class="mc-name">${this._esc(c.name)}</span>
          <span class="mc-date">${new Date(c.updatedAt).toLocaleDateString()}</span>
          <button class="btn-sm btn-load-c" data-id="${c.id}">Load</button>
          <button class="btn-sm btn-del-c"  data-id="${c.id}">Delete</button>
        </div>
      `).join('');

      list.querySelectorAll('.btn-load-c').forEach(btn =>
        btn.addEventListener('click', () => {
          this._loadClient(btn.dataset.id);
          this.closeModal();
        })
      );
      list.querySelectorAll('.btn-del-c').forEach(btn =>
        btn.addEventListener('click', () => {
          if (confirm('Delete this client? This cannot be undone.')) {
            Storage.deleteClient(btn.dataset.id);
            btn.closest('.modal-client-row').remove();
          }
        })
      );
    }

    document.getElementById('load-modal').classList.add('open');
  },

  closeModal() {
    document.getElementById('load-modal').classList.remove('open');
  },

  _loadClient(id) {
    const client = Storage.loadClient(id);
    if (!client) { this._toast('Could not load client', 'error'); return; }
    this.currentClient = client;
    Client.toForm(client);
    this._setClientName(client.profile.fullName);
    this._showPlaceholder();
    this.switchTab('profile');
    this._toast('Client loaded', 'success');
  },

  // --- UI helpers ---

  _showPlaceholder() {
    document.getElementById('report-output').innerHTML = `
      <div class="report-placeholder">
        <div class="rp-icon">&#9679;</div>
        <h3>No Report Generated</h3>
        <p>Complete the client profile and click <strong>Generate Report</strong>.</p>
      </div>`;
  },

  _setClientName(name) {
    const el = document.getElementById('current-client-name');
    if (el) el.textContent = name || 'New Client';
  },

  _toast(msg, type = 'info') {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show ' + type;
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2800);
  },

  _esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
