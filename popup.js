const DEFAULT_SETTINGS = {
  minHourlyRate: 12.0,
  minReward: 1.0,
  maxMinutes: 30,
  boostKeywords: "AI, LLM, chatbot, evaluation, writing, reasoning",
  excludeKeywords: "webcam, microphone, download, in-person",
  enableAlerts: true
};

// Load saved settings as soon as the popup opens
document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
    document.getElementById("minHourlyRate").value = items.minHourlyRate;
    document.getElementById("minReward").value = items.minReward;
    document.getElementById("maxMinutes").value = items.maxMinutes;
    document.getElementById("boostKeywords").value = items.boostKeywords;
    document.getElementById("excludeKeywords").value = items.excludeKeywords;
    document.getElementById("enableAlerts").checked = items.enableAlerts;
  });
});

// Save updated settings when the user clicks "Save Filters"
document.getElementById("saveBtn").addEventListener("click", () => {
  const settings = {
    minHourlyRate: parseFloat(document.getElementById("minHourlyRate").value) || 0,
    minReward: parseFloat(document.getElementById("minReward").value) || 0,
    maxMinutes: parseInt(document.getElementById("maxMinutes").value, 10) || 999,
    boostKeywords: document.getElementById("boostKeywords").value.trim(),
    excludeKeywords: document.getElementById("excludeKeywords").value.trim(),
    enableAlerts: document.getElementById("enableAlerts").checked
  };

  chrome.storage.sync.set(settings, () => {
    const status = document.getElementById("status");
    status.textContent = "Filters saved!";
    setTimeout(() => {
      status.textContent = "";
    }, 1800);
  });
});
