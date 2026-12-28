import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Hook, Pick, RuleTag, type Tag, type Word} from '../night2/Overlay';
import {clamp, eout, hit, ss} from '../three/util';
import {FPS} from '../timeline';
import {BLUE, Captions, ClockBar, heavy, outline, RED, row, YELLOW} from '../ui/Overlay';
import {at, back, bolt, buzz, captions, END, freeze, NOW, storyClock, THEN, until} from './timeline';

/** On the beat of the voice. */
const HOOK: Word[][] = [
  [['YOU', 0], ['LIVE', 0.2], ['ALONE', 0.4]],
  [['SO', 1.18], ['WHO’S', 1.34]],
  [['IN', 1.62], ['YOUR', 1.72]],
  [['WINDOW?', 1.9, true]],
];
const TAGS: Tag[] = [
  [at('one'), 45.3, 1, 'ONLY WALK WHEN HE WALKS'],
  [at('two'), 48.1, 2, 'HIDE BEFORE 12:40'],
  [at('threeth'), 55.0, 3, 'NEVER TOUCH HIM'],
];

/** While the feed fills the frame: which camera this is. He owns three. */
const FEEDS: [number, number, string][] = [
  [19.15, 23.55, 'CAM 4 · BASEMENT'],
  [26.6, 29.5, 'CAM 4 · BASEMENT'],
  [33.2, 41.1, 'CAM 4 · BASEMENT'],
  [66.55, 68.95, 'CAM 5 · BEDROOM'],
];
const Hud: React.FC<{t: number}> = ({t}) => {
  const f = FEEDS.find(([a, b]) => t >= a && t < b);
  if (!f) return null;
  const lost = t > freeze + 0.25 && t < back;
  const c = '5px solid rgba(255,255,255,.5)';
  return (
    <AbsoluteFill>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} style={{position: 'absolute', width: 84, height: 84, [i % 2 ? 'right' : 'left']: 64, top: i > 1 ? 1476 : 150, [i % 2 ? 'borderRight' : 'borderLeft']: c, [i > 1 ? 'borderBottom' : 'borderTop']: c}} />
      ))}
      <div style={row(262)}>
        <span style={{...heavy(42, 88), fontWeight: 700, color: '#fff', letterSpacing: '0.03em', textShadow: '0 2px 10px #000'}}>
          <span style={{color: RED, opacity: lost || Math.floor(t * 2) % 2 ? 0.25 : 1}}>●</span> {lost ? 'RECONNECTING' + '.'.repeat(1 + (Math.floor(t * 4) % 3)) : f[2]}
        </span>
      </div>
    </AbsoluteFill>
  );
};

/** The question viewers answer in the comments. Nothing right of x = 940: TikTok's buttons sit there. */
const EndCard: React.FC<{t: number}> = ({t}) => {
  const q = at('so');
  if (t < q || t > END - 0.7) return null;
  const c = until('still') + 0.35;
  const k = eout(c, c + 0.16, t);
  const beat = t > c + 0.6 ? 0.045 * hit(c + 0.6 + Math.floor((t - c - 0.6) / 0.75) * 0.75, t, 0.14) : 0;
  const pop = (t0: number): React.CSSProperties => ({display: 'inline-block', opacity: clamp(eout(t0, t0 + 0.1, t) * 3), transform: `scale(${1.4 - 0.4 * eout(t0, t0 + 0.12, t)})`});
  return (
    <AbsoluteFill style={{opacity: 1 - ss(END - 1, END - 0.7, t)}}>
      <div style={row(990)}>
        <span style={{...heavy(94, 76), color: '#fff', ...outline(18), ...pop(q)}}>SO DO YOU...</span>
      </div>
      <Pick t={t} t0={at('run')} word="RUN" sub="it runs too" color={YELLOW} style={{top: 1160, left: 40, width: 420, textAlign: 'center'}} />
      <div style={{position: 'absolute', top: 1196, left: 392, width: 130, textAlign: 'center'}}>
        <span style={{...heavy(64, 82), color: '#fff', ...outline(14), ...pop(at('still'))}}>OR</span>
      </div>
      <Pick t={t} t0={at('still') + 0.2} word={'STAND\nSTILL'} sub="it’s right behind you" color={BLUE} style={{top: 1100, left: 485, width: 500, textAlign: 'center'}} />
      {t > c ? (
        <div style={row(1432, {transform: `scale(${(0.8 + 0.2 * k) * (1 + beat)})`, opacity: clamp(k * 2)})}>
          <span style={{...heavy(112, 80), color: '#fff', ...outline(20)}}>
            COMMENT <span style={{color: YELLOW}}>ONE</span>
          </span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/** Thumbnail. Everything stays inside the middle 3:4 that profile grids show. */
export const CoverText: React.FC = () => (
  <AbsoluteFill>
    <div style={row(1390)}>
      <div style={{...heavy(126, 74), color: '#fff', ...outline(24)}}>YOU DON’T HAVE</div>
      <div style={{...heavy(166, 74), color: YELLOW, marginTop: 8, ...outline(26)}}>A BASEMENT</div>
    </div>
  </AbsoluteFill>
);

export const Overlay: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const jump = Math.max(...[bolt - 0.5, buzz[0], THEN, NOW].map((x) => hit(x, t, 0.12)));
  return (
    <AbsoluteFill>
      <Hud t={t} />
      <Hook t={t} lines={HOOK} end={2.72} top={1010} size={104} big={150} />
      <RuleTag t={t} tags={TAGS} top={252} />
      {/* lower while the thing under the floor has its face there */}
      <div style={{transform: t > 42.4 && t < 45.3 ? 'translateY(190px)' : undefined}}>
        <Captions t={t} list={captions} />
      </div>
      <ClockBar c={storyClock(t)} scale={1 + 0.4 * jump} />
      <EndCard t={t} />
    </AbsoluteFill>
  );
};
