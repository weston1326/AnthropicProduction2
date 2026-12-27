import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {FPS} from '../timeline';
import {clamp, eout, hit, lerp, n1, ss} from '../three/util';
import {BLUE, Captions, ClockBar, heavy, outline, row, YELLOW} from '../ui/Overlay';
import {at, captions, GASP, HOLD, storyClock} from './timeline';

/** Word, when it lands, and whether it is the key word. */
export type Word = [string, number, boolean?];
const WORDS: Word[][] = [
  [['YOUR', 0], ['DAD', 0]],
  [['CAME', 0.62], ['HOME', 0.86]],
  [['TWICE', 1.18, true]],
];
/** The hook, one word at a time. `big` is the size of the line with the key word. */
export const Hook: React.FC<{t: number; lines: Word[][]; end: number; top: number; size: number; big: number}> = ({t, lines, end, top, size, big}) => {
  if (t > end) return null;
  return (
    <div style={row(top)}>
      {lines.map((line, i) => (
        <div key={i} style={{...heavy(line[0][2] ? big : size, 74), ...outline(line[0][2] ? 24 : 18), marginTop: i ? 6 : 0}}>
          {line.map(([w, t0, key]) => {
            const k = t0 ? eout(t0, t0 + 0.1, t) : 1;
            return (
              <span key={w} style={{display: 'inline-block', margin: '0 14px', color: key ? YELLOW : '#fff', opacity: clamp(k * 3), transform: `scale(${1.5 - 0.5 * k + (key ? 0.1 * hit(t0 + 0.1, t, 0.12) : 0)})`}}>
                {w}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

const NightLabel: React.FC<{t: number}> = ({t}) => {
  if (t < 6.5 || t > 8.35) return null;
  const on = t > 6.66 || Math.floor((t - 6.5) * 30) % 3 === 0;
  return on ? (
    <div style={row(330, {opacity: 1 - ss(8.1, 8.35, t)})}>
      <span style={{...heavy(150, 66), color: '#fff', letterSpacing: '0.02em', textShadow: '0 0 40px rgba(255,59,47,.55), 0 10px 30px #000'}}>NIGHT 2</span>
    </div>
  ) : null;
};

/** A rule comes back the moment it is under pressure. */
export type Tag = [number, number, number, string];
const TAGS: Tag[] = [
  [19.55, 22.0, 3, 'TRUST THE PHONE'],
  [22.35, 24.1, 2, 'NO GLASSES? NOT DAD'],
  [26.75, 28.2, 1, 'DON’T MAKE A SOUND'],
];
export const RuleTag: React.FC<{t: number; tags: Tag[]; top?: number}> = ({t, tags, top = 300}) => {
  const r = tags.find(([a, b]) => t >= a && t < b);
  if (!r) return null;
  const k = eout(r[0], r[0] + 0.12, t, 2);
  return (
    <div style={row(top, {transform: `scale(${1.9 - 0.9 * k}) rotate(-2deg)`, opacity: clamp(k * 3)})}>
      <span style={{...heavy(62, 82), color: '#fff', backgroundColor: '#c8201b', padding: '16px 28px 14px', borderRadius: 12, display: 'inline-block', boxShadow: '0 12px 40px rgba(0,0,0,.6)'}}>
        RULE {r[2]} <span style={{fontWeight: 700, fontSize: 48}}>{r[3]}</span>
      </span>
    </div>
  );
};

/** How much air you have left. */
const Air: React.FC<{t: number}> = ({t}) => {
  if (t < HOLD || t > GASP + 0.55) return null;
  const inn = eout(HOLD, HOLD + 0.2, t);
  const left = 1 - Math.pow(clamp((t - HOLD) / (GASP - HOLD)), 0.8);
  const out = eout(GASP, GASP + 0.5, t);
  const low = ss(0.4, 0.12, left);
  const beat = 0.035 * hit(Math.floor(t * 1.35) / 1.35, t, 0.13) * low;
  const c = `rgb(${Math.round(lerp(143, 255, low))},${Math.round(lerp(192, 59, low))},${Math.round(lerp(255, 47, low))})`;
  return (
    <div style={{position: 'absolute', top: 268, left: 160, right: 160, transform: `translateX(${n1(t * 38, 3) * 7 * low}px) scale(${(0.8 + 0.2 * inn) * (1 + beat) + 0.35 * out})`, opacity: clamp(inn * 2) * (1 - out)}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 24}}>
        <span style={{...heavy(66, 80), color: c, textShadow: '0 3px 14px #000'}}>AIR</span>
        <div style={{flex: 1, height: 46, borderRadius: 23, backgroundColor: 'rgba(6,7,10,.7)', border: '4px solid rgba(255,255,255,.85)', padding: 5, boxSizing: 'border-box'}}>
          <div style={{width: `${Math.max(3, left * 100)}%`, height: '100%', borderRadius: 16, backgroundColor: c, boxShadow: `0 0 24px ${c}`}} />
        </div>
      </div>
    </div>
  );
};

export const Pick: React.FC<{t: number; t0: number; word: string; sub: string; small?: number; color: string; style: React.CSSProperties}> = ({t, t0, word, sub, small = 46, color, style}) => {
  if (t < t0) return null;
  const k = eout(t0, t0 + 0.13, t);
  const s = eout(t0 + 0.25, t0 + 0.45, t);
  return (
    <div style={{position: 'absolute', transform: `scale(${1.6 - 0.6 * k})`, opacity: clamp(k * 2), ...style}}>
      <div style={{...heavy(128, 74), color, ...outline(18)}}>{word}</div>
      <div style={{...heavy(small, 88), fontWeight: 700, color: '#fff', marginTop: 8, opacity: s, textShadow: '0 3px 12px #000'}}>{sub}</div>
    </div>
  );
};

/** The question viewers answer in the comments. */
const EndCard: React.FC<{t: number}> = ({t}) => {
  if (t < 61.4) return null;
  const c = 62.95;
  const k = eout(c, c + 0.16, t);
  const beat = t > c + 0.6 ? 0.045 * hit(c + 0.6 + Math.floor((t - c - 0.6) / 0.75) * 0.75, t, 0.14) : 0;
  const q = (t0: number): React.CSSProperties => ({display: 'inline-block', opacity: clamp(eout(t0, t0 + 0.1, t) * 3), transform: `scale(${1.4 - 0.4 * eout(t0, t0 + 0.12, t)})`});
  return (
    <AbsoluteFill>
      <Pick t={t} t0={c + 0.1} word="VOICE" sub="the phone says Dad" color={BLUE} style={{top: 440, left: 640}} />
      <Pick t={t} t0={c + 0.25} word="GLASSES" sub="the rules say Dad" color={YELLOW} style={{top: 1130, left: 60}} />
      {t < c ? (
        <div style={row(905)}>
          <div style={{...heavy(132, 74), color: '#fff', ...outline(20)}}>
            <span style={q(at('which'))}>WHICH ONE</span>
          </div>
          <div style={{...heavy(168, 74), color: '#fff', ...outline(22), marginTop: 10}}>
            <span style={q(at('which') + 0.42)}>
              IS <span style={{color: YELLOW}}>DAD?</span>
            </span>
          </div>
        </div>
      ) : (
        <div style={row(945, {transform: `scale(${(0.8 + 0.2 * k) * (1 + beat)})`, opacity: clamp(k * 2)})}>
          <span style={{...heavy(118, 80), color: '#fff', ...outline(20)}}>
            COMMENT <span style={{color: YELLOW}}>ONE</span>
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};

/** Words on the cover picture. They stay inside the middle 3:4, which is what profile grids show. */
export const CoverText: React.FC = () => (
  <AbsoluteFill>
    <div style={row(890)}>
      <div style={{...heavy(150, 72), color: '#fff', ...outline(24)}}>WHICH ONE</div>
      <div style={{...heavy(190, 72), color: YELLOW, marginTop: 6, ...outline(26)}}>IS DAD?</div>
    </div>
  </AbsoluteFill>
);

export const Overlay: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const c = storyClock(t);
  const jump = Math.max(...[2.1, 3.3, 6.4].map((x) => hit(x, t, 0.12)));
  return (
    <AbsoluteFill>
      <NightLabel t={t} />
      <Hook t={t} lines={WORDS} end={2.1} top={888} size={122} big={210} />
      <RuleTag t={t} tags={TAGS} />
      <Air t={t} />
      <Captions t={t} list={captions} />
      <ClockBar c={c} scale={1 + 0.4 * jump} />
      <EndCard t={t} />
    </AbsoluteFill>
  );
};
