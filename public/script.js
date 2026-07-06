const form = document.getElementById("identifyForm");
const fileInput = document.getElementById("plantImage");
const dropZone = document.querySelector(".drop-zone");
const previewWrap = document.getElementById("previewWrap");
const imagePreview = document.getElementById("imagePreview");
const identifyButton = document.getElementById("identifyButton");
const resetButton = document.getElementById("resetButton");
const emptyState = document.getElementById("emptyState");
const loadingState = document.getElementById("loadingState");
const statusText = document.getElementById("statusText");
const resultCards = document.getElementById("resultCards");
const historyList = document.getElementById("historyList");
const toast = document.getElementById("toast");

const fields = {
  resultStatus: document.getElementById("resultStatus"),
  commonName: document.getElementById("commonName"),
  scientificName: document.getElementById("scientificName"),
  confidenceScore: document.getElementById("confidenceScore"),
  plantCare: document.getElementById("plantCare"),
  diseaseName: document.getElementById("diseaseName"),
  diseaseCause: document.getElementById("diseaseCause"),
  diseaseSolution: document.getElementById("diseaseSolution"),
  diseasePrevention: document.getElementById("diseasePrevention")
};

const HISTORY_STORAGE_KEY = "plantHistory:v2";

let selectedFile = null;
let history = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || "[]");

localStorage.removeItem("plantHistory");

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove("is-hidden");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.add("is-hidden"), 3800);
}

function clearResultDetails() {
  fields.commonName.textContent = "-";
  fields.scientificName.textContent = "-";
  fields.confidenceScore.textContent = "0%";
  fields.plantCare.textContent = "-";
  fields.diseaseName.textContent = "-";
  fields.diseaseCause.textContent = "-";
  fields.diseaseSolution.textContent = "-";
  fields.diseasePrevention.textContent = "-";
}

function setUiState(state, message = "") {
  const isBusy = state === "uploading" || state === "analyzing";

  identifyButton.disabled = isBusy || !selectedFile;
  identifyButton.textContent = state === "analyzing" ? "Menganalisis..." : "Identifikasi Tanaman";
  loadingState.classList.toggle("is-hidden", !isBusy);
  resultCards.classList.toggle("is-hidden", state !== "success" && state !== "error");
  emptyState.classList.toggle("is-hidden", state !== "idle");
  statusText.textContent = message || (state === "uploading" ? "Mengunggah gambar..." : "Menganalisis gambar tanaman...");

  if (state === "error") {
    fields.resultStatus.textContent = message || "Gagal menganalisis gambar.";
    clearResultDetails();
  }
}

function validateFile(file) {
  const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

  if (!file) return false;

  if (!allowedTypes.includes(file.type)) {
    showToast("Format file harus JPG, JPEG, PNG, atau WEBP.");
    return false;
  }

  if (file.size > 5 * 1024 * 1024) {
    showToast("Ukuran gambar maksimal 5MB.");
    return false;
  }

  return true;
}

function renderPreview(file) {
  const reader = new FileReader();

  reader.onload = () => {
    imagePreview.src = reader.result;
    previewWrap.classList.remove("is-hidden");
  };

  reader.readAsDataURL(file);
}

function handleFile(file) {
  if (!validateFile(file)) {
    fileInput.value = "";
    selectedFile = null;
    identifyButton.disabled = true;
    setUiState("idle");
    return;
  }

  selectedFile = file;
  identifyButton.disabled = false;
  setUiState("uploading", "Memuat preview gambar...");
  renderPreview(file);
  window.setTimeout(() => setUiState("idle"), 250);
}

function renderResult(result) {
  fields.resultStatus.textContent = result.identified
    ? "Berhasil mengidentifikasi tanaman."
    : result.message || "Tanaman tidak dapat diidentifikasi dengan tingkat keyakinan yang memadai.";
  fields.commonName.textContent = result.nama_umum || "-";
  fields.scientificName.textContent = result.nama_ilmiah || "-";
  fields.confidenceScore.textContent = `${Number(result.confidence_score || 0)}%`;
  fields.plantCare.textContent = result.cara_perawatan || "-";
  fields.diseaseName.textContent = result.hama_penyakit?.nama || "-";
  fields.diseaseCause.textContent = result.hama_penyakit?.penyebab || "-";
  fields.diseaseSolution.textContent = result.hama_penyakit?.solusi || "-";
  fields.diseasePrevention.textContent = result.hama_penyakit?.pencegahan || "-";

  setUiState("success");
}

function saveHistory(result) {
  if (!result.identified) {
    return;
  }

  const item = {
    ...result,
    createdAt: new Date().toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "short"
    })
  };

  history = [item, ...history].slice(0, 5);
  localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  historyList.innerHTML = "";

  if (!history.length) {
    historyList.innerHTML = '<p class="muted">Belum ada riwayat identifikasi.</p>';
    return;
  }

  history.forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "history-item";
    button.innerHTML = `
      <strong>${item.nama_umum || "Tanaman teridentifikasi"}</strong>
      <span>${Number(item.confidence_score || 0)}%</span>
      <small>${item.createdAt}</small>
    `;
    button.addEventListener("click", () => renderResult(item));
    historyList.appendChild(button);
  });
}

function resetForm() {
  form.reset();
  selectedFile = null;
  imagePreview.removeAttribute("src");
  previewWrap.classList.add("is-hidden");
  identifyButton.disabled = true;
  identifyButton.textContent = "Identifikasi Tanaman";
  setUiState("idle");
}

fileInput.addEventListener("change", (event) => {
  handleFile(event.target.files[0]);
});

["dragenter", "dragover"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add("drag-over");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove("drag-over");
  });
});

dropZone.addEventListener("drop", (event) => {
  const file = event.dataTransfer.files[0];
  fileInput.files = event.dataTransfer.files;
  handleFile(file);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!selectedFile) {
    showToast("Silakan unggah gambar tanaman terlebih dahulu.");
    return;
  }

  const formData = new FormData();
  formData.append("plantImage", selectedFile);

  try {
    setUiState("analyzing", "Mengunggah gambar...");

    const response = await fetch("/api/identify", {
      method: "POST",
      body: formData
    });

    setUiState("analyzing", "Menganalisis gambar tanaman...");

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Identifikasi gagal.");
    }

    renderResult(data);
    saveHistory(data);
  } catch (error) {
    setUiState("error", error.message);
    showToast(error.message);
  } finally {
    identifyButton.disabled = !selectedFile;
    identifyButton.textContent = "Identifikasi Tanaman";
  }
});

resetButton.addEventListener("click", resetForm);
renderHistory();
