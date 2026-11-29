const DEFAULT_SETTINGS = {
  minHourlyRate: 12.0,
  minReward: 1.0,
  maxMinutes: 30,
  boostKeywords: "AI, LLM, chatbot, evaluation, writing, reasoning",
  excludeKeywords: "webcam, microphone, download, in-person"
};

let currentSettings = { ...DEFAULT_SETTINGS };
const alertedStudyIds = new Set();

// Helper: Convert comma-separated string into a clean lowercase array
function parseKeywords(str) {
  return (str || "")
    .split(",")
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word.length > 0);
}

// Helper: Extract reward ($/£), minutes, and hourly rate from card text
function parseStudyMetrics(text) {
  // Matches dollar or pound amounts like "$1.50" or "£2.00" (ignoring "/hr")
  const rewardMatches = [...text.matchAll(/[$£]\s*(\d+(?:\.\d+)?)(?!\s*\/hr)/gi)];
  const reward = rewardMatches.length > 0 ? parseFloat(rewardMatches[0][1]) : null;

  // Matches completion time like "5 mins" or "12 minutes"
  const timeMatch = text.match(/(\d+)\s*min(?:ute)?s?/i);
  const minutes = timeMatch ? parseInt(timeMatch[1], 10) : null;

  // Matches explicit hourly rate if displayed, otherwise calculates Reward / (Minutes / 60)
  const explicitRateMatch = text.match(/[$£]\s*(\d+(?:\.\d+)?)\s*\/hr/i);
  let hourlyRate = explicitRateMatch ? parseFloat(explicitRateMatch[1]) : null;

  if (hourlyRate === null && reward !== null && minutes !== null && minutes > 0) {
    hourlyRate = (reward / minutes) * 60;
  }

  return { reward, minutes, hourlyRate };
}

// Helper: Play a subtle Web Audio API chime when a new high-value study appears
function playAlertChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime); // A5 note
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch (e) {
    // Browser may block audio until first click on the page
  }
}

// Main DOM scanner: finds study cards and applies highlight/dim classes
function scanStudies() {
  // Targets Prolific study list items/cards using resilient structural selectors
  const candidateCards = document.querySelectorAll(
    '[data-testid*="study"], [class*="study-card"], [class*="StudyCard"], main li, main article'
  );

  const boostList = parseKeywords(currentSettings.boostKeywords);
  const excludeList = parseKeywords(currentSettings.excludeKeywords);

  candidateCards.forEach((card) => {
    const rawText = card.innerText || "";
    const lowerText = rawText.toLowerCase();

    // Skip non-study containers that lack both a currency symbol and a time estimate
    const { reward, minutes, hourlyRate } = parseStudyMetrics(rawText);
    if (reward === null || minutes === null) return;

    // Remove previous classes/badges before re-evaluating (supports live settings updates)
    card.classList.remove("psf-highlight", "psf-dimmed");
    const existingBadge = card.querySelector(".psf-badge");
    if (existingBadge) existingBadge.remove();

    const hasExcluded = excludeList.some((kw) => lowerText.includes(kw));
    const hasBoosted = boostList.some((kw) => lowerText.includes(kw));

    const meetsPay =
      hourlyRate !== null &&
      hourlyRate >= currentSettings.minHourlyRate &&
      reward >= currentSettings.minReward &&
      minutes <= currentSettings.maxMinutes;

    if (!hasExcluded && (meetsPay || hasBoosted)) {
      card.classList.add("psf-highlight");

      const badge = document.createElement("div");
      badge.className = "psf-badge";
      const rateLabel = hourlyRate ? `$${hourlyRate.toFixed(2)}/hr` : "Keyword Match";
      badge.textContent = hasBoosted
        ? `★ ${rateLabel} • Keyword Match`
        : `★ ${rateLabel} • High Value`;
      card.prepend(badge);

      // Alert once per unique study text signature
      const studyKey = rawText.slice(0, 80);
      if (!alertedStudyIds.has(studyKey)) {
        alertedStudyIds.add(studyKey);
        playAlertChime();
      }
    } else {
      card.classList.add("psf-dimmed");
    }
  });
}

// Initialize settings and start watching the page
chrome.storage.sync.get(DEFAULT_SETTINGS, (saved) => {
  currentSettings = saved;
  scanStudies();
});

// Re-scan immediately whenever the user clicks "Save Filters" in the popup
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "sync") {
    for (const [key, { newValue }] of Object.entries(changes)) {
      currentSettings[key] = newValue;
    }
    scanStudies();
  }
});

// Watch for new studies injected dynamically into Prolific's React DOM
let scanTimeout = null;
const observer = new MutationObserver(() => {
  clearTimeout(scanTimeout);
  scanTimeout = setTimeout(scanStudies, 250);
});

observer.observe(document.body, {
  childList: true,
  subtree: true
});
