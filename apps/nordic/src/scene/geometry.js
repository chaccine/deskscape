import * as THREE from 'three';

/**
 * Creates a smooth rounded/beveled box centered at (0, 0, 0) using ExtrudeGeometry.
 * Guarantees soft specular highlights along every edge (never sharp primitive cubes).
 */
export function createRoundedBox(width, height, depth, radius = 0.04, bevel = 0.014, curveSegments = 8) {
  const r = Math.min(radius, width * 0.45, height * 0.45);
  const b = Math.min(bevel, depth * 0.35, r * 0.8);
  const w = Math.max(0.002, width - b * 2);
  const h = Math.max(0.002, height - b * 2);
  const innerDepth = Math.max(0.002, depth - b * 2);
  const cr = Math.min(r, w * 0.45, h * 0.45);

  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;

  shape.moveTo(x + cr, y);
  shape.lineTo(x + w - cr, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + cr);
  shape.lineTo(x + w, y + h - cr);
  shape.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
  shape.lineTo(x + cr, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - cr);
  shape.lineTo(x, y + cr);
  shape.quadraticCurveTo(x, y, x + cr, y);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a beveled flat horizontal slab (rounded in X-Z plane, beveled along Y).
 * Ideal for desktop surfaces, desk mats, coasters, and wooden bases.
 */
export function createRoundedSlab(width, thickness, depth, cornerRadius = 0.08, bevel = 0.018) {
  const geom = createRoundedBox(width, depth, thickness, cornerRadius, bevel, 12);
  geom.rotateX(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a smooth lathe-turned geometry from an array of [radius, y] control points.
 */
export function createLatheFromProfile(points, segments = 28) {
  const vec2 = points.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y));
  const geom = new THREE.LatheGeometry(vec2, segments);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a smooth organic botanical leaf geometry (slightly cupped).
 */
export function createLeafGeometry(length = 0.14, width = 0.062) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.75, length * 0.25, width * 0.8, length * 0.75, 0, length);
  shape.bezierCurveTo(-width * 0.8, length * 0.75, -width * 0.75, length * 0.25, 0, 0);

  const geom = new THREE.ShapeGeometry(shape, 10);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / length;
    // Gentle organic arch and cup
    const z = Math.sin(t * Math.PI) * 0.014 - Math.abs(x) * 0.12;
    pos.setZ(i, z);
  }
  geom.computeVertexNormals();
  return geom;
}
