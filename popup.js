// This function runs INSIDE the Salesforce page (must be self-contained).
async function fillForm(job) {
  const { requires, fields } = job;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) =>
    (s || "").toLowerCase().replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, " ").trim();
  // squash: ignore case, spaces, dashes and punctuation when comparing dropdown values
  const sq = (s) => norm(s).replace(/[^a-z0-9\u0600-\u06ff]/g, "");
  const toText = (v) => (Array.isArray(v) ? v.join("\n") : String(v ?? ""));

  const waitFor = async (fn, timeout = 4000) => {
    const t = Date.now();
    while (Date.now() - t < timeout) {
      const v = fn();
      if (v) return v;
      await sleep(100);
    }
    return null;
  };

  const today = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
  };

  if (!document.querySelector(requires)) {
    return [{ field: "form", ok: false, note: "Open the matching New form first (Opportunity or Lead)." }];
  }

  const setText = async (name, value) => {
    const el = await waitFor(() => document.querySelector(`input[name="${name}"]`));
    if (!el) return { ok: false, note: "field not found" };
    el.scrollIntoView({ block: "center", behavior: "instant" });
    el.focus();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.blur();
    return { ok: true };
  };

  const setArea = async (label, value) => {
    const targetLabel = norm(label);
    const lab = await waitFor(() =>
      Array.from(document.querySelectorAll("lightning-textarea label")).find(
        (l) => norm(l.textContent).replace(/^\*\s*/, "") === targetLabel
      )
    );
    const el = lab && lab.closest("lightning-textarea")?.querySelector("textarea");
    if (!el) return { ok: false, note: "text box not found" };
    el.scrollIntoView({ block: "center", behavior: "instant" });
    el.focus();
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.blur();
    return { ok: true };
  };

  const setPick = async (label, value) => {
    const btn = await waitFor(() => {
      const b = document.querySelector(`button[role="combobox"][aria-label="${label}"]`);
      return b && !b.disabled ? b : null;
    }, 6000);
    if (!btn) return { ok: false, note: "dropdown not found or still disabled" };

    const target = sq(value);
    const currentVal = sq(btn.getAttribute("data-value"));
    const currentText = sq(btn.textContent);
    if (currentVal === target || currentText === target) {
      return { ok: true };
    }

    btn.scrollIntoView({ block: "center", behavior: "instant" });
    btn.click();

    const controlsId = btn.getAttribute("aria-controls");
    const box =
      btn.closest("lightning-base-combobox") ||
      (controlsId && document.getElementById(controlsId)) ||
      btn.parentElement;

    const opts = await waitFor(() => {
      if (!box) return null;
      const o = box.querySelectorAll('[role="option"]');
      return o.length ? Array.from(o) : null;
    });
    if (!opts) return { ok: false, note: "no options appeared" };

    const textOf = (o) => sq(o.textContent);
    const valOf = (o) => sq((o.closest("[data-value]") || o).getAttribute("data-value"));
    const match =
      opts.find((o) => valOf(o) === target || textOf(o) === target) ||
      opts.find((o) => textOf(o).includes(target));

    if (!match) {
      const available = opts.map((o) => o.textContent.trim()).join(" | ");
      btn.click();
      return { ok: false, note: "option not found. Available: " + available };
    }

    match.click();
    await sleep(500); // let dependent dropdowns unlock
    return { ok: true };
  };

  const results = [];
  for (const f of fields) {
    let r;
    try {
      if (f.type === "pick") r = await setPick(f.label, f.value);
      else if (f.type === "textarea") r = await setArea(f.label, toText(f.value));
      else r = await setText(f.name, f.value === "TODAY" ? today() : toText(f.value));
    } catch (e) {
      r = { ok: false, note: String(e) };
    }
    results.push({ field: f.label || f.name, ...r });
  }
  return results;
}

// ---------- Popup State & UI ----------
const els = {
  versionBadge: document.getElementById("version-badge"),
  syncBtn: document.getElementById("sync-btn"),
  settingsBtn: document.getElementById("settings-btn"),
  contextBar: document.getElementById("context-bar"),
  contextDot: document.getElementById("context-dot"),
  contextText: document.getElementById("context-text"),
  updateBanner: document.getElementById("update-banner"),
  updateLink: document.getElementById("update-link"),
  settingsPanel: document.getElementById("settings-panel"),
  remoteUrlInput: document.getElementById("remote-url-input"),
  saveSettingsBtn: document.getElementById("save-settings-btn"),
  resetSettingsBtn: document.getElementById("reset-settings-btn"),
  syncMeta: document.getElementById("sync-meta"),
  groups: document.getElementById("groups"),
  status: document.getElementById("status"),
  footerSync: document.getElementById("footer-sync")
};

let activePresetsData = null;
let isBusy = false;

