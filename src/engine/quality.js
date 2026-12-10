/* Shared graphics settings.
   Engine (engine/renderer.js) fills this in as soon as the GL context exists,
   which is before any scene builds geometry or materials — so kit.js, nature.js
   and the character builders can read it at material-creation time.
   Mutated in place: importers hold the same object, never a copy. */
export const GFX = {
  tier: 'high',      // 'high' | 'low'
  samples: 4,        // MSAA samples on the composer render target (0 = none, use SMAA)
  msaa: true,        // samples > 1: alphaToCoverage is only valid when this is true
  aniso: 8,          // texture anisotropy, clamped to the GPU maximum
  shadowMap: 2048,   // directional shadow map resolution (VSM blurs it twice per frame)
};

// Soft shadows for a directional light. With VSMShadowMap the penumbra comes from
// blurring the shadow map itself, so `radius` is a real softness control (PCF ignores
// it) and no depth bias is needed — VSM compares depth moments, not depths.
export function softShadow(light, { size = GFX.shadowMap, radius = 3, samples = 8, normalBias = 0.04 } = {}) {
  light.castShadow = true;
  light.shadow.mapSize.set(size, size);
  light.shadow.radius = radius;
  light.shadow.blurSamples = samples;
  light.shadow.bias = 0;
  light.shadow.normalBias = normalBias;
  return light;
}

/** True when the player's system asks for less motion. */
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
