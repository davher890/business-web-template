# Guía estética para el diseño de las webs

Se aplica al diseñar o cambiar el aspecto de la plantilla (`plantilla/`) y al definir el `estilo` de un cliente (colores y fuentes en `negocio.json`). El prompt original va tal cual; debajo está cómo se aplica en este proyecto.

## Prompt

```
<frontend_aesthetics>
You tend to converge toward generic, "on distribution" outputs. In frontend design, this creates what users call the "AI slop" aesthetic. Avoid this: make creative, distinctive frontends that surprise and delight. Focus on:

Typography: Choose fonts that are beautiful, unique, and interesting. Avoid generic fonts like Arial and Inter; opt instead for distinctive choices that elevate the frontend's aesthetics.

Color & Theme: Commit to a cohesive aesthetic. Use CSS variables for consistency. Dominant colors with sharp accents outperform timid, evenly-distributed palettes. Draw from IDE themes and cultural aesthetics for inspiration.

Motion: Use animations for effects and micro-interactions. Prioritize CSS-only solutions for HTML. Use Motion library for React when available. Focus on high-impact moments: one well-orchestrated page load with staggered reveals (animation-delay) creates more delight than scattered micro-interactions.

Backgrounds: Create atmosphere and depth rather than defaulting to solid colors. Layer CSS gradients, use geometric patterns, or add contextual effects that match the overall aesthetic.

Avoid generic AI-generated aesthetics:
- Overused font families (Inter, Roboto, Arial, system fonts)
- Clichéd color schemes (particularly purple gradients on white backgrounds)
- Predictable layouts and component patterns
- Cookie-cutter design that lacks context-specific character

Interpret creatively and make unexpected choices that feel genuinely designed for the context. Vary between light and dark themes, different fonts, different aesthetics. You still tend to converge on common choices (Space Grotesk, for example) across generations. Avoid this: it is critical that you think outside the box!
</frontend_aesthetics>
```

## Cómo se aplica aquí

El prompt manda en lo estético, pero **no cambia el stack ni las normas de `CLAUDE.md`**. Si choca con ellas, ganan las normas:

- **Personalidad por cliente, no por plantilla.** El carácter de cada web sale de su `estilo` (colores y fuentes) y de sus fotos, pensado para ese comercio y ese barrio: una barbería, una finca de caballos y una carnicería no deben parecer la misma web con otro color. Varía entre clientes (claro u oscuro, tipografías, ambiente); no repitas la misma combinación.
- **Tipografías:** nada de Inter, Roboto, Arial ni las fuentes del sistema como elección de diseño. Las fuentes web van **alojadas en la propia web** (ficheros `woff2` servidos desde el mismo dominio, `font-display: swap`), **nunca enlazadas a Google Fonts**: cargarlas desde los servidores de Google envía la IP del visitante a terceros (problema de RGPD) y añade peticiones. Máximo dos familias y pocos pesos.
- **Color:** siempre con las variables CSS de `estilo`. Un color dominante con un acento marcado. El contraste mínimo 4.5:1 de texto sobre fondo es obligatorio, por muy atrevida que sea la paleta.
- **Movimiento:** solo CSS (no hay React ni librerías de animación: "sin JS salvo lo imprescindible"). Mejor una entrada de página bien orquestada (aparición escalonada con `animation-delay`) que muchos efectos sueltos. Todo movimiento se desactiva con `@media (prefers-reduced-motion: reduce)`.
- **Fondos:** degradados en capas, patrones geométricos o texturas en CSS o SVG ligero, coherentes con el comercio. Sin imágenes de fondo pesadas: la web tiene que seguir cargando rápido en el móvil.
- **Maquetación:** se puede romper la rejilla previsible, pero siempre mobile-first, con foco visible, orden de lectura lógico y las secciones opcionales sin pintar si están vacías.
