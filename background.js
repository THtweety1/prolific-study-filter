// Listen for messages sent from content.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "NEW_HIGH_VALUE_STUDY") {
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icon.png",
      title: "High-Value Prolific Study Found!",
      message: message.summary,
      priority: 2
    });
  }
});

// Focus the Prolific tab when the user clicks the desktop notification
chrome.notifications.onClicked.addListener(() => {
  chrome.tabs.query({ url: "https://app.prolific.com/*" }, (tabs) => {
    if (tabs.length > 0) {
      chrome.tabs.update(tabs[0].id, { active: true });
      chrome.windows.update(tabs[0].windowId, { focused: true });
    }
  });
});
