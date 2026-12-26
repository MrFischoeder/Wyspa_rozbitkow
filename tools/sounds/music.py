"""Muzyka gry: utwory z Suno (`python3 -I tools/sounds/music.py <katalog z pobranymi mp3>`). Wyrównuje głośność, ścisza końce, czyści opisy plików i zapisuje je w `src/assets/music`."""
import pathlib, subprocess, sys
source, root = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parents[2]
# nazwa w grze: (pobrany plik, sekundy ściszania na końcu). Burza urywa się nagle, więc gaśnie najdłużej.
songs = dict(theme=("motyw", 1.5), day=("dzien", 1.5), night=("noc", 1.5), ruins=("ruiny", 1.5), sea=("morze", 1.5), depths=("podwoda", 1.5), fight=("walka", 1.5), raid=("kanibale1", 1.5), disaster=("burza", 5), rescue=("ratunek", 1.5))
# Dalsze wersje utworów do losowania.
songs |= {"day-2": ("laguna", 1.5), "day-3": ("oboz", 1.5), "fight-2": ("zwierz1", 1.5), "fight-3": ("zwierz2", 1.5), "raid-2": ("kanibale2", 1.5)}
out = root / "src/assets/music"
out.mkdir(parents=True, exist_ok=True)
jobs = []
for name, (file, fade) in songs.items():
    at = source / f"{file}.mp3"
    secs = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", at], capture_output=True, text=True, check=True).stdout)
    jobs.append(subprocess.Popen(["ffmpeg", "-nostdin", "-y", "-v", "error", "-i", at, "-map", "0:a:0", "-map_metadata", "-1", "-af", f"loudnorm=I=-18:TP=-2:LRA=9,afade=t=in:d=0.4,afade=t=out:st={secs - fade:.2f}:d={fade}",
        "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "96k", "-id3v2_version", "0", out / f"{name}.mp3"]))
sys.exit(max(job.wait() for job in jobs))
