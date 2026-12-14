import json
import os
import queue
import re
import threading
import time
from dataclasses import dataclass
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

# 1.0 preserves your natural vocal pitch & formants cleanly
BASE_TEMPO = float(os.getenv("PRIME_VOICE_SPEED", "1.0"))
PAUSE_SCALE = float(os.getenv("PRIME_PAUSE_SCALE", "1.0"))

VOICES_DIR = os.path.join(BASE_DIR, "voices")
VOICE_STATE_PATH = os.path.join(VOICES_DIR, "fexzy_voice.safetensors")
VOICE_WAV_PATH = os.path.join(VOICES_DIR, "bandlab_24k.wav")

DEVICE_ID = "fexzy-elitebook"
CONVERSATION_WINDOW_SEC = 20.0


@dataclass
class SpokenSegment:
    text: str
    speed: float
    pause_after: float
    take_breath: bool = False


class AutonomousProsodyPlanner:
    PIVOT_WORDS = {
        "but", "however", "actually", "honestly", "basically", "look",
        "listen", "wait", "so", "because", "though", "although", "instead",
        "meanwhile", "anyway", "well", "now", "plus", "yet",
    }

    CLAUSE_BREAK_WORDS = {
        "and", "but", "so", "because", "which", "while", "when", "if",
        "unless", "once", "before", "after", "since", "though", "or",
    }

    def sanitize_raw_text(self, text: str) -> str:
        text = re.sub(r"<prime_ui>[\s\S]*?</prime_ui>", " ", text)
        text = re.sub(
            r"<prime_illustration[\s\S]*?</prime_illustration>",
            " I've put a visual diagram on your screen. ",
            text,
        )
        text = re.sub(r"```[\s\S]*?```", " I've dropped the code on your screen. ", text)
        text = re.sub(r"\[([^\]]+)\]\([^\)]+\)", r"\1", text)
        text = re.sub(r"^\s*[-*•]\s+", "", text, flags=re.MULTILINE)
        text = re.sub(r"^\s*\d+\.\s+", "", text, flags=re.MULTILINE)
        text = re.sub(r"[`*_#>~]", "", text)
        text = re.sub(r"\n{2,}", "\n\n", text)
        text = re.sub(r"[ \t]+", " ", text)
        return text.strip()

    def _split_long_clause(self, clause: str, max_words: int = 13) -> list[str]:
        words = clause.split()
        if len(words) <= max_words:
            return [clause]

        chunks: list[str] = []
        current: list[str] = []

        for word in words:
            clean_w = re.sub(r"[^a-zA-Z]", "", word).lower()
            if len(current) >= 8 and clean_w in self.CLAUSE_BREAK_WORDS:
                chunks.append(" ".join(current))
                current = [word]
            elif len(current) >= 15:
                chunks.append(" ".join(current))
                current = [word]
            else:
                current.append(word)

        if current:
            if chunks and len(current) <= 2:
                chunks[-1] = f"{chunks[-1]} {' '.join(current)}"
            else:
                chunks.append(" ".join(current))

        return chunks

    def plan(self, raw_text: str) -> list[SpokenSegment]:
        cleaned = self.sanitize_raw_text(raw_text)
        if not cleaned:
            return []

        paragraphs = [p.strip() for p in cleaned.split("\n\n") if p.strip()]
        segments: list[SpokenSegment] = []
        words_since_breath = 0

        for p_idx, para in enumerate(paragraphs):
            para_line = re.sub(r"\s+", " ", para)
            raw_pieces = re.findall(r"[^.!?;:—,]+(?:[.!?;:—,]+|$)", para_line)

            for piece in raw_pieces:
                piece = piece.strip()
                if not piece or not re.search(r"[a-zA-Z0-9]", piece):
                    continue

                if (
                    piece.endswith(",")
                    and segments
                    and not segments[-1].text.endswith((".", "!", "?", ";", ":"))
                    and (words_since_breath + len(piece.split())) <= 12
                ):
                    segments[-1].text = f"{segments[-1].text} {piece}"
                    words_since_breath += len(piece.split())
                    continue

                sub_clauses = self._split_long_clause(piece)

                for s_idx, sub in enumerate(sub_clauses):
                    word_count = len(sub.split())
                    first_word = re.sub(r"[^a-zA-Z]", "", sub.split()[0]).lower()
                    is_last_sub = s_idx == len(sub_clauses) - 1

                    if segments and first_word in self.PIVOT_WORDS:
                        segments[-1].pause_after = max(segments[-1].pause_after, 0.24 * PAUSE_SCALE)

                    speed = 1.0 * BASE_TEMPO
                    words_since_breath += word_count
                    need_breath = words_since_breath >= 12

                    if not is_last_sub:
                        pause = 0.21
                    elif sub.endswith("?"):
                        pause = 0.42
                        need_breath = True
                    elif sub.endswith((".", "!")):
                        pause = 0.34 if word_count >= 7 else 0.28
                        need_breath = True
                    elif sub.endswith((":", ";", "—")):
                        pause = 0.26
                    elif sub.endswith(","):
                        pause = 0.17
                    else:
                        pause = 0.22

                    if need_breath:
                        pause = max(pause, 0.28)
                        words_since_breath = 0

                    segments.append(
                        SpokenSegment(
                            text=sub,
                            speed=speed,
                            pause_after=pause * PAUSE_SCALE,
                            take_breath=need_breath,
                        )
                    )

            if segments and p_idx < len(paragraphs) - 1:
                segments[-1].pause_after = max(segments[-1].pause_after, 0.48 * PAUSE_SCALE)
                segments[-1].take_breath = True
                words_since_breath = 0

        if segments:
            segments[-1].pause_after = 0.0

        return segments


