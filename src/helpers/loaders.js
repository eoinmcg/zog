import { parseGLTF } from "littlejsengine";
import config from "../data/config";

const progressDiv = document.querySelector(".progress");

export function setLoadProgress(percent) {
  if (progressDiv) {
    progressDiv.style.width = `${Math.min(100, Math.max(0, percent))}%`;
  }
}

export async function preloadAudio(callback) {
  const trackPaths = config.trackPaths;
  config.tracks = [];
  config.audioLoaded = 0;

  if (!trackPaths.length) {
    setLoadProgress(90);
    if (callback) callback();
    return;
  }

  trackPaths.forEach((trackPath, i) => {
    const audio = new Audio();
    audio.preload = "auto";
    audio.src = 'music/' + trackPath;

    const onTrackDone = () => {
      config.audioLoaded += 1;
      const progress = 25 + (config.audioLoaded / trackPaths.length) * 65;
      setLoadProgress(progress);

      if (config.audioLoaded === trackPaths.length) {
        config.tracksReady = true;
        if (callback) callback();
      }
    };

    audio.addEventListener("canplaythrough", onTrackDone, { once: true });

    audio.addEventListener(
      "error",
      (e) => {
        console.error(`Failed to load ${trackPath}:`, e);
        onTrackDone();
      },
      { once: true },
    );

    audio.load();
    config.tracks[i] = audio;
  });
}

export async function preloadModels(models) {
  const loaded = {}
  for (const model of models) {
    const file = await fetch(`models/${model}`)
    if (!file.ok) throw new Error(`HTTP ${file.status}`)
    const buffer = await file.arrayBuffer()
    const gltf = await parseGLTF(buffer)
    loaded[model.replace('.glb', '')] = gltf
  }

  return loaded;
}

export async function preloadFont(font) {
  font = font || config.font
  const fontFace = new FontFace(font, `url('${font}.ttf')`);
  await fontFace.load();
  document.fonts.add(fontFace);
  document.body.style.fontFamily = `"${font}", monospace`;

}

