import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Hook, RuleTag, type Tag, type Word} from '../night2/Overlay';
import {clamp, eout, hit, n1} from '../three/util';
import {FPS} from '../timeline';
import {BLUE, Captions, ClockBar, heavy, outline, RED, row, YELLOW} from '../ui/Overlay';
import {ask, at, barely, blast, captions, hush, legs, loud, louder, notes, red, shake, stopped, storyClock} from './timeline';

// two halves, one per picture
const FIRST: Word[][] = [
  [['IMAGINE', 0], ['A', 0.8]],
  [['WHISTLE', 1.06, true]],
  [['SO', 1.42], ['LOUD', 1.82]],
];
const SECOND: Word[][] = [
  [['IT', 3.1], ['SHAKES', 3.22]],
  [['YOUR', 3.5, true], ['WINDOW', 3.74, true]],
];

/** The rules come back the moment they are under pressure. Rule 2 comes back about somebody else. */
const TAGS: Tag[] = [
  [5.72, 7.5, 1, 'LOUD = FAR AWAY'],
  [10.16, 12.0, 2, 'QUIET = BEHIND YOU'],
  [22.2, 23.9, 3, 'NEVER WHISTLE BACK'],
  [41.3, 43.0, 1, 'LOUD = FAR AWAY'],
  [legs + 0.1, 47.1, 2, 'QUIET = BEHIND HIM'],
  [53.36, 54.28, 3, 'NEVER WHISTLE BACK'],
];

const box: React.CSSProperties = {fontWeight: 700, color: '#fff', padding: '10px 22px 9px', borderRadius: 14, backgroundColor: 'rgba(6,7,10,.88)', display: 'inline-block', letterSpacing: '0.02em'};

/** The whistle as a number, for people who watch without sound. Loud is good, quiet is bad. */
const Level: React.FC<{t: number; who: string; db: number; pop: number; top: number}> = ({t, who, db, pop, top}) => {
  const near = db < 40;
  const word = t > stopped ? (t < at('stays') ? '' : 'FAR') : near ? 'NEAR' : 'FAR'; // once it stops, nobody can tell
  return (
    <div style={row(top, {transform: `translateX(${near ? 0 : n1(t * 37, 3) * 9 * shake(t)}px) scale(${1 + 0.28 * pop})`})}>
      <span style={{...heavy(44, 88), ...box}}>
        {who} <span style={{color: near ? '#ff5a4c' : BLUE, fontWeight: 900, fontVariantNumeric: 'tabular-nums'}}>{Math.round(db)} dB {word}</span>
      </span>
    </div>
  );
};
const Whistle: React.FC<{t: number}> = ({t}) => {
  if (t > 12.05 && t < louder[0]) return null; // the old story has no window
  if ((t > 47.1 && t < 49.84) || (t > 53.3 && t < at('stays'))) return null; // the one word and the two choices stand alone
  const quiet = eout(hush, hush + 0.7, t);
  const gone = eout(stopped, stopped + 0.3, t);
  const you = t < louder[0] ? 101 + 11 * shake(t) - 101 * quiet + 9 * quiet : t < at('stays') ? (112 + 8 * shake(t)) * (1 - gone) : 101 + 11 * shake(t);
  const both = t >= at('from') && t < 53.3;
  const beat = (x: number[]) => Math.max(...x.map((b) => hit(b, t, 0.16)));
  return (
    <>
      <Level t={t} who={both ? 'YOU' : 'WHISTLE'} db={you} pop={beat([blast, hush, louder[1], at('foryou'), stopped])} top={266} />
      {both ? <Level t={t} who="NICO" db={9 * (1 - gone)} pop={beat([at('from'), at('quieter'), stopped])} top={352} /> : null}
    </>
  );
};

/** His name, and what it means. */
const Title: React.FC<{t: number}> = ({t}) => {
  const [a, b] = [14.5, at('whistler')];
  if (t < a || t > 16.72) return null;
  const first = t < b - 0.05;
  const t0 = first ? a : b - 0.05;
  const k = eout(t0, t0 + 0.12, t, 2);
  const j = hit(t0 + 0.1, t, 0.12);
  const s = eout(15.0, 15.12, t, 2);
  return (
    <>
      <div style={row(1180, {transform: `translate(${n1(t * 40, 1) * 18 * j}px, ${n1(t * 40, 2) * 18 * j}px) scale(${1.9 - 0.9 * k})`, opacity: clamp(k * 3)})}>
        <span style={{...heavy(first ? 214 : 156, 72), color: first ? '#fff' : YELLOW, ...outline(26)}}>{first ? 'EL SILBÓN' : 'THE WHISTLER'}</span>
      </div>
      {t > 15.0 ? (
        <div style={row(1414, {transform: `scale(${1.9 - 0.9 * s}) rotate(-2deg)`, opacity: clamp(s * 3)})}>
          <span style={{...heavy(58, 82), color: '#111', backgroundColor: YELLOW, padding: '14px 26px 12px', borderRadius: 12, display: 'inline-block', boxShadow: '0 12px 40px rgba(0,0,0,.6)'}}>A REAL LEGEND</span>
        </div>
      ) : null}
    </>
  );
};

