import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {Hook, Pick, RuleTag, type Tag, type Word} from '../night2/Overlay';
import type {Cam} from '../three/stage';
import {clamp, eout, hit, rng, ss, v, type V3} from '../three/util';
import {FPS} from '../timeline';
import {BLUE, Captions, ClockBar, heavy, outline, RED, row, YELLOW} from '../ui/Overlay';
import {HALLCAM, patrol, PHONE, ROOMCAM, STAND} from './shots';
import {at, captions, distance, door, END, jumps, opens, reveal, rewind, storyClock} from './timeline';

/** The first line is there from the first frame; the question comes on the beat of the voice. */
const HOOK: Word[][] = [[['HE’S', 0]], [['2', 0, true], ['FEET', 0, true]], [['AWAY', 0]]];
const FIND: Word[][] = [[['CAN', 1.78], ['YOU', 1.89]], [['FIND', 1.98, true], ['HIM?', 2.24, true]]];

/** Each rule when you get it, and again when it is under pressure. */
const TAGS: Tag[] = [
  [at('one'), 15.95, 1, 'ONE DOOR A DAY'],
  [at('two2'), 18.18, 2, 'NEVER SKIP A DAY'],
  [at('three'), 20.55, 3, 'KEEP ME CLOSE'],
  [at('skip') + 0.1, 34.9, 2, 'NEVER SKIP A DAY'],
];
/** He says the last one himself. */
const LAST: Tag[] = [[at('close'), END - 0.45, 3, 'KEEP ME CLOSE']];

const Earlier: React.FC<{t: number}> = ({t}) => {
  if (t < rewind + 0.1 || t > 5.0) return null;
  const on = t > rewind + 0.28 || Math.floor((t - rewind) * 30) % 3 === 0;
  return on ? (
    <div style={row(268, {opacity: 1 - ss(4.75, 5.0, t)})}>
      <span style={{...heavy(100, 66), color: '#fff', letterSpacing: '0.02em', textShadow: '0 0 40px rgba(255,59,47,.55), 0 10px 30px #000'}}>23 NIGHTS EARLIER</span>
    </div>
  ) : null;
};

/** Which door is open, and how far away he is. New digits settle from left to right. */
const Distance: React.FC<{t: number}> = ({t}) => {
  const n = door(t);
  if (!n) return null;
  const zero = reveal + 0.3;
  const out = t >= zero;
  const o = out ? zero : t < rewind ? -1 : opens(n);
  const text = out ? '0 FT' : distance(n);
  const spin = Math.min(0.3, 0.6 * ((n < 24 ? opens(n + 1) : END) - o));
  const f = Math.round(t * FPS);
  const shown = [...text].map((c, i) => (/\d/.test(c) && t < o + (spin * (i + 1)) / text.length ? 1 + Math.floor(rng(f * 37 + i)() * 9) : c)).join('');
  const kick = Math.max(hit(o, t, 0.14), hit(at('still'), t, 0.14), hit(at('ft4b'), t, 0.14));
  return (
    <div style={row(254, {transform: `scale(${1 + 0.24 * kick})`})}>
      <span style={{...heavy(58, 84), fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#fff', padding: '10px 24px 7px', borderRadius: 18, backgroundColor: 'rgba(6,7,10,.62)', display: 'inline-block'}}>
        DOOR {n}
        <span style={{fontWeight: 900, marginLeft: 26, color: n > 19 ? RED : YELLOW}}>{shown}</span>
      </span>
    </div>
  );
};

/** Turns a point in the room into a point on the picture of a fixed camera. */
const lens = (c: Cam) => {
  const cam = new THREE.PerspectiveCamera(c.fov, 1080 / 1920, 0.02, 60);
  cam.position.copy(c.pos);
  cam.lookAt(c.look);
  cam.updateMatrixWorld();
  return (p: V3) => {
    const q = p.clone().project(cam);
    return [(q.x + 1) * 540, (1 - q.y) * 960];
  };
};
const HALL = lens(HALLCAM);
const ROOM = lens(ROOMCAM);
const GREEN = '#9dffc4';

const Box: React.FC<{see: (p: V3) => number[]; mid: V3; half: V3; label: string}> = ({see, mid, half, label}) => {
  const p = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => see(mid.clone().add(v(x * half.x, y * half.y, z * half.z))))));
  const [x0, x1] = [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0]))];
  const [y0, y1] = [Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))];
  return (
    <div style={{position: 'absolute', left: x0, top: y0, width: x1 - x0, height: y1 - y0, border: `5px solid ${GREEN}`, boxSizing: 'border-box'}}>
      <span style={{...heavy(34, 90), fontWeight: 700, position: 'absolute', left: -5, bottom: '100%', color: '#07110b', backgroundColor: GREEN, padding: '7px 12px 5px'}}>{label}</span>
    </div>
  );
};
/** What the security cameras see. For a few frames they count two. */
const Tape: React.FC<{t: number}> = ({t}) => {
  const hall = t >= 44.6 && t < 47.42;
  if (!hall && !(t >= 57.68 && t < 59.4)) return null;
  const see = hall ? HALL : ROOM;
  const [x, , z] = hall ? patrol(t).at : STAND.toArray();
  const phone = hall ? v(x + 0.02, 0.92, z - 0.34) : PHONE;
  const two = (t > 46.86 && t < 47.0) || (t > 59.2 && t < 59.34);
  const corner = (sides: React.CSSProperties, a: string, b: string) => <div style={{position: 'absolute', width: 90, height: 90, [a]: '5px solid rgba(255,255,255,.75)', [b]: '5px solid rgba(255,255,255,.75)', ...sides}} />;
  return (
    <AbsoluteFill>
      {corner({left: 48, top: 380}, 'borderLeft', 'borderTop')}
      {corner({right: 48, top: 380}, 'borderRight', 'borderTop')}
      {corner({left: 48, top: 1440}, 'borderLeft', 'borderBottom')}
      {corner({right: 48, top: 1440}, 'borderRight', 'borderBottom')}
      <Box see={see} mid={v(x, 0.68, z)} half={v(0.24, 0.72, 0.2)} label="PERSON" />
      {two ? <Box see={see} mid={phone} half={v(0.09, 0.12, 0.05)} label="PERSON" /> : null}
      <div style={{...heavy(44, 88), fontWeight: 700, color: '#fff', position: 'absolute', left: 80, top: 412, textShadow: '0 2px 8px #000'}}>{hall ? 'CAM 2  HALL' : 'CAM 4  YOUR ROOM'}</div>
      <div style={{...heavy(44, 88), fontWeight: 700, color: '#fff', position: 'absolute', right: 80, top: 412, textShadow: '0 2px 8px #000'}}>
        <span style={{color: RED, opacity: Math.floor(t * 2) % 2 ? 0.25 : 1}}>●</span> REC
      </div>
      <div style={{...heavy(52, 88), fontWeight: 700, color: GREEN, position: 'absolute', left: 80, top: 1452, textShadow: '0 2px 8px #000'}}>{two ? '2 PEOPLE' : '1 PERSON'}</div>
    </AbsoluteFill>
  );
};

