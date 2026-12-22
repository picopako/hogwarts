// Volumetric distant pine geometry, organic foliage textures, and atmospheric
// alpine mountain & foliage shading for both desktop and stereo WebXR.

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 3-fin star (0°, 60°, 120°) with smooth 3D conical-dome vertex normals.
// One instance per tree (halving instance count vs 2 crossed quads) and
// zero X-seam lighting discontinuity because all fins share the same upward
// normal along the central axis and sweep smoothly outward on the flanks.
export function createPineGeometry(THREE) {
  const { BufferGeometry, Float32BufferAttribute } = THREE;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let fin = 0; fin < 3; fin++) {
    const angle = (fin * Math.PI) / 3;
    const cx = Math.cos(angle);
    const cz = Math.sin(angle);
    const base = fin * 4;

    // 4 corners: bottom-left, bottom-right, top-left, top-right
    const corners = [
      [-0.5, -0.5, 0, 0, -0.82, 0.28],
      [ 0.5, -0.5, 1, 0,  0.82, 0.28],
      [-0.5,  0.5, 0, 1, -0.48, 0.88],
      [ 0.5,  0.5, 1, 1,  0.48, 0.88],
    ];

    for (const [x, y, u, v, rSign, ny] of corners) {
      positions.push(x * cx, y, x * cz);
      const nx = rSign * cx;
      const nz = rSign * cz;
      const inv = 1 / Math.hypot(nx, ny, nz);
      normals.push(nx * inv, ny * inv, nz * inv);
      uvs.push(u, v);
    }

    indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

// Organic, multi-toned layered conifer texture with shadowed core and soft
// outer bough clusters (replacing sharp geometric triangles).
export function createPineTexture(THREE, seed = 71411, tone = 'highland') {
  const { CanvasTexture, SRGBColorSpace } = THREE;
  const rand = mulberry32(seed);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Subtle tapered trunk visible only through lower boughs
  const trunkGrad = ctx.createLinearGradient(123, 512, 133, 24);
  trunkGrad.addColorStop(0, '#4f3a29');
  trunkGrad.addColorStop(1, '#3b2c20');
  ctx.fillStyle = trunkGrad;
  ctx.beginPath();
  ctx.moveTo(121, 510);
  ctx.lineTo(135, 510);
  ctx.lineTo(130, 32);
  ctx.lineTo(126, 32);
  ctx.closePath();
  ctx.fill();

  const isMoon = tone === 'moon';
  const layers = 48;
  for (let row = 0; row < layers; row++) {
    const t = row / (layers - 1); // 0 = bottom, 1 = crown tip
    const y = 468 - t * 442;
    const crownProfile = Math.pow(1 - t * 0.92, 0.82) * (0.85 + 0.15 * Math.sin(t * 21));
    const maxSpan = (10 + 108 * crownProfile) * (0.86 + rand() * 0.28);
    const tufts = Math.max(5, Math.round(7 + 16 * crownProfile));

    for (let i = 0; i < tufts; i++) {
      const f = tufts === 1 ? 0 : (i / (tufts - 1)) * 2 - 1; // -1..1
      const edge = Math.abs(f);
      const jitter = (rand() - 0.5) * 0.18;
      const fx = Math.max(-1, Math.min(1, f + jitter));
      const x = 128 + fx * maxSpan;
      // Boughs droop gently outward
      const droop = edge * edge * (16 + 18 * crownProfile) + (rand() - 0.5) * 9;
      const by = y + droop;

      // Depth shading: darker shadowed interior core, brighter outer & upper tips
      const lum = (0.48 + 0.36 * edge + 0.28 * t + (rand() - 0.5) * 0.14);
      let r, g, b;
      if (isMoon) {
        r = Math.round(Math.min(255, 118 * lum));
        g = Math.round(Math.min(255, 152 * lum));
        b = Math.round(Math.min(255, 134 * lum));
      } else {
        r = Math.round(Math.min(255, 138 * lum));
        g = Math.round(Math.min(255, 168 * lum));
        b = Math.round(Math.min(255, 122 * lum));
      }

      const rx = (5.5 + 10.5 * crownProfile) * (0.72 + rand() * 0.55);
      const ry = rx * (0.52 + rand() * 0.34);
      const rot = fx * 0.45 + (rand() - 0.5) * 0.4;

      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.ellipse(x, by, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();

      // Fine outer needle spray for organic silhouette
      if (edge > 0.45 || t > 0.72) {
        const tipLum = Math.min(1.25, lum * 1.15);
        ctx.fillStyle = isMoon
          ? `rgb(${Math.round(126 * tipLum)},${Math.round(162 * tipLum)},${Math.round(142 * tipLum)})`
          : `rgb(${Math.round(148 * tipLum)},${Math.round(180 * tipLum)},${Math.round(130 * tipLum)})`;
        ctx.beginPath();
        ctx.ellipse(
          x + Math.sign(fx || 1) * rx * 0.38,
          by + ry * 0.18,
          rx * 0.58,
          ry * 0.52,
          rot + Math.sign(fx || 1) * 0.25,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }
  }

  // Soft apex spire
  ctx.fillStyle = isMoon ? '#8ba897' : '#a4bb8b';
  ctx.beginPath();
  ctx.moveTo(128, 10);
  ctx.quadraticCurveTo(136, 26, 133, 42);
  ctx.lineTo(123, 42);
  ctx.quadraticCurveTo(120, 26, 128, 10);
  ctx.fill();

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Smooth anti-aliased silhouettes (alphaToCoverage), volumetric crown AO,
// subtle directional sun wrap, and atmospheric depth integration.
export function enhanceFoliageMaterial(material, env, options = {}) {
  const {
    alphaTest = 0.34,
    isConifer = true,
    softenDistance = 260,
    key = 'volumetric-foliage',
  } = options;

  material.alphaTest = alphaTest;
  material.alphaToCoverage = true;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uEnvSun = env.sunDir;
    shader.uniforms.uEnvNight = env.night;
    shader.uniforms.uEnvDusk = env.dusk;

    shader.vertexShader =
      `varying vec2 vFoliageUv;\nvarying vec3 vFoliageWorldN;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vFoliageUv = uv;
         vec3 fN = normal;
         #ifdef USE_INSTANCING
           fN = mat3(instanceMatrix) * fN;
         #endif
         vFoliageWorldN = normalize(mat3(modelMatrix) * fN);`
      );

    shader.fragmentShader =
      `uniform vec3 uEnvSun;\nuniform float uEnvNight, uEnvDusk;\nvarying vec2 vFoliageUv;\nvarying vec3 vFoliageWorldN;\n` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float fCrown = clamp(vFoliageUv.y, 0.0, 1.0);
           float fRadial = clamp(abs(vFoliageUv.x - 0.5) * 2.0, 0.0, 1.0);
           // Soft self-occlusion inside the crown and near the trunk base
           float fAO = ${isConifer
             ? 'mix(0.46, 1.06, smoothstep(0.0, 0.85, fCrown)) * mix(0.80, 1.08, smoothstep(0.0, 0.85, fRadial))'
             : 'mix(0.62, 1.08, smoothstep(0.0, 0.9, fCrown)) * mix(0.86, 1.06, fRadial)'};
           // Wrapped 3D sunlight + cool sky bounce across the conical normal (linear space)
           vec3 fWorldN = normalize(vFoliageWorldN);
           float fSunWrap = clamp(dot(fWorldN, uEnvSun) * 0.55 + 0.45, 0.0, 1.0);
           vec3 fShadeTint = mix(vec3(0.52, 0.64, 0.80), vec3(1.06, 1.01, 0.90), fSunWrap);
           fShadeTint = mix(fShadeTint, mix(vec3(0.58, 0.46, 0.56), vec3(1.12, 0.72, 0.46), fSunWrap), uEnvDusk * 0.65);
           fShadeTint = mix(fShadeTint, vec3(0.68, 0.80, 1.02), uEnvNight * 0.75);
           diffuseColor.rgb *= fAO * fShadeTint * 0.86;`
        )
        .replace(
          '#include <fog_fragment>',
          `#if defined(USE_FOG) && defined(FOG_EXP2)
             // Match the mountain valley mist so distant conifers blend seamlessly
             // into the foothills without turning brighter than the slopes behind them.
             float fOptical = fogDensity * vFogDepth;
             float fScatter = 1.0 - exp(-fOptical * fOptical);
             gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(fScatter, 0.0, 0.92));
           #else
             #include <fog_fragment>
           #endif`
        );
  };
  material.customProgramCacheKey = () => key;
  return material;
}

// Partition distant instanced pines into angular sectors with tight bounding
// spheres so frustum culling discards ~60% of off-screen trees automatically.
export function addChunkedPines(THREE, parent, geometry, material, entries, sectorCount = 8, cx = 0, cz = 0) {
  const { InstancedMesh, Matrix4, Quaternion, Vector3, Color } = THREE;
  const buckets = Array.from({ length: sectorCount }, () => []);
  const twoPi = Math.PI * 2;
  for (const entry of entries) {
    const angle = Math.atan2(entry.z - cz, entry.x - cx);
    const idx = Math.floor((((angle % twoPi) + twoPi) % twoPi) / twoPi * sectorCount) % sectorCount;
    buckets[idx].push(entry);
  }

  const meshes = [];
  const mat = new Matrix4();
  const quat = new Quaternion();
  const pos = new Vector3();
  const scl = new Vector3();
  const up = new Vector3(0, 1, 0);
  const col = new Color();

  for (let s = 0; s < sectorCount; s++) {
    const list = buckets[s];
    if (!list.length) continue;
    const inst = new InstancedMesh(geometry, material, list.length);
    inst.name = `Distant pines · ${s}`;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      quat.setFromAxisAngle(up, e.rot);
      pos.set(e.x, e.y, e.z);
      scl.set(e.w, e.h, e.w);
      mat.compose(pos, quat, scl);
      inst.setMatrixAt(i, mat);
      col.copy(e.color);
      inst.setColorAt(i, col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    parent.add(inst);
    meshes.push(inst);
  }
  return meshes;
}

// Sculpted alpine mountain shading: world-space procedural crag/ridge normal
// perturbation, warm sunlit snow vs glacier-blue shadow contrast, organic
// gully snowlines, and soft height-stratified Rayleigh aerial perspective.
export function enhanceHighlandMaterial(material, env) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uEnvSun = env.sunDir;
    shader.uniforms.uEnvNight = env.night;
    shader.uniforms.uEnvDusk = env.dusk;

    shader.vertexShader =
      `varying vec3 cragP;\nvarying vec3 cragN;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         cragP = position;
         cragN = normal;`
      );

    shader.fragmentShader =
      `uniform vec3 uEnvSun;\nuniform float uEnvNight, uEnvDusk;\nvarying vec3 cragP;\nvarying vec3 cragN;\n` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float height = cragP.y;
           float mountain = smoothstep(18.0, 96.0, height);
           if (mountain > 0.0) {
             vec2 a = vec2(cragP.x + cragP.z * 0.752, cragP.y * 0.857 - cragP.z * 0.178);
             vec3 shale = texture2D(map, a * 0.013 + vec2(0.81, 0.416)).rgb;
             float vein = texture2D(map, a * 0.037).r;
             vec3 nBase = normalize(cragN);
             float angle = abs(nBase.y);

             // Eroded gullies and rock strata
             vec2 slopeUV = vec2(cragP.x * 0.76 - cragP.z * 0.64, cragP.y + 0.24 * cragP.x);
             vec2 warped = slopeUV * vec2(0.008, 0.0027) + vec2(shale.g * 0.19, vein * 0.24);
             float gully = texture2D(map, warped).g;
             float strata = texture2D(map, slopeUV * vec2(0.009, 0.046) + gully * 0.11).g;

             // World-space micro-relief normal perturbation (zero extra texture fetches)
             vec3 t1 = normalize(cross(nBase, vec3(0.001, 0.0, 1.0)));
             vec3 t2 = cross(nBase, t1);
             vec3 rockN = normalize(
               nBase +
               t1 * ((shale.r - 0.5) * 0.68 + (strata - 0.5) * 0.34) +
               t2 * ((vein - 0.5) * 0.62 + (gully - 0.5) * 0.46)
             );

             // Sculpted sun vs cool alpine sky-shadow lighting
             float ndl = dot(rockN, uEnvSun);
             float sunLit = smoothstep(-0.22, 0.72, ndl);
             float ridgeRim = smoothstep(0.15, 0.85, 1.0 - angle) * smoothstep(-0.05, 0.65, ndl);

             // Snowline sits slightly lower in sheltered gullies and cooler shaded faces
             float relief = height + 62.0 * angle + 44.0 * vein + 34.0 * shale.g + 56.0 * (gully - 0.46) + 14.0 * (1.0 - sunLit);
             float width = clamp(fwidth(relief), 4.0, 18.0);
             float snow = smoothstep(254.0 - width, 286.0 + width, relief);
             snow *= smoothstep(0.14, 0.66, angle + shale.r * 0.28 + gully * 0.12);

             // Exposed Highland rock (linear space): deep cool slate shadows vs warm sunlit granite
             vec3 basin = vec3(0.085, 0.118, 0.105) * (0.42 + shale.g * 1.15);
             vec3 rockBase = mix(basin, vec3(0.24, 0.21, 0.18), smoothstep(42.0, 152.0, height));
             float rockDetail = 0.24 + 0.56 * shale.r + 0.46 * vein + 0.44 * strata;
             vec3 rockShadow = mix(vec3(0.24, 0.36, 0.58), vec3(0.36, 0.48, 0.68), gully);
             vec3 rockSun = mix(vec3(1.12, 1.04, 0.94), vec3(1.22, 0.78, 0.52), uEnvDusk * 0.75);
             vec3 crag = rockBase * rockDetail * mix(rockShadow, rockSun, sunLit);

             // Alpine snow (linear space): warm ivory sunlit slopes vs rich glacier-blue shadows
             vec3 snowShadow = mix(vec3(0.20, 0.34, 0.62), vec3(0.32, 0.34, 0.56), uEnvDusk * 0.6);
             vec3 snowSun = mix(vec3(1.04, 0.99, 0.93), vec3(1.16, 0.76, 0.48), uEnvDusk * 0.72);
             float snowShade = clamp(sunLit * 0.78 + angle * 0.14 + gully * 0.12 + ridgeRim * 0.10, 0.0, 1.0);
             vec3 frost = mix(snowShadow, snowSun, snowShade);
             frost *= 0.88 + 0.16 * strata;

             vec3 highland = mix(crag, frost, snow);
             diffuseColor.rgb = mix(diffuseColor.rgb, highland, mountain * 0.88);
           }`
        )
        .replace(
          '#include <fog_fragment>',
          `#if defined(USE_FOG) && defined(FOG_EXP2)
             // Height-stratified aerial perspective (linear space): valley mist pools low while
             // distant peaks pick up a gentle Rayleigh sky veil so ridges sit naturally in the air.
             float alpine = smoothstep(46.0, 225.0, cragP.y);
             float haze = 1.0 - smoothstep(0.0015, 0.0039, fogDensity);
             float valleyDepth = fogDensity * vFogDepth * (1.0 - 0.44 * alpine * haze);
             float valleyScatter = 1.0 - exp(-valleyDepth * valleyDepth);

             float aerial = (1.0 - exp(-vFogDepth * 0.00038)) * smoothstep(520.0, 1850.0, vFogDepth);
             vec3 dayAir = mix(vec3(0.26, 0.40, 0.58), vec3(0.72, 0.34, 0.18), uEnvDusk);
             vec3 nightAir = vec3(0.03, 0.05, 0.10);
             vec3 skyVeil = mix(dayAir, nightAir, uEnvNight);

             // Subtle warm forward-scattering glow when looking toward the sun
             vec3 viewDirW = normalize(cragP - cameraPosition);
             float sunGlow = pow(max(0.0, dot(viewDirW, uEnvSun)), 5.0) * (1.0 - uEnvNight);
             skyVeil += mix(vec3(0.18, 0.15, 0.10), vec3(0.36, 0.16, 0.06), uEnvDusk) * sunGlow * 0.45;

             vec3 atmoColor = mix(fogColor, skyVeil, alpine * 0.52 * haze);
             float totalScatter = clamp(max(valleyScatter, aerial * (0.34 + 0.18 * alpine) * haze), 0.0, 0.86);
             gl_FragColor.rgb = mix(gl_FragColor.rgb, atmoColor, totalScatter);
           #else
             #include <fog_fragment>
           #endif`
        );
  };
  material.customProgramCacheKey = () => 'highland-alpine-v2';
  return material;
}

