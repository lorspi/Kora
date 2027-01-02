# Instante de cada palabra de voz/*.mp3 (faster-whisper) → voz/palabras.js
import json, subprocess, sys, os
import numpy as np
from faster_whisper import WhisperModel
os.chdir(os.path.dirname(os.path.abspath(__file__)))
m = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=6)
out = {}
for c in json.load(open("guion.json", encoding="utf8")):
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", f"voz/{c['id']}.mp3", "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
    seg, info = m.transcribe(np.frombuffer(pcm, dtype=np.float32), language="es", word_timestamps=True)
    w = [[x.word.strip(), round(float(x.start), 2), round(float(x.end), 2)] for s in seg for x in s.words]
    out[c["id"]] = {"dur": round(info.duration, 3), "palabras": w}
    print(c["id"], " ".join(f"{a}@{b}" for a, b, _ in w), flush=True)
open("voz/palabras.js", "w", encoding="utf8").write("window.VOZ = " + json.dumps(out, ensure_ascii=False))
