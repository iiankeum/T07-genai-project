#!/bin/bash
# 정규 마케팅 · 아차맨 판(2026-12-10~): 실사 「아차」 장면(약 8초) → 아차맨 등장(번쩍 · 확대 · 흔들림 + 해결 대사, 약 4.5초) → 공식 끝 화면(4초)
# 사용: bash build-achaman.sh <id> <flow 원본.mp4> "<첫 자막>" "<끝 자막>" "<큰 글씨>" <아차맨 그림 N> "<아차맨 대사>" <출력 폴더> [아차맨 flow.mp4]
#   2026-12-10 금*현 「아차맨도 무조건 움직여야지」: 9번째에 아차맨 Flow 영상(pose-N.jpg → 영상)을 주면 등장 구간이 그 영상(최대 8초)이 된다 — 약 20초.
#   안 주면 예전처럼 그림 한 장(4.5초). 아차맨 Flow 가 깨졌을 때만 이렇게 쓴다.
#   2026-12-10 금*현 「하늘에서 날아와야지」: 10번째에 착지 순간(초)을 주면 「착지 판」 — 9번째 영상을 착지 전까지 1.4배 빠르게,
#   슈우웅(바람) → 착지 순간 쿵 · 번쩍 · 흔들림 → 「아차맨 등장!」 쾅(확대에서 내려앉음) → 0.7초 뒤 대사 말풍선. 기본 등장 영상: achaman/entry-land.mp4 (착지 3.15초).
#   아차맨 그림은 _kit/achaman/pose-N.jpg (9:16, 금*현 승인 기준 사진에서 만든 것). 대사는 25자 안팎, <br> 로 줄바꿈.
set -e
K="$(cd "$(dirname "$0")" && pwd)"; ID=$1; SRC=$(realpath "$2"); C1=$3; C2=$4; BIG=$5; POSE=$6; LINE=$7; OUT=$(realpath "$8"); AFLOW=${9:+$(realpath "$9")}; IMP=${10:-}
PIMG="$K/achaman/pose-$POSE.jpg"; [ -f "$PIMG" ] || { echo "아차맨 그림 없음: $PIMG"; exit 1; }
W=$(mktemp -d); cd "$W"; cp "$K"/rt.js "$K"/make_bgm2.py .
{ cat "$K/ov-head.html"
  echo "<div class=\"slide\"><div class=\"cap\" style=\"top:200px\">$C1</div></div>"
  echo "<div class=\"slide\"><div class=\"cap\" style=\"top:200px\">$C2</div><div class=\"big\" style=\"top:1330px\">$BIG</div></div>"
  echo "<div class=\"slide\"><div class=\"big\" style=\"top:150px;font-size:${LANDSZ:-170}px;letter-spacing:-4px;white-space:nowrap;filter:drop-shadow(10px 10px 0 #3a5f79)\">${LAND:-아<span style='display:inline-block;width:240px;height:28px;margin:0 16px;border-radius:14px;background:currentColor;vertical-align:middle'></span>차!}</div><div class=\"who\" style=\"left:60px;right:60px;bottom:230px;text-align:center;font-size:66px;line-height:1.3\">$LINE</div></div>"
  echo "<div class=\"slide\"><div class=\"big\" style=\"top:150px;font-size:${LANDSZ:-170}px;letter-spacing:-4px;white-space:nowrap;filter:drop-shadow(10px 10px 0 #3a5f79)\">${LAND:-아<span style='display:inline-block;width:240px;height:28px;margin:0 16px;border-radius:14px;background:currentColor;vertical-align:middle'></span>차!}</div></div>"
  echo "<div class=\"slide\"><div class=\"who\" style=\"left:60px;right:60px;bottom:230px;text-align:center;font-size:66px;line-height:1.3\">$LINE</div></div>"
  echo "</body></html>"; } > ov.html
