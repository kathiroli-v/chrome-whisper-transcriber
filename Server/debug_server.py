import sys
print("1. Script started...")

try:
    import whisper
    print("2. Whisper library imported successfully.")
except ImportError:
    print("ERROR: Could not import 'whisper'. Did you run 'pip install openai-whisper'?")
    sys.exit(1)

try:
    from flask import Flask
    print("3. Flask library imported successfully.")
except ImportError:
    print("ERROR: Could not import 'flask'. Did you run 'pip install flask'?")
    sys.exit(1)

app = Flask(__name__)

print("4. Attempting to load Whisper model (this may take time)...")
try:
    # Try 'tiny' first because it is much smaller (downaloads faster)
    model = whisper.load_model("tiny") 
    print("5. SUCCESS: Model loaded!")
except Exception as e:
    print(f"ERROR: Failed to load model. Reason: {e}")
    print("TIP: Make sure FFmpeg is installed and accessible in your PATH.")
    sys.exit(1)

if __name__ == '__main__':
    print("6. Starting Flask server on port 5000...")
    app.run(port=5000)