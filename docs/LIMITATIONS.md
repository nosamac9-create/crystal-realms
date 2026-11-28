# Known limitations and next steps

## Limitations
- **Frontend only.** No backend, database, real AI, real authentication or real multiplayer; all of those are simulated (see `SIMULATED_VS_IMPLEMENTED.md`). Progress lives in the browser's `localStorage`.
- **Facial animation.** Faces don't blink or change expression; emotion is carried by body gestures (cheer, think, no, yes). Blend-shape faces would need a different base character set.
- **Gesture set.** There is no dedicated wave or clap clip in the CC0 library; "wave" uses the interact clip and "clap" uses the nod.
- **Clothing variety.** Outfits are mixed from two CC0 garment families (peasant and ranger) and recoloured, so silhouettes repeat across villagers.
- **Kit architecture.** All six countries use the same modular European village kit with different palettes, storeys and materials. The desert and lagoon would benefit from adobe and stilt-house pieces that the free kit doesn't include.
- **Terrain textures** are photo-sourced (BabylonJS, CC BY 4.0) and slightly more realistic than the stylized props.
- **Performance.** Foliage is the main cost. Smooth on a laptop GPU; on older tablets use `?q=low`. In software rendering (no GPU) frames are slow.
- **Bundle size.** About 5.4 MB of JavaScript (Rapier embeds its WASM) plus ~24 MB of assets, loaded per scene.
- **Requirement IDs** in `TRACEABILITY.md` follow the IDs annotated in the code from the G13 report; re-check them against the final report numbering before submission.

## Next steps
1. Hook the mock agents to a real backend (accounts, learner model, LLM-generated missions with instructor review).
2. Add adobe/stilt architecture pieces and a few hero landmarks per country.
3. Facial blend shapes or a 2-frame eye/mouth swap for dialogue.
4. Level-of-detail impostors for distant trees.
5. Real-time multiplayer for escape rooms.
