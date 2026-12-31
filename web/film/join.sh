#!/bin/sh
# Joins the frames from drive.py into films that loop: sh join.sh <frames folder> <output folder>
# The tunnel repeats every 38 frames, and the wheel lines up with itself after 68.
set -e
cd "$1"; out="$2"; x="-c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p -movflags +faststart -an"
shot() { ffmpeg -y -loglevel error -framerate 24 -start_number 1 -i "$1/%04d.png" -frames:v 38 -vf "scale=1280:720:flags=lanczos" -qp 0 -c:v libx264 "$1.mkv"; }
shot bonnet; shot road
ffmpeg -y -loglevel error -stream_loop 3 -i bonnet.mkv -stream_loop 3 -i road.mkv -stream_loop 1 -i bonnet.mkv -filter_complex \
  "[0]trim=end_frame=126,setpts=PTS-STARTPTS[a];[1]trim=end_frame=126,setpts=PTS-STARTPTS[b];[2]trim=end_frame=12,setpts=PTS-STARTPTS[c];[a][b]xfade=duration=0.5:offset=4.75[d];[d][c]xfade=duration=0.5:offset=9.5,trim=start_frame=12,setpts=PTS-STARTPTS" $x -crf 29 "$out/journey.mp4"
# The camera slides past the wheel. Moving the crop with it keeps the hub in one place, so the join does not show.
still="scale=1280:720:flags=lanczos,crop=1120:630:158-2.25*n:45,scale=1280:720:flags=lanczos"
ffmpeg -y -loglevel error -framerate 24 -i wheel/%04d.png -framerate 24 -i wheel/%04d.png -filter_complex \
  "[0]$still,trim=start_frame=4,setpts=PTS-STARTPTS[a];[1]$still,trim=end_frame=4,setpts=PTS-STARTPTS[b];[a][b]xfade=duration=0.1667:offset=2.6667" $x "$out/wheel.mp4"
