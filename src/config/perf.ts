/**
 * Temporary performance-testing switch.
 *
 * When true, only the Midnight — Night District tab mounts its scene, demo
 * data, and stage canvas. Bitcoin Settlement City and Ouroboros City keep
 * their nav entries but show a static "Tab disabled for performance testing"
 * card and start no canvas, backdrop, animation, or network work.
 *
 * Flip to `false` to restore the full tab set (and re-enable lazy Bitcoin /
 * Cardano view chunks).
 */
export const PERF_TEST_ONLY_MIDNIGHT = true;
