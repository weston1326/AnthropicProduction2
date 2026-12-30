import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Hook, Pick, RuleTag, type Tag, type Word} from '../night2/Overlay';
import {clamp, eout, hit, n1, ss} from '../three/util';
import {FPS} from '../timeline';
import {BLUE, Captions, ClockBar, heavy, outline, RED, row, YELLOW} from '../ui/Overlay';
import {at, buzz, captions, eye, hiding, lamps, names, storyClock, tag, whisper, write} from './timeline';

// two halves, one per picture
const FIRST: Word[][] = [
  [['IMAGINE', 0], ['IF', 0.52]],
  [['THIS', 0.9, true], ['IS', 1.14], ['WHY', 1.34]],
];
const SECOND: Word[][] = [
  [['IKEA', 1.6], ['BANNED', 2.08]],
  [['HIDE', 2.46, true], ['AND', 2.66, true], ['SEEK', 2.86, true]],
];

/** Both rules come back the moment they are under pressure. */
const TAGS: Tag[] = [
  [39.05, 40.3, 1, 'NO LIGHT'],
  [41.75, 43.8, 2, 'NEVER GIVE IT A NAME'],
  [buzz + 0.1, 57.5, 1, 'NO LIGHT'],
  [tag + 0.6, 65.2, 2, 'NEVER GIVE IT A NAME'],
];

const Pill: React.FC<{top: number; scale?: number; children: React.ReactNode}> = ({top, scale = 1, children}) => (
  <div style={row(top, {transform: `scale(${scale})`})}>
    <span style={{...heavy(44, 88), fontWeight: 700, color: '#fff', padding: '10px 22px 9px', borderRadius: 14, backgroundColor: 'rgba(6,7,10,.88)', display: 'inline-block', letterSpacing: '0.02em'}}>{children}</span>
  </div>
);

/** How many have not been found. */
const Hiding: React.FC<{t: number}> = ({t}) => {
  if (t < 3.55) return null;
  const n = hiding(t);
  const climb = n > 2 && n < 32000;
  const pop = Math.max(...[3.55, eye, write].map((x) => hit(x, t, 0.16)));
  return (
    <Pill top={266} scale={1 + 0.3 * pop + (climb ? 0.14 : 0) + 0.12 * hit(names + 2.6, t, 0.2)}>
      STILL HIDING: <span style={{color: n > 2 ? '#ff5a4c' : YELLOW, fontWeight: 900, fontVariantNumeric: 'tabular-nums'}}>{n.toLocaleString('en-US')}</span>
    </Pill>
  );
};

/** With the sound off nobody could tell who whispers. */
const Whisper: React.FC<{t: number}> = ({t}) =>
  whisper(t) ? (
    <div style={row(1162)}>
      <span style={{...heavy(44, 88), color: BLUE, padding: '8px 20px 6px', borderRadius: 14, backgroundColor: 'rgba(6,7,10,.72)', display: 'inline-block', letterSpacing: '0.04em'}}>NEXT WARDROBE</span>
    </div>
  ) : null;

/** The one thing in here that nobody made up. */
const Real: React.FC<{t: number}> = ({t}) => {
  const t0 = at('year') + 1.5;
  if (t < t0 || t > 32.95) return null;
  const k = eout(t0, t0 + 0.12, t, 2);
  return (
    <div style={row(1376, {transform: `scale(${1.9 - 0.9 * k}) rotate(-2deg)`, opacity: clamp(k * 3)})}>
      <span style={{...heavy(62, 82), color: '#111', backgroundColor: YELLOW, padding: '16px 28px 14px', borderRadius: 12, display: 'inline-block', boxShadow: '0 12px 40px rgba(0,0,0,.6)'}}>THIS PART IS REAL</span>
    </div>
  );
};

