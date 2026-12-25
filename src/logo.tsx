import { LOGO_BOX, LOGO_PATHS } from './logoPaths';

/** The full logo: tile, "Mash" and the qaf. `height` is the tile's height. Anything that shows it must be labelled "Mashq". */
export function Logo({ height = 32 }: { height?: number }) {
  return (
    <svg class="logo" height={height} viewBox={`${LOGO_BOX.x} ${LOGO_BOX.y} ${LOGO_BOX.width} ${LOGO_BOX.height}`} aria-hidden="true">
      {LOGO_PATHS.map(([token, d]) => (
        <path key={d} fill={`var(${token})`} d={d} />
      ))}
    </svg>
  );
}
