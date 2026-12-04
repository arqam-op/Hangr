// Claude-powered stylist. Falls back to the rule engine when no API key is configured or a call fails.
import Anthropic from '@anthropic-ai/sdk';
import { suggest } from './stylist.js';
import { COLORS, TYPES, SEASONS } from './colors.js';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-5-5';
export const aiEnabled = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
let client;
const getClient = () => (client ??= new Anthropic());

async function ask({ system, content, schema, maxTokens = 4000 }) {
  const res = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    system,
    messages: [{ role: 'user', content }],
  });
  if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') throw new Error(`AI stopped: ${res.stop_reason}`);
  const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('');
  return JSON.parse(text);
}

const brief = i => ({ id: i.id, owner: i.owner ? i.owner.name : 'me', name: i.name, type: i.type, color: i.color, season: i.season, brand: i.brand || undefined });

/** Pairing suggestions. Same return shape as stylist.suggest(). */
export async function aiSuggest(args) {
  const fallback = suggest(args);
  if (!aiEnabled() || !args.candidates.length) return fallback;
  const { selected, candidates, season, tempC, occasion } = args;
  const pool = candidates.filter(c => !selected.some(s => s.id === c.id)).slice(0, 150);
  const schema = {
    type: 'object', additionalProperties: false, required: ['suggestions', 'tip'],
    properties: {
      suggestions: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['itemId', 'slot', 'reason'], properties: { itemId: { type: 'integer' }, slot: { type: 'string' }, reason: { type: 'string' } } } },
      tip: { type: 'string' },
    },
  };
  try {
    const out = await ask({
      system: 'You are a warm, practical personal stylist inside a virtual closet app. Recommend pieces that pair well with the look being built, using color theory, season, weather and occasion. Only recommend item ids from the candidate list. Items owned by friends can be suggested as pieces to borrow; mention the friend by name in the reason. Keep each reason under 18 words.',
      content: `Current look on the canvas:\n${JSON.stringify(selected.map(brief))}\n\nCandidates:\n${JSON.stringify(pool.map(brief))}\n\nContext: season=${season || 'unknown'}, temperature=${tempC ?? 'unknown'}°C, occasion=${occasion || 'everyday'}.\nSuggest up to 8 pieces covering the slots the look is still missing (for example bottom, shoes, outerwear, bag, accessory), best first, plus one short styling tip.`,
      schema,
    });
    const valid = new Set(pool.map(c => c.id));
    const suggestions = out.suggestions.filter(s => valid.has(s.itemId)).slice(0, 8);
    if (!suggestions.length) return fallback;
    return { suggestions, tip: out.tip, source: 'claude' };
  } catch (e) {
    console.warn('[ai] suggest failed, using rules:', e.message);
    return fallback;
  }
}

/** Read a garment photo and propose tags. Returns null when AI is off. */
export async function aiTag(imageBase64, mediaType) {
  if (!aiEnabled()) return null;
  const schema = {
    type: 'object', additionalProperties: false, required: ['name', 'type', 'color', 'season', 'brand'],
    properties: {
      name: { type: 'string' },
      type: { type: 'string', enum: TYPES },
      color: { type: 'string', enum: Object.keys(COLORS) },
      season: { type: 'string', enum: SEASONS },
      brand: { type: 'string' },
    },
  };
  try {
    return await ask({
      system: 'You catalog clothing photos for a virtual closet. Name the garment in 2-4 words (e.g. "Linen camp shirt"), pick its type, main color and best season. Use season "all" for year-round pieces. Set brand only if a logo or label is clearly legible, otherwise an empty string.',
      content: [
        { type: 'image', source: { type: 'base64', media_type: mediaType, data: imageBase64 } },
        { type: 'text', text: 'Tag this item.' },
      ],
      schema,
      maxTokens: 1500,
    });
  } catch (e) {
    console.warn('[ai] tag failed:', e.message);
    return null;
  }
}
