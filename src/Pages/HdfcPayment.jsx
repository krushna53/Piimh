import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { v4 as uuidv4 } from "uuid";
import "aos/dist/aos.css";

// Course names and prices are temporary. Each key's price must match AMOUNT_CATALOG in
// netlify/functions/hdfc-init-order.js and hdfc-lock-amount.js.
// slug is used in shareable links (/payment/<slug>); changing one breaks links already shared.
const AMOUNTS = [
  { course: "TA 101",          slug: "ta-101",          value: "100.00",  key: "AMT_100"  },
  { course: "Relationship",    slug: "relationship",    value: "250.00",  key: "AMT_250"  },
  { course: "Socio Political", slug: "socio-political", value: "400.00",  key: "AMT_400"  },
  { course: "Psychotherapy",   slug: "psychotherapy",   value: "500.00",  key: "AMT_500"  },
  { course: "Course 5",        slug: "course-5",        value: "750.00",  key: "AMT_750"  },
  { course: "Course 6",        slug: "course-6",        value: "1000.00", key: "AMT_1000" },
];
const DEFAULT_COURSE = AMOUNTS[0];
// Names longer than this get a full-width button so they stay on one line
const MAX_SHORT_NAME = 17;

const styles = {
  page: { display: "flex", justifyContent: "center", padding: "24px" },
  card: { width: 420, background: "#fff", borderRadius: 12, padding: 20, boxShadow: "0 6px 20px rgba(12,24,60,0.08)" },
  header: { display: "flex", gap: 12, alignItems: "center", marginBottom: 12 },
  iconWrap: { width: 44, height: 44, borderRadius: 10, background: "#1a3faa", display: "flex", alignItems: "center", justifyContent: "center" },
  brandTitle: { fontSize: 16, fontWeight: 700, margin: 0, letterSpacing: "-0.3px" },
  brandSub: { fontSize: 13, color: "#7b8ab8", margin: 0, marginTop: 2 },
  divider: { height: 1, background: "linear-gradient(90deg, #e8ecf8 0%, #f5f6fa 100%)", marginBottom: 28 },
  sectionLabel: { fontSize: 11, fontWeight: 600, color: "#9ba8c5", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 },
  amountGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gridAutoFlow: "dense", gap: 8, marginBottom: 28 },
  amtBtn: (selected) => ({ padding: "11px 8px", border: selected ? "1.5px solid #1a3faa" : "1.5px solid #e4e8f5", borderRadius: 10, background: selected ? "#eef2ff" : "#fafbff", color: selected ? "#1a3faa" : "#4a5580", fontSize: 14, fontWeight: selected ? 700 : 500, cursor: "pointer" }),
  fullRow: { gridColumn: "1 / -1" },
  courseName: { display: "block", fontSize: 12, lineHeight: 1.3, marginBottom: 3 },
  coursePrice: { display: "block", fontSize: 15, fontWeight: 700 },
  fieldRow: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 },
  field: { marginBottom: 14 },
  label: { display: "block", fontSize: 11, fontWeight: 600, color: "#9ba8c5", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 7 },
  input: { width: "100%", padding: "11px 14px", border: "1.5px solid #e4e8f5", borderRadius: 10, background: "#fafbff", color: "#0f1c3f", fontSize: 14, outline: "none" },
  totalRow: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 16px", background: "#f4f6ff", borderRadius: 12, marginBottom: 24 },
  totalLabel: { fontSize: 13, color: "#7b8ab8", fontWeight: 500 },
  totalAmount: { fontSize: 22, fontWeight: 700, color: "#1a3faa", letterSpacing: "-0.5px" },
  payBtn: (loading) => ({ width: "100%", padding: 14, background: loading ? "#6b82c4" : "linear-gradient(135deg, #1a3faa 0%, #2952cc 100%)", color: "#fff", border: "none", borderRadius: 12, fontSize: 15, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer" }),
  security: { display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 14, fontSize: 12, color: "#b0b9d4" },
};

const CardIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
    <rect x="2" y="5" width="20" height="14" rx="3" stroke="white" strokeWidth="1.6" />
    <path d="M2 10h20" stroke="white" strokeWidth="1.6" />
    <rect x="5" y="14" width="5" height="2" rx="1" fill="white" />
  </svg>
);

const LockIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
    <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.8" />
    <path d="M8 11V7a4 4 0 018 0v4" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

