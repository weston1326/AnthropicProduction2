import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {at, black, captions, FPS, night, storyClock, type Cap, type Clock} from '../timeline';
import {clamp, eout, hit, n1, ss} from '../three/util';

export const YELLOW = '#ffb21e';
export const RED = '#ff3b2f';
export const BLUE = '#8fc0ff';

export const heavy = (size: number, stretch = 82): React.CSSProperties => ({
  fontFamily: 'Archivo',
  fontWeight: 900,
  fontStretch: `${stretch}%`,
  fontSize: size,
  lineHeight: 0.96,
  letterSpacing: '-0.005em',
  wordSpacing: '0.14em',
  whiteSpace: 'pre',
});
/** White letters that stay readable on anything. */
export const outline = (w: number): React.CSSProperties => ({
  WebkitTextStroke: `${w}px #000`,
  paintOrder: 'stroke fill',
  filter: 'drop-shadow(0 6px 14px rgba(0,0,0,.65))',
});
export const row = (top: number, extra: React.CSSProperties = {}): React.CSSProperties => ({position: 'absolute', top, left: 0, right: 0, textAlign: 'center', ...extra});

/** Splits "I've *never* heard" into plain and key words. */
const parts = (s: string) => s.split('*').map((text, i) => ({text, key: i % 2 === 1}));

export const Captions: React.FC<{t: number; list: Cap[]}> = ({t, list}) => {
  const c = list.find((x) => t >= x.t0 && t < x.t1);
  if (!c) return null;
  const k = eout(c.t0, c.t0 + 0.12, t);
  const long = c.text.length > 17;
  return (
    <div style={row(1232, {transform: `translateY(${(1 - k) * 26}px) scale(${0.84 + 0.16 * k})`, opacity: clamp(k * 3)})}>
      <span style={{...heavy(long ? 88 : 106), color: '#fff', ...outline(18)}}>
        {parts(c.text).map((p, i) => (
          <span key={i} style={{color: p.key ? YELLOW : '#fff', display: 'inline-block', whiteSpace: 'pre', transform: p.key ? `scale(${1 + Math.min(0.13, 0.8 / p.text.length) * hit(c.t0, t, 0.09)})` : undefined}}>
            {p.text}
          </span>
        ))}
      </span>
    </div>
  );
};

/** The clock that never leaves the screen. */
export const ClockBar: React.FC<{c: Clock; scale: number}> = ({c, scale}) => (
  <div style={row(140, {transform: `scale(${scale})`})}>
    <span style={{...heavy(76, 78), fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: c.red ? RED : '#fff', letterSpacing: '0.02em', wordSpacing: 0, padding: '14px 26px 12px', borderRadius: 22, backgroundColor: 'rgba(6,7,10,.62)', display: 'inline-block', textShadow: c.red ? '0 0 26px rgba(255,59,47,.75)' : undefined}}>
      {c.hh}:{c.mm}:{c.ss} <span style={{fontSize: 46}}>{c.ap}</span>
    </span>
  </div>
);
const Hud: React.FC<{t: number}> = ({t}) => {
  const c = storyClock(t);
  const jump = Math.max(hit(10.2, t, 0.12), hit(16.86, t, 0.16));
  if ((t > 16.72 && t < 16.86) || (t > black && t < 63.1)) return null;
  const hurry = c.red ? 0.03 * hit(Math.floor(t * 1.2) / 1.2, t, 0.12) * ss(36, 50, t) : 0;
  return <ClockBar c={c} scale={1 + 0.4 * jump + hurry} />;
};

const Hook: React.FC<{t: number}> = ({t}) => {
  if (t > 3.05) return null;
  const out = ss(2.8, 3.05, t);
  const b = eout(0.9, 1.05, t);
  return (
    <div style={row(300, {transform: `translateY(${-60 * out}px)`, opacity: 1 - out})}>
      <div style={{...heavy(89, 74), color: '#fff', ...outline(16)}}>MY PHONE HEARD</div>
      <div style={{...heavy(89, 74), color: YELLOW, marginTop: 10, transform: `scale(${1 + 0.08 * hit(0.96, t, 0.12) * b})`, ...outline(16)}}>SOMETHING I COULDN’T</div>
    </div>
  );
};

/** One loud second of sound, then a flat line: what the world is like for him. */
const Deaf: React.FC<{t: number}> = ({t}) => {
  if (t > 1.75) return null;
  const loud = 1 - ss(0.82, 1.0, t);
  const N = 72;
  return (
    <svg width={1080} height={240} style={{position: 'absolute', top: 1392, opacity: 1 - ss(1.5, 1.75, t), filter: 'drop-shadow(0 0 14px rgba(110,175,255,.9))'}}>
      {Array.from({length: N}, (_, i) => {
        const e = Math.sin(((i + 0.5) / N) * Math.PI);
        const h = 5 + 92 * loud * e * Math.abs(n1(t * 11 + i * 0.6, 3) * 0.75 + n1(t * 23 + i * 1.7, 5) * 0.5);
        return <rect key={i} x={46 + i * 13.9} y={120 - h} width={7.5} height={h * 2} rx={3.7} fill={BLUE} />;
      })}
    </svg>
  );
};

const NightLabel: React.FC<{t: number}> = ({t}) => {
  if (t < 17.0 || t > 18.85) return null;
  const on = t > 17.16 || Math.floor((t - 17.0) * 30) % 3 === 0;
  return on ? (
    <div style={row(520)}>
      <span style={{...heavy(190, 66), color: '#fff', letterSpacing: '0.02em', textShadow: '0 0 40px rgba(255,59,47,.55), 0 10px 30px #000'}}>NIGHT 1</span>
    </div>
  ) : null;
};

