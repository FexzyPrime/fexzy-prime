import os
import time
import numpy as np
import sounddevice as sd
from scipy.io.wavfile import write
from pocket_tts import TTSModel, export_model_state

VOICES_DIR = os.path.join(os.path.dirname(__file__), "voices")
WAV_PATH = os.path.join(VOICES_DIR, "fexzy_voice.wav")
STATE_PATH = os.path.join(VOICES_DIR, "fexzy_voice.safetensors")

SAMPLE_RATE = 24000
DURATION_SECONDS = 20


def main():
    os.makedirs(VOICES_DIR, exist_ok=True)

    print("\n====================================================")
    print("  FEXZY PRIME — LOCAL VOICE CLONE RECORDER ($0)")
    print("====================================================")
    print("Tips for a realistic clone:")
    print("  1. Sit in a quiet room (turn off fans/music).")
    print("  2. Speak naturally at your normal pace for 20 seconds.")
    print("  3. Vary your tone slightly (like explaining a plan to a friend).\n")

    input("Press ENTER when you are ready to record 20 seconds...")

    for i in (3, 2, 1):
        print(f"Starting in {i}...")
        time.sleep(1)

    print("\n[RECORDING NOW] Speak naturally for 20 seconds...")
    audio = sd.rec(
        int(DURATION_SECONDS * SAMPLE_RATE),
        samplerate=SAMPLE_RATE,
        channels=1,
        dtype="float32",
    )
    sd.wait()
    print("[DONE] Recording finished.\n")

    # Normalize gently without clipping
    peak = float(np.max(np.abs(audio)))
    if peak > 0:
        audio = (audio / peak) * 0.92

    write(WAV_PATH, SAMPLE_RATE, (audio * 32767).astype(np.int16))
    print(f"Saved clean audio sample -> {WAV_PATH}")

    print("\nBuilding fast-loading Pocket TTS voice clone on CPU (first run downloads the model)...")
    model = TTSModel.load_model()
    voice_state = model.get_state_for_audio_prompt(WAV_PATH)
    export_model_state(voice_state, STATE_PATH)
    print(f"Saved voice clone state -> {STATE_PATH}")

    print("\nPlaying quick test in your cloned voice...")
    test_text = "Yo Fexzy, Prime is online on your laptop and running fully local in your own voice."
    test_audio = model.generate_audio(voice_state, test_text, copy_state=True)
    sd.play(test_audio.detach().cpu().numpy().astype(np.float32), model.sample_rate)
    sd.wait()

    print("\nDone! If you want a cleaner take, just run record_voice.py again anytime.")


if __name__ == "__main__":
    main()