/** The question viewers answer in the comments. Nothing right of x = 940 low on the frame: TikTok's buttons sit there. */
const EndCard: React.FC<{t: number}> = ({t}) => {
  if (t < at('so')) return null;
  const pop = (t0: number): React.CSSProperties => ({display: 'inline-block', opacity: clamp(eout(t0, t0 + 0.1, t) * 3), transform: `scale(${1.4 - 0.4 * eout(t0, t0 + 0.12, t)})`});
  const word = (w: string, t0: number, key = false) => <span style={{...pop(t0), margin: '0 13px', color: key ? YELLOW : '#fff'}}>{w}</span>;
  const last = 70.1;
  const k = eout(last, last + 0.16, t);
  const beat = t > last + 0.6 ? 0.04 * hit(last + 0.6 + Math.floor((t - last - 0.6) / 0.62) * 0.62, t, 0.14) : 0;
  const wide: React.CSSProperties = {top: 1210, left: 0, right: 0, textAlign: 'center'};
  if (t < at('self') - 0.1)
    return (
      <div style={row(1206)}>
        <div style={{...heavy(116, 74), ...outline(20)}}>{word('WHO', at('so') + 0.78)}{word('DO', at('so') + 1.0)}{word('YOU', at('so') + 1.14)}</div>
        <div style={{...heavy(150, 74), ...outline(24), marginTop: 6}}>{word('WRITE', at('so') + 1.4, true)}{word('DOWN?', at('so') + 1.74, true)}</div>
      </div>
    );
  if (t < last)
    return t < 68.8 ? <Pick t={t} t0={at('self')} word="YOURSELF?" sub="you stay in here" small={56} color={BLUE} style={wide} /> : <Pick t={t} t0={at('friend') - 0.03} word="A FRIEND?" sub="you walk out" small={56} color={YELLOW} style={wide} />;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', top: 390, left: 40, right: 40, display: 'flex', justifyContent: 'space-around', textAlign: 'center', opacity: clamp(k * 2)}}>
        {([['YOURSELF', 'you stay', BLUE], ['A FRIEND', 'you walk out', YELLOW]] as const).map(([w, sub, color]) => (
          <div key={w}>
            <div style={{...heavy(92, 76), color, ...outline(16)}}>{w}</div>
            <div style={{...heavy(44, 88), fontWeight: 700, color: '#fff', marginTop: 6, textShadow: '0 3px 12px #000'}}>{sub}</div>
          </div>
        ))}
      </div>
      <div style={row(1236, {transform: `scale(${(0.8 + 0.2 * k) * (1 + beat)})`, opacity: clamp(k * 2)})}>
        <div style={{...heavy(118, 80), color: '#fff', ...outline(20)}}>COMMENT</div>
        <div style={{...heavy(176, 76), color: YELLOW, marginTop: 4, ...outline(24)}}>A NAME</div>
      </div>
    </AbsoluteFill>
  );
};

/** Thumbnail. Everything stays inside the middle 3:4 that profile grids show. */
export const CoverText: React.FC = () => (
  <AbsoluteFill>
    <div style={row(1270)}>
      <div style={{...heavy(118, 74), color: '#fff', ...outline(24)}}>WHY IKEA BANNED</div>
      <div style={{...heavy(144, 74), color: YELLOW, marginTop: 6, ...outline(28)}}>HIDE AND SEEK</div>
    </div>
  </AbsoluteFill>
);

export const Overlay: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const c = storyClock(t);
  const shut = hit(lamps[0], t, 0.18);
  return (
    <AbsoluteFill>
      {t < 1.58 ? <Hook t={t} lines={FIRST} end={1.58} top={1226} size={124} big={150} /> : <Hook t={t} lines={SECOND} end={3.55} top={1226} size={124} big={134} />}
      <RuleTag t={t} tags={TAGS} top={362} />
      <Real t={t} />
      <Captions t={t} list={captions} />
      <Whisper t={t} />
      <Hiding t={t} />
      <div style={{transform: `translateX(${n1(t * 40, 5) * 14 * shut}px)`}}>
        <ClockBar c={c} scale={1 + 0.42 * shut + (c.red ? 0.03 * hit(Math.floor(t * 1.2) / 1.2, t, 0.12) * ss(54, 60, t) : 0)} />
      </div>
      <EndCard t={t} />
      {shut > 0.02 ? <AbsoluteFill style={{backgroundColor: RED, opacity: 0.05 * shut}} /> : null}
    </AbsoluteFill>
  );
};
