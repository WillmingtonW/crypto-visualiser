/**
 * Temporary performance-testing switch.
 *
 * When true, only Bitcoin Settlement City mounts its scene, live data, and
 * support footer. Every other tab keeps its nav entry but shows a static
 * "Tab disabled for performance testing" card and starts no canvas, backdrop,
 * or network work. Flip this to `false` to restore the full tab set.
 */
export const PERF_TEST_ONLY_BITCOIN = true;
