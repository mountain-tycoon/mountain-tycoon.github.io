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
# Gesang (Urteil des Nutzers, Dez. 2026): Männerstimme, verzerrt wie durch Megafon oder Telefon – kaum Frauenstimmen
MV = 'distorted male vocals through a megaphone, telephone filtered lo-fi radio voice, low lazy baritone, male singer only, '
YO = ('[intro]\nHol-la-di-o\n\n[chorus]\nHol-la-ra-di-ri, di-jo, di-jo\nHol-la-di-o, hol-la-ra-di-ri\n'
      'Jo-la-di-ho, la-ra-di-o\nHol-di-ri-di-jo, di-ri\n\n[instrumental break]\n\n[chorus]\n'
      'Hol-la-ra-di-ri, di-jo, di-jo\nHol-la-di-o, hol-la-ra-di-ri\nJo-la-di-ho, la-ra-di-o\n'
      'Hol-di-ri-di-jo, di-ri\n\n[outro]\nHol-la-di-o')
V2A = ('[verse]\nFirst chair up, the valley is asleep\nCoffee in my glove and the snow is deep\nCable hums a song, I hum along\nNothing to do, nothing wrong\n\n[chorus]\nRound and round the gondola goes\nUp where the wind blows, nobody knows\nRound and round, slow and low\nLa la la, let it snow\n\n[instrumental break]\n\n[chorus]\nRound and round the gondola goes\nUp where the wind blows, nobody knows\nRound and round, slow and low\nLa la la, let it snow')
V2B = ('[intro]\nOoh, ooh\n\n[verse]\nLast chair swinging in the evening light\nThe mountain turns from gold to white\n\n[chorus]\nOoh, carry me home\nOoh, over the snow\nOoh, carry me home\n\n[instrumental break]\n\n[chorus]\nOoh, carry me home\nOoh, over the snow\n\n[outro]\nOoh, ooh')
V2C = ('[verse]\nEdges sharp, the piste is clean\nMountain radio, turn it up to green\n\n[chorus]\nBerg-funk, on the radio\nBerg-funk, here we go\nBerg-funk, feel the snow\nNa na na na, here we go\n\n[instrumental break]\n\n[chorus]\nBerg-funk, on the radio\nBerg-funk, here we go\nBerg-funk, feel the snow\nNa na na na, here we go')
V2D = ('[verse]\nSpring snow, sunglasses on\nOne more run and the day is gone\nKeep it cool, keep it slow\nThe mountain already knows\n\n[chorus]\nHol-la-di-o, di-ri\nHol-la-ra-di-ri, di-jo\n\n[verse]\nHut on the ridge, smoke in the air\nBoots unbuckled, I don\'t care\n\n[chorus]\nHol-la-di-o, di-ri\nHol-la-ra-di-ri, di-jo\n\n[outro]\nHol-la-di-o')
V2E = ('[chorus]\nHey! Hey! One more round\nHey! Hey! Stomp the ground\nHey! Hey! La la la la\nHey! Hey! La la la\n\n[instrumental break]\n\n[chorus]\nHey! Hey! One more round\nHey! Hey! Stomp the ground\nHey! Hey! La la la la\nHey! Hey! La la la')
V2G = ('[verse]\nPlastic sun on a paper sky\nGondola ghost goes floating by\nI got snow in my radio\nStatic and a slow hello\n\n[chorus]\nUh-huh, feel alright\nSleepy town in the neon light\nUh-huh, feel alright\nDoo doo doo, into the night\n\n[verse]\nRobot cow on the dancing floor\nNobody knows what the bell is for\n\n[chorus]\nUh-huh, feel alright\nSleepy town in the neon light\nUh-huh, feel alright\nDoo doo doo, into the night\n\n[outro]\nDoo doo doo, doo doo')
V2H = ('[intro]\nLa la la, la la\n\n[verse]\nWindmill turning on the ridge up high\nI feel small and I don\'t know why\nKeep on rolling, slow and blue\nThe valley hums a tune for you\n\n[chorus]\nLa la la, drifting on\nLa la la, the day is gone\nLa la la, drifting on\n\n[instrumental break]\n\n[chorus]\nLa la la, drifting on\nLa la la, the day is gone\n\n[outro]\nLa la la, la la')
# noch stärker verzerrte Stimme (Urteil des Nutzers, 14. Dez.: „noch verzerrter, abgefahrenerer Beat, nicht billig Disco“)
MV2 = 'heavily distorted male vocals, bitcrushed megaphone voice, vocoder robot backing vocals, crackling walkie talkie radio voice, low lazy mumbling baritone, male singer only, '
V2I = ('[verse]\nPlastic island in a sea of snow\nSignal fading on the radio\nSynthetic seagulls over frozen foam\nThe cable car is my floating home\n\n[chorus]\nDrift away, on the white machine\nDrift away, through the static dream\nBeep beep beep, from the submarine\nDrift away, on the white machine\n\n[verse]\nRusty lighthouse on the glacier top\nThe tape keeps rolling and it never stops\n\n[chorus]\nDrift away, on the white machine\nDrift away, through the static dream\nBeep beep beep, from the submarine\nDrift away, on the white machine')
V2J = ('[intro]\nCheck, check, one two\n\n[verse]\nBroken robot at the valley gate\nSelling tickets, always late\nPink flamingo on the chairlift seat\nNodding slowly to the crooked beat\n\n[chorus]\nWobble wobble, up the hill\nEverything is moving, I am standing still\nWobble wobble, up the hill\nBoom ka boom ka, what a thrill\n\n[instrumental break]\n\n[chorus]\nWobble wobble, up the hill\nEverything is moving, I am standing still\nWobble wobble, up the hill\nBoom ka boom ka, what a thrill')
V2F = ('[intro]\nOh-oh, oh-oh\n\n[verse]\nSun goes down behind the ridge\nBass comes up across the bridge\n\n[chorus]\nOh-oh, the mountain glows\nOh-oh, and the bassline rolls\nOh-oh, the mountain glows\nOh-oh, here we go\n\n[instrumental break]\n\n[chorus]\nOh-oh, the mountain glows\nOh-oh, and the bassline rolls\nOh-oh, the mountain glows\nOh-oh, here we go\n\n[outro]\nOh-oh, oh-oh')
# „Funkhaus Lawine“ (18. Dez., Wunsch: Stücke „in der Art“ einer bekannten French-House-Band, eher die neueren): NUR Stilwörter,
# kein Bandname. Polierter Studio-Klang statt Lo-fi – deshalb nur das Zithermotiv aus SIG (SIGF), kein Rauschen, kein Knistern.
SIGF = 'short plucked zither motif, '
FH = 'robotic vocoder male vocals, talk box, '
V3A = ('[verse]\nSilver valley, lights are low\nEvery chairlift moving slow\nFeel the bass beneath the snow\nCome on, come on, let it go\n\n'
       '[chorus]\nShine on, mountain light\nWe keep gliding through the night\nShine on, crystal high\nCable cars across the sky\n\n'
       '[instrumental break]\n\n[verse]\nGolden goggles, frozen air\nMusic floating everywhere\n\n'
       '[chorus]\nShine on, mountain light\nWe keep gliding through the night\nShine on, crystal high\nCable cars across the sky\n\n[outro]\nShine on, shine on')
