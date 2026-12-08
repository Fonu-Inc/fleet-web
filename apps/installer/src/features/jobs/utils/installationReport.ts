import type { InstallerJobDetail } from "@truckmoov/api/auth";

function esc(value: unknown) {
  return String(value ?? "").replace(
    /[&<>]/g,
    c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
    })[c] as string,
  );
}

/**
 * The design's downloadable installation report (`Ads`): a standalone HTML page built from the
 * job. Photos are listed by name; the job payload carries no image data.
 */
export function installationReportHtml(job: InstallerJobDetail, time: string) {
  const c = job.customer;
  const checklist = job.checklist.groups.flatMap(g => g.items.map(i => `<tr><td>${esc(g.label)}</td><td>${esc(i.label)}</td><td>${i.checked ? "Completed" : "Not completed"}</td></tr>`)).join("");
  const units = job.units.map(u => `
<h2>Vehicle</h2>
<div class="grid">
<div>Registration: ${esc(u.vehicle?.registrationNumber ?? "-")}</div><div>Type: ${esc(u.vehicle?.vehicleType ?? "-")}</div>
<div>Make: ${esc(u.vehicle?.make ?? "-")}</div><div>Model: ${esc(u.vehicle?.model ?? "-")}</div>
</div>
<h2>Device</h2>
<div class="grid">
<div>Device: ${esc(u.device?.name ?? u.device?.id ?? "-")}</div><div>IMEI: ${esc(u.device?.imei ?? "-")}</div>
<div>Manufacturer: ${esc(u.device?.manufacturer ?? "-")}</div><div>Model: ${esc(u.device?.model ?? "-")}</div>
${u.sim ? `<div>SIM: ${esc(u.sim.msisdn ?? u.sim.iccid)} (${esc(u.sim.carrier)})</div><div>Activation: ${esc(u.sim.activationStatus)}</div>` : ""}
</div>`).join("");
  const photos = job.evidence.map(e => `<p>${esc(e.label)}, ${esc(e.fileName)}</p>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8" />
<title>Installation Report ${esc(job.jobNumber)}</title>
<style>
body{font-family:system-ui,Segoe UI,Arial,sans-serif;padding:32px;color:#111}
h1{font-size:20px} h2{font-size:15px;margin-top:24px}
table{border-collapse:collapse;width:100%;font-size:13px}
td,th{border:1px solid #ddd;padding:6px 8px;text-align:left}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px}
</style></head><body>
<h1>Truckmoov, Installation Report</h1>
<p>Work order <strong>${esc(job.jobNumber)}</strong> · Status: ${job.status === "completed" ? "Completed" : esc(job.status)}</p>
<h2>Customer</h2>
<div class="grid">
<div>Customer: ${esc(c.customerName)}</div><div>Type: ${esc(c.customerType ?? "-")}</div>
<div>Phone: ${esc(c.phone)}</div><div>Email: ${esc(c.email ?? "-")}</div>
<div>Address: ${esc(c.address)}</div>
</div>
<h2>Installation</h2>
<div class="grid">
<div>Scheduled: ${esc(c.scheduledDate)} ${esc(time)}</div>
<div>Completed: ${esc(job.completion.installationDate || "-")}</div>
<div>Vehicles: ${esc(job.completion.vehicles)} · Devices: ${esc(job.completion.devices)}</div>
<div>Installer: ${esc(job.completion.installer)}</div>
</div>
${units}
<h2>Checklist</h2>
<table><thead><tr><th>Section</th><th>Item</th><th>Result</th></tr></thead><tbody>${checklist}</tbody></table>
<h2>Issues & remarks</h2>
<p>${esc(job.completion.notes || job.notes || "No issues reported.")}</p>
<h2>Photos</h2>
<div>${photos || "<p>No photos captured.</p>"}</div>
</body></html>`;
}
