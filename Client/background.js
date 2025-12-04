// background.js

// Initialize State
chrome.runtime.onInstalled.addListener(() => resetState());
chrome.runtime.onStartup.addListener(() => resetState());

function resetState() {
    chrome.storage.local.set({ 
        appState: 'IDLE',
        progress: 0,
        stepText: ''
    });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_STATUS') {
    chrome.storage.local.get(['appState', 'progress', 'stepText'], (result) => {
      sendResponse({ 
          status: result.appState || 'IDLE',
          progress: result.progress || 0,
          stepText: result.stepText || ''
      });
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

// --- STATE HELPERS ---
function setAppState(status) {
    chrome.storage.local.set({ appState: status });
}

function updateProgress(percent, text) {
    chrome.storage.local.set({ 
        progress: percent,
        stepText: text
    });
}

// --- CAPTURE LOGIC ---
function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

let creating; 
async function setupOffscreenDocument(path) {
  const offscreenUrl = chrome.runtime.getURL(path);
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [offscreenUrl]
  });
  if (existingContexts.length > 0) return;
  if (creating) await creating;
  else {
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
    updateProgress(0, "Recording...");
  } catch (err) {
    console.error("Start failed:", err);
    setAppState('IDLE');
  }
}

function stopCapture() {
  setAppState('PROCESSING');
  chrome.runtime.sendMessage({ type: 'STOP_RECORDING', target: 'offscreen' });
}

// --- TRANSCRIPTION LOGIC & PROGRESS SIMULATION ---

let progressInterval;

async function handleAudioData(base64Data) {
  try {
    // 1. Sending Phase
    updateProgress(10, "Preparing audio file...");
    
    const res = await fetch(base64Data);
    const blob = await res.blob();
    const formData = new FormData();
    formData.append('file', blob, 'audio.webm');

    updateProgress(20, "Sending to server...");

    // 2. Start Simulation for the blocking server call
    startProgressSimulation();

    // 3. Real Server Request
    const response = await fetch('http://127.0.0.1:5000/transcribe', {
      method: 'POST',
      body: formData
    });

    // 4. Request finished!
    clearInterval(progressInterval);
    
    if (!response.ok) throw new Error('Server error');
    
    updateProgress(100, "Transcription complete!");
    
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
    clearInterval(progressInterval);
    console.error("Transcription failed:", error);
    updateProgress(0, "Error: " + error.message);
  } finally {
    // Wait a moment so user sees 100%, then reset
    setTimeout(() => {
        setAppState('IDLE');
        updateProgress(0, "");
    }, 2000);
  }
}

function startProgressSimulation() {
    let currentPercent = 20;
    const steps = [
        { pct: 30, txt: "Model reading file..." },
        { pct: 45, txt: "Loading neural network..." },
        { pct: 60, txt: "Transcribing audio..." },
        { pct: 75, txt: "Refining text..." },
        { pct: 85, txt: "Finalizing..." },
        { pct: 90, txt: "Almost there..." }
    ];
    
    let stepIndex = 0;

    progressInterval = setInterval(() => {
        // Slowly increment percentage
        if (currentPercent < 90) {
            currentPercent += 1; // tick up
        }

        // Check if we need to update the text based on milestones
        if (stepIndex < steps.length && currentPercent >= steps[stepIndex].pct) {
            updateProgress(currentPercent, steps[stepIndex].txt);
            stepIndex++;
        } else {
            // Just update the number
            chrome.storage.local.set({ progress: currentPercent });
        }

    }, 300); // Update every 300ms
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