V3B = ('[intro]\nChrome peak, chrome peak\n\n[verse]\nHigher, faster, colder, brighter\nTurn it up and hold on tighter\n\n'
       '[chorus]\nChrome peak, ride the line\nChrome peak, feel it shine\nChrome peak, ride the line\nOne more turn, every time\n\n'
       '[instrumental break]\n\n[chorus]\nChrome peak, ride the line\nChrome peak, feel it shine\n\n[outro]\nChrome peak')
V3C = ('[intro]\nGon-do-la, gon-do-la\n\n[instrumental]\n\n[chorus]\nOoh, night gondola\nFloating over town\nOoh, night gondola\nNever coming down\n\n'
       '[instrumental break]\n\n[chorus]\nOoh, night gondola\nFloating over town\n\n[outro]\nGon-do-la')
# Nachtrag (Urteil des Nutzers zu Funkhaus Lawine: „ganz gut“, Wunsch: noch zwei mit mehr verzerrter Stimme, elektronischer)
FH2 = 'heavily distorted robotic vocoder male vocals, bitcrushed talk box, filtered robot voice, '
V3D = ('[intro]\nSystem on, system on\n\n[verse]\nCircuit mountain, silver line\nData snowing all the time\nRobot skiers in a row\nCounting down to let it go\n\n'
       '[chorus]\nDigital, digital snow\nMove your body, here we go\nDigital, digital snow\nFeel the voltage, feel the glow\n\n'
       '[instrumental break]\n\n[chorus]\nDigital, digital snow\nMove your body, here we go\n\n[outro]\nSystem off')