class SupabaseClient:
    def __init__(self):
        self.access_token = None
        self.refresh_token = None
        self.token_expires_at = 0.0
        self.lock = threading.Lock()

    def login(self):
        if not all([SUPABASE_URL, SUPABASE_ANON_KEY, PRIME_EMAIL, PRIME_PASSWORD]):
            raise RuntimeError(
                "Missing desktop/.env values. Verify SUPABASE_URL, SUPABASE_ANON_KEY, PRIME_EMAIL, and PRIME_PASSWORD."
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

    def stream_chat(self, message: str, conversation_id: str | None, mode: str = "general"):
        payload = {
            "message": message,
            "mode": mode,
            "model": "auto",
            "channel": "general",
            "stream": True,
            "voice_mode": True,
        }
        if conversation_id:
            payload["conversation_id"] = conversation_id

        with requests.post(
            f"{SUPABASE_URL}/functions/v1/prime-chat",
            headers=self.headers(),
            json=payload,
            stream=True,
            timeout=120,
        ) as res:
            if not res.ok:
                raise RuntimeError(f"prime-chat error ({res.status_code}): {res.text}")

            event_name = "message"
            for raw_line in res.iter_lines(decode_unicode=True):
                if raw_line is None:
                    continue
                line = raw_line.strip()
                if not line:
                    event_name = "message"
                    continue
                if line.startswith("event:"):
                    event_name = line[6:].strip()
                elif line.startswith("data:"):
                    data_str = line[5:].strip()
                    if not data_str or data_str == "[DONE]":
                        continue
                    try:
                        yield event_name, json.loads(data_str)
                    except json.JSONDecodeError:
                        continue


class FexzyVoiceEngine:
    def __init__(self):
        print("[Voice] Loading Kyutai Pocket TTS on CPU...")
        self.model = TTSModel.load_model()
        self.sample_rate = self.model.sample_rate
        self.planner = AutonomousProsodyPlanner()

        if os.path.exists(VOICE_STATE_PATH):
            print("[Voice] Loading your cloned voice (.safetensors)...")
            self.voice_state = self.model.get_state_for_audio_prompt(VOICE_STATE_PATH)
        elif os.path.exists(VOICE_WAV_PATH):
            print("[Voice] Loading your cloned voice (bandlab_24k.wav)...")
            self.voice_state = self.model.get_state_for_audio_prompt(VOICE_WAV_PATH)
        else:
            print("[Voice] No cloned voice found yet — using fallback voice.")
            self.voice_state = self.model.get_state_for_audio_prompt("alba")

    def _time_stretch_pcm(self, pcm: np.ndarray, speed: float) -> np.ndarray:
        if abs(speed - 1.0) < 0.01 or len(pcm) < 16:
            return pcm
        new_len = max(1, int(len(pcm) / speed))
        old_idx = np.linspace(0.0, len(pcm) - 1, num=len(pcm), dtype=np.float32)
        new_idx = np.linspace(0.0, len(pcm) - 1, num=new_len, dtype=np.float32)
        return np.interp(new_idx, old_idx, pcm).astype(np.float32)

    def _write_natural_pause(
        self,
        stream: sd.OutputStream,
        seconds: float,
        take_breath: bool,
        stop_event: threading.Event,
    ):
        if seconds <= 0 or stop_event.is_set():
            return
        total_samples = int(self.sample_rate * seconds)
        if total_samples <= 0:
            return

        t = np.linspace(0.0, 1.0, num=total_samples, dtype=np.float32)
        buffer = np.random.normal(0.0, 0.00018, total_samples).astype(np.float32)

        if take_breath and seconds >= 0.26:
            breath_env = np.sin(np.pi * np.clip((t - 0.25) / 0.55, 0.0, 1.0)) ** 2
            breath_noise = np.random.normal(0.0, 0.0014, total_samples).astype(np.float32)
            breath_noise = np.convolve(breath_noise, np.ones(12, dtype=np.float32) / 12.0, mode="same")
            buffer += breath_noise * breath_env

        chunk_size = 1024
        idx = 0
        while idx < total_samples and not stop_event.is_set():
            end = min(idx + chunk_size, total_samples)
            stream.write(buffer[idx:end, np.newaxis])
            idx = end

    def speak(self, raw_text: str, stop_event: threading.Event):
        segments = self.planner.plan(raw_text)
        if not segments or stop_event.is_set():
            return

        with sd.OutputStream(
            samplerate=self.sample_rate,
            channels=1,
            dtype="float32",
        ) as stream:
            for seg in segments:
                if stop_event.is_set():
                    break

                audio_tensor = self.model.generate_audio(
                    self.voice_state,
                    seg.text,
                    copy_state=True,
                )
                if stop_event.is_set():
                    break

                pcm = audio_tensor.detach().cpu().numpy().astype(np.float32).reshape(-1)
                pcm = self._time_stretch_pcm(pcm, seg.speed)

                chunk_size = 1024
                idx = 0
                while idx < len(pcm) and not stop_event.is_set():
                    end = min(idx + chunk_size, len(pcm))
                    stream.write(pcm[idx:end, np.newaxis])
                    idx = end

                if seg.pause_after > 0 and not stop_event.is_set():
                    self._write_natural_pause(stream, seg.pause_after, seg.take_breath, stop_event)


def extract_wake_command(transcript: str) -> tuple[bool, str]:
    """
    Matches wake phrases reliably even when Moonshine STT inserts commas/periods
    (e.g., 'Hey, Prime!', 'Yo, Prime.', 'Fexzy Prime') or common phonetic variants.
    """
    patterns = [
        r"\b(?:hey|yo|hi|okay|ok)[,.\s-]+prim(?:e)?\b[:,.!?\s]*",
        r"\b(?:fexzy|fexi|fexy|pexzy|flexi)[,.\s-]+prim(?:e)?\b[:,.!?\s]*",
    ]
    if ALLOW_STANDALONE_FEXZY:
        patterns.append(r"\b(?:fexzy|fexi|fexy)\b[:,.!?\s]*")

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
        self.active_mode: str = "general"

    def trigger_kill_switch(self):
        print("\n[KILL SWITCH] Ctrl+Shift+K pressed — silencing Prime immediately.")
        self.stop_speaking.set()
        self.is_speaking = False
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
                self.stop_speaking.set()
            self.shutdown_event.wait(20.0)

    def on_spoken_line(self, line):
        text = (getattr(line, "text", "") or "").strip()
        if not text:
            return

        if self.is_speaking or time.time() < self.mute_until:
            return

        print(f"[Heard] {text}")
        now = time.time()

        triggered, remainder = extract_wake_command(text)
        if triggered:
            if remainder:
                self.command_queue.put(remainder)
            else:
                self.active_until = now + CONVERSATION_WINDOW_SEC
                self.command_queue.put("__WAKE_ACK__")
        elif now <= self.active_until:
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
                print("[Prime] Awake and listening...")
                self.speak_safely("Yeah Fexzy, I'm listening.")
                self.active_until = time.time() + CONVERSATION_WINDOW_SEC
                continue

            print(f"\n[You -> Prime] {cmd}")
            self.stop_speaking.clear()
            self.is_speaking = True

            sentence_buf = ""
            logged_thinking = False
            try:
                for event_name, data in self.sb.stream_chat(
                    cmd, self.conversation_id, self.active_mode
                ):
                    if self.stop_speaking.is_set():
                        break

                    if event_name == "meta":
                        if data.get("conversation_id"):
                            self.conversation_id = data["conversation_id"]
                        if data.get("mode"):
                            self.active_mode = data["mode"]
                        flags = []
                        if data.get("model_changed"):
                            flags.append("SWITCHED")
                        if data.get("failover_used"):
                            flags.append("FAILOVER")
                        tag = f" [{' | '.join(flags)}]" if flags else ""
                        print(
                            f"[Brain] Mode: {self.active_mode.upper()} | "
                            f"Model: {data.get('model_used', 'auto')}{tag}"
                        )
                    elif event_name == "thinking":
                        if not logged_thinking:
                            print("[Brain] Thinking deeply...")
                            logged_thinking = True
                    elif event_name == "ui_command":
                        print(f"[UI] Stage updated: {data}")
                    elif event_name == "illustration":
                        title = data.get("title", "Diagram")
                        print(f"[Visual] Rendered illustration on screen: {title}")
                    elif event_name == "delta" and data.get("text"):
                        chunk = data["text"]
                        sentence_buf += chunk
                        print(chunk, end="", flush=True)

                        if (
                            (re.search(r"[.!?]\s+$", sentence_buf) or "\n" in sentence_buf)
                            and len(sentence_buf.strip()) >= 40
                        ):
                            self.voice.speak(sentence_buf, self.stop_speaking)
                            sentence_buf = ""
                    elif event_name == "done":
                        if data.get("mode"):
                            self.active_mode = data["mode"]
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

        keyboard.add_hotkey("ctrl+shift+k", self.trigger_kill_switch)

        threading.Thread(target=self.heartbeat_loop, daemon=True).start()
        threading.Thread(target=self.worker_loop, daemon=True).start()

        print("[Mic] Loading local Moonshine Voice STT on CPU...")
        mic = MicTranscriber().language("en").on_line(self.on_spoken_line)
        mic.load()

        wake_list = "Hey Prime, Yo Prime, Fexzy Prime" + (", Fexzy" if ALLOW_STANDALONE_FEXZY else "")
        print("\n====================================================")
        print("  FEXZY PRIME IS LIVE ON WINDOWS 11")
        print(f"  Wake words : {wake_list}")
        print("  Brain      : Auto Mode + Adaptive Thinking + Claude 5.5 / Gemini 4 Failover")
        print("  Kill switch: Ctrl + Shift + K (stops Prime speaking)")
        print("  Quit       : Ctrl + C")
        print("====================================================\n")

        self.speak_safely("Yo Fexzy, Prime is online and ready.")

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