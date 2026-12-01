/**
 * Model pricing catalog (USD per 1M tokens: [input, output]) matching Server/monitoring/pricing.py.
 */

const MODEL_PRICING_PER_1M: Record<string, [number, number]> = {
  // Cerebras
  "cerebras/gpt-oss-120b": [0.35, 0.75],
  "cerebras/llama-3.3-70b": [0.85, 1.20],
  "cerebras/llama3.1-8b": [0.10, 0.10],
  "cerebras/qwen-3-32b": [0.40, 0.80],
  "cerebras/qwen-3-235b-a22b": [0.60, 1.20],
  // Groq
  "groq/openai/gpt-oss-120b": [0.15, 0.75],
  "groq/openai/gpt-oss-20b": [0.075, 0.30],
  "groq/llama-3.3-70b-versatile": [0.59, 0.79],
  "groq/llama-3.1-8b-instant": [0.05, 0.08],
  "groq/qwen/qwen3-32b": [0.29, 0.59],
  // DeepInfra
  "deepinfra/openai/gpt-oss-120b": [0.10, 0.40],
  "deepinfra/openai/gpt-oss-20b": [0.04, 0.15],
  "deepinfra/qwen/qwen3-32b": [0.10, 0.30],
  "deepinfra/qwen/qwen3.5-9b": [0.05, 0.15],
  "deepinfra/qwen/qwen2.5-72b-instruct": [0.23, 0.40],
  "deepinfra/meta-llama/llama-3.3-70b-instruct": [0.23, 0.40],
  // OpenRouter
  "openrouter/meta-llama/llama-3.3-70b-instruct": [0.12, 0.30],
  "openrouter/openai/gpt-oss-120b": [0.15, 0.60],
  // Gemini
  "gemini/gemini-3.8-flash": [0.15, 0.60],
  "gemini/gemini-2.5-flash": [0.15, 0.60],
  "gemini/gemini-2.5-flash-lite": [0.10, 0.40],
  "gemini/gemini-2.5-pro": [1.25, 10.00],
  "gemini/gemini-2.0-flash": [0.10, 0.40],
  // OpenAI
  "openai/gpt-4o-mini": [0.15, 0.60],
  "openai/gpt-4o": [2.50, 10.00],
  "openai/gpt-4.1-mini": [0.40, 1.60],
  "openai/gpt-4.1": [2.00, 8.00],
  // Anthropic
  "anthropic/claude-3-5-sonnet-20241022": [3.00, 15.00],
  "anthropic/claude-3-5-haiku-20241022": [0.80, 4.00],
  "anthropic/claude-sonnet-4-20250514": [3.00, 15.00],
  // Fallbacks
  "gpt-oss-120b": [0.20, 0.60],
  "openai/gpt-oss-120b": [0.15, 0.60],
  "openai/gpt-oss-20b": [0.075, 0.30],
  "qwen/qwen3-32b": [0.10, 0.30],
  "qwen/qwen3.5-9b": [0.05, 0.15],
  "meta-llama/llama-3.3-70b-instruct": [0.20, 0.40],
  "gemini-3.8-flash": [0.15, 0.60],
  "gpt-4o-mini": [0.15, 0.60],
};

const PROVIDER_DEFAULT_PRICING: Record<string, [number, number]> = {
  cerebras: [0.35, 0.75],
  groq: [0.15, 0.75],
  deepinfra: [0.10, 0.40],
  openrouter: [0.20, 0.60],
  gemini: [0.15, 0.60],
  openai: [0.50, 1.50],
  anthropic: [3.00, 15.00],
  azure: [0.50, 1.50],
};

const GLOBAL_FALLBACK: [number, number] = [0.25, 0.75];

export function normalizeProvider(provider?: string | null): string {
  let p = (provider || "").trim().toLowerCase();
  if (p.startsWith("llm.")) p = p.slice(4);
  return p || "unknown";
}

export function getModelRatesPer1M(provider?: string | null, model?: string | null): [number, number] {
  const prov = normalizeProvider(provider);
  const mod = (model || "").trim().toLowerCase();
  if (mod.endsWith(":free")) return [0, 0];

  const candidates: string[] = [];
  if (prov !== "unknown" && mod) {
    candidates.push(`${prov}/${mod}`);
    if (mod.includes("/")) {
      candidates.push(`${prov}/${mod.split("/", 2)[1]}`);
    }
  }
  if (mod) {
    candidates.push(mod);
    if (mod.includes("/")) {
      candidates.push(mod.split("/", 2)[1]);
    }
  }

  for (const key of candidates) {
    if (MODEL_PRICING_PER_1M[key]) return MODEL_PRICING_PER_1M[key];
  }

  if (prov !== "unknown" && mod) {
    const prefix = `${prov}/`;
    let bestKey: string | null = null;
    for (const key of Object.keys(MODEL_PRICING_PER_1M)) {
      if (key.startsWith(prefix) && mod.startsWith(key.slice(prefix.length))) {
        if (!bestKey || key.length > bestKey.length) bestKey = key;
      }
    }
    if (bestKey) return MODEL_PRICING_PER_1M[bestKey];
  }

  if (PROVIDER_DEFAULT_PRICING[prov]) return PROVIDER_DEFAULT_PRICING[prov];
  return GLOBAL_FALLBACK;
}

export function calculateCostUsd(
  provider: string | null | undefined,
  model: string | null | undefined,
  promptTokens: number,
  completionTokens: number
): number {
  const [inRate, outRate] = getModelRatesPer1M(provider, model);
  const inToks = Math.max(0, Number(promptTokens || 0));
  const outToks = Math.max(0, Number(completionTokens || 0));
  const total = (inToks / 1_000_000) * inRate + (outToks / 1_000_000) * outRate;
  return Number(total.toFixed(8));
}

export function formatCostUsd(cost?: number | null): string {
  const val = Number(cost || 0);
  if (val <= 0) return "$0.00";
  if (val < 0.0001) return `$${val.toFixed(6)}`;
  if (val < 0.01) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(2)}`;
}
