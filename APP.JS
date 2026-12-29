const form = document.querySelector("#bmi-form");
const metricFields = document.querySelector("#metric-fields");
const imperialFields = document.querySelector("#imperial-fields");
const unitButtons = document.querySelectorAll(".unit-btn");
const errorBox = document.querySelector("#form-error");
const bmiValue = document.querySelector("#bmi-value");
const bmiLabel = document.querySelector("#bmi-label");
const resultStatus = document.querySelector("#result-status");
const resultNote = document.querySelector("#result-note");
const saveButton = document.querySelector("#save-result");
const needle = document.querySelector("#gauge-needle");
const historyList = document.querySelector("#history-list");
const entryCount = document.querySelector("#entry-count");

let unit = localStorage.getItem("bmi:units") || "metric";
let latestResult = null;
let history = loadHistory();

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem("bmi:entries") || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem("bmi:entries", JSON.stringify(history));
    return true;
  } catch {
    errorBox.textContent = "Browser storage is unavailable. Your result cannot be saved.";
    return false;
  }
}

function setUnit(nextUnit) {
  if (nextUnit === unit) return;
  // Convert the current values before switching, so the user's measurements remain.
  if (unit === "metric") {
    const cm = Number(document.querySelector("#height-cm").value);
    const kg = Number(document.querySelector("#weight-kg").value);
    if (cm > 0) {
      const totalInches = cm / 2.54;
      document.querySelector("#height-ft").value = Math.floor(totalInches / 12);
      document.querySelector("#height-in").value = (totalInches % 12).toFixed(1);
    }
    if (kg > 0) document.querySelector("#weight-lb").value = (kg * 2.2046226218).toFixed(1);
  } else {
    const ft = Number(document.querySelector("#height-ft").value);
    const inches = Number(document.querySelector("#height-in").value);
    const lb = Number(document.querySelector("#weight-lb").value);
    const totalInches = ft * 12 + inches;
    if (totalInches > 0) document.querySelector("#height-cm").value = (totalInches * 2.54).toFixed(1);
    if (lb > 0) document.querySelector("#weight-kg").value = (lb / 2.2046226218).toFixed(1);
  }
  unit = nextUnit;
  localStorage.setItem("bmi:units", unit);
  metricFields.hidden = unit !== "metric";
  imperialFields.hidden = unit !== "imperial";
  unitButtons.forEach(button => {
    const active = button.dataset.unit === unit;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  errorBox.textContent = "";
}

function readMeasurements() {
  let heightCm, weightKg;
  if (unit === "metric") {
    heightCm = Number(document.querySelector("#height-cm").value);
    weightKg = Number(document.querySelector("#weight-kg").value);
    if (!Number.isFinite(heightCm) || heightCm < 50 || heightCm > 250) {
      throw new Error("Enter a height between 50 and 250 cm.");
    }
    if (!Number.isFinite(weightKg) || weightKg < 10 || weightKg > 300) {
      throw new Error("Enter a weight between 10 and 300 kg.");
    }
  } else {
    const feet = Number(document.querySelector("#height-ft").value);
    const inches = Number(document.querySelector("#height-in").value);
    const pounds = Number(document.querySelector("#weight-lb").value);
    const totalInches = feet * 12 + inches;
    if (!Number.isFinite(feet) || !Number.isFinite(inches) || feet < 1 || feet > 8 || inches < 0 || inches >= 12 || totalInches < 20 || totalInches > 98) {
      throw new Error("Enter a valid height in feet and inches.");
    }
    if (!Number.isFinite(pounds) || pounds < 22 || pounds > 661) {
      throw new Error("Enter a weight between 22 and 661 lb.");
    }
    heightCm = totalInches * 2.54;
    weightKg = pounds / 2.2046226218;
  }
  return { heightCm, weightKg };
}

function categoryFor(bmi) {
  if (bmi < 18.5) return { label: "Below the adult reference range", colour: "#83b9d7" };
  if (bmi < 25) return { label: "Within the adult reference range", colour: "#7fc49a" };
  if (bmi < 30) return { label: "Above the adult reference range", colour: "#e8bd73" };
  return { label: "Higher adult BMI range", colour: "#db8c83" };
}

function moveNeedle(bmi) {
  // Map BMI 12–42 onto the SVG's 180-degree semi-circle.
  const bounded = Math.max(12, Math.min(42, bmi));
  const angle = -90 + ((bounded - 12) / 30) * 180;
  needle.style.transform = `rotate(${angle}deg)`;
}

function calculate(event) {
  event.preventDefault();
  errorBox.textContent = "";
  try {
    const { heightCm, weightKg } = readMeasurements();
    const bmi = Number((weightKg / Math.pow(heightCm / 100, 2)).toFixed(1));
    const ageValue = document.querySelector("#age").value;
    const age = ageValue ? Number(ageValue) : null;
    if (ageValue && (!Number.isInteger(age) || age < 1 || age > 120)) {
      throw new Error("Enter an age between 1 and 120, or leave it blank.");
    }
    latestResult = { id: Date.now(), date: new Date().toISOString(), heightCm, weightKg, bmi, age };
    bmiValue.textContent = bmi.toFixed(1);
    moveNeedle(bmi);
    resultStatus.textContent = "CALCULATED";
    if (age !== null && age < 18) {
      bmiLabel.textContent = "BMI-for-age interpretation is different.";
      resultNote.textContent = "For people under 18, adult BMI categories do not apply. A qualified health professional uses age- and sex-specific growth references to interpret BMI.";
    } else {
      const category = categoryFor(bmi);
      bmiLabel.textContent = category.label;
      resultNote.textContent = "This is an adult screening reference only. BMI is one measure and should not be used on its own to assess health.";
    }
    saveButton.disabled = false;
  } catch (error) {
    errorBox.textContent = error.message;
  }
}

function renderHistory() {
  entryCount.textContent = history.length;
  if (!history.length) {
    historyList.innerHTML = '<p class="empty-state">No saved calculations yet. Your saved results will appear here.</p>';
    return;
  }
  historyList.replaceChildren();
  history.forEach(entry => {
    const item = document.createElement("div");
    item.className = "history-item";
    const details = document.createElement("div");
    const value = document.createElement("strong");
    value.textContent = entry.bmi.toFixed(1);
    const date = document.createElement("small");
    date.textContent = new Date(entry.date).toLocaleString();
    details.append(value, date);
    const category = document.createElement("span");
    category.className = "history-category";
    category.textContent = entry.age !== null && entry.age < 18 ? "Age-specific review needed" : "Adult reference only";
    const remove = document.createElement("button");
    remove.className = "delete-entry";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Delete saved entry");
    remove.addEventListener("click", () => {
      history = history.filter(record => record.id !== entry.id);
      saveHistory();
      renderHistory();
    });
    item.append(details, category, remove);
    historyList.append(item);
  });
}

unitButtons.forEach(button => button.addEventListener("click", () => setUnit(button.dataset.unit)));
form.addEventListener("submit", calculate);
saveButton.addEventListener("click", () => {
  if (!latestResult) return;
  history.unshift(latestResult);
  if (saveHistory()) {
    renderHistory();
    saveButton.textContent = "Saved ✓";
    saveButton.disabled = true;
  } else {
    history.shift();
  }
});
document.querySelector("#clear-history").addEventListener("click", () => {
  if (!history.length) return;
  history = [];
  saveHistory();
  renderHistory();
  saveButton.textContent = "Save to history";
  saveButton.disabled = !latestResult;
});

metricFields.hidden = unit !== "metric";
imperialFields.hidden = unit !== "imperial";
unitButtons.forEach(button => {
  const active = button.dataset.unit === unit;
  button.classList.toggle("active", active);
  button.setAttribute("aria-pressed", String(active));
});
renderHistory();