const HdfcPaymentForm = () => {
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [sessionToken, setSessionToken] = useState(null);
  const { course: courseSlug } = useParams();
  const navigate = useNavigate();
  // Course from the link, if it names a valid one
  const [initialCourse] = useState(() => AMOUNTS.find((c) => c.slug === courseSlug) || DEFAULT_COURSE);
  const [form, setForm] = useState({
    amountKey: initialCourse.key,
    amount: initialCourse.value,
    customerId: "CUST_" + uuidv4(),
    customerEmail: "",
    customerPhone: "",
    orderId: uuidv4().replace(/-/g, "").slice(0, 20),
    firstName: "",
    lastName: "",
  });

  // Get sessionToken on page load and lock the initially selected course
  React.useEffect(() => {
    fetch("/api/v1/hdfc/init-session", { method: "POST", headers: { "Content-Type": "application/json" } })
      .then((r) => r.json())
      .then(async (d) => {
        if (!d.success) return;
        setSessionToken(d.sessionToken);
        await fetch("/api/v1/hdfc/lock-amount", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionToken: d.sessionToken, amountKey: initialCourse.key }),
        });
      })
      .catch(() => {});
  }, [initialCourse]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Update lock on server whenever user changes amount selection
  const selectAmount = async ({ slug, value, key }) => {
    setForm((prev) => ({ ...prev, amount: value, amountKey: key }));
    navigate(`/payment/${slug}`, { replace: true });
    if (!sessionToken) return;
    try {
      await fetch("/api/v1/hdfc/lock-amount", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken, amountKey: key }),
      });
    } catch (_) {}
  };
  const formatAmount = (val) => {
    const num = parseFloat(val || "0");
    return "₹" + num.toLocaleString("en-IN");
  };

  const startPayment = async () => {
    if (!form.firstName || !form.lastName || !form.customerEmail || !form.customerPhone) {
      return alert("Please fill in all fields before proceeding.");
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.customerEmail)) return alert("Please enter a valid email address.");
    if (form.customerPhone.replace(/\D/g, "").length < 10) return alert("Please enter a valid phone number.");

    try {
      setLoading(true);
      const amount = parseFloat(form.amount);
      const orderId = form.orderId;

      if (!sessionToken) {
        return alert("Session not ready. Please refresh the page and try again.");
      }

      // Step 1: Send amountKey + sessionToken — server resolves amount from catalog and locks it to session
      const initRes = await fetch("/api/v1/hdfc/init-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, amountKey: form.amountKey, sessionToken }),
      });
      const initData = await initRes.json();

      if (!initRes.ok || !initData.success) {
        // #5 — If duplicate orderId, generate a new one and ask user to retry
        if (initRes.status === 409) {
          setForm((prev) => ({ ...prev, orderId: uuidv4().replace(/-/g, "").slice(0, 20) }));
          return alert("Duplicate order detected. Please try again.");
        }
        throw new Error(initData.message || "Failed to initialise payment order");
      }

      // Store the per-order access token so the status page can prove it's
      // the same browser that initiated this payment when it later reads
      // /transaction-log/:orderId (fixes IDOR — orderId alone is no longer
      // enough to read someone else's transaction).
      if (initData.accessToken) {
        sessionStorage.setItem("orderAccessToken", initData.accessToken);
      }

      // #2 — Step 2: Submit payment with the server-issued amountHash
    const { amount: _, ...formWithoutAmount } = form;

    const requestPayload = {
     ...formWithoutAmount,
     orderId,
     amountHash: initData.amountHash,
};

      const res = await fetch("/api/v1/hdfc/create-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
      });

      const text = await res.text();
      let data = {};
      if (text) {
        try { data = JSON.parse(text); } catch { data = { message: text }; }
      }

      if (!res.ok) throw new Error(data.message || `Payment initiation failed (Status: ${res.status})`);
      if (!data.paymentLink) throw new Error("No payment link received from server");

      sessionStorage.setItem("pendingOrderId", orderId);
      sessionStorage.setItem("pendingAmount", String(amount));
      window.location.href = data.paymentLink;
    } catch (err) {
      console.error(err);
      alert(`Payment error: ${err.message || err}`);
      // Generate fresh orderId on any failure so next attempt is not flagged as duplicate
      setForm((prev) => ({ ...prev, orderId: uuidv4().replace(/-/g, "").slice(0, 20) }));
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = (name) => ({
    ...styles.input,
    borderColor: focusedField === name ? "#1a3faa" : "#e4e8f5",
    boxShadow: focusedField === name ? "0 0 0 3px rgba(26,63,170,0.08)" : "none",
  });

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.iconWrap}><CardIcon /></div>
          <div>
            <p style={styles.brandTitle}>HDFC Payment</p>
            <p style={styles.brandSub}>Secure checkout · SSL encrypted</p>
          </div>
        </div>

        <div style={styles.divider} />

        <div style={{ marginBottom: 28 }}>
          <p style={styles.sectionLabel}>Select course</p>
          <div style={styles.amountGrid}>
            {AMOUNTS.map(({ course, slug, value, key }) => (
              <button key={key} style={{ ...styles.amtBtn(form.amountKey === key), ...(course.length > MAX_SHORT_NAME && styles.fullRow) }} onClick={() => selectAmount({ slug, value, key })}>
                <span style={styles.courseName}>{course}</span>
                <span style={styles.coursePrice}>{formatAmount(value)}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={styles.fieldRow}>
          <div style={styles.field}>
            <label style={styles.label}>First name</label>
            <input name="firstName" value={form.firstName} onChange={handleChange} onFocus={() => setFocusedField("firstName")} onBlur={() => setFocusedField(null)} style={inputStyle("firstName")} />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>Last name</label>
            <input name="lastName" value={form.lastName} onChange={handleChange} onFocus={() => setFocusedField("lastName")} onBlur={() => setFocusedField(null)} style={inputStyle("lastName")} />
          </div>
        </div>

        <div style={styles.field}>
          <label style={styles.label}>Email address</label>
          <input name="customerEmail" type="email" value={form.customerEmail} onChange={handleChange} onFocus={() => setFocusedField("customerEmail")} onBlur={() => setFocusedField(null)} style={inputStyle("customerEmail")} />
        </div>

        <div style={styles.field}>
          <label style={styles.label}>Phone number</label>
          <input name="customerPhone" type="tel" value={form.customerPhone} onChange={handleChange} onFocus={() => setFocusedField("customerPhone")} onBlur={() => setFocusedField(null)} style={inputStyle("customerPhone")} />
        </div>

        <div style={styles.totalRow}>
          <span style={styles.totalLabel}>Total payable</span>
          <span style={styles.totalAmount}>{formatAmount(form.amount)}</span>
        </div>

        <button style={styles.payBtn(loading)} onClick={startPayment} disabled={loading}>
          {loading ? "Processing..." : `Pay ${formatAmount(form.amount)} securely`}
        </button>

        <div style={styles.security}>
          <LockIcon />
          <span>256-bit SSL · PCI DSS compliant · HDFC SmartGateway</span>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
};

export default HdfcPaymentForm;
