#!/bin/bash
# 아차맨 고퀄 판(2026-12-11~, 금*현 「야르걸처럼 히어로가 같은 장면 안에서 움직이게」): 컷 5개 + 끝 화면, 약 33초.
#   ① 사장님 「아차」(옛 Flow 원본 재탕) → ② 하늘에서 쾅 착지(achaman/entry-land.mp4, 고정) → ③ 문 박차고 들어옴
#   → ④ 계산대 투샷 · 해결 대사 → ⑤ 엄지척 · 아차맨 날아감 → 끝 화면
# 사용: bash build-ep.sh <id> <출력 폴더> <컷1.mp4> <컷3.mp4> <컷4.mp4> <컷5.mp4> \
#        "<컷1 첫 자막>" "<컷1 끝 자막>" "<컷3 사장님 말>" "<컷4 아차맨 대사>" "<컷5 사장님 말>" "<컷5 위 자막>"
#   자막 · 말은 <br> 로 줄바꿈. 컷3 ~ 5 는 그 편 그림(사장님 + 아차맨 한 화면)을 Flow 로 뽑은 것.
#   POS4="top:150px" 처럼 주면 컷4 아차맨 말풍선 자리를 바꾼다(기본 bottom:260px — 아래에 강아지 · 물건이 있으면 위로).
set -e
K="$(cd "$(dirname "$0")" && pwd)"; ID=$1; OUT=$(realpath "$2")
C1=$(realpath "$3"); C3=$(realpath "$4"); C4=$(realpath "$5"); C5=$(realpath "$6")
T1=$7; T2=$8; L3=$9; L4=${10}; L5=${11}; T5=${12}
W=$(mktemp -d); cd "$W"; cp "$K"/rt.js "$K"/make_bgm2.py .
B='left:60px;right:60px;text-align:center;font-size:62px;line-height:1.3'
{ cat "$K/ov-head.html"
  echo "<div class=\"slide\"><div class=\"cap\" style=\"top:200px\">$T1</div></div>"
  echo "<div class=\"slide\"><div class=\"cap\" style=\"top:200px\">$T2</div><div class=\"big\" style=\"top:1330px\">아차…!</div></div>"
  echo "<div class=\"slide\"><div class=\"big\" style=\"top:150px;font-size:${LANDSZ:-170}px;letter-spacing:-4px;white-space:nowrap;filter:drop-shadow(10px 10px 0 #3a5f79)\">${LAND:-아<span style='display:inline-block;width:240px;height:28px;margin:0 16px;border-radius:14px;background:currentColor;vertical-align:middle'></span>차!}</div></div>"
  echo "<div class=\"slide\"><div class=\"who\" style=\"$B;bottom:260px\">$L3</div></div>"
  echo "<div class=\"slide\"><div class=\"who\" style=\"$B;${POS4:-bottom:260px};background:#ffe9a8\">🦸 $L4</div></div>"
  echo "<div class=\"slide\"><div class=\"cap\" style=\"top:190px;font-size:70px\">$T5</div><div class=\"who\" style=\"$B;bottom:260px\">$L5</div></div>"
  echo "</body></html>"; } > ov.html
