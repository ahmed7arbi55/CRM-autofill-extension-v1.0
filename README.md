# CRM Autofill

Chrome / Edge extension that fills the **New Opportunity** and **New Lead** forms in Salesforce Lightning from ready-made presets.

## Install (developer mode)
1. Download the ZIP (or Releases) and unzip it to a permanent folder.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge) and enable **Developer mode**.
3. Click **Load unpacked** and select the folder.

## Use
1. Open the **New Opportunity** or **New Lead** form in Salesforce.
2. Click the extension icon and choose a preset.
3. Review the fields, then click **Save**. (For Leads, type the Last Name yourself.)

## Edit presets
All values live in `presets.js` (dropdown values, amounts, and description templates).
After editing, click **Reload** on the extension in the extensions page.

## Privacy
The extension runs only when you click it, only on the active tab, and does not collect, store, or send any data.
Permissions: `activeTab`, `scripting`.