# Zweiter Nachtrag (19. Dez., Urteil: „melodischer, Stimme verzerrter, weniger Technoschranz“; „Datenschnee“ verworfen):
# stark verzerrte Roboterstimme, aber sie SINGT eine Melodie; warme Harmonien, Groove statt Brett.
FH3 = 'heavily distorted robotic vocoder male lead vocals singing a sweet melody, saturated talk box, harmonized robot choir, '
V3F = ('[intro]\nOoh, ooh, starlight\n\n[verse]\nWhen the last lift stops and the valley sleeps\nI can hear the snow and the secrets it keeps\nEvery little light is a song to me\nSinging down the mountain to the sea\n\n'
       '[chorus]\nStarlight piste, carry me down\nSilver and gold over the town\nStarlight piste, don\'t let me go\nDancing alone in the falling snow\n\n'
       '[instrumental break]\n\n[chorus]\nStarlight piste, carry me down\nSilver and gold over the town\nStarlight piste, don\'t let me go\nDancing alone in the falling snow\n\n[outro]\nOoh, ooh, starlight')
V3G = ('[intro]\nLa la la, la la la\n\n[verse]\nYou and me on the morning chair\nPowder sparkling in the air\nHold my hand, the sun comes through\nEvery color feels brand new\n\n'
       '[chorus]\nPowder heart, beating slow\nWarm inside the winter glow\nPowder heart, take it slow\nLove is melting all the snow\n\n'
       '[instrumental break]\n\n[chorus]\nPowder heart, beating slow\nWarm inside the winter glow\nPowder heart, take it slow\nLove is melting all the snow\n\n[outro]\nLa la la, la la la')
V3E = ('[intro]\nLaser, laser, laser\n\n[verse]\nNeon gondola, high voltage\nRiding up the frozen edge\n\n'
       '[chorus]\nLaser lift, take me higher\nElectric snow, wired fire\nLaser lift, take me higher\nRound and round along the wire\n\n'
       '[instrumental break]\n\n[chorus]\nLaser lift, take me higher\nElectric snow, wired fire\n\n[outro]\nLaser, laser')
