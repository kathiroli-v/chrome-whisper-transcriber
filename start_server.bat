@echo off
TITLE Whisper Transcription Server
echo ---------------------------------------------------
echo   Starting Local Whisper Server...
echo   Keep this window open while using the extension.
echo ---------------------------------------------------

:: 1. Move into the Server directory
cd Server

:: 2. Run the server 
:: (If this fails, replace 'python' with your full path like C:\Anaconda\python.exe)
python server.py

:: 3. Pause so you can see any errors if it crashes
pause