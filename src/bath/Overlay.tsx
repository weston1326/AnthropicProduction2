import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {clamp, eout, hit, n1} from '../three/util';
import {FPS} from '../timeline';
import {BLUE, Captions, ClockBar, heavy, outline, RED, row, YELLOW} from '../ui/Overlay';
import {ask, at, captions, CLOSE, countdown, home, LOOP, sent, slap, storyClock} from './timeline';

/** While the lock screen fills the picture, its own clock is the clock. */
const LOCKED = [22.2, 23.2];
/** The first line has its own, bigger letters. "It's Mom" goes with the lock screen, or it would lie on the first text. */
const LINES = captions.slice(1).map((c) => (c.t0 < LOCKED[1] ? {...c, t1: Math.min(c.t1, LOCKED[1])} : c));

/** On screen from the very first picture. */
const First: React.FC<{t: number}> = ({t}) => {
  if (t >= at('wake') && t < LOOP) return null;
  const s = t >= LOOP ? t - LOOP : t;
  return (
    <div style={row(1150)}>
      <div style={{...heavy(92, 76), color: '#fff', ...outline(18)}}>AT</div>
      <div style={{...heavy(196, 72), color: YELLOW, ...outline(26), transform: `scale(${1 + 0.1 * hit(at('three') + 0.35, s, 0.14)})`}}>3:12 AM</div>
    </div>
  );
};

/** Her name, and what it means. */
const Title: React.FC<{t: number}> = ({t}) => {
  const [a, b, c] = [at('llorona') + 0.03, at('weeping') + 0.02, at('weeping') + 0.62];
  if (t < a || t > at('drowned') - 0.1) return null;
  const t0 = t < b ? a : b;
  const k = eout(t0, t0 + 0.14, t, 2);
  const j = hit(t0 + 0.1, t, 0.12);
  const s = eout(c, c + 0.12, t, 2);
  return (
    <>
      <div style={row(1186, {transform: `translate(${n1(t * 40, 1) * 14 * j}px, ${n1(t * 40, 2) * 14 * j}px) scale(${1.7 - 0.7 * k})`, opacity: clamp(k * 3)})}>
        <span style={{...heavy(t < b ? 190 : 99, t < b ? 70 : 74), color: t < b ? '#fff' : YELLOW, ...outline(26)}}>{t < b ? 'LA LLORONA' : 'THE WEEPING WOMAN'}</span>
      </div>
      {t > c ? (
        <div style={row(1334, {transform: `scale(${1.7 - 0.7 * s}) rotate(-2deg)`, opacity: clamp(s * 3)})}>
          <span style={{...heavy(58, 82), color: '#111', backgroundColor: YELLOW, padding: '14px 26px 12px', borderRadius: 12, display: 'inline-block', boxShadow: '0 12px 40px rgba(0,0,0,.6)'}}>A REAL LEGEND</span>
        </div>
      ) : null}
    </>
  );
};

/** How long until your real mother is home. It runs to the end. */
const Home: React.FC<{t: number}> = ({t}) => {
  const left = home(t);
  if (!left) return null;
  const k = eout(countdown, countdown + 0.25, t);
  return (
    <div style={row(266, {transform: `translateY(${(1 - k) * -40}px) scale(${1 + 0.5 * hit(countdown, t, 0.16)})`, opacity: clamp(k * 2)})}>
      <span style={{...heavy(44, 82), fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: '#fff', padding: '10px 22px 8px', borderRadius: 16, backgroundColor: 'rgba(6,7,10,.8)', display: 'inline-block'}}>
        MOM HOME IN <span style={{color: RED}}>{left}</span>
      </span>
    </div>
  );
};

