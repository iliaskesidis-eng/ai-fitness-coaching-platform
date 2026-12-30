/**
 * storage.js
 * Thin localStorage wrapper. All persistence goes through here so the
 * backend can be swapped without touching anything else.
 *
 * Keys:
 *   pis_clients          — array of { id, name, updatedAt } (the index)
 *   pis_client_<id>      — a single full client record
 */

const Storage = {
  PREFIX: 'pis_',

  // Save any value under a namespaced key
  save(key, data) {
    try {
      localStorage.setItem(this.PREFIX + key, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('Storage.save failed:', e);
      return false;
    }
  },

  // Load a value (returns null if absent or parse fails)
  load(key) {
    try {
      const raw = localStorage.getItem(this.PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

  remove(key) {
    localStorage.removeItem(this.PREFIX + key);
  },

  // --- Client-specific helpers ---

  // Persist a client record. Assigns an id if missing and updates the index.
  // Returns the final id.
  saveClient(client) {
    const id = client.id || this._generateId();
    client.id        = id;
    client.updatedAt = new Date().toISOString();
    if (!client.createdAt) client.createdAt = client.updatedAt;

    const summary = {
      id,
      name:      client.profile.fullName || 'Unnamed',
      updatedAt: client.updatedAt
    };

    const clients = this.listClients();
    const idx = clients.findIndex(c => c.id === id);
    if (idx >= 0) clients[idx] = summary;
    else          clients.push(summary);

    this.save('clients', clients);
    this.save('client_' + id, client);
    return id;
  },

  loadClient(id) {
    return this.load('client_' + id);
  },

  listClients() {
    return this.load('clients') || [];
  },

  deleteClient(id) {
    const remaining = this.listClients().filter(c => c.id !== id);
    this.save('clients', remaining);
    this.remove('client_' + id);
  },

  clearAll() {
    Object.keys(localStorage)
      .filter(k => k.startsWith(this.PREFIX))
      .forEach(k => localStorage.removeItem(k));
  },

  _generateId() {
    return 'c_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }
};
