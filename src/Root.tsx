import React from 'react';
import {AbsoluteFill, Composition, Html5Audio, staticFile, Still} from 'remotion';
import {Film} from './Film';
import {CoverText as CoverText3, Overlay as Overlay3} from './flight/Overlay';
import {COVER as COVER3, SHOTS as SHOTS3} from './flight/shots';
import {TOTAL as TOTAL3} from './flight/timeline';
import {CoverText as CoverText2, Overlay as Overlay2} from './night2/Overlay';
import {COVER as COVER2, SHOTS as SHOTS2} from './night2/shots';
import {TOTAL as TOTAL2} from './night2/timeline';
import {CoverText as CoverText5, Overlay as Overlay5} from './basement/Overlay';
import {COVER as COVER5, SHOTS as SHOTS5} from './basement/shots';
import {TOTAL as TOTAL5} from './basement/timeline';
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

const Basement: React.FC<{q: number}> = ({q}) => (
  <AbsoluteFill>
    <Film q={q} shots={SHOTS5} />
    <Overlay5 />
    <Html5Audio src={staticFile('audio/no-basement.mp3')} />
  </AbsoluteFill>
);
const cover5 = [COVER5];
const BasementCover: React.FC = () => (
  <AbsoluteFill>
    <Film q={1} shots={cover5} />
    <CoverText5 />
  </AbsoluteFill>
);

const Flight: React.FC<{q: number}> = ({q}) => (
  <AbsoluteFill>
    <Film q={q} shots={SHOTS3} />
    <Overlay3 />
    <Html5Audio src={staticFile('audio/no-crew-tonight.mp3')} />
  </AbsoluteFill>
);
const cover3 = [COVER3];
const FlightCover: React.FC = () => (
  <AbsoluteFill>
    <Film q={1} shots={cover3} />
    <CoverText3 />
  </AbsoluteFill>
);

export const Root: React.FC = () => (
  <>
    <Composition id="Video" component={Video} durationInFrames={TOTAL} fps={FPS} width={1080} height={1920} defaultProps={{q: 1}} />
    <Still id="Cover" component={Cover} width={1080} height={1920} />
    <Composition id="Night2" component={Night2} durationInFrames={TOTAL2} fps={FPS} width={1080} height={1920} defaultProps={{q: 1}} />
    <Still id="Night2Cover" component={Night2Cover} width={1080} height={1920} />
    <Composition id="Basement" component={Basement} durationInFrames={TOTAL5} fps={FPS} width={1080} height={1920} defaultProps={{q: 1}} />
    <Still id="BasementCover" component={BasementCover} width={1080} height={1920} />
    <Composition id="Flight" component={Flight} durationInFrames={TOTAL3} fps={FPS} width={1080} height={1920} defaultProps={{q: 1}} />
    <Still id="FlightCover" component={FlightCover} width={1080} height={1920} />
  </>
);
