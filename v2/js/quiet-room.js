// Both renderers project the quiet room on the same 320 × 320 canvas.
const QuietRoom = (() => {
  function project(u, v) {
    return { x: 173 + u * 78 + v * (38 + u * 12), y: 204 + v * 68 };
  }

  const panes = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 6; col++) {
      const left = (col + .08) / 6, right = (col + .92) / 6;
      const top = (row + .08) / 5, bottom = (row + .92) / 5;
      // The pine branches outside the window shade its middle panes.
      const shaded = (row === 1 && col <= 4) || (row === 2 && col >= 3);
      panes.push({
        alpha: shaded ? .035 : .11 - row * .009,
        points: [project(left, top), project(right, top), project(right, bottom), project(left, bottom)]
      });
    }
  }

  const objects = [
    { key: 'xianglu', x: 117, y: 213, w: 20, h: 22 },
    { key: 'fern_pot', x: 236, y: 240, w: 42, h: 49 }
  ];

  function incense(time, draw) {
    for (let i = 0; i < 14; i++) {
      const age = (time / 6200 + i / 14) % 1;
      const x = 117 + Math.sin(age * 7 - time / 2700) * age * 4;
      draw(x, 192 - age * 42, .7 + age * 1.6, .28 * (1 - age));
    }
  }

  return { panes, objects, incense };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = QuietRoom;
