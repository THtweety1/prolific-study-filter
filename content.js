const DEFAULT_SETTINGS = {
  minHourlyRate: 12.0,
  minReward: 1.0,
  maxMinutes: 30,
  boostKeywords: "AI, LLM, chatbot, evaluation, writing, reasoning",
  excludeKeywords: "webcam, microphone, download, in-person"
};

// Approximate GBP (£) to USD ($) exchange rate (update anytime as needed)
const GBP_TO_USD = 1.30;

let currentSettings = { ...DEFAULT_SETTINGS };
const alertedStudyIds = new Set();

function parseKeywords(str) {
  return (str || "")
    .split(",")
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word.length > 0);
}

// Helper: Convert matched currency value to USD if symbol is £
function toUsd(amount, symbol) {
  return symbol === "£" ? amount * GBP_TO_USD : amount;
}

function parseStudyMetrics(text) {
  // Capture both the currency symbol ($ or £) and numeric reward (ignoring "/hr")
  const rewardMatches = [...text.matchAll(/([$£])\s*(\d+(?:\.\d+)?)(?!\s*\/hr)/gi)];
  let reward = null;
  let isGbp = false;

  if (rewardMatches.length > 0) {
    const symbol = rewardMatches[0][1];
    const rawAmount = parseFloat(rewardMatches[0][2]);
    isGbp = symbol === "£";
    reward = toUsd(rawAmount, symbol);
  }

  // Matches completion time like "5 mins" or "12 minutes"
  const timeMatch = text.match(/(\d+)\s*min(?:ute)?s?/i);
  const minutes = timeMatch ? parseInt(timeMatch[1], 10) : null;

  // Capture explicit hourly rate with its symbol ($ or £) if displayed
  const explicitRateMatch = text.match(/([$£])\s*(\d+(?:\.\d+)?)\s*\/hr/i);
  let hourlyRate = null;

  if (explicitRateMatch) {
    hourlyRate = toUsd(parseFloat(explicitRateMatch[2]), explicitRateMatch[1]);
  } else if (reward !== null && minutes !== null && minutes > 0) {
    hourlyRate = (reward / minutes) * 60;
  }

  return { reward, minutes, hourlyRate, isGbp };
}

function playAlertChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch (e) {}
}

function scanStudies() {
  const candidateCards = document.querySelectorAll(
    '[data-testid*="study"], [class*="study-card"], [class*="StudyCard"], main li, main article'
  );

  const boostList = parseKeywords(currentSettings.boostKeywords);
  const excludeList = parseKeywords(currentSettings.excludeKeywords);

  candidateCards.forEach((card) => {
    const rawText = card.innerText || "";
    const lowerText = rawText.toLowerCase();

    const { reward, minutes, hourlyRate, isGbp } = parseStudyMetrics(rawText);
    if (reward === null || minutes === null) return;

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
      const usdPrefix = isGbp ? "~$" : "$";
      const rateLabel = hourlyRate ? `${usdPrefix}${hourlyRate.toFixed(2)}/hr` : "Keyword Match";
      badge.textContent = hasBoosted
        ? `★ ${rateLabel} • Keyword Match`
        : `★ ${rateLabel} • High Value`;
      card.prepend(badge);

      const studyKey = rawText.slice(0, 80);
      if (!alertedStudyIds.has(studyKey)) {
        alertedStudyIds.add(studyKey);
        playAlertChime();

        const lines = rawText.split("\n").map((l) => l.trim()).filter(Boolean);
        const titleLine = lines[0] || "Matching Study";
        chrome.runtime.sendMessage({
          type: "NEW_HIGH_VALUE_STUDY",
          summary: `${titleLine} (${rateLabel} • ${minutes} mins)`
        });
      }
    } else {
      card.classList.add("psf-dimmed");
    }
  });
}

chrome.storage.sync.get(DEFAULT_SETTINGS, (saved) => {
  currentSettings = saved;
  scanStudies();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "sync") {
    for (const [key, { newValue }] of Object.entries(changes)) {
      currentSettings[key] = newValue;
    }
    scanStudies();
  }
});

let scanTimeout = null;
const observer = new MutationObserver(() => {
  clearTimeout(scanTimeout);
  scanTimeout = setTimeout(scanStudies, 250);
});

observer.observe(document.body, {
  childList: true,
  subtree: true
});