cp ov.html "$OUT/ov-$ID.html"
node rt.js ov.html .
V="scale=1080:1920:flags=lanczos,fps=25,format=yuv420p,setsar=1"
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$SRC"); T=$(python3 -c "print(min($D,8.0)-0.05)"); S2=$(python3 -c "print(round($T*0.58,2))")
if ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$SRC" | grep -q .; then AIN="[0:a]volume=0.6,aresample=44100,aformat=channel_layouts=stereo[a0]"; else AIN="anullsrc=r=44100:cl=stereo,atrim=0:$T[a0]"; fi
python3 -I make_bgm2.py bgm.wav $T >/dev/null
ffmpeg -v error -y -i "$SRC" -i o1.png -i o2.png -i bgm.wav -filter_complex "[0:v]$V[b];[b][1:v]overlay=0:0:enable='between(t,0,3.2)'[x];[x][2:v]overlay=0:0:enable='gte(t,$S2)'[v];$AIN;[3:a]volume=0.2[bg];[a0][bg]amix=inputs=2:duration=first:normalize=0,afade=t=out:st=$(python3 -c "print($T-0.3)"):d=0.3[a]" -map "[v]" -map "[a]" -t $T -c:v libx264 -preset veryfast -crf 20 -c:a aac -b:a 160k -ar 44100 -ac 2 segP.mp4
# 아차맨 등장(그림이면 4.5초 · Flow 영상이면 최대 8초): 흰 번쩍(0~0.3) → 1.25배에서 1.0배로 쿵 내려앉기(0~0.5) + 흔들림(0.3~0.8) → 제목 · 대사(0.4~) / 소리: 「쿵」 저음 + 짧은 효과음 + bgm
if [ -n "$AFLOW" ] && [ -n "$IMP" ]; then
  # 착지 판: 착지 전 1.4배 빠르게 → 착지(IP 초) 쿵 · 번쩍 · 흔들림 → 제목 쾅 → 대사
  D2=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$AFLOW"); PE=$(python3 -c "print(min($D2-0.05,$IMP+4.3))")
  IP=$(python3 -c "print(round($IMP/1.4,3))"); HD=$(python3 -c "print(round($IP+$PE-$IMP,3))"); LT=$(python3 -c "print($IP+0.7)")
  python3 -I make_bgm2.py bgmH.wav $HD >/dev/null
  if ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$AFLOW" | grep -q .; then
    FA="[0:a]asplit[fa1][fa2];[fa1]atrim=0:$IMP,asetpts=PTS-STARTPTS,atempo=1.4[fp];[fa2]atrim=$IMP:$PE,asetpts=PTS-STARTPTS[fq];[fp][fq]concat=n=2:v=0:a=1,volume=0.45,aformat=channel_layouts=stereo,aresample=44100[fa];"; FL="[fa]"; FN=6
  else FA=""; FL=""; FN=5; fi
  ffmpeg -v error -y -i "$AFLOW" -loop 1 -t $HD -i o4.png -loop 1 -t $HD -i o5.png -i bgmH.wav -filter_complex "\
[0:v]split[va][vb];[va]trim=0:$IMP,setpts=(PTS-STARTPTS)/1.4[vp];[vb]trim=$IMP:$PE,setpts=PTS-STARTPTS[vq];[vp][vq]concat=n=2:v=1:a=0,\
scale=1146:2038:force_original_aspect_ratio=increase,fps=25,setsar=1,\
crop=1080:1920:'33+if(between(t,$IP,$IP+0.45),26*sin((t-$IP)*70)*(1-(t-$IP)/0.45),0)':'59+if(between(t,$IP,$IP+0.45),22*cos((t-$IP)*85)*(1-(t-$IP)/0.45),0)',\
eq=brightness=0.55:enable='between(t,$IP,$IP+0.08)'[bg];\
[1:v]format=rgba,scale=w='trunc(1080*(1+0.8*max(0,1-(t-$IP-0.08)/0.18))/2)*2':h=-2:eval=frame[ti];\
[bg][ti]overlay=x='(W-w)/2':y='250-250*w/1080':enable='gte(t,$IP+0.08)':eval=frame[v1];\
[2:v]format=rgba,fade=t=in:st=$LT:d=0.2:alpha=1[ln];[v1][ln]overlay=0:0:enable='gte(t,$LT)',format=yuv420p[v];\
${FA}anoisesrc=d=$IP:c=pink:a=0.6,highpass=f=600,lowpass=f=6000,afade=t=in:st=0:d=$IP,volume=0.5[wh];\
sine=f=48:d=0.7,afade=t=out:st=0.05:d=0.65,volume=2.6,adelay=$(python3 -c "print(int($IP*1000))")|$(python3 -c "print(int($IP*1000))")[th];\
anoisesrc=d=0.3:c=brown:a=0.9,lowpass=f=400,afade=t=out:st=0:d=0.3,adelay=$(python3 -c "print(int($IP*1000))")|$(python3 -c "print(int($IP*1000))")[cr];\
sine=f=1200:d=0.15,volume=0.22,adelay=$(python3 -c "print(int($LT*1000))")|$(python3 -c "print(int($LT*1000))")[zz];\
[3:a]volume=0.22[bm];[wh][th][cr][zz][bm]${FL}amix=inputs=$FN:duration=longest:normalize=0,aformat=channel_layouts=stereo,aresample=44100,atrim=0:$HD,afade=t=out:st=$(python3 -c "print($HD-0.3)"):d=0.3[a]" \
  -map "[v]" -map "[a]" -t $HD -c:v libx264 -preset veryfast -crf 20 -c:a aac -b:a 160k -ar 44100 -ac 2 segH.mp4
