import React from 'react';
import {AbsoluteFill, Composition, Html5Audio, staticFile, Still} from 'remotion';
import {Film} from './Film';
import {CoverText as CoverText2, Overlay as Overlay2} from './night2/Overlay';
import {COVER as COVER2, SHOTS as SHOTS2} from './night2/shots';
import {TOTAL as TOTAL2} from './night2/timeline';
import {COVER} from './three/shots';
import {FPS, TOTAL} from './timeline';
import {CoverText, Overlay} from './ui/Overlay';

const Video: React.FC<{q: number}> = ({q}) => (
  <AbsoluteFill>
    <Film q={q} />
    <Overlay />
    <Html5Audio src={staticFile('audio/two-flickers.mp3')} />
  </AbsoluteFill>
);
const cover = [COVER];
const Cover: React.FC = () => (
  <AbsoluteFill>
    <Film q={1} shots={cover} />
    <CoverText />
  </AbsoluteFill>
);

const Night2: React.FC<{q: number}> = ({q}) => (
  <AbsoluteFill>
    <Film q={q} shots={SHOTS2} />
    <Overlay2 />
    <Html5Audio src={staticFile('audio/dad-came-home-twice.mp3')} />
  </AbsoluteFill>
);
const cover2 = [COVER2];
const Night2Cover: React.FC = () => (
  <AbsoluteFill>
    <Film q={1} shots={cover2} />
    <CoverText2 />
  </AbsoluteFill>
);

export const Root: React.FC = () => (
  <>
    <Composition id="Video" component={Video} durationInFrames={TOTAL} fps={FPS} width={1080} height={1920} defaultProps={{q: 1}} />
    <Still id="Cover" component={Cover} width={1080} height={1920} />
    <Composition id="Night2" component={Night2} durationInFrames={TOTAL2} fps={FPS} width={1080} height={1920} defaultProps={{q: 1}} />
    <Still id="Night2Cover" component={Night2Cover} width={1080} height={1920} />
  </>
);