const CHOICES = [
  ['A', 'CALL MOM', YELLOW],
  ['B', 'RUN', BLUE],
] as const;
const Choice: React.FC<{t: number; t0: number; which: 0 | 1; top: number}> = ({t, t0, which, top}) => {
  if (t < t0) return null;
  const [letter, word, color] = CHOICES[which];
  const k = eout(t0, t0 + 0.14, t, 2);
  return (
    <div style={row(top, {transform: `scale(${1.45 - 0.45 * k})`, opacity: clamp(k * 3)})}>
      <div style={{display: 'inline-flex', alignItems: 'center', gap: 28, padding: '14px 40px 14px 16px', borderRadius: 28, backgroundColor: 'rgba(6,7,10,.86)', border: `5px solid ${color}`, boxShadow: '0 12px 40px rgba(0,0,0,.6)'}}>
        <span style={{...heavy(100, 84), color: '#0a0b0e', backgroundColor: color, borderRadius: 18, padding: '12px 26px 6px'}}>{letter}</span>
        <span style={{...heavy(96, 78), color: '#fff', paddingTop: 6}}>{word}</span>
      </div>
    </div>
  );
};

/** The question viewers answer in the comments. Nothing right of x = 940 low on the frame: TikTok's buttons sit there. */
const EndCard: React.FC<{t: number}> = ({t}) => {
  if (t < ask || t >= LOOP) return null;
  const a = at('run') + 0.62;
  const k = eout(a, a + 0.16, t);
  const p = eout(a + 0.3, a + 0.45, t);
  const beat = t > a + 0.7 ? 0.045 * hit(a + 0.7 + Math.floor((t - a - 0.7) / 0.62) * 0.62, t, 0.14) : 0;
  return (
    <AbsoluteFill>
      <Choice t={t} t0={at('callmom') + 0.02} which={0} top={372} />
      <Choice t={t} t0={at('run') + 0.16} which={1} top={552} />
      {t > a ? (
        <div style={row(1170, {transform: `scale(${(0.8 + 0.2 * k) * (1 + beat)})`, opacity: clamp(k * 2)})}>
          <div style={{...heavy(118, 80), color: '#fff', ...outline(20)}}>COMMENT</div>
          <div style={{...heavy(176, 76), color: '#fff', marginTop: 4, ...outline(24)}}>
            <span style={{color: YELLOW}}>A</span> OR <span style={{color: BLUE}}>B</span>
          </div>
        </div>
      ) : null}
      <div style={row(1478, {transform: `translateY(${18 * (1 - p)}px)`, opacity: p})}>
        <span style={{...heavy(54, 86), fontWeight: 800, color: '#fff', ...outline(12)}}>THE WINNER IS PART 2</span>
      </div>
    </AbsoluteFill>
  );
};

/** Thumbnail. Everything stays inside the middle 3:4 that profile grids show. */
export const CoverText: React.FC = () => (
  <AbsoluteFill>
    <div style={row(1080)}>
      <div style={{...heavy(168, 72), color: '#fff', ...outline(30)}}>YOUR BATH</div>
      <div style={{...heavy(168, 72), color: YELLOW, marginTop: 4, ...outline(30)}}>IS READY</div>
    </div>
  </AbsoluteFill>
);

export const Overlay: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const jump = Math.max(hit(slap, t, 0.16), ...sent.map((x) => 0.3 * hit(x, t, 0.12)));
  return (
    <AbsoluteFill>
      <First t={t} />
      {t < at('wake') || t > ask ? null : <Captions t={t} list={LINES} />}
      <Title t={t} />
      <EndCard t={t} />
      {/* a solid plate, or the words behind the clock would shine through it */}
      {CLOSE.some(([a, b]) => t >= a && t < b) ? (
        <div style={row(140)}>
          <span style={{display: 'inline-block', width: 372, height: 98, borderRadius: 22, backgroundColor: '#080a0e'}} />
        </div>
      ) : null}
      {t >= LOCKED[0] && t < LOCKED[1] ? null : <ClockBar c={storyClock(t)} scale={1 + 0.3 * jump} />}
      <Home t={t} />
    </AbsoluteFill>
  );
};
