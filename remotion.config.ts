import {existsSync} from 'node:fs';
import {Config} from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95);
Config.setOverwriteOutput(true);
Config.setDelayRenderTimeoutInMilliseconds(240000);

// Cloud sessions have no graphics card and bring their own browser. Any other computer uses its own.
const cloud = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
Config.setChromiumOpenGlRenderer(existsSync(cloud) ? 'swangle' : 'angle');
if (existsSync(cloud)) Config.setBrowserExecutable(cloud);