/** The one word that fills the frame. */
const Slam: React.FC<{t: number}> = ({t}) => {
  const t0 = at('hide') + 0.04;
  if (t < t0 || t > 58.88) return null;
  const k = eout(t0, t0 + 0.1, t, 2);
  const j = hit(t0 + 0.08, t, 0.14);
  return (
    <AbsoluteFill style={{backgroundColor: `rgba(120,0,0,${0.35 * j})`}}>
      <div style={row(1130, {transform: `translate(${n1(t * 40, 1) * 26 * j}px, ${n1(t * 40, 2) * 26 * j}px) scale(${2.6 - 1.6 * k}) rotate(-4deg)`})}>
        <span style={{...heavy(340, 78), color: RED, ...outline(26)}}>HIDE</span>
      </div>
    </AbsoluteFill>
  );
};

const Choice: React.FC<{t: number; t0: number; left: number; word: string; sub: string; color: string}> = ({t, t0, left, word, sub, color}) => {
  if (t < t0) return null;
  const k = eout(t0, t0 + 0.13, t);
  const s = eout(t0 + 0.3, t0 + 0.5, t);
  return (
    <div style={{position: 'absolute', top: 392, left, width: 460, textAlign: 'center', transform: `scale(${1.7 - 0.7 * k})`, opacity: clamp(k * 2)}}>
      <div style={{...heavy(206, 74), color, textShadow: `0 0 46px ${color}88, 0 8px 24px #000`}}>{word}</div>
      <div style={{...heavy(50, 88), fontWeight: 700, color: '#fff', marginTop: 14, opacity: s, transform: `translateY(${(1 - s) * 16}px)`, textShadow: '0 3px 12px #000'}}>{sub}</div>
    </div>
  );
};

/** The question viewers answer in the comments. */
const EndCard: React.FC<{t: number}> = ({t}) => {
  if (t < 63.1) return null;
  const h = at('qhide') + 0.42;
  const r = at('qrun') + 0.5;
  const c = 65.75;
  const k = eout(c, c + 0.16, t);
  const or = eout(at('qrun'), at('qrun') + 0.12, t);
  const beat = 0.045 * hit(c + 0.6 + Math.floor((t - c - 0.6) / 0.75) * 0.75, t, 0.14) * (t > c + 0.6 ? 1 : 0);
  return (
    <AbsoluteFill>
      <div style={row(286, {opacity: eout(at('qhide'), at('qhide') + 0.12, t)})}>
        <span style={{...heavy(84, 82), color: '#fff', ...outline(14)}}>DO I...</span>
      </div>
      <Choice t={t} t0={h} left={36} word="HIDE" sub="trust the light" color={YELLOW} />
      <div style={{position: 'absolute', top: 470, left: 0, right: 0, textAlign: 'center', opacity: or}}>
        <span style={{...heavy(60, 90), color: '#fff', textShadow: '0 3px 14px #000'}}>or</span>
      </div>
      <Choice t={t} t0={r} left={584} word="RUN" sub="trust the phone" color={BLUE} />
      {t > c ? (
        <div style={row(1340, {transform: `scale(${(0.8 + 0.2 * k) * (1 + beat)})`, opacity: clamp(k * 2)})}>
          <span style={{...heavy(112, 80), color: '#fff', ...outline(20)}}>
            COMMENT <span style={{color: YELLOW}}>ONE</span>
          </span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/** White pops on the two harsh cuts, and a dip when the bedroom light dies. */
const Flash: React.FC<{t: number}> = ({t}) => {
  const a = 0.16 * hit(night[2][0], t, 0.05) + 0.1 * hit(night[0][0], t, 0.04);
  return a > 0.01 ? <AbsoluteFill style={{backgroundColor: `rgba(255,236,205,${a})`}} /> : null;
};

/** Words on the cover picture. They stay inside the middle 3:4, which is what profile grids show. */
export const CoverText: React.FC = () => (
  <AbsoluteFill>
    <div style={row(300)}>
      <div style={{...heavy(150, 72), color: '#fff', ...outline(24)}}>WHO IS DAD</div>
      <div style={{...heavy(150, 72), color: YELLOW, marginTop: 14, ...outline(24)}}>TALKING TO?</div>
    </div>
    <div style={{position: 'absolute', left: 110, right: 110, top: 1290, padding: '34px 48px 44px', borderRadius: 54, backgroundColor: 'rgba(20,28,39,.94)', border: '4px solid rgba(74,163,255,.5)', boxShadow: '0 20px 80px rgba(0,0,0,.8)', fontFamily: 'Inter', color: '#fff'}}>
      <div style={{fontSize: 46, fontWeight: 700, color: '#4aa3ff'}}>
        DAD <span style={{color: '#93a6bf', fontWeight: 500}}>31 ft away</span>
      </div>
      <div style={{fontSize: 128, fontWeight: 700, lineHeight: 1.12, letterSpacing: '-0.02em'}}>He’s asleep.</div>
    </div>
  </AbsoluteFill>
);

export const Overlay: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill>
      <Flash t={t} />
      <Deaf t={t} />
      <NightLabel t={t} />
      <Hook t={t} />
      <Slam t={t} />
      {t > at('hide') && t < at('only') - 0.05 ? null : <Captions t={t} list={captions} />}
      <Hud t={t} />
      <EndCard t={t} />
    </AbsoluteFill>
  );
};