const CHOICES = [
  ['A', 'WHISTLE BACK', 'he comes for you', YELLOW],
  ['B', 'STAY QUIET', 'he keeps Nico', BLUE],
] as const;
const Choice: React.FC<{t: number; t0: number; which: 0 | 1; top: number; sub?: boolean}> = ({t, t0, which, top, sub}) => {
  const [letter, word, cost, color] = CHOICES[which];
  const k = eout(t0, t0 + 0.13, t, 2);
  return (
    <div style={row(top, {transform: `scale(${1.5 - 0.5 * k})`, opacity: clamp(k * 3)})}>
      <div style={{display: 'inline-flex', alignItems: 'center', gap: 26, padding: '14px 34px 14px 16px', borderRadius: 28, backgroundColor: 'rgba(6,7,10,.86)', border: `5px solid ${color}`, boxShadow: '0 12px 40px rgba(0,0,0,.6)'}}>
        <span style={{...heavy(92, 84), color: '#0a0b0e', backgroundColor: color, borderRadius: 18, padding: '12px 24px 6px'}}>{letter}</span>
        <span style={{textAlign: 'left'}}>
          <div style={{...heavy(76, 78), color: '#fff'}}>{word}</div>
          {sub ? <div style={{...heavy(44, 88), fontWeight: 700, color, marginTop: 6}}>{cost}</div> : null}
        </span>
      </div>
    </div>
  );
};

/** The question viewers answer in the comments. Nothing right of x = 940 low on the frame: TikTok's buttons sit there. */
const EndCard: React.FC<{t: number}> = ({t}) => {
  if (t >= 54.3 && t < 56.86) return <Choice t={t} t0={54.3} which={0} top={1386} sub={t >= at('comes')} />;
  if (t >= at('orquiet') && t < 59.66) return <Choice t={t} t0={at('orquiet')} which={1} top={1386} sub={t >= at('stays')} />;
  if (t < ask) return null;
  const k = eout(ask + 0.2, ask + 0.36, t);
  const beat = t > ask + 0.9 ? 0.045 * hit(ask + 0.9 + Math.floor((t - ask - 0.9) / 0.62) * 0.62, t, 0.14) : 0;
  return (
    <AbsoluteFill>
      <Choice t={t} t0={ask} which={0} top={372} sub />
      <Choice t={t} t0={ask + 0.1} which={1} top={556} sub />
      <div style={row(1236, {transform: `scale(${(0.8 + 0.2 * k) * (1 + beat)})`, opacity: clamp(k * 2)})}>
        <div style={{...heavy(118, 80), color: '#fff', ...outline(20)}}>COMMENT</div>
        <div style={{...heavy(176, 76), color: '#fff', marginTop: 4, ...outline(24)}}>
          <span style={{color: YELLOW}}>A</span> OR <span style={{color: BLUE}}>B</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Thumbnail. Everything stays inside the middle 3:4 that profile grids show. */
export const CoverText: React.FC = () => (
  <AbsoluteFill>
    <div style={row(1240)}>
      <div style={{...heavy(104, 74), color: '#fff', ...outline(24)}}>WHEN IT GOES QUIET</div>
      <div style={{...heavy(134, 72), color: YELLOW, marginTop: 6, ...outline(28)}}>HE’S BEHIND YOU</div>
    </div>
  </AbsoluteFill>
);

export const Overlay: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const c = storyClock(t);
  const jump = Math.max(hit(blast, t, 0.14), hit(red, t, 0.18), ...notes.slice(1).map((n) => 0.15 * hit(n, t, 0.12)));
  const titled = t > 14.45 && t < 16.72;
  return (
    <AbsoluteFill>
      {t < blast ? <Hook t={t} lines={FIRST} end={blast} top={1180} size={124} big={150} /> : <Hook t={t} lines={SECOND} end={4.72} top={1226} size={124} big={138} />}
      <RuleTag t={t} tags={TAGS} top={t > barely ? 1400 : 362} />
      {titled ? <Title t={t} /> : <Captions t={t} list={captions} />}
      <Whistle t={t} />
      <ClockBar c={c} scale={1 + 0.3 * jump} />
      <EndCard t={t} />
      {t > loud && hit(red, t, 0.18) > 0.02 ? <AbsoluteFill style={{backgroundColor: RED, opacity: 0.05 * hit(red, t, 0.18)}} /> : null}
    </AbsoluteFill>
  );
};