# Ohrwurm für das Album „Jodel-Tape“ (19. Dez., Wunsch: „richtig ins Ohr, richtiger Ohrwurm“): wie das Jodel-Tape, aber EIN kurzes
# Jodelmotiv, das ständig wiederkehrt (Ruf – Antwort), Mitklatschen, Juchzer.
YO2 = ('[intro]\nJo-di-ri, jo-di-ri, juhu!\n\n'
       '[chorus]\nJo-di-ri-di, jo-di-ri-di, hol-la-di-ri-o\nJo-di-ri-di, jo-di-ri-di, hol-la-di-ri-o\n'
       'Jo-di-ri-di, jo-di-ri-di, hol-la-di-ri-o\nHol-la-di-ri, hol-la-di-ri, juhu!\n\n'
       '[verse]\nLa-la-la, la-la-lei, up the hill and far away\nLa-la-la, la-la-lei, sunshine on the snow today\n\n'
       '[chorus]\nJo-di-ri-di, jo-di-ri-di, hol-la-di-ri-o\nJo-di-ri-di, jo-di-ri-di, hol-la-di-ri-o\n'
       'Jo-di-ri-di, jo-di-ri-di, hol-la-di-ri-o\nHol-la-di-ri, hol-la-di-ri, juhu!\n\n'
       '[instrumental break]\n\n'
       '[chorus]\nJo-di-ri-di, jo-di-ri-di, hol-la-di-ri-o\nJo-di-ri-di, jo-di-ri-di, hol-la-di-ri-o\n'
       'Jo-di-ri-di, jo-di-ri-di, hol-la-di-ri-o\nHol-la-di-ri, hol-la-di-ri, juhu!\n\n[outro]\nJo-di-ri, juhu!')
# „Brummbär-Jodler“ (20. Dez., Urteil zu „Juchizer“: „sehr gut“, Wunsch: noch so eins, mehr Bass, fröhlich, sehr tiefe Männerstimme, lang)
DV = 'very deep bass male vocals, low booming baritone bass singer, warm resonant chest voice yodel, male singer only, '
YO3 = ('[intro]\nHo-di-o, bum bum, ho-di-o\n\n'
       '[verse]\nDown in the valley where the big bass goes\nBoots on the floor and snow on my toes\nHo-di-o, ho-di-o, deep and low\n'
       'Ho-di-o, ho-di-o, here we go\n\n'
       '[chorus]\nHol-la-di-o, bum bum, hol-la-di-o\nHol-la-di-o, bum bum, hol-la-di-ri-o\n'
       'Hol-la-di-o, bum bum, hol-la-di-o\nBrumm brumm brumm, juhu!\n\n'
       '[verse]\nBig old bear on the mountain side\nDancing slow with a happy stride\nHo-di-o, ho-di-o, deep and low\n'
       'Ho-di-o, ho-di-o, here we go\n\n'
       '[chorus]\nHol-la-di-o, bum bum, hol-la-di-o\nHol-la-di-o, bum bum, hol-la-di-ri-o\n'
       'Hol-la-di-o, bum bum, hol-la-di-o\nBrumm brumm brumm, juhu!\n\n'
       '[instrumental break]\n\n'
       '[chorus]\nHol-la-di-o, bum bum, hol-la-di-o\nHol-la-di-o, bum bum, hol-la-di-ri-o\n'
       'Hol-la-di-o, bum bum, hol-la-di-o\nBrumm brumm brumm, juhu!\n\n[outro]\nHo-di-o, bum bum')