// Lightweight sculpted moonlit snow-ridge shader for the night mountain pass (q9)
export function enhanceMoonlitRidgeMaterial(material, env) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uEnvSun = env.sunDir;
    shader.uniforms.uEnvNight = env.night;
    shader.vertexShader =
      `varying vec3 mRidgeP;\nvarying vec3 mRidgeN;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         mRidgeP = position;
         mRidgeN = normal;`
      );
    shader.fragmentShader =
      `uniform vec3 uEnvSun;\nuniform float uEnvNight;\nvarying vec3 mRidgeP;\nvarying vec3 mRidgeN;\n` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           vec3 rn = normalize(mRidgeN);
           float rWave = sin(mRidgeP.x * 0.055 + mRidgeP.z * 0.042) * cos(mRidgeP.y * 0.085 - mRidgeP.x * 0.031);
           float rStrata = sin(mRidgeP.y * 0.19 + rWave * 2.2) * 0.5 + 0.5;
           float rLit = smoothstep(-0.25, 0.78, dot(rn, uEnvSun) + rWave * 0.22);
           float rSnow = smoothstep(95.0, 165.0, mRidgeP.y + rWave * 18.0);
           vec3 rCool = mix(vec3(0.46, 0.58, 0.78), vec3(1.12, 1.15, 1.22), rLit);
           diffuseColor.rgb *= mix(0.76 + 0.34 * rStrata, 0.88 + 0.18 * rStrata, rSnow) * rCool;`
        )
        .replace(
          '#include <fog_fragment>',
          `#if defined(USE_FOG) && defined(FOG_EXP2)
             float mAlpine = smoothstep(35.0, 175.0, mRidgeP.y);
             float mOptical = fogDensity * vFogDepth * (1.0 - 0.25 * mAlpine);
             float mScatter = 1.0 - exp(-mOptical * mOptical);
             float mAerial = (1.0 - exp(-vFogDepth * 0.0005)) * smoothstep(220.0, 1100.0, vFogDepth);
             gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(max(mScatter, mAerial * 0.52), 0.0, 0.92));
           #else
             #include <fog_fragment>
           #endif`
        );
  };
  material.customProgramCacheKey = () => 'moonlit-ridge-v2';
  return material;
}
