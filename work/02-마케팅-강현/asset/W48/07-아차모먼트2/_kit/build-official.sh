#!/bin/bash
# 정규 마케팅(2026-12-04~) 실사 쇼츠 한 편: Flow 실사 「아차」 장면 + 공식 홍보 영상 클립 + 공식 끝 화면
# 사용: bash build-official.sh <id> <flow 원본.mp4> "<첫 자막>" "<끝 자막>" "<큰 글씨>" <클립: s2|s3|s4> <출력 폴더>
#   s2 = 받아쓴 글(누가 뭐라고 했는지) · s3 = 주문 초안 · 원문 근거(차종 · 품목 · 개수) · s4 = 확인 할 일
#   공식 클립은 _kit/official/ (2026-12-04 정식 홍보 영상에서 떼어 냄 — 납기 캘린더 장면 · 태그는 뺐다)
set -e
K="$(cd "$(dirname "$0")" && pwd)"; ID=$1; SRC=$(realpath "$2"); C1=$3; C2=$4; BIG=$5; CLIP=$6; OUT=$(realpath "$7")
case $CLIP in s2) CF="$K/official/s2-transcript.mp4";; s3) CF="$K/official/s3-draft.mp4";; s4) CF="$K/official/s4-todo.mp4";; *) echo "클립은 s2|s3|s4"; exit 1;; esac
W=$(mktemp -d); cd "$W"; cp "$K"/rt.js "$K"/make_bgm2.py .
{ cat "$K/ov-head.html"
  echo "<div class=\"slide\"><div class=\"cap\" style=\"top:200px\">$C1</div></div>"
  echo "<div class=\"slide\"><div class=\"cap\" style=\"top:200px\">$C2</div><div class=\"big\" style=\"top:1330px\">$BIG</div></div>"
  echo "</body></html>"; } > ov.html
cp ov.html "$OUT/ov-$ID.html"
node rt.js ov.html .
V="scale=1080:1920:flags=lanczos,fps=25,format=yuv420p,setsar=1"
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$SRC"); T=$(python3 -c "print(min($D,8.0)-0.05)"); S2=$(python3 -c "print(round($T*0.58,2))")
if ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$SRC" | grep -q .; then AIN="[0:a]volume=0.6,aresample=44100,aformat=channel_layouts=stereo[a0]"; else AIN="anullsrc=r=44100:cl=stereo,atrim=0:$T[a0]"; fi
python3 -I make_bgm2.py bgm.wav $T >/dev/null
ffmpeg -v error -y -i "$SRC" -i o1.png -i o2.png -i bgm.wav -filter_complex "[0:v]$V[b];[b][1:v]overlay=0:0:enable='between(t,0,3.2)'[x];[x][2:v]overlay=0:0:enable='gte(t,$S2)'[v];$AIN;[3:a]volume=0.2[bg];[a0][bg]amix=inputs=2:duration=first:normalize=0,afade=t=out:st=$(python3 -c "print($T-0.3)"):d=0.3[a]" -map "[v]" -map "[a]" -t $T -c:v libx264 -preset veryfast -crf 20 -c:a aac -b:a 160k -ar 44100 -ac 2 segP.mp4
ffmpeg -v error -y -i segP.mp4 -i "$CF" -i "$K/official/end.mp4" -filter_complex "[0:v][0:a][1:v][1:a][2:v][2:a]concat=n=3:v=1:a=1[v][a0];[a0]loudnorm=I=-16:TP=-1.5[a]" -map "[v]" -map "[a]" -c:v libx264 -preset veryfast -crf 20 -c:a aac -b:a 192k -ar 44100 -movflags +faststart "$OUT/$ID-yt.mp4"
cp "$OUT/$ID-yt.mp4" "$OUT/$ID-solve-insta.mp4"   # 정규 마케팅부터 두 판은 같은 영상(파일 이름은 대기열 · 예약 작업과 맞추려고 둘 다 둔다)
echo "$ID: $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$ID-yt.mp4")s"
rm -rf "$W"
