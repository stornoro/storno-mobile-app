/**
 * Compares two semver-ish strings (X.Y.Z, ignoring pre-release/build metadata).
 * Returns -1 if a < b, 0 if equal, 1 if a > b. Missing parts are treated as 0.
 */
export function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/, '')
      .split(/[-+]/)[0]!
      .split('.')
      .map((p) => Number.parseInt(p, 10) || 0);

  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const ai = pa[i] ?? 0;
    const bi = pb[i] ?? 0;
    if (ai !== bi) return ai > bi ? 1 : -1;
  }
  return 0;
}

/** The `major.minor` part of a version: the part whose change makes an update mandatory. */
export function majorMinor(v: string): string {
  const [major = 0, minor = 0] = v
    .replace(/^v/, '')
    .split(/[-+]/)[0]!
    .split('.')
    .map((p) => Number.parseInt(p, 10) || 0);
  return `${major}.${minor}`;
}
