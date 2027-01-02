import React, {useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {SHOTS} from './three/shots';
import {Stage, type Shot} from './three/stage';
import {FPS} from './timeline';

const FONTS: [string, string, FontFaceDescriptors][] = [
  ['Archivo', 'archivo-latin-wdth-normal', {weight: '100 900', stretch: '62% 125%'}],
  ['Anton', 'anton-latin-400-normal', {}],
  ['Gochi Hand', 'gochi-hand-latin-400-normal', {}],
  ['Reenie Beanie', 'reenie-beanie-latin-400-normal', {}],
  ...['400', '500', '600', '700'].map((w): [string, string, FontFaceDescriptors] => ['Inter', `inter-latin-${w}-normal`, {weight: w}]),
];
let fonts: Promise<unknown> | null = null;
export const loadFonts = () =>
  (fonts ??= Promise.all(
    FONTS.map(async ([name, file, d]) => {
      const f = new FontFace(name, `url(${staticFile(`fonts/${file}.woff2`)}) format("woff2")`, d);
      document.fonts.add(await f.load());
    }),
  ));

/** The 3D picture. `q` lowers the internal resolution for quick looks. `load` fetches what a film needs besides the fonts. `story` says which moment of the shots a second of the film shows. */
export const Film: React.FC<{q: number; shots?: Shot[]; load?: () => Promise<unknown>; story?: (film: number) => number}> = ({q, shots = SHOTS, load, story}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('Building the 3D stage', {timeoutInMilliseconds: 240000}));
  useLayoutEffect(() => {
    Promise.all([loadFonts(), load?.()]).then(() => setReady(true), cancelRender);
  }, [load]);
  useLayoutEffect(() => {
    if (!ready) return;
    stage.current ??= new Stage(canvas.current!, Math.round(width * q), Math.round(height * q), shots);
    stage.current.render(frame, story?.(frame / FPS), story?.((frame - 0.55) / FPS));
    continueRender(handle);
  }, [frame, ready, handle, width, height, q, shots, story]);
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <canvas ref={canvas} style={{width: '100%', height: '100%'}} />
    </AbsoluteFill>
  );
};
