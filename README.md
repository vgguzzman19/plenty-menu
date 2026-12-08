# Plenty

Landing page de **Plenty**, healthy brunch & lunch en Platja d'Aro (Costa Brava).

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- GSAP + ScrollTrigger para el recorrido de scroll (cargado solo en el cliente)
- CSS propio con tokens, fuentes Fraunces e Inter autoalojadas en `public/fonts`
- Playwright + axe-core para verificación visual y WCAG 2.2

## Desarrollo

```bash
npm install
npm run dev       # http://localhost:3000
```

## Verificación

```bash
npx playwright install chromium
node scripts/verify.mjs        # escritorio, portátil, móvil, movimiento reducido, axe
```

Las capturas se escriben en `shots/` (no versionado).

## Despliegue (Dokploy + Nixpacks + Traefik)

- Build automático con Nixpacks (`nixpacks.toml`, Node 22).
- Arranque: `npm run start -- -p 3000` (puerto interno 3000).
- Traefik publica el dominio configurado en Dokploy con certificado de Let's Encrypt.
- Auto-deploy: Dokploy escucha los pushes a `Main` en GitHub.

## Contenido pendiente del cliente

- Fotografías reales del local, los platos y el equipo. Las actuales son imágenes de
  apoyo de Unsplash y se declaran como tales en el informe de entrega.
- Horarios y precios definitivos. Los impresos ahora llevan `data-assumed` y deben
  sustituirse por los reales.
- Dirección exacta (calle). Se muestra solo el municipio y la comarca.
- Canal de reservas definitivo: hoy los botones abren el Instagram del brief.
