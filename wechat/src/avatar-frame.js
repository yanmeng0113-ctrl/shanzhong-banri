'use strict';

const { frames } = require('./fixed/avatar-layout.js');

// The atlas pixels are denser than the logical sprites. Leave destination positions,
// hitboxes and anchors unchanged, and only smooth the actors (not the pixel maps).
function drawAvatarFrame(ctx, image, kind, frame, x, y,
  width = frames[kind].displayWidth, height = frames[kind].displayHeight) {
  const f = frames[kind], prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  try {
    ctx.drawImage(image, frame % f.columns * f.width, Math.floor(frame / f.columns) * f.height,
      f.width, f.height, x, y, width, height);
  } finally { ctx.imageSmoothingEnabled = prev; }
}

module.exports = { drawAvatarFrame, frames };