elif [ -n "$AFLOW" ]; then
  D2=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$AFLOW"); HD=$(python3 -c "print(min($D2,8.0)-0.05)")
  HIN=(-i "$AFLOW"); HSRC="[0:v]trim=0:$HD,setpts=PTS-STARTPTS,"
  if ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$AFLOW" | grep -q .; then HA="[0:a]volume=0.35,aresample=44100,aformat=channel_layouts=stereo[fa];"; HN=4; HL="[fa]"; else HA=""; HN=3; HL=""; fi
else
  HD=4.5; HIN=(-loop 1 -t $HD -i "$PIMG"); HSRC="[0:v]"; HA=""; HN=3; HL=""
fi
if [ -z "$IMP" ] || [ -z "$AFLOW" ]; then
python3 -I make_bgm2.py bgmH.wav $HD >/dev/null
ffmpeg -v error -y "${HIN[@]}" -i o3.png -i bgmH.wav -filter_complex "\
${HSRC}scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=25,setsar=1[p];\
[p]scale=w='trunc(1080*(1+0.25*max(0,1-t/0.5))/2)*2':h='trunc(1920*(1+0.25*max(0,1-t/0.5))/2)*2':eval=frame,crop=1080:1920:'(iw-1080)/2+if(between(t,0.3,0.8),18*sin(t*90),0)':'(ih-1920)/2+if(between(t,0.3,0.8),14*cos(t*110),0)'[z];\
[z][1:v]overlay=0:0:enable='gte(t,0.4)'[o];\
[o]fade=t=in:st=0:d=0.3:color=white,format=yuv420p[v];\
${HA}sine=f=55:d=0.5,afade=t=out:st=0.05:d=0.45,volume=2.2[th];sine=f=1200:d=0.18,volume=0.25,adelay=380|380[zz];\
[2:a]volume=0.25[bg];[th][zz][bg]${HL}amix=inputs=$HN:duration=longest:normalize=0,aformat=channel_layouts=stereo,aresample=44100,atrim=0:$HD,afade=t=out:st=$(python3 -c "print($HD-0.3)"):d=0.3[a]" -map "[v]" -map "[a]" -t $HD -c:v libx264 -preset veryfast -crf 20 -c:a aac -b:a 160k -ar 44100 -ac 2 segH.mp4
fi
ffmpeg -v error -y -i segP.mp4 -i segH.mp4 -i "$K/official/end.mp4" -filter_complex "[0:v][0:a][1:v][1:a][2:v][2:a]concat=n=3:v=1:a=1[v][a0];[a0]loudnorm=I=-16:TP=-1.5[a]" -map "[v]" -map "[a]" -c:v libx264 -preset veryfast -crf 20 -c:a aac -b:a 192k -ar 44100 -movflags +faststart "$OUT/$ID-yt.mp4"
cp "$OUT/$ID-yt.mp4" "$OUT/$ID-solve-insta.mp4"
echo "$ID: $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$ID-yt.mp4")s"
rm -rf "$W"
