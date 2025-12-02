document.addEventListener('DOMContentLoaded', () => {
    const startBtn = document.getElementById('startBtn');
    const stopBtn = document.getElementById('stopBtn');
    const apiKeyInput = document.getElementById('apiKey');
    const saveKeyBtn = document.getElementById('saveKey');
    const statusDiv = document.getElementById('status');
  
    // Load saved API key if it exists
    chrome.storage.local.get(['openai_api_key'], (result) => {
      if (result.openai_api_key) {
        apiKeyInput.value = result.openai_api_key;
        statusDiv.textContent = 'API Key loaded.';
      }
    });
  
    // Save API Key
    saveKeyBtn.addEventListener('click', () => {
      const key = apiKeyInput.value.trim();
      if (key) {
        chrome.storage.local.set({ openai_api_key: key }, () => {
          statusDiv.textContent = 'Key saved!';
          setTimeout(() => statusDiv.textContent = 'Ready', 2000);
        });
      }
    });
  
    // Start Recording
    startBtn.addEventListener('click', async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      chrome.runtime.sendMessage({ type: 'START', tabId: tab.id });
      
      // Update UI
      startBtn.style.display = 'none';
      stopBtn.style.display = 'inline-block';
      statusDiv.textContent = 'Recording...';
    });
  
    // Stop Recording
    stopBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'STOP' });
      
      // Update UI
      stopBtn.style.display = 'none';
      startBtn.style.display = 'inline-block';
      statusDiv.textContent = 'Processing...';
    });
  });