cp ov.html "$OUT/ov-$ID.html"; node rt.js ov.html .
V="scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=25,setsar=1"
ENC="-c:v libx264 -preset veryfast -crf 20 -c:a aac -b:a 160k -ar 44100 -ac 2"
hasa(){ ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$1" | grep -q .; }
# 한 컷: seg <출력> <입력> <시작> <길이> <오버레이 png|-> <오버레이 시작> <원본 소리 크기>
seg(){ local o=$1 i=$2 ss=$3 d=$4 ov=$5 ot=$6 vol=$7
  python3 -I make_bgm2.py b.wav $d >/dev/null
  local A; if hasa "$i"; then A="[0:a]atrim=$ss:$(python3 -c "print($ss+$d)"),asetpts=PTS-STARTPTS,volume=$vol,aresample=44100,aformat=channel_layouts=stereo[fa];[fa][bg]amix=inputs=2:duration=first:normalize=0"; else A="[bg]anull"; fi
  if [ "$ov" = "-" ]; then
    ffmpeg -v error -y -i "$i" -i b.wav -filter_complex "[0:v]trim=$ss:$(python3 -c "print($ss+$d)"),setpts=PTS-STARTPTS,$V,format=yuv420p[v];[1:a]volume=0[bg];$A,afade=t=out:st=$(python3 -c "print($d-0.2)"):d=0.2[a]" -map "[v]" -map "[a]" -t $d $ENC "$o"
  else
    ffmpeg -v error -y -i "$i" -i b.wav -loop 1 -t $d -i "$ov" -filter_complex "[0:v]trim=$ss:$(python3 -c "print($ss+$d)"),setpts=PTS-STARTPTS,$V[b];[2:v]format=rgba,fade=t=in:st=$ot:d=0.2:alpha=1[o];[b][o]overlay=0:0:enable='gte(t,$ot)',format=yuv420p[v];[1:a]volume=0[bg];$A,afade=t=out:st=$(python3 -c "print($d-0.2)"):d=0.2[a]" -map "[v]" -map "[a]" -t $d $ENC "$o"
  fi; }
# ① 사장님 「아차」: 첫 자막 0 ~ 3.2초, 끝 자막 + 아차…! 58% 부터
D1=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$C1"); T=$(python3 -c "print(min($D1,8.0)-0.05)"); S2=$(python3 -c "print(round($T*0.58,2))")
python3 -I make_bgm2.py b1.wav $T >/dev/null
ffmpeg -v error -y -i "$C1" -i o1.png -i o2.png -i b1.wav -filter_complex "[0:v]$V[b];[b][1:v]overlay=0:0:enable='between(t,0,3.2)'[x];[x][2:v]overlay=0:0:enable='gte(t,$S2)',format=yuv420p[v];[0:a]volume=0.6,aresample=44100,aformat=channel_layouts=stereo[a0];[3:a]volume=0[bg];[a0][bg]amix=inputs=2:duration=first:normalize=0,afade=t=out:st=$(python3 -c "print($T-0.3)"):d=0.3[a]" -map "[v]" -map "[a]" -t $T $ENC s1.mp4
# ② 하늘에서 쾅 착지(고정 등장 영상, 착지 3.15초): 착지 전 1.4배 → 쿵 · 번쩍 · 흔들림 → 「아━━차!」(가운데 굵은 막대) 쾅(12/13 금*현 「아차맨 등장은 촌스러워」 — LAND="…" 로 바꿀 수 있음)
L="$K/achaman/entry-land.mp4"; IMP=3.15; IP=2.25; PE=5.3; HD=$(python3 -c "print(round($IP+$PE-$IMP,3))")
python3 -I make_bgm2.py b2.wav $HD >/dev/null
ffmpeg -v error -y -i "$L" -loop 1 -t $HD -i o3.png -i b2.wav -filter_complex "\
[0:v]split[va][vb];[va]trim=0:$IMP,setpts=(PTS-STARTPTS)/1.4[vp];[vb]trim=$IMP:$PE,setpts=PTS-STARTPTS[vq];[vp][vq]concat=n=2:v=1:a=0,\
scale=1146:2038:force_original_aspect_ratio=increase,fps=25,setsar=1,\
crop=1080:1920:'33+if(between(t,$IP,$IP+0.45),26*sin((t-$IP)*70)*(1-(t-$IP)/0.45),0)':'59+if(between(t,$IP,$IP+0.45),22*cos((t-$IP)*85)*(1-(t-$IP)/0.45),0)',\
eq=brightness=0.55:enable='between(t,$IP,$IP+0.08)'[bg];\
[1:v]format=rgba,scale=w='trunc(1080*(1+0.8*max(0,1-(t-$IP-0.08)/0.18))/2)*2':h=-2:eval=frame[ti];\
[bg][ti]overlay=x='(W-w)/2':y='250-250*w/1080':enable='gte(t,$IP+0.08)':eval=frame,format=yuv420p[v];\
[0:a]asplit[fa1][fa2];[fa1]atrim=0:$IMP,asetpts=PTS-STARTPTS,atempo=1.4[fp];[fa2]atrim=$IMP:$PE,asetpts=PTS-STARTPTS[fq];[fp][fq]concat=n=2:v=0:a=1,volume=0.45,aformat=channel_layouts=stereo,aresample=44100[fa];\
anoisesrc=d=$IP:c=pink:a=0.6,highpass=f=600,lowpass=f=6000,afade=t=in:st=0:d=$IP,volume=0.5[wh];\
sine=f=48:d=0.7,afade=t=out:st=0.05:d=0.65,volume=2.6,adelay=2250|2250[th];\
anoisesrc=d=0.3:c=brown:a=0.9,lowpass=f=400,afade=t=out:st=0:d=0.3,adelay=2250|2250[cr];\
[2:a]volume=0[bm];[wh][th][cr][bm][fa]amix=inputs=5:duration=longest:normalize=0,aformat=channel_layouts=stereo,aresample=44100,atrim=0:$HD,afade=t=out:st=$(python3 -c "print($HD-0.2)"):d=0.2[a]" \
  -map "[v]" -map "[a]" -t $HD $ENC s2.mp4
# ③ 문 박차고 들어옴(4초) — 사장님 말 0.8초 부터
seg s3.mp4 "$C3" 0.2 4.0 o4.png 0.8 0.4
# ④ 계산대 투샷(6.5초) — 아차맨 대사 0.6초 부터
seg s4.mp4 "$C4" 0 6.5 o5.png 0.6 0.4
# ⑤ 엄지척 · 날아감(6.5초) — 위 자막 + 사장님 말 0.4초 부터
seg s5.mp4 "$C5" 0 6.5 o6.png 0.4 0.4
# 배경음악은 컷마다 새로 깔지 않고(12/11 금*현 「bgm 이 중간에 다시 시작하는 느낌」) 컷 1 ~ 5 전체에 하나로 깐다
ffmpeg -v error -y -i s1.mp4 -i s2.mp4 -i s3.mp4 -i s4.mp4 -i s5.mp4 -filter_complex "[0:v][0:a][1:v][1:a][2:v][2:a][3:v][3:a][4:v][4:a]concat=n=5:v=1:a=1[v][a]" -map "[v]" -map "[a]" $ENC body0.mp4
BD=$(ffprobe -v error -show_entries format=duration -of csv=p=0 body0.mp4)
python3 -I make_bgm2.py bgm.wav $BD >/dev/null
ffmpeg -v error -y -i body0.mp4 -i bgm.wav -filter_complex "[1:a]volume=0.2,afade=t=out:st=$(python3 -c "print($BD-0.6)"):d=0.6[bg];[0:a][bg]amix=inputs=2:duration=first:normalize=0[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 160k -ar 44100 -ac 2 body.mp4
ffmpeg -v error -y -i body.mp4 -i "$K/official/end.mp4" -filter_complex "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a0];[a0]loudnorm=I=-16:TP=-1.5[a]" -map "[v]" -map "[a]" -c:v libx264 -preset veryfast -crf 20 -c:a aac -b:a 192k -ar 44100 -movflags +faststart "$OUT/$ID-yt.mp4"
cp "$OUT/$ID-yt.mp4" "$OUT/$ID-solve-insta.mp4"
echo "$ID: $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$ID-yt.mp4")s"
rm -rf "$W"
