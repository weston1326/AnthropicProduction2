import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Pick, RuleTag, type Tag} from '../night2/Overlay';
import {drawClock} from '../three/textures';
import {clamp, eout, hit, n1, ss} from '../three/util';
import {FPS} from '../timeline';
import {BLUE, Captions, heavy, outline, RED, row, YELLOW} from '../ui/Overlay';
import {again, at, captions, crack, END, flips, fling, hud, lag, miss, moves, off, run, slam, START, stop, until, wave} from './timeline';

const TAGS: Tag[] = [
  [22.3, 23.3, 3, 'DON’T OPEN YOUR DOOR'],
  [24.7, 25.8, 1, 'COPY ME'],
  [miss + 0.06, crack, 2, 'DON’T BE LATE'],
  [run + 0.9, fling + 0.32, 3, 'DON’T OPEN YOUR DOOR'],
];

/** Somebody circles it with a red marker. */
const Ring: React.FC<{t: number; t0: number; t1: number; style: React.CSSProperties}> = ({t, t0, t1, style}) =>
  t > t0 && t < t1 ? (
    <svg width={440} height={230} style={{position: 'absolute', opacity: 1 - ss(t1 - 0.3, t1, t), ...style}}>
      <path d="M 96 40 C 210 -4 418 12 424 112 C 430 214 250 226 150 214 C 40 200 -6 140 24 84 C 44 46 130 20 250 26" fill="none" stroke={RED} strokeWidth={11} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - eout(t0, t0 + 0.13, t, 2)} />
    </svg>
  ) : null;

/**
 * It is 02:51, but you read 12:50: the clock on your screen is a mirror image, like everything else on your side.
 * It turns round when you find out, and back again when the film starts over.
 */
const Clock: React.FC<{t: number}> = ({t}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const colon = Math.floor(t * 2) % 2 === 0;
  useLayoutEffect(() => drawClock(ref.current!.getContext('2d')!, 640, 280, '02:51', colon), [colon]);
  const turned = t > END - 0.46 ? -1 : -Math.cos(Math.PI * ss(hud, hud + 0.2, t));
  const jolt = hit(hud, t, 0.2);
  return (
    <div style={{position: 'absolute', top: 122, left: 0, right: 0, height: 118, transform: `translateX(${n1(t * 40, 5) * 16 * jolt}px) scale(${1 + 0.42 * jolt})`}}>
      <canvas ref={ref} width={640} height={280} style={{position: 'absolute', left: 405, width: 270, height: 118, borderRadius: 18, boxShadow: '0 0 34px rgba(255,42,28,.28), 0 6px 20px rgba(0,0,0,.6)', transform: `scaleX(${turned})`}} />
      <Ring t={t} t0={flips[2]} t1={hud + 1.25} style={{left: 320, top: -56}} />
    </div>
  );
};

/** The stopwatch: how late the mirror is, then how late you are. */
const late = (t: number): [who: string, seconds: number, word: string, hot: boolean] | null => {
  if (t > stop && t < 2.62) return ['REFLECTION', clamp(t - stop), 'LATE', false];
  if (t > wave && t < 6.5) return ['REFLECTION', clamp(t - wave), 'LATE', false];
  if (t > again && t < slam) return ['REFLECTION', t - again, 'LATE', t > again + 1.05];
  if (t > moves[0] && t < crack + 0.5) {
    const i = moves.filter((m) => t >= m).length - 1;
    return t < miss ? ['YOU', Math.min(t - moves[i], lag[i]), 'LATE', false] : ['YOU', Math.min(t, crack) - miss, 'LATE', true];
  }
  return null;
};
const Delay: React.FC<{t: number}> = ({t}) => {
  const d = late(t);
  if (!d) return null;
  const [who, s, word, hot] = d;
  const grow = hot ? 1 + 0.07 * Math.min(s, 4) + 0.05 * hit(Math.floor(t * 2) / 2, t, 0.1) : 1;
  const c = hot ? '#ff5a4c' : YELLOW;
  return (
    <div style={row(266, {transform: `translateX(${hot ? n1(t * 30, 9) * 5 : 0}px) scale(${grow})`, transformOrigin: '50% 0'})}>
      <span style={{...heavy(44, 88), fontWeight: 700, color: '#fff', padding: '10px 22px 9px', borderRadius: 14, backgroundColor: 'rgba(6,7,10,.72)', display: 'inline-block', letterSpacing: '0.02em'}}>
        {who} <span style={{color: c, fontWeight: 900, fontVariantNumeric: 'tabular-nums'}}>{s.toFixed(1)} s</span> {word}
      </span>
    </div>
  );
};

