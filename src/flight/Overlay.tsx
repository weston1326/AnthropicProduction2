import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Hook, Pick, RuleTag, type Tag, type Word} from '../night2/Overlay';
import {clamp, eout, hit, ss} from '../three/util';
import {FPS} from '../timeline';
import {BLUE, Captions, ClockBar, heavy, outline, RED, row, YELLOW} from '../ui/Overlay';
import {altitude, at, captions, dark, ding, END, flash, light, reveal, storyClock, until} from './timeline';

/** On the beat of the voice. */
const HOOK: Word[][] = [
  [['IMAGINE', 0]],
  [['YOU', 0.58, true], ['FALL', 1.0, true], ['ASLEEP', 1.28, true]],
  [['ON', 1.78], ['AN', 2.2], ['OVERNIGHT', 2.34]],
  [['FLIGHT', 2.74]],
];

/** Each rule when he gives it, and again when it is under pressure. */
const TAGS: Tag[] = [
  [at('one'), 35.0, 1, 'DON’T DRINK IT'],
  [at('two'), 37.9, 2, 'DON’T CALL FOR HER'],
  [at('three'), 42.4, 3, 'NEVER SMILE BACK'],
  [43.9, 47.65, 1, 'DON’T DRINK IT'],
  [at('capsays'), 56.0, 3, 'NEVER SMILE BACK'],
  [at('called') + 0.5, 69.2, 2, 'DON’T CALL FOR HER'],
];

/** Which plane, and how high. Nobody in the film mentions that it is falling. */
const Height: React.FC<{t: number}> = ({t}) => {
  const ft = altitude(t);
  const low = ss(33000, 28000, ft);
  return (
    <div style={row(252)}>
      <span style={{...heavy(40, 88), fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#fff', letterSpacing: '0.03em', padding: '10px 22px 8px', borderRadius: 16, backgroundColor: 'rgba(6,7,10,.62)', display: 'inline-block'}}>
        FLIGHT 341{'   '}
        <span style={{color: low > 0.02 ? RED : '#fff', display: 'inline-block', transform: `scale(${1 + 0.09 * low * hit(Math.floor(t * 2) / 2, t, 0.14)})`}}>
          {low > 0.02 ? '▼ ' : ''}
          {ft.toLocaleString('en-US')} FT
        </span>
      </span>
    </div>
  );
};

/** A soft shadow behind small words. */
const plate: React.CSSProperties = {padding: '0 40px 34px', background: 'radial-gradient(closest-side, rgba(6,7,10,.8), rgba(6,7,10,.5) 60%, rgba(6,7,10,0))'};

/** The question viewers answer in the comments. */
const EndCard: React.FC<{t: number}> = ({t}) => {
  const q = at('trust');
  if (t < q || t > END - 0.45) return null;
  const c = until('her') + 0.3;
  const k = eout(c, c + 0.16, t);
  const beat = t > c + 0.6 ? 0.045 * hit(c + 0.6 + Math.floor((t - c - 0.6) / 0.75) * 0.75, t, 0.14) : 0;
  const pop = (t0: number): React.CSSProperties => ({display: 'inline-block', opacity: clamp(eout(t0, t0 + 0.1, t) * 3), transform: `scale(${1.4 - 0.4 * eout(t0, t0 + 0.12, t)})`});
  return (
    <AbsoluteFill style={{opacity: 1 - ss(END - 0.75, END - 0.45, t)}}>
      <Pick t={t} t0={at('her')} word="HER" sub={'she gave you\nthe warning'} small={41} color={YELLOW} style={{...plate, top: 830, left: 52 - 40}} />
      <Pick t={t} t0={at('him')} word="HIM" sub={'he gave you\nthe rules'} small={41} color={BLUE} style={{...plate, top: 905, left: 742 - 40}} />
      {t < c ? (
        <div style={row(1232)}>
          <div style={{...heavy(94, 76), color: '#fff', ...outline(18)}}>
            <span style={pop(q)}>
              WHO DO YOU <span style={{color: YELLOW}}>TRUST?</span>
            </span>
          </div>
        </div>
      ) : (
        <div style={row(1300, {transform: `scale(${(0.8 + 0.2 * k) * (1 + beat)})`, opacity: clamp(k * 2)})}>
          <span style={{...heavy(118, 80), color: '#fff', ...outline(20)}}>
            COMMENT <span style={{color: YELLOW}}>ONE</span>
          </span>
        </div>
      )}
      {t > at('last') ? (
        <div style={row(1448)}>
          <span style={{...heavy(88), color: '#fff', ...outline(18), ...pop(at('last'))}}>
            Go back to <span style={{color: YELLOW}}>sleep</span>
          </span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/** Words on the cover picture. They stay inside the middle 3:4, which is what profile grids show. */
export const CoverText: React.FC = () => (
  <AbsoluteFill>
    <div style={row(1290)}>
      <div style={{...heavy(150, 74), color: '#fff', ...outline(24)}}>THERE’S NO</div>
      <div style={{...heavy(114, 74), color: YELLOW, marginTop: 8, ...outline(24)}}>FLIGHT ATTENDANT</div>
    </div>
  </AbsoluteFill>
);

export const Overlay: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const jump = Math.max(...[flash, ding, light, reveal].map((x) => hit(x, t, 0.12)));
  return (
    <AbsoluteFill>
      <Hook t={t} lines={HOOK} end={dark} top={1120} size={106} big={118} />
      <RuleTag t={t} tags={TAGS} top={350} />
      <Captions t={t} list={captions} />
      <ClockBar c={storyClock(t)} scale={1 + 0.4 * jump} />
      <Height t={t} />
      <EndCard t={t} />
    </AbsoluteFill>
  );
};