function compareSemver(a, b) {
  const pa = String(a || "0").split(".").map((n) => parseInt(n, 10) || 0);
  const pb = String(b || "0").split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

function isValidPresetsPayload(data) {
  return Boolean(data && Array.isArray(data.groups) && data.groups.length > 0);
}

function setStatus(type, lines) {
  els.status.replaceChildren();
  if (!lines || !lines.length) {
    els.status.className = "status hidden";
    return;
  }
  els.status.className = `status status-${type}`;
  lines.forEach((line) => {
    const span = document.createElement("span");
    span.className = "status-line";
    span.textContent = line;
    els.status.appendChild(span);
  });
}

function formatSyncTime(ts) {
  if (!ts) return "never";
  try {
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "recently";
  }
}

function updateSyncMeta(source, lastSyncAt, presetsVersion, errorMsg) {
  const ver = presetsVersion ? `v${presetsVersion}` : "local";
  if (errorMsg) {
    els.footerSync.textContent = `Offline (${ver})`;
    els.syncMeta.textContent = `Using ${source} (${ver}) · Last sync failed: ${errorMsg}`;
    return;
  }
  if (source === "cloud") {
    const timeStr = formatSyncTime(lastSyncAt);
    els.footerSync.textContent = `Cloud ${ver} · ${timeStr}`;
    els.syncMeta.textContent = `Synced from cloud (${ver}) at ${timeStr}`;
  } else {
    els.footerSync.textContent = `Local ${ver}`;
    els.syncMeta.textContent = `Using bundled local presets (${ver})`;
  }
}

function checkVersionUpdate(data) {
  const currentVersion = chrome.runtime.getManifest().version;
  els.versionBadge.textContent = `v${currentVersion}`;
  if (data && data.latestExtensionVersion && compareSemver(data.latestExtensionVersion, currentVersion) > 0) {
    els.updateLink.href = EXTENSION_CONFIG.repoUrl;
    els.updateBanner.classList.remove("hidden");
  } else {
    els.updateBanner.classList.add("hidden");
  }
}

function renderGroups(data) {
  activePresetsData = data;
  els.groups.replaceChildren();

  data.groups.forEach((group) => {
    const section = document.createElement("section");
    section.className = "group-section";

    const header = document.createElement("div");
    header.className = "group-header";

    const title = document.createElement("h2");
    title.className = "group-title";
    title.textContent = group.group;

    const count = document.createElement("span");
    count.className = "group-count";
    count.textContent = `${group.presets.length} presets`;

    header.appendChild(title);
    header.appendChild(count);

    const list = document.createElement("div");
    list.className = "preset-list";

    group.presets.forEach((preset) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset-card";
      btn.disabled = isBusy;

      const info = document.createElement("div");
      info.className = "preset-info";

      const nameEl = document.createElement("span");
      nameEl.className = "preset-name";
      nameEl.textContent = preset.name;

      const subEl = document.createElement("span");
      subEl.className = "preset-sub";
      subEl.textContent = preset.subtitle || `${preset.fields.length} fields`;

      info.appendChild(nameEl);
      info.appendChild(subEl);

      const arrow = document.createElement("span");
      arrow.className = "preset-arrow";
      arrow.textContent = "→";

      btn.appendChild(info);
      btn.appendChild(arrow);
      btn.addEventListener("click", () => runPreset(group, preset));
      list.appendChild(btn);
    });

    section.appendChild(header);
    section.appendChild(list);
    els.groups.appendChild(section);
  });

  checkVersionUpdate(data);
}

async function loadBundledPresets() {
  const res = await fetch(chrome.runtime.getURL("presets.json"), { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!isValidPresetsPayload(data)) throw new Error("Invalid bundled presets.json");
  return data;
}

async function fetchRemotePresets(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { cache: "no-store", signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!isValidPresetsPayload(data)) throw new Error("Invalid presets schema");
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function syncFromCloud({ manual = false } = {}) {
  const stored = await chrome.storage.local.get(["remoteUrl", "syncSource", "lastSyncAt"]);
  const remoteUrl =
    stored.remoteUrl !== undefined ? stored.remoteUrl : EXTENSION_CONFIG.defaultRemotePresetsUrl;

  if (!remoteUrl) {
    if (manual) {
      setStatus("warn", ["Cloud URL is empty. Using bundled local presets."]);
    }
    return;
  }

  els.syncBtn.classList.add("spinning");
  els.syncBtn.disabled = true;

  try {
    const remoteData = await fetchRemotePresets(remoteUrl);
    const now = Date.now();
    await chrome.storage.local.set({
      cachedPresets: remoteData,
      lastSyncAt: now,
      syncSource: "cloud"
    });
    renderGroups(remoteData);
    updateSyncMeta("cloud", now, remoteData.presetsVersion);
    if (manual) {
      setStatus("ok", [`Synced presets v${remoteData.presetsVersion || "1.4.0"} from cloud.`]);
    }
  } catch (err) {
    const reason = err.name === "AbortError" ? "Request timed out" : err.message;
    updateSyncMeta(
      stored.syncSource || "local",
      stored.lastSyncAt,
      activePresetsData?.presetsVersion,
      reason
    );
    if (manual) {
      setStatus("warn", [`Cloud sync failed (${reason}). Using cached/local presets.`]);
    }
  } finally {
    els.syncBtn.classList.remove("spinning");
    els.syncBtn.disabled = false;
  }
}

async function checkActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && /lightning\.force\.com/i.test(tab.url || "")) {
      els.contextDot.className = "dot dot-ok";
      els.contextText.textContent = "Salesforce Lightning ready";
    } else {
      els.contextDot.className = "dot dot-warn";
      els.contextText.textContent = "Open a Salesforce Lightning page";
    }
  } catch {
    els.contextDot.className = "dot dot-muted";
    els.contextText.textContent = "Ready";
  }
}