/** Who is calling through the door: with the sound off nobody could tell. Only her lines are in quotes. */
const Caller: React.FC<{t: number}> = ({t}) =>
  captions.some((c) => t >= c.t0 && t < c.t1 && /[“”]/.test(c.text)) ? (
    <div style={row(1160)}>
      <span style={{...heavy(46, 88), color: BLUE, padding: '8px 20px 6px', borderRadius: 14, backgroundColor: 'rgba(6,7,10,.72)', display: 'inline-block', letterSpacing: '0.04em'}}>COWORKER{t > off ? '?' : ''}</span>
    </div>
  ) : null;

/** The question viewers answer in the comments. Nothing right of x = 940: TikTok's buttons sit there. */
const EndCard: React.FC<{t: number}> = ({t}) => {
  if (t < at('so') || t > at('there')) return null;
  const pop = (t0: number): React.CSSProperties => ({display: 'inline-block', opacity: clamp(eout(t0, t0 + 0.1, t) * 3), transform: `scale(${1.4 - 0.4 * eout(t0, t0 + 0.12, t)})`});
  const key = (w: string) => <span style={{color: YELLOW}}>{w}</span>;
  const said: [number, number, React.ReactNode][] = [
    [at('so'), 120, 'SO...'],
    [at('break'), 100, <>DO YOU {key('BREAK')}<br />THE GLASS?</>],
    [at('copying'), 100, <>OR KEEP<br />{key('COPYING...')}</>],
    [at('me'), 150, key('ME?')],
  ];
  const [t0, size, text] = said.filter(([x]) => t >= x).pop()!;
  const c = until('me') + 0.05;
  const k = eout(c, c + 0.16, t);
  const beat = t > c + 0.6 ? 0.045 * hit(c + 0.6 + Math.floor((t - c - 0.6) / 0.75) * 0.75, t, 0.14) : 0;
  return (
    <AbsoluteFill style={{opacity: 1 - ss(at('there') - 0.15, at('there'), t)}}>
      <div style={row(0, {top: undefined, bottom: 846})}>
        <span style={{...heavy(size, 76), color: '#fff', ...outline(18), ...pop(t0)}}>{text}</span>
      </div>
      <Pick t={t} t0={at('break') + 0.62} word="BREAK" sub="get out, or vanish" small={42} color={YELLOW} style={{top: 1130, left: 30, width: 420, textAlign: 'center'}} />
      <div style={{position: 'absolute', top: 1168, left: 450, width: 110, textAlign: 'center'}}>
        <span style={{...heavy(60, 82), color: '#fff', ...outline(14), ...pop(at('copying'))}}>OR</span>
      </div>
      <Pick t={t} t0={at('copying') + 0.7} word="COPY" sub="stay alive, stay his" small={42} color={BLUE} style={{top: 1130, left: 560, width: 420, textAlign: 'center'}} />
      {t > c ? (
        <div style={row(1400, {transform: `scale(${(0.8 + 0.2 * k) * (1 + beat)})`, opacity: clamp(k * 2)})}>
          <span style={{...heavy(112, 80), color: '#fff', ...outline(20)}}>COMMENT {key('ONE')}</span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/** Thumbnail. Everything stays inside the middle 3:4 that profile grids show. */
export const CoverText: React.FC = () => (
  <AbsoluteFill>
    <div style={row(1290)}>
      <div style={{...heavy(118, 74), color: '#fff', ...outline(24)}}>YOUR REFLECTION</div>
      <div style={{...heavy(210, 74), color: YELLOW, marginTop: 6, ...outline(28)}}>IS LATE</div>
    </div>
  </AbsoluteFill>
);

export const Overlay: React.FC = () => {
  const t = useCurrentFrame() / FPS + START;
  return (
    <AbsoluteFill>
      <RuleTag t={t} tags={TAGS} top={360} />
      <Captions t={t} list={captions} />
      <Caller t={t} />
      <Delay t={t} />
      <Clock t={t} />
      <EndCard t={t} />
    </AbsoluteFill>
  );
};
