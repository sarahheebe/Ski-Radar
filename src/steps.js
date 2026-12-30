// How sharp the mountain is drawn, how many trees it has, and how far they reach. A machine is put on the first step it can hold.
export const STEPS = [[2, 1, 2500], [1.5, 1, 2300], [1.25, 0.8, 1900], [1, 0.55, 1500], [0.8, 0.3, 1100], [0.6, 0, 0]];
/**
 * Finds the step to start on. `cost(step)` draws a few hidden pictures there and says how many milliseconds one took; `ratio` is how sharp the screen is.
 * A slow machine goes down until it keeps up. A quick one goes up, as far as the screen can show, while there is plenty of time to spare.
 */
export function choose(step, ratio, cost) {
  let up = false, down = false; for (;;) {
    const ms = cost(step); if (ms > 60) return STEPS.length - 2; if (up && ms > 9) return step + 1; if (!up && ms > 12.5) { if (step >= 3) return step; step++; down = true; continue; }
    if (!down && ms < 5 && step > 0 && ratio > STEPS[step][0] + 0.05) { step--; up = true; continue; } return step;
  }
}
