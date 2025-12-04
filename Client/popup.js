document.addEventListener('DOMContentLoaded', () => {
  const recordBtn = document.getElementById('record-btn');
  const pauseBtn = document.getElementById('pause-btn');
  const statusText = document.getElementById('status-text');

  // 1. Check status on load
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (response) => {
      if (response && response.status) {
          setUIState(response.status.toLowerCase());
      }
  });

  // 2. Main Button (Start / Stop)
  recordBtn.addEventListener('click', async () => {
      const state = recordBtn.getAttribute('data-state');

      if (state === 'idle') {
          // START
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          chrome.runtime.sendMessage({ type: 'START', tabId: tab.id });
          setUIState('recording');
      } else {
          // STOP (Works for both 'recording' and 'paused')
          chrome.runtime.sendMessage({ type: 'STOP' });
          setUIState('processing');
      }
  });

  // 3. Pause Button (Pause / Resume)
  pauseBtn.addEventListener('click', () => {
      const isPaused = pauseBtn.getAttribute('data-paused') === 'true';

      if (!isPaused) {
          // PAUSE
          chrome.runtime.sendMessage({ type: 'PAUSE' });
          setUIState('paused');
      } else {
          // RESUME
          chrome.runtime.sendMessage({ type: 'RESUME' });
          setUIState('recording');
      }
  });

  function setUIState(state) {
      // Reset defaults
      recordBtn.disabled = false;
      pauseBtn.classList.add('hidden'); // Hide pause by default

      if (state === 'recording') {
          // Main Button -> STOP (Red)
          recordBtn.textContent = 'Stop Recording';
          recordBtn.style.backgroundColor = '#e74c3c';
          recordBtn.setAttribute('data-state', 'recording');
          
          // Pause Button -> PAUSE (Orange)
          pauseBtn.classList.remove('hidden');
          pauseBtn.textContent = 'Pause';
          pauseBtn.setAttribute('data-paused', 'false');
          
          statusText.textContent = "Recording in progress...";
          statusText.style.color = "#e74c3c";
      } 
      else if (state === 'paused') {
          // Main Button -> STOP (Red)
          recordBtn.textContent = 'Stop Recording';
          recordBtn.style.backgroundColor = '#e74c3c';
          recordBtn.setAttribute('data-state', 'recording'); // Still conceptually recording

          // Pause Button -> RESUME (Green)
          pauseBtn.classList.remove('hidden');
          pauseBtn.textContent = 'Resume';
          pauseBtn.setAttribute('data-paused', 'true');

          statusText.textContent = "Recording Paused";
          statusText.style.color = "#f39c12"; // Orange text
      }
      else if (state === 'processing') {
          recordBtn.textContent = 'Processing...';
          recordBtn.style.backgroundColor = '#3498db'; // Blue
          recordBtn.disabled = true;
          
          statusText.textContent = "Transcribing audio...";
          statusText.style.color = "#3498db";
      } 
      else { // IDLE
          recordBtn.textContent = 'Start Recording';
          recordBtn.style.backgroundColor = '#2ecc71'; // Green
          recordBtn.setAttribute('data-state', 'idle');
          
          statusText.textContent = "Ready to record tab audio";
          statusText.style.color = "#5f6368";
      }
  }
});