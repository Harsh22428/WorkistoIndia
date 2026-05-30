// Screen 40 — Platform Settings
"use client";
export default function Settings() {
  return (
    <div className="space-y-4">
      <div className="card">
        <div className="font-semibold">Platform Branding</div>
        <div className="text-sm text-gray-600">Logo + banner managed via env/CDN — edit in Supabase Storage.</div>
      </div>
      <div className="card">
        <div className="font-semibold">Payment Gateway</div>
        <div className="text-sm text-gray-600">Razorpay keys are set via environment variables (<code>RAZORPAY_KEY_ID</code> / <code>RAZORPAY_KEY_SECRET</code>).</div>
      </div>
      <div className="card">
        <div className="font-semibold">SMTP / WhatsApp / Push</div>
        <div className="text-sm text-gray-600">Configure via <code>.env</code>. See <code>.env.example</code>.</div>
      </div>
      <div className="card">
        <div className="font-semibold">Run background jobs manually</div>
        <div className="text-sm text-gray-500">POST /api/admin/jobs/run/&lt;key&gt; — keys: <code>job_alert</code>, <code>boost_expiry</code>, <code>employer_inactivity</code>, <code>analytics_daily</code>, <code>partner_bonus</code></div>
      </div>
    </div>
  );
}
