#!/usr/bin/env python3
"""Erzeugt die Musikstücke des Spiels (public/music/<id>.mp3) mit dem freien Musikmodell ACE-Step (MIT-Lizenz)
über einen öffentlichen Generator auf Hugging Face. Aufruf in webgl-3d/:  python3 tools/gen-music.py [id …]

Es entstehen nur Stücke, die noch fehlen. Das kostenlose Tageskontingent reicht für eine Handvoll – ist es
aufgebraucht, bricht das Skript ab und macht am nächsten Tag weiter. Der Zugangsschlüssel steht NICHT hier:
er wird als Kopfzeile „Authorization" erwartet (in der Cloud-Sitzung setzt ihn der Netz-Proxy, lokal die
Umgebungsvariable HF_TOKEN). Gebraucht wird ffmpeg. Neue Stücke danach in TAPES (src/webgl/Music.js) eintragen.
Alle Stücke teilen die Klangsignatur SIG – daran erkennt man sie als eine Familie.
"""
import base64, json, os, subprocess, sys, tempfile, urllib.request, uuid

B = 'https://victor-ace-step-jam.hf.space/gradio_api'
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'music')
SIG = 'alpine lo-fi, plucked zither motif, warm tape saturation, vinyl crackle, '
INS = '[instrumental]'
YO = ('[intro]\nHol-la-di-o\n\n[chorus]\nHol-la-ra-di-ri, di-jo, di-jo\nHol-la-di-o, hol-la-ra-di-ri\n'
      'Jo-la-di-ho, la-ra-di-o\nHol-di-ri-di-jo, di-ri\n\n[instrumental break]\n\n[chorus]\n'
      'Hol-la-ra-di-ri, di-jo, di-jo\nHol-la-di-o, hol-la-ra-di-ri\nJo-la-di-ho, la-ra-di-o\n'
      'Hol-di-ri-di-jo, di-ri\n\n[outro]\nHol-la-di-o')
T = {
    'almtape':     (SIG + 'lo-fi chillhop instrumental, mellow rhodes electric piano, soft boom bap drums, round warm bass, relaxed, snowy mountain morning, 84 bpm', INS),
    'sennerin':    (SIG + 'lo-fi hip hop instrumental, chopped accordion sample, dusty boom bap drums, upright bass, cowbell, laid back, cozy, 80 bpm', INS),
    'hackbrett':   (SIG + 'chillhop instrumental, hammered dulcimer melody, jazzy rhodes chords, crisp boom bap drums, sub bass, sunny, head nodding, 88 bpm', INS),
    'gletscher':   (SIG + 'downtempo electronica instrumental, analog synth arpeggio, lo-fi drums, deep sub bass, sidechain pads, glitchy, modern, 96 bpm', INS),
    'jodeltape':   (SIG + 'lo-fi chillhop, alpine yodeling vocals, female yodel, mellow rhodes, boom bap drums, warm bass, playful, 86 bpm', YO),
    'kantenstrom': (SIG + 'electro house instrumental, driving bassline, four on the floor kick, bright synth arpeggio, hammered dulcimer hook, energetic, downhill skiing, 126 bpm', INS),
    'neonjodler':  (SIG + 'electro pop, synthwave, alpine yodeling vocals, male yodel, punchy drums, driving synth bass, euphoric, fast, 124 bpm', YO),
    'nacht':       (SIG + 'lo-fi ambient beat instrumental, soft rhodes, slow dusty drums, deep bass, distant alphorn, night, stars, calm, 72 bpm', INS),
    'pulver':      (SIG + 'future bass instrumental, lo-fi textures, big sidechain synth chords, trap hi-hats, 808 bass, uplifting, powder snow, 130 bpm', INS),
    'stubenbeat':  (SIG + 'lo-fi polka beat, accordion, alpine yodeling vocals, boom bap drums with oom-pah bass, tuba, cheerful, mountain hut party, 108 bpm', YO),
}


def call(prompt, lyrics, secs=90.0):
    head = {'Content-Type': 'application/json'}
    if os.environ.get('HF_TOKEN'):
        head['Authorization'] = 'Bearer ' + os.environ['HF_TOKEN']
    h = uuid.uuid4().hex[:10]
    body = json.dumps({'data': [prompt, lyrics, secs, 8, 7.0, -1, '', 0.8], 'fn_index': 1, 'session_hash': h}).encode()
    urllib.request.urlopen(urllib.request.Request(B + '/queue/join', body, head), timeout=60).read()
    with urllib.request.urlopen(urllib.request.Request(B + '/queue/data?session_hash=' + h, headers=head), timeout=600) as s:
        for line in s:
            text = line.decode().strip()
            if not text.startswith('data: '):
                continue
            m = json.loads(text[6:])
            if m.get('msg') != 'process_completed':
                continue
            if not m.get('success'):
                raise RuntimeError(json.dumps(m.get('output'))[:300])
            return base64.b64decode(m['output']['data'][0].split(',', 1)[1])
    raise RuntimeError('keine Antwort')


def encode(wav, mp3):
    """Gleiche Lautheit für alle Stücke, kurzes Ein- und Ausblenden, MP3 mit 96 kbit/s."""
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af',
                    'loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:d=0.6,areverse,afade=t=in:d=2.5,areverse',
                    '-ar', '44100', '-b:a', '96k', mp3], check=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    for name in sys.argv[1:] or T:
        mp3 = os.path.join(OUT, name + '.mp3')
        if os.path.exists(mp3):
            continue
        try:
            wav = call(*T[name])
        except Exception as e:      # meist: Tageskontingent aufgebraucht
            print(name, 'abgebrochen:', e)
            break
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
            f.write(wav)
        encode(f.name, mp3)
        os.unlink(f.name)
        print('fertig:', name)


if __name__ == '__main__':
    main()
