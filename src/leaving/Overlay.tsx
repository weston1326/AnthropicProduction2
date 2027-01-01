import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {RuleTag, type Tag} from '../night2/Overlay';
import {clamp, eout, hit, n1, ss} from '../three/util';
import {FPS} from '../timeline';
import {BLUE, Captions, ClockBar, heavy, outline, row, YELLOW} from '../ui/Overlay';
import {ask, at, breath, captions, film, flip, LOOP, off, sent, story, storyClock, whistles} from './timeline';

/** On screen from the very first picture. It lands when the clock does. */
const First: React.FC<{t: number}> = ({t}) =>
  t < at('wake') ? (
    <div style={row(1040)}>
      <div style={{...heavy(96, 76), color: '#fff', ...outline(18)}}>AT</div>
      <div style={{...heavy(196, 72), color: YELLOW, ...outline(26), transform: `scale(${1 + 0.13 * hit(flip, t, 0.12)})`}}>3:14 AM</div>
    </div>
  ) : null;

/** The whistle as a line, for people who watch without sound: tall while he is far away, nearly flat when he is in your hall. `x` is film time. */
const Wave: React.FC<{x: number}> = ({x}) => {
  const now = whistles.find(([t]) => x >= film(t) && x < film(t) + breath);
  if (!now?.[1]) return null;
  const u = x - film(now[0]);
  const k = eout(0, 0.1, u) * (1 - ss(breath - 0.15, breath, u));
  const N = 46;
  return (
    <svg width={1080} height={200} style={{position: 'absolute', top: 1372, opacity: k, filter: 'drop-shadow(0 0 12px rgba(110,175,255,.95)) drop-shadow(0 2px 6px #000)'}}>
      {Array.from({length: N}, (_, i) => {
        const e = Math.sin(((i + 0.5) / N) * Math.PI);
        const h = 3 + 92 * now[1] * k * e * Math.abs(n1(x * 9 + i * 0.5, 3) * 0.7 + n1(x * 19 + i * 1.6, 5) * 0.55);
        return <rect key={i} x={172 + i * 16.1} y={100 - h} width={8} height={h * 2} rx={4} fill={BLUE} />;
      })}
    </svg>
  );
};

const TAGS: Tag[] = [
  [at('g-loud') + 0.05, 46.28, 1, 'LOUD = FAR AWAY'],
  [at('g-quiet') + 0.05, 48.7, 2, 'QUIET = NEXT TO YOU'],
  [at('g-awake'), 58.18, 3, 'DON’T LET HIM KNOW'],
];

/** His name, and what it means. */
const Title: React.FC<{t: number}> = ({t}) => {
  const [a, b, c] = [at('g-silbon') + 0.05, at('g-whistler'), at('g-whistler') + 0.5];
  if (t < a || t > 43.4) return null;
  const t0 = t < b ? a : b;
  const k = eout(t0, t0 + 0.12, t, 2);
  const j = hit(t0 + 0.1, t, 0.12);
  const s = eout(c, c + 0.12, t, 2);
  return (
    <>
      <div style={row(1176, {transform: `translate(${n1(t * 40, 1) * 16 * j}px, ${n1(t * 40, 2) * 16 * j}px) scale(${1.9 - 0.9 * k})`, opacity: clamp(k * 3)})}>
        <span style={{...heavy(t < b ? 214 : 156, 72), color: t < b ? '#fff' : YELLOW, ...outline(26)}}>{t < b ? 'EL SILBÓN' : 'THE WHISTLER'}</span>
      </div>
      {t > c ? (
        <div style={row(1374, {transform: `scale(${1.9 - 0.9 * s}) rotate(-2deg)`, opacity: clamp(s * 3)})}>
          <span style={{...heavy(58, 82), color: '#111', backgroundColor: YELLOW, padding: '14px 26px 12px', borderRadius: 12, display: 'inline-block', boxShadow: '0 12px 40px rgba(0,0,0,.6)'}}>A REAL LEGEND</span>
        </div>
      ) : null}
    </>
  );
};

