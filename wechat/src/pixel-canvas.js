'use strict';

// In a Mini Game, createCanvas() calls after the display canvas create offscreen surfaces.
function createPixelCanvas(host, display, width, height) {
  if (typeof host.createOffscreenCanvas === 'function') {
    try {
      const canvas = host.createOffscreenCanvas({ type: '2d', width, height });
      if (canvas && canvas !== display) return canvas;
    } catch {
      // Some hosts expose the optional API without supporting 2D canvases.
    }
  }
  const canvas = host.createCanvas();
  if (!canvas || canvas === display) throw new Error('A separate pixel canvas is unavailable');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

module.exports = createPixelCanvas;