async function runPreset(group, preset) {
  setStatus(null, []);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/lightning\.force\.com/i.test(tab.url || "")) {
    setStatus("fail", ["Open the New Opportunity or New Lead form in Salesforce first."]);
    return;
  }

  isBusy = true;
  const buttons = els.groups.querySelectorAll("button.preset-card");
  buttons.forEach((b) => (b.disabled = true));
  setStatus("loading", [`Filling ${preset.name}...`]);

  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: fillForm,
      args: [{ requires: group.requires, fields: preset.fields }]
    });

    const failed = (result || []).filter((r) => !r.ok);
    if (!failed.length) {
      setStatus("ok", [`✓ ${preset.name}: all ${result.length} fields filled. Review, then Save.`]);
    } else {
      const filledCount = result.length - failed.length;
      const lines = [`✓ ${filledCount} of ${result.length} fields filled`];
      failed.forEach((r) => lines.push(`✗ ${r.field}: ${r.note}`));
      setStatus(filledCount > 0 ? "warn" : "fail", lines);
    }
  } catch (e) {
    setStatus("fail", [`Error: ${e.message}`]);
  } finally {
    isBusy = false;
    buttons.forEach((b) => (b.disabled = false));
  }
}

function toggleSettings() {
  const isHidden = els.settingsPanel.classList.toggle("hidden");
  els.settingsBtn.setAttribute("aria-expanded", String(!isHidden));
}

async function saveSettings() {
  const raw = els.remoteUrlInput.value.trim();
  if (raw && !/^https?:\/\//i.test(raw)) {
    setStatus("fail", ["Please enter a valid http:// or https:// URL."]);
    return;
  }
  await chrome.storage.local.set({ remoteUrl: raw });
  if (!raw) {
    await useLocalPresets();
    return;
  }
  await syncFromCloud({ manual: true });
}

async function useLocalPresets() {
  const bundled = await loadBundledPresets();
  await chrome.storage.local.set({
    remoteUrl: "",
    cachedPresets: bundled,
    syncSource: "local",
    lastSyncAt: null
  });
  els.remoteUrlInput.value = "";
  renderGroups(bundled);
  updateSyncMeta("local", null, bundled.presetsVersion);
  setStatus("ok", ["Switched to bundled local presets."]);
}

async function init() {
  els.syncBtn.addEventListener("click", () => syncFromCloud({ manual: true }));
  els.settingsBtn.addEventListener("click", toggleSettings);
  els.saveSettingsBtn.addEventListener("click", saveSettings);
  els.resetSettingsBtn.addEventListener("click", useLocalPresets);

  checkActiveTab();

  const stored = await chrome.storage.local.get([
    "remoteUrl",
    "cachedPresets",
    "lastSyncAt",
    "syncSource"
  ]);

  const effectiveUrl =
    stored.remoteUrl !== undefined ? stored.remoteUrl : EXTENSION_CONFIG.defaultRemotePresetsUrl;
  els.remoteUrlInput.value = effectiveUrl;

  let initialData = null;
  let initialSource = "local";

  if (isValidPresetsPayload(stored.cachedPresets)) {
    initialData = stored.cachedPresets;
    initialSource = stored.syncSource || "cloud";
  } else {
    initialData = await loadBundledPresets();
  }

  renderGroups(initialData);
  updateSyncMeta(initialSource, stored.lastSyncAt, initialData.presetsVersion);

  const isStale = !stored.lastSyncAt || Date.now() - stored.lastSyncAt > EXTENSION_CONFIG.cacheTtlMs;
  if (effectiveUrl && isStale) {
    syncFromCloud({ manual: false });
  }
}

init();
