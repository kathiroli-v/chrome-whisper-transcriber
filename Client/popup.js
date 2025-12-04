document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const recordBtn = document.getElementById('record-btn');
  const pauseBtn = document.getElementById('pause-btn');
  const btnContainer = document.getElementById('btn-container');
  const statusText = document.getElementById('status-text');
  
  // Progress Elements
  const progressSection = document.getElementById('progress-section');
  const progressPercent = document.getElementById('progress-percent');
  const progressLine = document.getElementById('progress-line');
  const featherIcon = document.getElementById('feather-icon');
  const stepText = document.getElementById('step-text');

  // Polling Loop to keep UI in sync with Background
  setInterval(checkStatus, 500);
  checkStatus(); // Run once immediately

  function checkStatus() {
      chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (response) => {
          if (response) {
              setUIState(
                  response.status.toLowerCase(), 
                  response.progress, 
                  response.stepText
              );
          }
      });
  }

  // --- BUTTON HANDLERS ---
  recordBtn.addEventListener('click', async () => {
      const state = recordBtn.getAttribute('data-state');
      if (state === 'idle') {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          chrome.runtime.sendMessage({ type: 'START', tabId: tab.id });
          setUIState('recording', 0, '');
      } else {
          chrome.runtime.sendMessage({ type: 'STOP' });
          setUIState('processing', 0, 'Starting...');
      }
  });

  pauseBtn.addEventListener('click', () => {
      const isPaused = pauseBtn.getAttribute('data-paused') === 'true';
      if (!isPaused) {
          chrome.runtime.sendMessage({ type: 'PAUSE' });
      } else {
          chrome.runtime.sendMessage({ type: 'RESUME' });
      }
  });

  // --- UI UPDATER ---
  function setUIState(state, progress = 0, text = "") {
      // 1. HANDLE PROGRESS BAR VISIBILITY
      if (state === 'processing') {
          btnContainer.classList.add('hidden'); // Hide buttons
          progressSection.classList.remove('hidden'); // Show bar
          statusText.classList.add('hidden'); // Hide main status text
          
          // Update Bar & Feather
          progressLine.style.width = progress + '%';
          featherIcon.style.left = progress + '%';
          progressPercent.textContent = progress + '%';
          stepText.textContent = text;

          // Add wiggle animation class
          if (progress < 100) {
              progressSection.classList.add('writing');
          } else {
              progressSection.classList.remove('writing');
          }

      } else {
          // Not processing (Idle/Recording/Paused)
          btnContainer.classList.remove('hidden');
          progressSection.classList.add('hidden');
          statusText.classList.remove('hidden');
          progressSection.classList.remove('writing');
      }

      // 2. HANDLE RECORDING BUTTONS (Same logic as before)
      recordBtn.disabled = false;
      pauseBtn.classList.add('hidden');

      if (state === 'recording') {
          recordBtn.textContent = 'Stop Recording';
          recordBtn.style.backgroundColor = '#e74c3c';
          recordBtn.setAttribute('data-state', 'recording');
          
          pauseBtn.classList.remove('hidden');
          pauseBtn.textContent = 'Pause';
          pauseBtn.setAttribute('data-paused', 'false');
          
          statusText.textContent = "Recording in progress...";
          statusText.style.color = "#e74c3c";
      } 
      else if (state === 'paused') {
          recordBtn.textContent = 'Stop Recording';
          recordBtn.style.backgroundColor = '#e74c3c';
          recordBtn.setAttribute('data-state', 'recording');

          pauseBtn.classList.remove('hidden');
          pauseBtn.textContent = 'Resume';
          pauseBtn.setAttribute('data-paused', 'true');

          statusText.textContent = "Recording Paused";
          statusText.style.color = "#f39c12";
      }
      else if (state === 'idle') {
          recordBtn.textContent = 'Start Recording';
          recordBtn.style.backgroundColor = '#2ecc71';
          recordBtn.setAttribute('data-state', 'idle');
          
          statusText.textContent = "Ready to record tab audio";
          statusText.style.color = "#5f6368";
      }
  }
});