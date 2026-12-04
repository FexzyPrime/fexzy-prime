import json
import os
import queue
import re
import sys
import threading
import time
import keyboard
import numpy as np
import requests
import sounddevice as sd
from dotenv import load_dotenv
from moonshine_voice import MicTranscriber
from pocket_tts import TTSModel

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
PRIME_EMAIL = os.getenv("PRIME_EMAIL", "")
PRIME_PASSWORD = os.getenv("PRIME_PASSWORD", "")
ALLOW_STANDALONE_FEXZY = os.getenv("ALLOW_STANDALONE_FEXZY", "false").lower() == "true"

VOICES_DIR = os.path.join(BASE_DIR, "voices")
VOICE_STATE_PATH = os.path.join(VOICES_DIR, "fexzy_voice.safetensors")
VOICE_WAV_PATH = os.path.join(VOICES_DIR, "fexzy_voice.wav")

DEVICE_ID = "fexzy-elitebook"
CONVERSATION_WINDOW_SEC = 18.0


class SupabaseClient:
    """Lightweight single-user Supabase Auth + REST + Edge Function client."""

    def __init__(self):
        self.access_token = None
        self.refresh_token = None
        self.token_expires_at = 0.0
        self.lock = threading.Lock()

    def login(self):
        if not all([SUPABASE_URL, SUPABASE_ANON_KEY, PRIME_EMAIL, PRIME_PASSWORD]):
            raise RuntimeError(
                "Missing desktop/.env values. Copy desktop/.env.example to desktop/.env and fill in your credentials."
            )

        res = requests.post(
            f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
            headers={
                "apikey": SUPABASE_ANON_KEY,
                "Content-Type": "application/json",
            },
            json={"email": PRIME_EMAIL, "password": PRIME_PASSWORD},
            timeout=20,
        )
        if not res.ok:
            raise RuntimeError(f"Supabase login failed ({res.status_code}): {res.text}")

        data = res.json()
        with self.lock:
            self.access_token = data["access_token"]
            self.refresh_token = data.get("refresh_token")
            self.token_expires_at = time.time() + int(data.get("expires_in", 3600)) - 120

    def ensure_token(self) -> str:
        with self.lock:
            needs_refresh = not self.access_token or time.time() >= self.token_expires_at
        if needs_refresh:
            self.login()
        with self.lock:
            return self.access_token

    def headers(self) -> dict:
        return {
            "Authorization": f"Bearer {self.ensure_token()}",
            "apikey": SUPABASE_ANON_KEY,
            "Content-Type": "application/json",
        }

    def set_online_status(self, is_online: bool):
        try:
            requests.patch(
                f"{SUPABASE_URL}/rest/v1/device_status?device_id=eq.{DEVICE_ID}",
                headers={**self.headers(), "Prefer": "return=minimal"},
                json={
                    "is_online": is_online,
                    "last_heartbeat_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                },
                timeout=10,
            )
        except Exception as err:
            print(f"[Presence] Heartbeat warning: {err}")

    def check_safe_mode(self) -> bool:
        try:
            res = requests.get(
                f"{SUPABASE_URL}/rest/v1/device_status?device_id=eq.{DEVICE_ID}&select=safe_mode",
                headers=self.headers(),
                timeout=10,
            )
            if res.ok and res.json():
                return bool(res.json()[0].get("safe_mode", False))
        except Exception:
            pass
        return False

    def stream_chat(self, message: str, conversation_id: str | None):
        payload = {
            "message": message,
            "mode": "general",
            "channel": "general",
            "stream": True,
        }
        if conversation_id:
            payload["conversation_id"] = conversation_id

        with requests.post(
            f"{SUPABASE_URL}/functions/v1/prime-chat",
            headers=self.headers(),
            json=payload,
            stream=True,
            timeout=90,
        ) as res:
            if not res.ok:
                raise RuntimeError(f"prime-chat error ({res.status_code}): {res.text}")

            event_name = "message"
            for raw_line in res.iter_lines(decode_unicode=True):
                if raw_line is None:
                    continue
                line = raw_line.strip()
                if not line:
                    continue
                if line.startswith("event:"):
                    event_name = line[6:].strip()
                elif line.startswith("data:"):
                    data_str = line[5:].strip()
                    if not data_str or data_str == "[DONE]":
                        continue
                    yield event_name, json.loads(data_str)


class FexzyVoiceEngine:
    """CPU-native Kyutai Pocket TTS engine with instant Kill Switch cancellation."""

    def __init__(self):
        print("[Voice] Loading Kyutai Pocket TTS on CPU...")
        self.model = TTSModel.load_model()
        self.sample_rate = self.model.sample_rate

        if os.path.exists(VOICE_STATE_PATH):
            print("[Voice] Loading your cloned voice (.safetensors)...")
            self.voice_state = self.model.get_state_for_audio_prompt(VOICE_STATE_PATH)
        elif os.path.exists(VOICE_WAV_PATH):
            print("[Voice] Loading your cloned voice (.wav)...")
            self.voice_state = self.model.get_state_for_audio_prompt(VOICE_WAV_PATH)
        else:
            print("[Voice] No fexzy_voice.wav found yet — using default voice until you run record_voice.py.")
            self.voice_state = self.model.get_state_for_audio_prompt("alba")

    def clean_for_speech(self, text: str) -> str:
        # Strip markdown symbols so Prime sounds natural, not robotic
        text = re.sub(r"```[\s\S]*?```", " I've put the code block in your web app. ", text)
        text = re.sub(r"[`*_#>]", "", text)
        text = re.sub(r"\s+", " ", text).strip()
        return text

    def speak(self, text: str, stop_event: threading.Event):
        cleaned = self.clean_for_speech(text)
        if not cleaned or stop_event.is_set():
            return

        with sd.OutputStream(
            samplerate=self.sample_rate,
            channels=1,
            dtype="float32",
        ) as stream:
            for chunk in self.model.generate_audio_stream(
                self.voice_state,
                cleaned,
                copy_state=True,
                stop=stop_event,
            ):
                if stop_event.is_set():
                    break
                pcm = chunk.detach().cpu().numpy().astype(np.float32)
                if pcm.ndim == 1:
                    pcm = pcm[:, np.newaxis]
                stream.write(pcm)


def extract_wake_command(transcript: str) -> tuple[bool, str]:
    """
    Matches 'Hey Prime', 'Yo Prime', 'Fexzy Prime' (plus 'Fexzy' if enabled).
    Returns (triggered, command_after_wake_word).
    """
    patterns = [
        r"\b(?:hey|yo|hi|okay|ok)\s+prime\b[:,.\s]*",
        r"\bfexzy\s+prime\b[:,.\s]*",
        r"\bfexi\s+prime\b[:,.\s]*",
    ]
    if ALLOW_STANDALONE_FEXZY:
        patterns.append(r"\bfexzy\b[:,.\s]*")

    for pat in patterns:
        match = re.search(pat, transcript, flags=re.IGNORECASE)
        if match:
            remainder = transcript[match.end():].strip()
            return True, remainder
    return False, ""


class FexzyPrimeDesktop:
    def __init__(self):
        self.sb = SupabaseClient()
        self.voice = FexzyVoiceEngine()

        self.command_queue: queue.Queue[str] = queue.Queue()
        self.stop_speaking = threading.Event()
        self.shutdown_event = threading.Event()

        self.is_speaking = False
        self.mute_until = 0.0
        self.active_until = 0.0
        self.conversation_id: str | None = None

    def trigger_kill_switch(self):
        print("\n[KILL SWITCH] Ctrl+Shift+K pressed — silencing Prime immediately.")
        self.stop_speaking.set()
        self.active_until = 0.0
        while not self.command_queue.empty():
            try:
                self.command_queue.get_nowait()
            except queue.Empty:
                break

    def heartbeat_loop(self):
        while not self.shutdown_event.is_set():
            self.sb.set_online_status(True)
            if self.sb.check_safe_mode():
                # If Kill Switch / Safe Mode was toggled remotely from prime.fexzy.me
                self.stop_speaking.set()
            self.shutdown_event.wait(20.0)

    def on_spoken_line(self, line):
        text = (getattr(line, "text", "") or "").strip()
        if not text:
            return

        # Echo guard: ignore anything picked up while Prime is talking or within 0.7s after
        if self.is_speaking or time.time() < self.mute_until:
            return

        print(f"[Heard] {text}")
        now = time.time()

        triggered, remainder = extract_wake_command(text)
        if triggered:
            if remainder:
                self.command_queue.put(remainder)
            else:
                # User just said "Hey Prime" — open conversation window
                self.active_until = now + CONVERSATION_WINDOW_SEC
                self.command_queue.put("__WAKE_ACK__")
        elif now <= self.active_until:
            # Follow-up sentence inside active conversation window
            self.command_queue.put(text)

    def speak_safely(self, text: str):
        self.stop_speaking.clear()
        self.is_speaking = True
        try:
            self.voice.speak(text, self.stop_speaking)
        finally:
            self.is_speaking = False
            self.mute_until = time.time() + 0.75

    def worker_loop(self):
        while not self.shutdown_event.is_set():
            try:
                cmd = self.command_queue.get(timeout=0.5)
            except queue.Empty:
                continue

            if cmd == "__WAKE_ACK__":
                print("[Prime] Listening...")
                self.speak_safely("Yeah Fexzy, I'm listening.")
                self.active_until = time.time() + CONVERSATION_WINDOW_SEC
                continue

            print(f"\n[You -> Prime] {cmd}")
            self.stop_speaking.clear()
            self.is_speaking = True

            sentence_buf = ""
            full_reply = ""
            try:
                for event_name, data in self.sb.stream_chat(cmd, self.conversation_id):
                    if self.stop_speaking.is_set():
                        break

                    if event_name == "meta" and data.get("conversation_id"):
                        self.conversation_id = data["conversation_id"]
                    elif event_name == "delta" and data.get("text"):
                        chunk = data["text"]
                        full_reply += chunk
                        sentence_buf += chunk
                        print(chunk, end="", flush=True)

                        # Speak sentence-by-sentence for low-latency conversation
                        if re.search(r"[.!?]\s+$", sentence_buf) and len(sentence_buf) >= 24:
                            self.voice.speak(sentence_buf, self.stop_speaking)
                            sentence_buf = ""
                    elif event_name == "error":
                        print(f"\n[Prime Error] {data.get('message')}")
                        self.voice.speak("I hit an error reaching the cloud brain.", self.stop_speaking)

                if sentence_buf.strip() and not self.stop_speaking.is_set():
                    self.voice.speak(sentence_buf, self.stop_speaking)

                print("\n")
                self.active_until = time.time() + CONVERSATION_WINDOW_SEC

            except Exception as err:
                print(f"\n[Error] {err}")
                self.voice.speak("Something went wrong connecting to Prime. Check the terminal.", self.stop_speaking)
            finally:
                self.is_speaking = False
                self.mute_until = time.time() + 0.75

    def run(self):
        print("[Auth] Signing into Fexzy Prime vault...")
        self.sb.login()
        print("[Auth] Connected! Marking HP EliteBook Online in Supabase...")
        self.sb.set_online_status(True)

        # Register global Kill Switch hotkey
        keyboard.add_hotkey("ctrl+shift+k", self.trigger_kill_switch)

        # Start heartbeat and response worker threads
        threading.Thread(target=self.heartbeat_loop, daemon=True).start()
        threading.Thread(target=self.worker_loop, daemon=True).start()

        print("[Mic] Loading local Moonshine Voice STT on CPU (first launch downloads model)...")
        mic = MicTranscriber().language("en").on_line(self.on_spoken_line)
        mic.load()

        wake_list = "Hey Prime, Yo Prime, Fexzy Prime" + (", Fexzy" if ALLOW_STANDALONE_FEXZY else "")
        print("\n====================================================")
        print("  FEXZY PRIME IS LIVE ON WINDOWS 11 ($0 VOICE)")
        print(f"  Wake words : {wake_list}")
        print("  Kill switch: Ctrl + Shift + K (stops Prime speaking)")
        print("  Quit       : Ctrl + C")
        print("====================================================\n")

        self.speak_safely("Prime is online.")

        with mic:
            mic.start()
            try:
                while not self.shutdown_event.is_set():
                    time.sleep(0.15)
            except KeyboardInterrupt:
                print("\nShutting down Fexzy Prime...")
            finally:
                self.shutdown_event.set()
                self.stop_speaking.set()
                mic.stop()
                self.sb.set_online_status(False)
                print("HP EliteBook marked Offline. Goodbye Fexzy.")


if __name__ == "__main__":
    FexzyPrimeDesktop().run()