// background.js

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ appState: 'IDLE' });
});

chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.set({ appState: 'IDLE' });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_STATUS') {
    chrome.storage.local.get(['appState'], (result) => {
      sendResponse({ status: result.appState || 'IDLE' });
    });
    return true; 
  }

  if (message.type === 'START') {
    startCapture(message.tabId);
  } else if (message.type === 'STOP') {
    stopCapture();
  } else if (message.type === 'PAUSE') {
    chrome.runtime.sendMessage({ type: 'PAUSE_RECORDING', target: 'offscreen' });
    setAppState('PAUSED');
  } else if (message.type === 'RESUME') {
    chrome.runtime.sendMessage({ type: 'RESUME_RECORDING', target: 'offscreen' });
    setAppState('RECORDING');
  } else if (message.type === 'AUDIO_DATA') {
    handleAudioData(message.data);
  } else if (message.type === 'ERROR') {
    setAppState('IDLE');
  }
  
  return true;
});

function setAppState(status) {
    chrome.storage.local.set({ appState: status });
}

// --- HELPER: Sleep function ---
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

let creating; 
async function setupOffscreenDocument(path) {
  const offscreenUrl = chrome.runtime.getURL(path);
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [offscreenUrl]
  });
  if (existingContexts.length > 0) return;
  if (creating) {
    await creating;
  } else {
    creating = chrome.offscreen.createDocument({
      url: path,
      reasons: ['USER_MEDIA'],
      justification: 'Recording tab audio',
    });
    await creating;
    creating = null;
  }
}

async function startCapture(tabId) {
  try {
    await setupOffscreenDocument('offscreen.html');
    await sleep(500); 
    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
    await chrome.runtime.sendMessage({
      type: 'START_RECORDING',
      target: 'offscreen',
      streamId: streamId
    });
    setAppState('RECORDING');
  } catch (err) {
    console.error("Start failed:", err);
    setAppState('IDLE');
  }
}

function stopCapture() {
  setAppState('PROCESSING');
  chrome.runtime.sendMessage({ type: 'STOP_RECORDING', target: 'offscreen' });
}

async function handleAudioData(base64Data) {
  try {
    const res = await fetch(base64Data);
    const blob = await res.blob();
    const formData = new FormData();
    formData.append('file', blob, 'audio.webm');

    const response = await fetch('http://127.0.0.1:5000/transcribe', {
      method: 'POST',
      body: formData
    });

    if (!response.ok) throw new Error('Server error');
    const result = await response.json();
    downloadTranscript(result.text);

    if (chrome.notifications) {
        chrome.notifications.create({
            type: 'basic',
            iconUrl: 'logo.png',
            title: 'Transcription Ready!',
            message: 'Your text file is downloading now.',
            priority: 2
        });
    }

  } catch (error) {
    console.error("Transcription failed:", error);
  } finally {
    setAppState('IDLE');
  }
}

function downloadTranscript(text) {
  const url = 'data:text/plain;charset=utf-8,' + encodeURIComponent(text);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  chrome.downloads.download({
    url: url,
    filename: `transcript_${timestamp}.txt`,
    saveAs: true 
  });
}