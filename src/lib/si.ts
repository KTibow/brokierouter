import { fetchJSON } from "./fetch.ts";

// Singularity Index (https://singularityindex.xyz) scores on the ECI scale,
// per reasoning effort where SI has an effort profile for the model, else one
// overall score under "default". Only models SI ranks (5+ results).
// Priors (https://mypriors.com) shares SI's model ids and links many of them
// to OpenRouter, which is how they're matched to our ids.

export type SIScores = Record<string, number>;

type SIModels = { items: { id: string; name: string; si: number; ranked: boolean }[] };
type SIEfforts = { models: Record<string, { profiles: Record<string, { si: number }> }> };
type PriorsSnapshot = {
  snapshot: {
    models: { id: string; name: string; aliases?: string[] }[];
    variants: { id: string; modelId: string }[];
    observations: { benchmarkId: string; variantId: string; sourceUrl?: string }[];
  };
};

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Our model id -> SI scores by effort. */
export const fetchSI = async (
  models: { id: string; name: string }[],
): Promise<Record<string, SIScores>> => {
  const [siModels, siEfforts, { snapshot }] = await Promise.all([
    fetchJSON<SIModels>("https://singularityindex.xyz/api/v1/models.json"),
    fetchJSON<SIEfforts>("https://singularityindex.xyz/data/efforts.json"),
    fetchJSON<PriorsSnapshot>("https://mypriors.com/api/snapshot"),
  ]);

  const scores = new Map<string, SIScores>();
  for (const m of siModels.items) {
    if (!m.ranked) continue;
    const profiles = Object.entries(siEfforts.models[m.id]?.profiles ?? {});
    scores.set(
      m.id,
      profiles.length
        ? Object.fromEntries(profiles.map(([effort, p]) => [effort, p.si]))
        : { default: m.si },
    );
  }

  // Priors' own OpenRouter links first
  const variantModel = new Map(snapshot.variants.map((v) => [v.id, v.modelId]));
  const bySlug = new Map<string, string>();
  for (const o of snapshot.observations) {
    const slug = o.sourceUrl?.match(/^https:\/\/openrouter\.ai\/([^/?#]+\/[^/?#]+)$/)?.[1];
    const mid = variantModel.get(o.variantId);
    if (slug && mid && o.benchmarkId.startsWith("openrouter-")) bySlug.set(slug, mid);
  }

  // then exact names and ids, ignoring case and punctuation
  const priors = new Map(snapshot.models.map((m) => [m.id, m]));
  const byKey = new Map<string, string>();
  for (const m of siModels.items) {
    if (!scores.has(m.id)) continue;
    const names = [m.name, m.id, m.id.replace(/^aa-/, ""), ...(priors.get(m.id)?.aliases ?? [])];
    for (const n of names) if (!byKey.has(key(n))) byKey.set(key(n), m.id);
  }

  const out: Record<string, SIScores> = {};
  for (const { id, name } of models) {
    const base = id.split(":")[0];
    const slugMatch = bySlug.get(base);
    const mid =
      (slugMatch && scores.has(slugMatch) ? slugMatch : undefined) ??
      [name, base.split("/").at(-1)!, base.replace("/", "-")]
        .map((n) => byKey.get(key(n)))
        .find(Boolean);
    if (mid) out[id] = scores.get(mid)!;
  }
  return out;
};
