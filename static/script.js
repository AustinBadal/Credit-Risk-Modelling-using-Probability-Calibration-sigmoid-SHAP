// Leave empty when this page is served by the same FastAPI app.
// If you host the frontend elsewhere, set e.g. "https://your-api.onrender.com"
const API_URL = "";

const $ = (s) => document.querySelector(s);
const form = $("#form"), result = $("#result"), btn = $("#submit"), err = $("#error");
const income = $("#person_income"), amount = $("#loan_amnt"), share = $("#loan_percent_income");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Loan grade pills
$(".grades").innerHTML = "ABCDEFG".split("").map((g, i) =>
  `<label><input type="radio" name="loan_grade" value="${g}" ${i === 0 ? "required" : ""}><span>${g}</span></label>`).join("");

// loan_percent_income = loan amount / income
function syncShare() {
  const i = +income.value, a = +amount.value;
  share.value = i > 0 && a > 0 ? (a / i).toFixed(2) : "";
}
income.addEventListener("input", syncShare);
amount.addEventListener("input", syncShare);

$("#sample").addEventListener("click", () => {
  const s = { person_age: 29, person_income: 54000, person_home_ownership: "RENT", person_emp_length: 4,
    loan_intent: "EDUCATION", loan_amnt: 12000, loan_int_rate: 11.8, loan_grade: "C",
    cb_person_default_on_file: "N", cb_person_cred_hist_length: 5 };
  for (const [k, v] of Object.entries(s)) {
    const el = form.elements[k];
    if (el instanceof RadioNodeList) el.value = v; else el.value = v;
  }
  syncShare();
});

function countUp(el, to, ms) {
  if (reduce) { el.textContent = to.toFixed(1) + "%"; return; }
  const t0 = performance.now();
  (function step(now) {
    const p = Math.min((now - t0) / ms, 1), e = 1 - Math.pow(1 - p, 3);
    el.textContent = (to * e).toFixed(1) + "%";
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}

function placeTick(t) {
  const a = Math.PI * t, r1 = 88, r2 = 112, tk = $("#tick");
  tk.setAttribute("x1", 120 - r1 * Math.cos(a)); tk.setAttribute("y1", 120 - r1 * Math.sin(a));
  tk.setAttribute("x2", 120 - r2 * Math.cos(a)); tk.setAttribute("y2", 120 - r2 * Math.sin(a));
}

function show(data) {
  const p = Number(data.default_probability), t = Number(data.threshold);
  const high = data.default_prediction === 1;
  placeTick(t);
  result.classList.add("has-result");
  result.dataset.state = high ? "high" : "low";
  $("#arc").style.strokeDasharray = `${p * 100} 100`;
  $("#needle").style.transform = `rotate(${p * 180 - 90}deg)`;
  countUp($("#pct"), p * 100, 1400);

  const v = $("#verdict");
  v.textContent = data.Result || (high ? "High Risk" : "Low Risk");
  v.classList.remove("pop"); void v.offsetWidth; v.classList.add("pop");

  const gap = Math.abs(p - t) * 100;
  $("#detail").textContent = high
    ? `${gap.toFixed(1)} points above the ${(t * 100).toFixed(1)}% cutoff. This application should go to manual review.`
    : `${gap.toFixed(1)} points below the ${(t * 100).toFixed(1)}% cutoff. This application is within the accepted range.`;
  $("#s-prob").textContent = (p * 100).toFixed(1) + "%";
  $("#s-thr").textContent = (t * 100).toFixed(1) + "%";
  $("#s-dec").textContent = high ? "Default" : "No default";
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  err.hidden = true;
  if (!form.checkValidity()) { form.reportValidity(); return; }

  const f = new FormData(form), n = (k) => parseFloat(f.get(k));
  const payload = {
    person_age: parseInt(f.get("person_age"), 10),
    person_income: n("person_income"),
    person_home_ownership: f.get("person_home_ownership"),
    person_emp_length: n("person_emp_length"),
    loan_intent: f.get("loan_intent"),
    loan_grade: f.get("loan_grade"),
    loan_amnt: n("loan_amnt"),
    loan_int_rate: n("loan_int_rate"),
    loan_percent_income: n("loan_percent_income"),
    cb_person_default_on_file: f.get("cb_person_default_on_file"),
    cb_person_cred_hist_length: parseInt(f.get("cb_person_cred_hist_length"), 10),
  };

  const label = btn.querySelector(".label");
  btn.disabled = true; btn.classList.add("loading"); label.textContent = "Scoring...";
  // Free Render instances sleep when idle, so the first request can be slow.
  const slow = setTimeout(() => (label.textContent = "Waking up the model..."), 4000);

  try {
    const res = await fetch(`${API_URL}/predict`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`The server returned ${res.status}. Check the values and try again.`);
    show(await res.json());
  } catch (ex) {
    err.textContent = ex instanceof TypeError
      ? "Could not reach the API. Check your connection or the API_URL in script.js."
      : ex.message;
    err.hidden = false;
  } finally {
    clearTimeout(slow);
    btn.disabled = false; btn.classList.remove("loading"); label.textContent = "Score application";
  }
});
