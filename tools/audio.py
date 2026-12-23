"""从本机音效库剪出地图用的环境声，写到 private/audio/（不提交、不公开）。
用法：python tools/audio.py <音效库目录> [名称 …]     目录里要有 sonniss/files；写了名称就只重做这几条
每条：名称、来源关键字（路径里必须全部出现）、种类 loop|shot、起点、时长、响度 LUFS、附加滤镜
loop 用首尾交叉淡化做成无缝循环；shot 只加淡入淡出。
"""
import sys, os, json, subprocess, concurrent.futures as F
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'private', 'audio'); LIB = os.path.join(sys.argv[1], 'sonniss', 'files'); os.makedirs(OUT, exist_ok=True)
S = [
 # 循环
 ('space', ['Starship Sub Amb'], 'loop', 0, 15, -26, ''), ('orbit', ['Bluezone_BC0233_synth_texture_001'], 'loop', 0, 19, -30, 'lowpass=f=2400'),
 ('vault', ['electric_hum_buzz_01'], 'loop', 0, 11, -32, 'lowpass=f=1800'), ('reactor', ['CK_Force_Field_Loop-32'], 'loop', 0, 7.8, -30, 'lowpass=f=1400'),
 ('terminal', ['Designed Circuits - Ambience, pulsating'], 'loop', 0, 9, -34, ''), ('hive', ['Magic_Ambience_Spells_Menacing05'], 'loop', 0, 18, -26, 'asetrate=44100*0.72,aresample=48000,lowpass=f=1500'),
 ('hive2', ['Firedrone - Firedrone 3'], 'loop', 0, 10.5, -30, 'lowpass=f=900'), ('fly', ['Insect, Fly - 31'], 'loop', 0, 15, -34, ''),
 ('press', ['Printing Press,Slow, Machine, Start'], 'loop', 0.4, 0, -30, 'lowpass=f=5000'), ('steam', ['Steamengine LOOP FOLEY-046'], 'loop', 0, 0, -32, 'asetrate=44100*0.6,aresample=48000'),
 ('tech', ['Drone 007 (A#)'], 'loop', 0, 17, -33, 'lowpass=f=3000'), ('abyss', ['Abstract Atmosphere 21'], 'loop', 0, 17, -30, 'lowpass=f=900'), ('lava', ['Lava Lava Short Windy Crackles'], 'loop', 0, 20, -32, ''),
 ('kiln', ['CEFA - Engine and Rock Rattle Hard 02'], 'loop', 0, 0, -32, 'lowpass=f=4200'),
 # 单次
 ('owl', ['Owls 2016 Owl Chirp'], 'shot', 0, 14, -30, ''), ('thunder', ['ThunderPowerful'], 'shot', 0, 17, -22, ''), ('radio1', ['Radio Communication,End,Noise Squelch'], 'shot', 0, 5, -32, 'highpass=f=350,lowpass=f=3400'),
 ('radio2', ['Kenwood TK-3107', 'No Speech'], 'shot', 0, 6, -32, 'highpass=f=350,lowpass=f=3400'), ('radio3', ['OldRadioTuningStaticNoise_001'], 'shot', 0, 7, -34, 'highpass=f=300,lowpass=f=3400'),
 ('metal1', ['Metal Hit Thud Thump Low Ring Geofon 1'], 'shot', 0, 5.2, -30, ''), ('metal2', ['Buildings_Rumble_Corridor_Metal_Piece_Hit_04'], 'shot', 0, 5, -30, ''), ('metal3', ['Buildings_Rumble_Elevator_Shaft_Glass_Break_Further_03'], 'shot', 0, 9, -30, ''),
 ('rubble', ['tank', 'debris_falling_rock_dust_002'], 'shot', 0, 5, -30, ''), ('heart', ['Heart_Beat_02'], 'shot', 0, 6.3, -26, 'lowpass=f=420'), ('growl', ['Scary_Breath_Whoosh_05'], 'shot', 0, 5, -30, 'asetrate=44100*0.62,aresample=48000'),
 ('sonar', ['texture_sonar'], 'shot', 0, 4, -30, ''), ('flyby', ['SPACESHIP Fly By Big Long Rumble 01'], 'shot', 0, 12, -30, 'lowpass=f=2600'),
 ('door', ['Spacecraft_Bay Door_Lock Down_Large_01'], 'shot', 0, 5.1, -20, ''), ('gear', ['ResonantRustyDoor_impact_soft_01'], 'shot', 0, 4, -24, ''), ('boot', ['CSFX-2_Processing-Loop_26'], 'shot', 0, 2.8, -28, ''),
 ('tractor', ['VEHFarm_Eicher Tiger II EXTERIOR Pass By Medium Decelerating'], 'shot', 0, 16, -30, ''), ('truck', ['VEHFrght_Freight Truck Pass By 22'], 'shot', 0, 5.2, -31, 'lowpass=f=5200'),
 ('train', ['Train,Steam,4-6-4,Royal Hudson', 'Whistle'], 'shot', 0, 12, -30, 'lowpass=f=3800'), ('howitzer', ['Howitzer,M101', 'Distant,Right Side'], 'shot', 0, 2.8, -28, 'lowpass=f=900'),
 ('tick', ['Bluezone_BC0266_radio_beep_walkie_talkie_002'], 'shot', 0, .3, -30, ''), ('open', ['UI_Window_MEDIUM_SlideMetal_02_CLOSED'], 'shot', 0, 1.2, -30, ''), ('ok', ['Chris Logsdon', 'Menu Confirm'], 'shot', 0, .9, -30, ''),
]
FILES = [os.path.join(r, x) for r, _, fs in os.walk(LIB) if '__MACOSX' not in r for x in fs if x.lower().endswith('.wav')]
def dur(p): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout or 0)
def one(row):
    n, keys, kind, at, ln, lufs, fx = row; m = [p for p in FILES if all(k.lower() in p.lower() for k in keys)]
    if not m: return n, None, '找不到来源 ' + ' '.join(keys)
    p = m[0]; d = dur(p); ln = min(ln or d, d - at); pre = f'atrim={at}:{at + ln},asetpts=PTS-STARTPTS,aresample=48000' + (',' + fx if fx else '') + f',highpass=f=28'
    raw = os.path.join(OUT, n + '.raw.wav'); r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-af', pre, raw], capture_output=True, text=True, encoding='utf8', errors='replace')
    if r.returncode: return n, None, r.stderr[-300:]
    L = dur(raw); x = min(2.5, L * .22)  # 变速滤镜会改变长度，按处理后的真实长度算
    # 循环：把结尾 x 秒叠到开头，播放器首尾相接时听不出断点
    if kind == 'loop': g = f'[0:a]asplit=3[a][b][c];[a]atrim=0:{x},asetpts=PTS-STARTPTS,afade=t=in:d={x}:curve=qsin[h];[b]areverse,atrim=0:{x},areverse,asetpts=PTS-STARTPTS,afade=t=out:d={x}:curve=qsin[t];[c]atrim={x}:{L - x},asetpts=PTS-STARTPTS[m];[h][t]amix=inputs=2:normalize=0[j];[j][m]concat=n=2:v=0:a=1[o]'
    else: g = f'[0:a]afade=t=in:d=0.01,areverse,afade=t=in:d={min(.8, L * .3)},areverse[o]'
    out = os.path.join(OUT, n + '.ogg'); tmp = os.path.join(OUT, n + '.tmp.wav')
    r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-filter_complex', g, '-map', '[o]', '-ac', '2' if kind == 'loop' or ln > 4 else '1', tmp], capture_output=True, text=True, encoding='utf8', errors='replace'); os.remove(raw)
    if r.returncode: return n, None, r.stderr[-300:]
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'volumedetect,ebur128', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf8', errors='replace').stderr
    if 'mean_volume:' not in e: return n, None, f'长度 {L} 交叉 {x} ' + e[-400:]
    I = float(e.rsplit('I:', 1)[1].split('LUFS')[0]) if 'I:' in e else -70; mean = float(e.split('mean_volume:')[1].split('dB')[0]); peak = float(e.split('max_volume:')[1].split('dB')[0]); I = I if I > -69 else mean; gain = min(lufs - I, -1.5 - peak)
    r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', f'volume={gain:.2f}dB', '-c:a', 'libopus', '-b:a', '80k' if kind == 'loop' else '64k', out], capture_output=True, text=True); os.remove(tmp)
    return (n, dict(kind=kind, dur=round(dur(out), 2)), f'{os.path.basename(p)[:70]}  {d:.1f}s 增益 {gain:.1f}dB 峰值 {peak + gain:.1f}') if not r.returncode else (n, None, r.stderr[-300:])
ONLY = sys.argv[2:]; IDX = os.path.join(OUT, 'index.json'); OLD = json.load(open(IDX)) if ONLY and os.path.exists(IDX) else {}
with F.ThreadPoolExecutor(2) as ex: res = list(ex.map(one, [r for r in S if not ONLY or r[0] in ONLY]))
json.dump(OLD | {n: i for n, i, _ in res if i}, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
for n, i, t in res: print('OK ' if i else '缺 ', n, i or '', t)
print('合计', sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024, 'KB')
