// offscreen.js

chrome.runtime.onMessage.addListener(async (message) => {
  if (message.target !== 'offscreen') return;

  if (message.type === 'START_RECORDING') {
    startRecording(message.streamId);
  } else if (message.type === 'STOP_RECORDING') {
    stopRecording();
  } else if (message.type === 'PAUSE_RECORDING') {
    pauseRecording();
  } else if (message.type === 'RESUME_RECORDING') {
    resumeRecording();
  }
});

let recorder;
let data = [];

async function startRecording(streamId) {
  try {
    if (recorder?.state === 'recording') {
      throw new Error('Called startRecording while already recording.');
    }

    const media = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId
        }
      },
      video: false
    });

    // Create the recorder
    recorder = new MediaRecorder(media, { mimeType: 'audio/webm' });
    
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        data.push(event.data);
      }
    };

    recorder.onstop = () => {
      // Create a single blob from all the chunks
      const blob = new Blob(data, { type: 'audio/webm' });
      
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
      
      // Cleanup
      recorder = undefined;
      data = [];
      window.location.hash = '';
    };

    // CRITICAL FIX: Record in 1-second chunks (1000ms)
    // This forces the browser to save the audio to our 'data' array 
    // constantly, preventing data loss during Pause/Resume.
    recorder.start(1000);
    
    window.location.hash = 'recording';
  
  } catch (err) {
    console.error("Error:", err);
    chrome.runtime.sendMessage({ type: 'ERROR', target: 'background', error: err.toString() });
  }
}

function stopRecording() {
  if (recorder) {
    recorder.stop();
    // Stop the stream tracks to release the red "recording" dot immediately
    recorder.stream.getTracks().forEach((t) => t.stop());
  }
}

function pauseRecording() {
  if (recorder && recorder.state === 'recording') {
    recorder.pause();
  }
}

function resumeRecording() {
  if (recorder && recorder.state === 'paused') {
    recorder.resume();
  }
}