/** A soft shadow behind small words. */
const plate: React.CSSProperties = {padding: '0 40px 34px', background: 'radial-gradient(closest-side, rgba(6,7,10,.8), rgba(6,7,10,.5) 60%, rgba(6,7,10,0))'};
/** The question viewers answer in the comments. */
const EndCard: React.FC<{t: number}> = ({t}) => {
  const c = 76.2;
  if (t < at('openit') || t > END - 0.45) return null;
  const k = eout(c, c + 0.16, t);
  const beat = t > c + 0.6 ? 0.045 * hit(c + 0.6 + Math.floor((t - c - 0.6) / 0.75) * 0.75, t, 0.14) : 0;
  return (
    <AbsoluteFill style={{opacity: 1 - ss(END - 0.75, END - 0.45, t)}}>
      <Pick t={t} t0={at('openit') + 0.2} word="OPEN" sub="let him out" color={YELLOW} style={{...plate, top: 1095, left: 30}} />
      <Pick t={t} t0={at('drop') + 0.2} word="DROP" sub="break rule 3" color={BLUE} style={{...plate, top: 1095, left: 595}} />
      {t > c ? (
        <div style={row(1310, {transform: `scale(${(0.8 + 0.2 * k) * (1 + beat)})`, opacity: clamp(k * 2)})}>
          <span style={{...heavy(118, 80), color: '#fff', ...outline(20)}}>
            COMMENT <span style={{color: YELLOW}}>ONE</span>
          </span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/** Words on the cover picture. They stay inside the middle 3:4, which is what profile grids show. */
export const CoverText: React.FC = () => (
  <AbsoluteFill>
    <div style={row(1180)}>
      <div style={{...heavy(140, 64), color: '#fff', ...outline(24)}}>HE’S 2 FEET AWAY</div>
      <div style={{...heavy(230, 72), color: YELLOW, marginTop: 6, ...outline(28)}}>FIND HIM</div>
    </div>
  </AbsoluteFill>
);

export const Overlay: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const jump = Math.max(...jumps.map((x) => hit(x, t, 0.12)));
  return (
    <AbsoluteFill>
      <Tape t={t} />
      <Earlier t={t} />
      <Hook t={t} lines={HOOK} end={1.72} top={1130} size={112} big={200} />
      <Hook t={t} lines={FIND} end={rewind - 0.12} top={1080} size={122} big={170} />
      <RuleTag t={t} tags={TAGS} top={360} />
      <RuleTag t={t} tags={LAST} top={1452} />
      <Captions t={t} list={captions} />
      <ClockBar c={storyClock(t)} scale={1 + 0.3 * jump} />
      <Distance t={t} />
      <EndCard t={t} />
    </AbsoluteFill>
  );
};
