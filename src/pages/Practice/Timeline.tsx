import { forwardRef, useImperativeHandle, useRef } from 'react';
import { type Event } from './score';
import { timeline } from './notation';

export interface TimelineHandle {
  draw: (seconds: number) => void;
}

export const Timeline = forwardRef<
  TimelineHandle,
  { events: Event[]; revealed: boolean }
>(function Timeline({ events, revealed }, ref) {
  const svg = useRef<SVGSVGElement>(null);
  const playhead = useRef<SVGGElement>(null);
  const { bars, markers, limit, split } = timeline(events, revealed);
  useImperativeHandle(ref, () => ({
    draw(seconds) {
      if (!svg.current || !playhead.current) return;
      const still = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
      const active = seconds >= 0 && seconds < limit;
      const x = 9 + (302 * seconds) / limit;
      playhead.current.style.opacity = active && !still ? '1' : '0';
      if (active && !still)
        playhead.current.setAttribute('transform', 'translate(' + x + ' 0)');
      svg.current.querySelectorAll<SVGGElement>('[data-onset]').forEach(el => {
        const age = seconds - Number(el.dataset.onset);
        const live = active && age >= 0 && age < Number(el.dataset.span);
        if (el.classList.contains('sounding') !== live)
          el.classList.toggle('sounding', live);
        const ring = el.querySelector('circle.pulse');
        if (ring && live && !still) {
          const decay = Math.exp(-age * 6);
          ring.setAttribute('r', String(5 + 8 * (1 - decay)));
          ring.setAttribute('opacity', String(decay));
        }
      });
    },
  }));
  return (
    <svg
      ref={svg}
      aria-hidden="true"
      className="signal"
      viewBox="0 0 320 76"
      preserveAspectRatio="none"
    >
      {[12, 25, 38, 51, 64].map(y => (
        <path className="rule" key={y} d={'M3 ' + y + 'H317'} />
      ))}
      {split !== null && <path className="divider" d={'M' + split + ' 6V70'} />}
      {bars.map((bar, i) => (
        <g
          key={'n' + i}
          data-onset={bar.at}
          data-span={bar.duration}
          className={bar.answer ? 'target' : 'reference'}
        >
          <rect
            x={bar.x}
            y={bar.y - 2.25}
            width={bar.width}
            height="4.5"
            rx="2.25"
          />
          <circle cx={bar.x + 1} cy={bar.y} r="3.2" />
          <circle className="pulse" cx={bar.x + 1} cy={bar.y} r="5" />
        </g>
      ))}
      {markers.map((m, i) => (
        <g
          className="target"
          key={'p' + i}
          data-onset={m.at}
          data-span={(m.width * limit) / 302}
        >
          <path
            className="guide"
            d={'M' + m.x + ' 38h' + Math.max(1, m.width - 6)}
          />
          <circle className="dot" cx={m.x + 1} cy="38" r={m.down ? 4 : 2.5} />
          <circle className="pulse" cx={m.x + 1} cy="38" r="5" />
        </g>
      ))}
      <g ref={playhead} className="playhead" opacity="0">
        <path d="M0 7V69" />
        <circle cy="6" r="2.5" />
      </g>
    </svg>
  );
});
