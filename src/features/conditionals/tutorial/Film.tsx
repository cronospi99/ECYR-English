/* One clip of the real game, at the second the tutorial asks for. While the tutorial
   plays, the video runs by itself and is only corrected; when it stops or the bar is
   dragged, the video stands still on the exact picture. If a video cannot be shown,
   its first picture stays. */
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { clipUrl, LOOPS, SECONDS, type ClipName } from './clips';

/** More than this behind or ahead (seconds of film) and it jumps. */
const DRIFT = 0.22;
/** A gap this long between two drawings means that the tutorial is not playing. */
const STILL_MS = 130;

export default function Film({ name, at, o = 1, style }: { name: ClipName; at: number; o?: number; style?: CSSProperties }) {
  const video = useRef<HTMLVideoElement>(null);
  const last = useRef({ at: 0, now: 0, seek: 0, refused: false });
  const stop = useRef(0);
  const loop = LOOPS.includes(name), long = SECONDS[name];

  useLayoutEffect(() => {
    const v = video.current;
    if (!v) return;
    const len = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : long;
    const want = loop ? ((at % len) + len) % len : Math.max(0, Math.min(len - 0.05, at));
    const now = performance.now(), m = last.current, gap = now - m.now, moved = want - m.at;
    const jump = (t: number) => { if (v.readyState > 0) v.currentTime = t; m.seek = now; };
    const ended = !loop && want >= len - 0.06;
    if (gap < STILL_MS && !ended && (moved >= 0 || loop) && !m.refused) {
      let off = want - v.currentTime;
      if (loop && Math.abs(off) > len / 2) off -= Math.sign(off) * len;
      if (Math.abs(off) > DRIFT && now - m.seek > 250) jump(want);
      else if (gap > 0 && moved > 0) v.playbackRate = Math.max(0.25, Math.min(3, (moved / gap) * 1000 + off * 0.8));
      if (v.paused && o > 0) v.play().catch(() => { m.refused = true; }); // a phone saving battery: picture by picture
    } else if (now - m.seek > 80 || ended) {
      if (!v.paused) v.pause();
      if (Math.abs(v.currentTime - want) > 0.02) jump(want);
    }
    m.at = want;
    m.now = now;
    // nothing was drawn after this: the tutorial stopped here
    window.clearTimeout(stop.current);
    stop.current = window.setTimeout(() => { v.pause(); if (Math.abs(v.currentTime - m.at) > 0.02 && v.readyState > 0) v.currentTime = m.at; }, STILL_MS);
  });
  useEffect(() => () => window.clearTimeout(stop.current), []);

  const webm = clipUrl(name, 'webm'), mp4 = clipUrl(name, 'mp4'), first = clipUrl(name, 'webp');
  return (
    <div className="cet-film" data-clip={name} data-at={at.toFixed(2)} style={{ ...style, opacity: o, visibility: o > 0 ? undefined : 'hidden' }}>
      {first && <img src={first} alt="" draggable={false} />}
      {(webm || mp4) && (
        <video ref={video} muted playsInline preload="auto" loop={loop} disablePictureInPicture tabIndex={-1}
          onLoadedMetadata={(e) => { e.currentTarget.currentTime = last.current.at; }}>
          {webm && <source src={webm} type='video/webm; codecs="vp9"' />}
          {mp4 && <source src={mp4} type='video/mp4; codecs="avc1.640028"' />}
        </video>
      )}
    </div>
  );
}
