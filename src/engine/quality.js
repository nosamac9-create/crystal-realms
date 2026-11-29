/* Shared graphics settings.
   Engine (engine/renderer.js) fills this in as soon as the GL context exists,
   which is before any scene builds geometry or materials — so kit.js, nature.js
   and the character builders can read it at material-creation time.
   Mutated in place: importers hold the same object, never a copy. */
export const GFX = {
  tier: 'high',      // 'high' | 'low'
  samples: 0,        // MSAA samples on the composer render target (0 = none, use SMAA)
  msaa: false,       // samples > 1: alphaToCoverage is only valid when this is true
  aniso: 8,          // texture anisotropy, clamped to the GPU maximum
  shadowMap: 2048,   // directional shadow map resolution
};
