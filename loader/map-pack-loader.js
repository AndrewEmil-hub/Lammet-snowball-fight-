/**
 * محمّل "الخرايط الإضافية" للمة الشلة.
 *
 * - أول مرة اللاعب يدوس "تحميل": بينزّل manifest.json وبعدين ملفات الباك (بشريط تقدّم)،
 *   ويتأكد من البصمة (sha256)، ويخزنهم في IndexedDB على الجهاز.
 * - بعد كده "العب" بيشغّل النسخة المتخزنة من غير نت.
 * - التحديث: بينزّل النسخة الجديدة جنب القديمة، ولما تكمل بس بيبدّل ويمسح القديمة (لو النت فصل في النص، القديمة لسه شغالة).
 *
 * شغال في المتصفح وفي WebView بتاع الـ APK (Capacitor) بنفس الكود. ملف واحد من غير مكتبات.
 *
 *   const packs = createPackLoader({ baseUrl: 'https://cdn.example.com/packs' });
 *   await packs.install('snowball', { onProgress: (p) => bar.value = p });
 *   const mod = await packs.load('snowball');
 *   const game = mod.mount(el, { onExit: () => game.destroy() });
 */

const DB_VERSION = 1;

function openDB(name) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('packs')) db.createObjectStore('packs'); // id → { manifest, installedAt }
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files'); // "id@version/path" → Blob
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(db, stores, mode, fn) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(stores, mode);
    let out;
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('IndexedDB transaction aborted'));
    out = fn(...stores.map((s) => t.objectStore(s)));
  });
}
const reqP = (r) =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

async function sha256Hex(buf) {
  if (!globalThis.crypto?.subtle) return null; // مش secure context: بنعدّي التحقق
  const h = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const MIME = { js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', mp3: 'audio/mpeg', ogg: 'audio/ogg', glb: 'model/gltf-binary', css: 'text/css' };
const mimeOf = (p) => MIME[p.split('.').pop().toLowerCase()] || 'application/octet-stream';

/** بينزّل ملف وبيبلّغ بالتقدّم (بالبايت) */
async function download(url, onBytes, signal) {
  const res = await fetch(url, { cache: 'no-cache', signal });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  if (!res.body || !res.body.getReader) {
    const buf = await res.arrayBuffer();
    onBytes(buf.byteLength);
    return buf;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    n += value.byteLength;
    onBytes(value.byteLength);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.byteLength;
  }
  return out.buffer;
}

export function createPackLoader({ baseUrl, dbName = 'lammet-packs', appApi = 1 } = {}) {
  if (!baseUrl) throw new Error('baseUrl is required');
  const base = baseUrl.replace(/\/+$/, '');
  let dbp = null;
  const db = () => (dbp ||= openDB(dbName));
  const loaded = new Map(); // id → { version, module, url }
  const fileKey = (id, version, path) => `${id}@${version}/${path}`;

  async function installed(id) {
    const d = await db();
    const rec = await tx(d, ['packs'], 'readonly', (s) => reqP(s.get(id)));
    return rec || null;
  }

  async function fetchManifest(id, signal) {
    const res = await fetch(`${base}/${id}/manifest.json`, { cache: 'no-cache', signal });
    if (!res.ok) throw new Error(`manifest HTTP ${res.status}`);
    const m = await res.json();
    if (m.id !== id) throw new Error('manifest id mismatch');
    return m;
  }

  return {
    /** الباك متخزن؟ بيرجّع { manifest, installedAt } أو null */
    installed,

    /** آخر نسخة على السيرفر (محتاج نت) */
    fetchManifest,

    /** فيه تحديث؟ من غير نت بيرجّع hasUpdate=false */
    async checkUpdate(id) {
      const rec = await installed(id);
      try {
        const latest = await fetchManifest(id);
        return { installed: rec?.manifest.version || null, latest: latest.version, hasUpdate: !!rec && rec.manifest.version !== latest.version, size: latest.totalSize, compatible: (latest.api || 1) <= appApi };
      } catch (e) {
        return { installed: rec?.manifest.version || null, latest: null, hasUpdate: false, offline: true, error: String(e) };
      }
    },

    /**
     * تحميل/تحديث. onProgress(0..1, { loaded, total })
     * بيرجّع الـ manifest اللي اتخزن.
     */
    async install(id, { onProgress, signal } = {}) {
      const m = await fetchManifest(id, signal);
      if ((m.api || 1) > appApi) throw new Error('محتاج تحدّث لمة الشلة الأول عشان الخريطة دي');
      const total = m.totalSize || m.files.reduce((a, f) => a + (f.size || 0), 0);
      let got = 0;
      const tick = (n) => {
        got += n;
        onProgress?.(total ? Math.min(1, got / total) : 0, { loaded: got, total });
      };
      onProgress?.(0, { loaded: 0, total });
      // ننزّل كل حاجة الأول (في الذاكرة) وبعدين نكتب مرة واحدة
      const blobs = [];
      for (const f of m.files) {
        const buf = await download(`${base}/${id}/${f.path}${f.sha256 ? `?v=${f.sha256.slice(0, 12)}` : ''}`, tick, signal);
        if (f.sha256) {
          const hex = await sha256Hex(buf);
          if (hex && hex !== f.sha256) throw new Error(`الملف ${f.path} وصل بايظ، جرّب تاني`);
        }
        blobs.push([f.path, new Blob([buf], { type: mimeOf(f.path) })]);
      }
      try {
        await navigator.storage?.persist?.();
      } catch {}
      const d = await db();
      const old = await installed(id);
      await tx(d, ['packs', 'files'], 'readwrite', (packs, files) => {
        for (const [path, blob] of blobs) files.put(blob, fileKey(id, m.version, path));
        packs.put({ manifest: m, installedAt: Date.now() }, id);
      });
      // امسح ملفات النسخة القديمة
      if (old && old.manifest.version !== m.version) {
        await tx(d, ['files'], 'readwrite', (files) => {
          for (const f of old.manifest.files) files.delete(fileKey(id, old.manifest.version, f.path));
        });
      }
      onProgress?.(1, { loaded: total, total });
      return m;
    },

    /** بيشغّل الباك المتخزن (من غير نت). بيرجّع الموديول: { meta, mount } */
    async load(id) {
      const rec = await installed(id);
      if (!rec) throw new Error(`الخريطة ${id} مش متحملة`);
      const { manifest: m } = rec;
      const hit = loaded.get(id);
      if (hit && hit.version === m.version) return hit.module;
      const d = await db();
      const blob = await tx(d, ['files'], 'readonly', (s) => reqP(s.get(fileKey(id, m.version, m.entry))));
      if (!blob) throw new Error('ملفات الخريطة ناقصة، اعمل تحميل تاني');
      const url = URL.createObjectURL(new Blob([blob], { type: 'text/javascript' }));
      let mod;
      try {
        mod = await import(/* @vite-ignore */ url);
      } finally {
        // الموديول اتحمّل خلاص، الرابط مش محتاجينه
        URL.revokeObjectURL(url);
      }
      if (typeof mod.mount !== 'function') throw new Error('الباك ده مش خريطة صالحة');
      loaded.set(id, { version: m.version, module: mod });
      return mod;
    },

    /** مسح الخريطة من الجهاز */
    async uninstall(id) {
      const rec = await installed(id);
      if (!rec) return;
      const d = await db();
      await tx(d, ['packs', 'files'], 'readwrite', (packs, files) => {
        for (const f of rec.manifest.files) files.delete(fileKey(id, rec.manifest.version, f.path));
        packs.delete(id);
      });
      loaded.delete(id);
    },
  };
}
