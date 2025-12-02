// offscreen.js

chrome.runtime.onMessage.addListener(async (message) => {
  if (message.target === 'offscreen' && message.type === 'START_RECORDING') {
    startRecording(message.streamId);
  } else if (message.target === 'offscreen' && message.type === 'STOP_RECORDING') {
    stopRecording();
  }
});

let recorder;
let data = [];

async function startRecording(streamId) {
  try {
    if (recorder?.state === 'recording') {
      throw new Error('Called startRecording while already recording.');
    }

    console.log("Attempting to capture stream with ID:", streamId);

    const media = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId
        }
      },
      video: false
    });

    console.log("Stream captured successfully! Tracks:", media.getAudioTracks().length);

    // Create the recorder
    recorder = new MediaRecorder(media, { mimeType: 'audio/webm' });
    
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) data.push(event.data);
    };

    recorder.onstop = () => {
      console.log("Recording stopped. Total chunks:", data.length);
      const blob = new Blob(data, { type: 'audio/webm' });
      
      // Convert to Base64
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = () => {
        const base64data = reader.result;
        chrome.runtime.sendMessage({
          type: 'AUDIO_DATA',
          target: 'background',
          data: base64data
        });
      };
      
      // Clear data
      recorder = undefined;
      data = [];
    };

    recorder.start();
    console.log("MediaRecorder started...");

    // This trick keeps the offscreen document alive
    window.location.hash = 'recording';
  
  } catch (err) {
    console.error("FATAL ERROR in startRecording:", err);
    // Send error back to background so we know
    chrome.runtime.sendMessage({
      type: 'ERROR',
      target: 'background',
      error: err.toString()
    });
  }
}

function stopRecording() {
  console.log("Stopping recording...");
  if (recorder) {
    recorder.stop();
    // Stop the actual media tracks to turn off the blue icon
    recorder.stream.getTracks().forEach((t) => t.stop());
    window.location.hash = '';
  } else {
    console.warn("Stop called but no recorder exists.");
  }
}