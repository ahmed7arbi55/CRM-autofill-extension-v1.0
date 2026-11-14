// This function runs INSIDE the Salesforce page (must be self-contained).
async function fillForm(job) {
  const { requires, fields } = job;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) =>
    (s || "").toLowerCase().replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, " ").trim();
  // squash: ignore case, spaces, dashes and punctuation when comparing dropdown values
  const sq = (s) => norm(s).replace(/[^a-z0-9\u0600-\u06ff]/g, "");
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
    el.focus();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.blur();
    return { ok: true };
  };

  const setArea = async (label, value) => {
    const lab = await waitFor(() =>
      Array.from(document.querySelectorAll("lightning-textarea label")).find(
        (l) => norm(l.textContent) === norm(label)
      )
    );
    const el = lab && lab.closest("lightning-textarea").querySelector("textarea");
    if (!el) return { ok: false, note: "text box not found" };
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
    if (sq(btn.getAttribute("data-value")) === target) return { ok: true };

    btn.click();
    const box = btn.closest("lightning-base-combobox");
    const opts = await waitFor(() => {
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
      btn.click(); // close dropdown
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
      else if (f.type === "textarea") r = await setArea(f.label, f.value);
      else r = await setText(f.name, f.value === "TODAY" ? today() : f.value);
    } catch (e) {
      r = { ok: false, note: String(e) };
    }
    results.push({ field: f.label || f.name, ...r });
  }
  return results;
}

// ---------- Popup UI ----------
const groupsEl = document.getElementById("groups");
const statusEl = document.getElementById("status");

PRESET_GROUPS.forEach((g) => {
  const h = document.createElement("h2");
  h.textContent = g.group;
  groupsEl.appendChild(h);
  const row = document.createElement("div");
  row.className = "row";
  Object.keys(g.presets).forEach((name) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.addEventListener("click", () => run(g, name));
    row.appendChild(b);
  });
  groupsEl.appendChild(row);
});

async function run(group, name) {
  statusEl.textContent = "";
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/lightning\.force\.com/.test(tab.url || "")) {
    statusEl.innerHTML = '<span class="fail">Open the New form in Salesforce first.</span>';
    return;
  }
  const all = groupsEl.querySelectorAll("button");
  all.forEach((x) => (x.disabled = true));
  statusEl.textContent = "Filling…";
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: fillForm,
      args: [{ requires: group.requires, fields: group.presets[name] }]
    });
    const failed = result.filter((r) => !r.ok);
    if (!failed.length) {
      statusEl.innerHTML = `<span class="ok">✓ ${name}: all fields filled. Review, then Save.</span>`;
    } else {
      statusEl.innerHTML =
        `<span class="ok">✓ ${result.length - failed.length} filled</span><br>` +
        failed.map((r) => `<span class="fail">✗ ${r.field}: ${r.note}</span>`).join("<br>");
    }
  } catch (e) {
    statusEl.innerHTML = `<span class="fail">Error: ${e.message}</span>`;
  }
  all.forEach((x) => (x.disabled = false));
}
