// background.js

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'START') {
    startCapture(message.tabId);
  } else if (message.type === 'STOP') {
    stopCapture();
  } else if (message.type === 'AUDIO_DATA') {
    handleAudioData(message.data);
  }
  return true;
});

// --- HELPER: Sleep function to fix timing issues ---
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

// --- MAIN RECORDING LOGIC ---

async function startCapture(tabId) {
  const OFFSCREEN_DOCUMENT_PATH = 'offscreen.html';
  
  // 1. Create the offscreen document if it doesn't exist
  await setupOffscreenDocument(OFFSCREEN_DOCUMENT_PATH);

  // 2. IMPORTANT: Give the offscreen document a moment to load its script
  await sleep(500); 

  // 3. Get the Stream ID from Chrome
  try {
    const streamId = await chrome.tabCapture.getMediaStreamId({
      targetTabId: tabId
    });

    // 4. Send the command
    await chrome.runtime.sendMessage({
      type: 'START_RECORDING',
      target: 'offscreen',
      streamId: streamId
    });
    console.log("Start command sent successfully.");
  } catch (err) {
    console.error("Failed to start capture:", err);
  }
}

function stopCapture() {
  chrome.runtime.sendMessage({ type: 'STOP_RECORDING', target: 'offscreen' });
}

// --- TRANSCRIPTION LOGIC ---

async function handleAudioData(base64Data) {
  console.log("Audio received. Sending to local Whisper server...");

  try {
    const res = await fetch(base64Data);
    const blob = await res.blob();
    const formData = new FormData();
    formData.append('file', blob, 'audio.webm');

    // Send to Python Server
    const response = await fetch('http://127.0.0.1:5000/transcribe', {
      method: 'POST',
      body: formData
    });

    if (!response.ok) throw new Error('Server error');

    const result = await response.json();
    const transcript = result.text;
    
    console.log("Transcription success:", transcript);
    
    // 1. Trigger Download
    downloadTranscript(transcript);

    // 2. Send System Notification (Safe check)
    if (chrome.notifications) {
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png', // This will appear if you have the icon
        title: 'Transcription Ready!',
        message: 'Your text file is downloading now.',
        priority: 2,
        silent: false
      });
    }

  } catch (error) {
    console.error("Transcription failed:", error);
    // Try to notify error
    if (chrome.notifications) {
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'Error',
        message: 'Transcription failed. Check background console.',
        priority: 2
      });
    }
  }
}

function downloadTranscript(text) {
  // FIX: Use a Data URI instead of URL.createObjectURL
  // This avoids the Service Worker limitation
  const url = 'data:text/plain;charset=utf-8,' + encodeURIComponent(text);
  
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `transcript_${timestamp}.txt`;

  chrome.downloads.download({
    url: url,
    filename: filename,
    saveAs: true 
  });
}