import { useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const PROVIDERS = {
  telebirr: "Telebirr",
  cbe: "CBE",
  cbebirr: "CBE Birr",
  dashen: "Dashen",
  abyssinia: "Abyssinia",
};
const TITLES = {
  VERIFIED: "Verified",
  ALREADY_USED: "Already used",
  MISMATCH: "Does not match",
  NOT_FOUND: "Not found",
  UNCONFIRMED: "Not confirmed",
};

function App() {
  const [form, setForm] = useState({
    provider: "telebirr",
    reference: "",
    expectedAmount: "",
  });
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value });
    setResult(null);
  };

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/verifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      setResult(res.ok ? data : { verdict: "UNCONFIRMED", reason: data.error });
    } catch {
      setResult({
        verdict: "UNCONFIRMED",
        reason: "No connection. Try again.",
      });
    }
    setBusy(false);
  }

  return (
    <main>
      <h1>PayVerify</h1>
      <form onSubmit={submit}>
        <label>
          Paid with
          <select value={form.provider} onChange={set("provider")}>
            {Object.entries(PROVIDERS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Reference number
          <input
            required
            value={form.reference}
            onChange={set("reference")}
            autoCapitalize="characters"
          />
        </label>
        <label>
          Amount you expect (ETB)
          <input
            required
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            value={form.expectedAmount}
            onChange={set("expectedAmount")}
          />
        </label>
        <button disabled={busy}>{busy ? "Checking…" : "Check payment"}</button>
      </form>

      {result && (
        <section role="status" className={result.verdict}>
          <h2>{TITLES[result.verdict]}</h2>
          <p>{result.reason}</p>
          {result.receipt && (
            <p>
              {result.receipt.payerName} paid {result.receipt.amount} ETB on{" "}
              {new Date(result.receipt.paidAt).toLocaleString()}
            </p>
          )}
        </section>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
