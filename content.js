const DEFAULT_SETTINGS = {
  minHourlyRate: 12.0,
  minReward: 1.0,
  maxMinutes: 30,
  boostKeywords: "AI, LLM, chatbot, evaluation, writing, reasoning",
  excludeKeywords: "webcam, microphone, download, in-person",
  enableAlerts: true
};

const GBP_TO_USD = 1.30;

let currentSettings = { ...DEFAULT_SETTINGS };
const alertedStudyIds = new Set();
let sharedAudioCtx = null;

function parseKeywords(str) {
  return (str || "")
    .split(",")
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word.length > 0);
}

function toUsd(amount, symbol) {
  return symbol === "£" ? amount * GBP_TO_USD : amount;
}

function parseStudyMetrics(text) {
  const rewardMatches = [...text.matchAll(/([$£])\s*(\d+(?:\.\d+)?)(?!\s*\/hr)/gi)];
  let reward = null;
  let isGbp = false;

  if (rewardMatches.length > 0) {
    const symbol = rewardMatches[0][1];
    const rawAmount = parseFloat(rewardMatches[0][2]);
    isGbp = symbol === "£";
    reward = toUsd(rawAmount, symbol);
  }

  const timeMatch = text.match(/(\d+)\s*min(?:ute)?s?/i);
  const minutes = timeMatch ? parseInt(timeMatch[1], 10) : null;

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
  // Only start AudioContext after a user gesture on the page to satisfy Chrome's autoplay policy
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
    return;
  }

  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume();
    }

    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, sharedAudioCtx.currentTime);
    gain.gain.setValueAtTime(0.08, sharedAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, sharedAudioCtx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start();
    osc.stop(sharedAudioCtx.currentTime + 0.35);
  } catch (e) {}
}

function scanStudies() {
  const candidateCards = document.querySelectorAll(
    '[data-testid*="study"], [class*="study-card"], [class*="StudyCard"], main li, main article'
  );

  const boostList = parseKeywords(currentSettings.boostKeywords);
  const excludeList = parseKeywords(currentSettings.excludeKeywords);

  if (window.__psfIsScanning) return;
  window.__psfIsScanning = true;
  try {

  // Filter out nested child elements when a parent container already matched
  const allCandidates = Array.from(candidateCards);
  const topLevelCards = allCandidates.filter(
    (el) => !allCandidates.some((other) => other !== el && other.contains(el))
  );

  topLevelCards.forEach((card) => {
    const rawText = card.innerText || "";
    const lowerText = rawText.toLowerCase();

    const { reward, minutes, hourlyRate, isGbp } = parseStudyMetrics(rawText);
    if (reward === null || minutes === null) return;

    const hasExcluded = excludeList.some((kw) => lowerText.includes(kw));
    const hasBoosted = boostList.some((kw) => lowerText.includes(kw));

    const meetsPay =
      hourlyRate !== null &&
      hourlyRate >= currentSettings.minHourlyRate &&
      reward >= currentSettings.minReward &&
      minutes <= currentSettings.maxMinutes;

    if (!hasExcluded && (meetsPay || hasBoosted)) {
      if (card.closest(".psf-highlight") && !card.classList.contains("psf-highlight")) {
        return;
      }
      card.classList.add("psf-highlight");
      card.classList.remove("psf-dimmed");

      const usdPrefix = isGbp ? "~$" : "$";
      const rateLabel = hourlyRate ? `${usdPrefix}${hourlyRate.toFixed(2)}/hr` : "Keyword Match";
      const desiredText = hasBoosted
        ? `★ ${rateLabel} • Keyword Match`
        : `★ ${rateLabel} • High Value`;

      let badge = card.querySelector(":scope > .psf-badge");
      if (!badge) {
        badge = document.createElement("div");
        badge.className = "psf-badge";
        badge.textContent = desiredText;
        card.prepend(badge);
      } else if (badge.textContent !== desiredText) {
        badge.textContent = desiredText;
      }

      const studyKey = rawText.slice(0, 80);
      if (!alertedStudyIds.has(studyKey)) {
        alertedStudyIds.add(studyKey);

        if (currentSettings.enableAlerts) {
          playAlertChime();

          const lines = rawText.split("\n").map((l) => l.trim()).filter(Boolean);
          const titleLine = lines[0] || "Matching Study";
          chrome.runtime.sendMessage({
            type: "NEW_HIGH_VALUE_STUDY",
            summary: `${titleLine} (${rateLabel} • ${minutes} mins)`
          });
        }
      }
    } else {
      card.classList.remove("psf-highlight");
      const oldBadge = card.querySelector(":scope > .psf-badge");
      if (oldBadge) oldBadge.remove();
      card.classList.add("psf-dimmed");
    }
  });
  } finally {
    setTimeout(() => { window.__psfIsScanning = false; }, 100);
  }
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
