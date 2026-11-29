# Public site motion

The public layout owns the motion provider. Dashboard pages, the shared navigation, the footer, and the logo do not import the public motion kit. The navbar logo ring uses a small CSS animation requested separately; it stops when reduced motion is preferred.

## Motion guidelines

- Use `Reveal` for one section heading or block, and `RevealGroup` with `RevealItem` for short card collections. Use `HoverLift` for pointer hover and `PressScale` for tactile buttons. `Presence` swaps short result content.
- Ease: `[0.22, 1, 0.36, 1]`; entrance: 0.58 seconds; stagger: 0.07 seconds; movement: 20px on desktop and 10px below 640px. Entrances below the fold run once at 25% visibility.
- Keep the first screen readable immediately. Animate only opacity and transform, avoid moving large images, and never delay focus or navigation.
- Reduced motion renders the final static state. Focus rings and accessible text remain available throughout.
- Do not animate dashboard views, the cart drawer, or the Waste Guide scroll cards through this kit. Do not add spring, parallax, rotation, or layout animation to content sections.
