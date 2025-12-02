from flask import Flask, request, jsonify
from flask_cors import CORS
import whisper
import os
import tempfile
# FORCE Python to see the ffmpeg folder
os.environ["PATH"] += os.pathsep + r"C:\ffmpeg\bin"

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

# Load the model once when the server starts
# Options: "tiny", "base", "small", "medium", "large"
print("Loading Whisper model... please wait.")
model = whisper.load_model("base") 
print("Model loaded!")

@app.route('/transcribe', methods=['POST'])
def transcribe():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400

    file = request.files['file']

    # Save the received audio blob to a temporary file
    with tempfile.NamedTemporaryFile(delete=False, suffix=".webm") as temp_audio:
        file.save(temp_audio.name)
        temp_path = temp_audio.name

    try:
        # Transcribe
        result = model.transcribe(temp_path)
        text = result['text']
        print(f"Transcription: {text[:50]}...") # Print first 50 chars to console
        return jsonify({'text': text})
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        # Clean up the temp file
        os.remove(temp_path)

if __name__ == '__main__':
    app.run(port=5000)