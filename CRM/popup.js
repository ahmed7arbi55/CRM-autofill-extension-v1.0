// ---------- PRESETS (edit values here) ----------
// type: "date"  -> text input by field name (value "TODAY" = current date dd/mm/yyyy)
// type: "text"  -> text input by field name
// type: "pick"  -> picklist by its label
const COMMON = [
  { type: "date", name: "CloseDate", value: "TODAY" },
  { type: "pick", label: "Channel Source", value: "Phone" },
  { type: "pick", label: "Channel Source Sub Category", value: "Inbound" },
  { type: "pick", label: "Stage", value: "Registered Not Paid" },
  { type: "pick", label: "Customer Type", value: "B2C Customer" },
  { type: "pick", label: "Customer Country/Territory", value: "Kuwait" },
  { type: "pick", label: "Opportunity Currency", value: "KWD - Kuwaiti Dinar" }
];

const PRESETS = {
  "PL AD": [
    ...COMMON,
    { type: "pick", label: "Opportunity Type", value: "AL - General English" },
    { type: "text", name: "Opportunity_Amount_Original__c", value: "245" }
  ],
  "PL YL": [
    ...COMMON,
    { type: "pick", label: "Opportunity Type", value: "YL - Other" },
    { type: "text", name: "Opportunity_Amount_Original__c", value: "375" }
  ]
};
// -------------------------------------------------

// This function runs INSIDE the Salesforce page (must be self-contained).
async function fillForm(fields) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) =>
    (s || "").toLowerCase().replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, " ").trim();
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

  const setPick = async (label, value) => {
    const btn = await waitFor(() => {
      const b = document.querySelector(`button[role="combobox"][aria-label="${label}"]`);
      return b && !b.disabled ? b : null;
    }, 5000);
    if (!btn) return { ok: false, note: "dropdown not found or still disabled" };
    const target = norm(value);
    if (norm(btn.getAttribute("data-value")) === target) return { ok: true };

    btn.click();
    const box = btn.closest("lightning-base-combobox");
    const opts = await waitFor(() => {
      const o = box.querySelectorAll('[role="option"]');
      return o.length ? Array.from(o) : null;
    });
    if (!opts) return { ok: false, note: "no options appeared" };

    const textOf = (o) => norm(o.textContent);
    const valOf = (o) => norm((o.closest("[data-value]") || o).getAttribute("data-value"));
    const match =
      opts.find((o) => valOf(o) === target || textOf(o) === target) ||
      opts.find((o) => textOf(o).includes(target));

    if (!match) {
      const available = opts.map((o) => o.textContent.trim()).join(" | ");
      btn.click(); // close dropdown
      return { ok: false, note: "option not found. Available: " + available };
    }
    match.click();
    await sleep(350); // let dependent picklists unlock
    return { ok: true };
  };

  const results = [];
  for (const f of fields) {
    let r;
    try {
      if (f.type === "pick") r = await setPick(f.label, f.value);
      else r = await setText(f.name, f.value === "TODAY" ? today() : f.value);
    } catch (e) {
      r = { ok: false, note: String(e) };
    }
    results.push({ field: f.label || f.name, ...r });
  }
  return results;
}

// ---------- Popup UI ----------
const buttonsEl = document.getElementById("buttons");
const statusEl = document.getElementById("status");

Object.keys(PRESETS).forEach((name) => {
  const b = document.createElement("button");
  b.textContent = name;
  b.addEventListener("click", () => run(name, b));
  buttonsEl.appendChild(b);
});

async function run(name, btn) {
  statusEl.textContent = "";
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/lightning\.force\.com/.test(tab.url || "")) {
    statusEl.innerHTML = '<span class="fail">Open the New Opportunity form in Salesforce first.</span>';
    return;
  }
  const all = buttonsEl.querySelectorAll("button");
  all.forEach((x) => (x.disabled = true));
  statusEl.textContent = "Filling…";
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: fillForm,
      args: [PRESETS[name]]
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
