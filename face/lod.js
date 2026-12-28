/* OUT OF SCALE — level-of-detail choice for the bust from its projected size on screen.
   The input is the bust's height in canvas pixels (its bounding box projected by the real camera), so
   window size, device pixel ratio and zoom all count, not distance alone. Each boundary has a band
   (hysteresis) so the model does not flicker between two levels while the camera eases.
   화면에 투영된 크기로 LOD 를 고르고, 경계마다 여유 폭을 두어 깜빡이지 않게 한다. */
(() => {
  'use strict';
  const NS = (window.OOSFace = window.OOSFace || {});
  // Coarse to fine. A level is used while the bust is at least `from` pixels tall.
  // Whole-house view ≈ 40–70 px, a room view ≈ 100–140 px, the closest zoom ≈ 170–200 px (desktop).
  NS.LEVELS = [
    { name: 'LOD2', from: 0 },
    { name: 'LOD1', from: 88 },
    { name: 'LOD0', from: 168 },
  ];
  NS.createLOD = function ({ levels = NS.LEVELS, band = 0.12, start = 1 } = {}) {
    let cur = start;
    return {
      get level() {
        return levels[cur].name;
      },
      // Move at most as far as the size says; going up needs from×(1+band), going down from×(1−band).
      update(px) {
        while (cur < levels.length - 1 && px > levels[cur + 1].from * (1 + band)) cur++;
        while (cur > 0 && px < levels[cur].from * (1 - band)) cur--;
        return levels[cur].name;
      },
      set(name) {
        const i = levels.findIndex(l => l.name === name);
        if (i >= 0) cur = i;
      },
    };
  };
})();