T = {
    'juchizer2':   None,   # zweite Aufnahme mit denselben Angaben wie 'juchizer' (90 s, eigene Melodie)
    'brummjodler': (SIG + DV + 'cheerful lo-fi hip hop, heavy warm sub bass, deep bouncy bassline, catchy alpine yodel hook, happy feel good groove, handclaps, plucked zither riff, mellow rhodes, punchy boom bap drums, tuba bass accents, sing-along chorus, earworm, 92 bpm', YO3),
    'juchizer':    (SIG + 'lo-fi chillhop, catchy alpine yodeling hook, cheerful yodel vocals, call and response, very catchy repetitive melody, sing-along chorus, handclaps, mellow rhodes, bouncy boom bap drums, warm round bass, whistle melody, playful, feel good, earworm, 90 bpm', YO2),
    'almtape':     (SIG + 'lo-fi chillhop instrumental, mellow rhodes electric piano, soft boom bap drums, round warm bass, relaxed, snowy mountain morning, 84 bpm', INS),
    'sennerin':    (SIG + 'lo-fi hip hop instrumental, chopped accordion sample, dusty boom bap drums, upright bass, cowbell, laid back, cozy, 80 bpm', INS),
    'hackbrett':   (SIG + 'chillhop instrumental, hammered dulcimer melody, jazzy rhodes chords, crisp boom bap drums, sub bass, sunny, head nodding, 88 bpm', INS),
    'gletscher':   (SIG + 'downtempo electronica instrumental, analog synth arpeggio, lo-fi drums, deep sub bass, sidechain pads, glitchy, modern, 96 bpm', INS),
    'jodeltape':   (SIG + 'lo-fi chillhop, alpine yodeling vocals, female yodel, mellow rhodes, boom bap drums, warm bass, playful, 86 bpm', YO),
    'kantenstrom': (SIG + 'electro house instrumental, driving bassline, four on the floor kick, bright synth arpeggio, hammered dulcimer hook, energetic, downhill skiing, 126 bpm', INS),
    'neonjodler':  (SIG + 'electro pop, synthwave, alpine yodeling vocals, male yodel, punchy drums, driving synth bass, euphoric, fast, 124 bpm', YO),
    'nacht':       (SIG + 'lo-fi ambient beat instrumental, soft rhodes, slow dusty drums, deep bass, distant alphorn, night, stars, calm, 72 bpm', INS),
    'pulver':      (SIG + 'future bass instrumental, lo-fi textures, big sidechain synth chords, trap hi-hats, 808 bass, uplifting, powder snow, 130 bpm', INS),
    # --- Album „Almrausch Tapes Vol. 2“: derselbe Zither-Lo-fi-Klang, dazu Dub-Bass, Melodica, schräge Synths und
    #     lässiger Sprechgesang (alternativer Hip-Hop / Trip-Hop); gejodelt wird nur noch in zwei Stücken als Refrain.
    'gondeldub':   (SIG + 'dub trip hop instrumental, deep wobbling dub bassline, melodica lead melody, offbeat skank guitar, lazy dusty drums, spring reverb, tape echo, quirky, 92 bpm', INS),
    'talstation':  (SIG + MV + 'alternative hip hop, half sung half spoken, funky rubbery bassline, toy piano, detuned synth lead, dusty drum machine, melancholic but groovy, 94 bpm', V2A),
    'kuhfunk':     (SIG + 'lo-fi funk instrumental, cowbell groove, clavinet riff, slap bass, wonky detuned synth, hand claps, boom bap drums, playful, 102 bpm', INS),
    'sesselblues': (SIG + MV + 'melancholic trip hop, tired crooning, detuned upright piano, slow heavy drums, deep sub bass, string machine, bittersweet, 78 bpm', V2B),
    'bergfunk':    (SIG + MV + 'alternative dance, electro funk, driving disco bassline, deadpan chanted hook, bright synth stabs, four on the floor drums, cowbell, catchy, energetic, 118 bpm', V2C),
    'firnjodler':  (SIG + MV + 'alternative hip hop, punchy drum machine, dub bass, melodica, deadpan spoken verses, gruff male yodel hook, wonky synth, cool, 112 bpm', V2D),
    'schussfahrt': (SIG + 'electro punk funk instrumental, distorted synth bass riff, fast breakbeat drums, hammered dulcimer hook, sirens, gritty, downhill rush, 132 bpm', INS),
    'mondgondel':  (SIG + 'ambient dub instrumental, melodica far away, slow echoing rimshots, warm sub bass, glockenspiel, night sky, spacious, sleepy, 70 bpm', INS),
    'huettendub':  (SIG + MV + 'dub polka, accordion skank, tuba dub bassline, melodica, rowdy male group chant hey, boom bap drums, cheerful, mountain hut party, 104 bpm', V2E),
    # --- Dez. 2026, Wunsch: „mehr Bassbeat, melodischer, progressiver, muss gut ins Ohr gehen“
    'bassgipfel':  (SIG + 'melodic progressive house instrumental, deep punchy bassline, strong four on the floor kick, catchy memorable lead melody, plucked synth hook, long uplifting build up, warm pads, euphoric drop, 122 bpm', INS),
    'tiefschnee':  (SIG + 'melodic deep house instrumental, heavy rolling sub bass groove, bouncy kick and bass, catchy whistled hook melody, hammered dulcimer riff, progressive arrangement, builds layer by layer, sunny, 118 bpm', INS),
    'abendrot':    (SIG + MV + 'melodic progressive electronica, big warm bass beat, catchy sing along hook, arpeggiated synth melody, gradual build, emotional chord progression, hopeful, 110 bpm', V2F),
    'geisterbahn': (SIG + MV + 'alternative hip hop, trip hop, funky rubbery bassline, melodica hook, lazy half spoken verses, falsetto sing along chorus, dusty drum machine, quirky toy synth, dub echo, laid back head nod groove, melancholic but catchy, 96 bpm', V2G),
    'windrad':     (SIG + MV + 'downtempo alternative pop, trip hop, melancholic synth pop, deep dub bass, simple drum machine beat, detuned organ, sad falsetto hook, acoustic guitar strum, dreamy, bittersweet, catchy, 88 bpm', V2H),
    'plastikinsel': (SIG + MV2 + 'psychedelic alternative hip hop, electro funk, woozy detuned analog synths, squelchy synth bass, crunchy broken drum machine beat with swing, orchestral string stabs, steel drum melody, dub sirens, weird and dreamy, catchy hook, 98 bpm', V2I),
    'wackelbeat':  (SIG + MV2 + 'left field trip hop, glitchy off kilter boom bap beat, fat distorted sub bass, wonky toy piano, 8-bit arpeggio, brass stabs, scratching, dubby tape delay, quirky cartoonish groove, head nod, 90 bpm', V2J),
    'schneekristall': (SIGF + FH + 'french house, nu-disco, live disco funk band, tight funky rhythm guitar, groovy live bass guitar, live drums four on the floor, lush analog synth pads, polysynth arpeggio, smooth 70s soul groove, glossy high fidelity studio production, warm, catchy, 116 bpm', V3A),
    'chromgipfel':    (SIGF + FH + 'filtered french house, disco house, sidechain pumping, filter sweeps, chopped disco sample, punchy four on the floor kick, funky slap bass, bright analog synth lead, robotic chant hook, crisp polished production, energetic, 122 bpm', V3B),
    'nachtgondel':    (SIGF + FH + 'dreamy nu-disco, smooth funk ballad, talk box lead melody, warm rhodes electric piano, soft live drums, round fretless bass, lush string section, analog synth swells, night drive mood, polished, 104 bpm', V3C),
    'sternenpiste':   (SIGF + FH3 + 'melodic nu-disco, warm funk pop, catchy sing-along chorus, lush major seventh chords, rhodes electric piano, live funky bass guitar, groovy live drums, shimmering analog strings, rhythm guitar, soulful, uplifting, polished studio production, 112 bpm', V3F),
    'pulverherz':     (SIGF + FH3 + 'dreamy melodic house, soft disco groove, romantic synth pop ballad, gentle analog arpeggios, warm pads, slow funky bassline, handclaps, glossy talk box hook, emotional, bittersweet, polished, 108 bpm', V3G),
    'laserlift':      (SIGF + FH2 + 'electro house, electronic dance, distorted acid bassline, saw synth lead riff, robotic chant hook, four on the floor 909 kick, snare rolls build up, big drop, glitch edits, bright and loud, 126 bpm', V3E),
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
            wav = call(*(T[name] or T[name.rstrip('0123456789')]))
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
