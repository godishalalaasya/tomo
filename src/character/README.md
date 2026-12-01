# Character animation adapter

Views render the companion through `AnimationAdapter` from
`src/character/AnimationAdapter.tsx`. The adapter receives:

- `mood`: `idle | happy | sleepy | thinking | encouraging | celebrating`
- `reducedMotion`: when true, renderers must avoid large or looping movement
- `className`: layout hook used by the surrounding view

The current `SvgCharacterAdapter` is the Phase 1 renderer. To add a sprite
sheet or Rive:

1. Implement `CharacterAnimationAdapter` from `src/character/types.ts`.
2. Map every mood (or fall back to `idle`) and respect `reducedMotion`.
3. Change the default adapter in `AnimationAdapter.tsx`.
4. Keep the SVG renderer available as a fallback.

Stunts are deliberately outside this adapter: they are short, event-driven
overlays (flip, charge, victory pose) and must be skipped when reduced motion
is enabled, during focus sessions, fullscreen apps, quiet hours, or DND.

No view imports a renderer directly, so art can be replaced without changing
layout or behavior.
