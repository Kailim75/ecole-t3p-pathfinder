// Default CSS + HTML templates for document generation seed data

export const DEFAULT_TEMPLATE_CSS = `
  @page { size: A4; margin: 12mm 12mm 14mm 12mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 12px; line-height: 1.35; }
  h1,h2,h3 { margin: 0 0 8px; }
  .muted { color: #666; }
  .row { display: flex; justify-content: space-between; gap: 12px; }
  .col { flex: 1; }
  .card { border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px; }
  .divider { height: 1px; background: #e5e7eb; margin: 12px 0; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #e5e7eb; padding: 8px; vertical-align: top; }
  th { background: #f3f4f6; text-align: left; }
  .avoid-break { page-break-inside: avoid; break-inside: avoid; }
  .page-break { page-break-before: always; break-before: page; }
  .footer { position: fixed; bottom: 8mm; left: 12mm; right: 12mm; font-size: 10px; color:#666; }
`;

export const FACTURE_TEMPLATE_BODY = `
<div class="row avoid-break">
  <div class="col">
    <h2>{{org.name}}</h2>
    <div class="muted">{{org.address}}</div>
    <div class="muted">SIRET : {{org.siret}}</div>
  </div>
  <div class="col card">
    <div><b>FACTURE</b> n° {{invoice.number}}</div>
    <div>Date : {{invoice.date}}</div>
    <div>Client : {{user.full_name}}</div>
  </div>
</div>
<div class="divider"></div>
<table class="avoid-break">
  <thead>
    <tr><th>Désignation</th><th>Qté</th><th>PU</th><th>Total</th></tr>
  </thead>
  <tbody>
    <tr>
      <td>{{invoice.item_label}}</td>
      <td>1</td>
      <td>{{invoice.price}} €</td>
      <td>{{invoice.price}} €</td>
    </tr>
  </tbody>
</table>
<div class="divider"></div>
<div class="row avoid-break">
  <div class="col"></div>
  <div class="col card">
    <div><b>Total TTC</b> : {{invoice.price}} €</div>
    <div class="muted">Modalités : {{invoice.payment_terms}}</div>
  </div>
</div>
<div class="footer">
  {{org.name}} — {{org.email}} — {{org.phone}}
</div>
`;

export const FACTURE_VARIABLES_SCHEMA = [
  { name: "org.name", type: "string", label: "Nom de l'organisme", required: true },
  { name: "org.address", type: "string", label: "Adresse de l'organisme", required: true },
  { name: "org.siret", type: "string", label: "SIRET", required: true },
  { name: "org.email", type: "string", label: "Email organisme" },
  { name: "org.phone", type: "string", label: "Téléphone organisme" },
  { name: "invoice.number", type: "string", label: "Numéro de facture", required: true },
  { name: "invoice.date", type: "string", label: "Date de facture", required: true },
  { name: "invoice.item_label", type: "string", label: "Désignation", required: true },
  { name: "invoice.price", type: "string", label: "Prix TTC", required: true },
  { name: "invoice.payment_terms", type: "string", label: "Modalités de paiement" },
  { name: "user.full_name", type: "string", label: "Nom complet du client", required: true },
];