const CHOICES = [
  ['A', 'PRETEND TO SLEEP', YELLOW],
  ['B', 'RUN', BLUE],
] as const;
const Choice: React.FC<{t: number; t0: number; which: 0 | 1; top: number}> = ({t, t0, which, top}) => {
  const [letter, word, color] = CHOICES[which];
  const k = eout(t0, t0 + 0.13, t, 2);
  return (
    <div style={row(top, {transform: `scale(${1.5 - 0.5 * k})`, opacity: clamp(k * 3)})}>
      <div style={{display: 'inline-flex', alignItems: 'center', gap: 26, padding: '14px 36px 14px 16px', borderRadius: 28, backgroundColor: 'rgba(6,7,10,.86)', border: `5px solid ${color}`, boxShadow: '0 12px 40px rgba(0,0,0,.6)'}}>
        <span style={{...heavy(92, 84), color: '#0a0b0e', backgroundColor: color, borderRadius: 18, padding: '12px 24px 6px'}}>{letter}</span>
        <span style={{...heavy(80, 78), color: '#fff', paddingTop: 6}}>{word}</span>
      </div>
    </div>
  );
};

/** The question viewers answer in the comments. Nothing right of x = 940 low on the frame: TikTok's buttons sit there. */
const EndCard: React.FC<{t: number}> = ({t}) => {
  if (t >= at('pretend') && t < 65.84) return <Choice t={t} t0={at('pretend')} which={0} top={884} />;
  if (t >= at('run') && t < ask - 0.06) return <Choice t={t} t0={at('run')} which={1} top={884} />;
  if (t < ask - 0.06 || t >= LOOP) return null;
  const k = eout(ask + 0.15, ask + 0.31, t);
  const p = eout(ask + 0.45, ask + 0.6, t);
  const beat = t > ask + 0.8 ? 0.045 * hit(ask + 0.8 + Math.floor((t - ask - 0.8) / 0.62) * 0.62, t, 0.14) : 0;
  return (
    <AbsoluteFill>
      <Choice t={t} t0={ask - 0.06} which={0} top={300} />
      <Choice t={t} t0={ask + 0.04} which={1} top={474} />
      <div style={row(1176, {transform: `scale(${(0.8 + 0.2 * k) * (1 + beat)})`, opacity: clamp(k * 2)})}>
        <div style={{...heavy(118, 80), color: '#fff', ...outline(20)}}>COMMENT</div>
        <div style={{...heavy(176, 76), color: '#fff', marginTop: 4, ...outline(24)}}>
          <span style={{color: YELLOW}}>A</span> OR <span style={{color: BLUE}}>B</span>
        </div>
      </div>
      <div style={row(1482, {transform: `translateY(${18 * (1 - p)}px)`, opacity: p})}>
        <span style={{...heavy(54, 86), fontWeight: 800, color: '#fff', ...outline(12)}}>THE WINNER IS PART 2</span>
      </div>
    </AbsoluteFill>
  );
};

/** Thumbnail. Everything stays inside the middle 3:4 that profile grids show. */
export const CoverText: React.FC = () => (
  <AbsoluteFill>
    <div style={row(262)}>
      <div style={{...heavy(150, 72), color: '#fff', ...outline(28)}}>HE THINKS</div>
      <div style={{...heavy(150, 72), color: YELLOW, marginTop: 4, ...outline(28)}}>YOU’RE ASLEEP</div>
    </div>
  </AbsoluteFill>
);

export const Overlay: React.FC = () => {
  const x = useCurrentFrame() / FPS;
  const t = story(x);
  const jump = Math.max(hit(flip, t, 0.14), hit(off, t, 0.18), ...sent.map((x) => 0.3 * hit(x, t, 0.12)));
  return (
    <AbsoluteFill>
      <First t={t} />
      <Wave x={x} />
      {t < at('wake') || t > ask - 0.06 ? null : <Captions t={t} list={captions} />}
      <RuleTag t={t} tags={TAGS} top={1392} />
      <Title t={t} />
      <EndCard t={t} />
      <ClockBar c={storyClock(t)} scale={1 + 0.3 * jump} />
    </AbsoluteFill>
  );
};
