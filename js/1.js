/*
 * ============================================================================
 * 白底全息等高线地形背景 (White-Background Holographic Terrain)
 * ============================================================================
 * 【调参指南】
 * 1. 直接修改下方 CONFIG 里的数值保存并刷新网页即可生效；
 * 2. 在网页上按键盘 【G】 键，可随时呼出/隐藏右上角「中文实时滑块调参面板」，
 *    边拖滑块边看实时效果，调满意后点击面板底部「复制 CONFIG 代码」粘贴回此处即可！
 * 3. 在网页空白处【双击鼠标】，可立即手动切换到下一个机位视角。
 * ============================================================================
 */

const CONFIG = {
  // ---------------- 1. 条带粗细与等高线外观 ----------------
  ribbonWidth: 0.02,          // 彩色主条带基础宽度（推荐 0.04 ~ 0.30，越大条带越宽）
  ribbonPulseWidth: 0.11,     // 条带随能量脉冲额外加宽的幅度（推荐 0.0 ~ 0.20，0 为不随脉冲变宽）
  contourDensity: 4.6,        // 等高线层数密集度（推荐 2.5 ~ 12.0，越小条带越疏越宽，越大越密越细）
  subContourCount: 5,         // 每两条彩色主带之间的细灰副等高线条数（整数 0 ~ 8，0 为隐藏细线）
  subContourOpacity: 0.35,    // 细副等高线的清晰度/不透明度（推荐 0.0 ~ 0.75）
  ribbonGlow: 0.28,           // 彩色条带边缘柔和光晕强度（推荐 0.0 ~ 0.65）

  // ---------------- 2. 流动与脉动速度节律 ----------------
  terrainFlowSpeed: 0.054,    // 地形整体向前推进的速度（推荐 0.005 ~ 0.10，越小越慢）
  hillMorphSpeed: 0.022,      // 山峰自身缓慢起伏变形的速度（推荐 0.0 ~ 0.04）
  contourClimbSpeed: 0.036,   // 等高线沿山坡持续爬升的速度（推荐 0.0 ~ 0.15）
  contourBreathAmp: 0.075,    // 等高线「呼吸式」往复脉动的幅度（推荐 0.0 ~ 0.15）
  contourBreathSpeed: 1.1,    // 等高线呼吸脉动的频率快慢（推荐 0.15 ~ 2.5）
  colorFlowSpeed: 0.002,      // 颜色与亮暗脉冲沿线条流动的速度（推荐 0.005 ~ 0.12）

  // ---------------- 3. 地形高低起伏形态 ----------------
  elevationScale: 2.05,       // 地形整体高低落差（推荐 0.8 ~ 3.5，越小地形越平缓、液态色块越大）
  valleyDepth: 0.4,           // 主峡谷沟壑深度（推荐 0.10 ~ 0.80）
  detailScale: 0.3,           // 小山脊 S 型弯曲褶皱丰富度（推荐 0.05 ~ 0.45）

  // ---------------- 4. 色彩风格 ----------------
  saturation: 0.5,            // 彩色条带峰值饱和度（0.30 ~ 1.0）
  lightness: 0.58,            // 彩色条带核心明度（推荐 0.38 ~ 0.65；白底上数值越小颜色越浓郁，越大越浅粉）
  hueScale: 0.72,             // 彩虹色跨度（推荐 0.15 ~ 1.5；越小越趋于单一色系，越大彩虹色越丰富）
  hueOffset: 0.32,            // 主色相偏移（0.0 ~ 1.0；当 hueScale 调小时，可拖动它选定专属蓝紫/青绿/粉橙色系）

  // ---------------- 5. 视角景深虚化 & 多机位切换 ----------------
  bokehStrength: 1.6,         // 光学景深虚化倍率（0.0 为关闭虚化，推荐 0.4 ~ 2.2）
  autoFocusBreath: 1.65,      // 镜头自动呼吸变焦幅度（0.0 为固定焦点，推荐 0.5 ~ 2.5）
  autoSwitchView: true,       // 是否自动轮换 4 个机位视角（true 开启 / false 锁定当前视角）
  viewSwitchIntervalSec: 13,  // 多视角自动切换间隔（秒，推荐 6 ~ 20）
  defaultViewIndex: 0,        // 初始默认机位（0: 中央峡谷纵深, 1: 高空俯视等高岛, 2: 斜向山脊, 3: 倾斜航拍）

  // ---------------- 6. 鼠标交互与调试面板 ----------------
  mouseParallax: 1,           // 鼠标移动 3D 视差强度（推荐 0.0 ~ 2.2）
  mouseRipple: 0.2,           // 鼠标滑过局部地形隆起高度（推荐 0.0 ~ 0.50）
  showDebugPanel: false       // 是否默认打开右上角中文调参面板（也可随时在网页按键盘 G 键开关）
};

(function () {
  function initHolographicTerrain() {
    const holder = document.getElementById('sketch-holder');
    if (!holder) return;

    holder.innerHTML = '';

    const canvas = document.createElement('canvas');
    Object.assign(canvas.style, {
      position: 'fixed',
      top: '0',
      left: '0',
      width: '100vw',
      height: '100vh',
      display: 'block',
      zIndex: '1',
      pointerEvents: 'none'
    });
    holder.appendChild(canvas);

    const gl = canvas.getContext('webgl', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance'
    });
    if (!gl) return;

    const derivExt = gl.getExtension('OES_standard_derivatives');
    const uintExt = gl.getExtension('OES_element_index_uint');

    const MAX_DEPTH = 16.0;

    // =========================================================================
    // PASS 1: 3D Terrain Shader (all tunable via CONFIG uniforms)
    // =========================================================================
    const terrainVertSrc = `
      precision highp float;
      attribute vec2 aGrid;

      uniform float uTime;
      uniform vec3 uCamPos;
      uniform vec3 uCamRight;
      uniform vec3 uCamUp;
      uniform vec3 uCamForward;
      uniform float uAspect;
      uniform vec2 uMouseWorld;
      uniform float uMouseActive;

      uniform float uTerrainFlowSpeed;
      uniform float uHillMorphSpeed;
      uniform float uElevationScale;
      uniform float uValleyDepth;
      uniform float uDetailScale;
      uniform float uMouseRipple;

      varying float vElevation;
      varying vec2 vWorldXZ;
      varying float vViewZ;
      varying vec2 vGrid;

      vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
      vec2 fade(vec2 t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

      float getPerlinNoise2d(vec2 P) {
        vec4 Pi = floor(P.xyxy) + vec4(0.0, 0.0, 1.0, 1.0);
        vec4 Pf = fract(P.xyxy) - vec4(0.0, 0.0, 1.0, 1.0);
        Pi = mod(Pi, 289.0);
        vec4 ix = Pi.xzxz;
        vec4 iy = Pi.yyww;
        vec4 fx = Pf.xzxz;
        vec4 fy = Pf.yyww;
        vec4 i = permute(permute(ix) + iy);
        vec4 gx = 2.0 * fract(i * 0.0243902439) - 1.0;
        vec4 gy = abs(gx) - 0.5;
        vec4 tx = floor(gx + 0.5);
        gx = gx - tx;
        vec2 g00 = vec2(gx.x, gy.x);
        vec2 g10 = vec2(gx.y, gy.y);
        vec2 g01 = vec2(gx.z, gy.z);
        vec2 g11 = vec2(gx.w, gy.w);
        vec4 norm = 1.79284291400159 - 0.85373472095314 *
          vec4(dot(g00, g00), dot(g01, g01), dot(g10, g10), dot(g11, g11));
        g00 *= norm.x;
        g01 *= norm.y;
        g10 *= norm.z;
        g11 *= norm.w;
        float n00 = dot(g00, vec2(fx.x, fy.x));
        float n10 = dot(g10, vec2(fx.y, fy.y));
        float n01 = dot(g01, vec2(fx.z, fy.z));
        float n11 = dot(g11, vec2(fx.w, fy.w));
        vec2 fade_xy = fade(Pf.xy);
        vec2 n_x = mix(vec2(n00, n01), vec2(n10, n11), fade_xy.x);
        float n_xy = mix(n_x.x, n_x.y, fade_xy.y);
        return 2.3 * n_xy;
      }

      float getElevation(vec2 p, float t) {
        float valleyStrength = cos(p.y * 1.35 + 3.14159) * 0.5 + 0.5;
        float elevation = valleyStrength * uValleyDepth;

        elevation += getPerlinNoise2d(p * 0.30 + vec2(0.0, t * uHillMorphSpeed * 0.75)) * 0.24 * (valleyStrength + 0.16);
        elevation += getPerlinNoise2d(p * 1.48 + vec2(123.0 - t * uHillMorphSpeed * 0.9, t * uHillMorphSpeed * 1.1)) * uDetailScale * (valleyStrength + 0.14);

        return elevation * uElevationScale;
      }

      void main() {
        vGrid = aGrid;
        float wx = 3.0 + aGrid.x * 17.0;
        float wz = aGrid.y * 17.0;
        vec3 modelPos = vec3(wx, 0.0, wz);

        vec2 samplePos = modelPos.xz + vec2(uTime * uTerrainFlowSpeed, 0.0);
        float elevation = getElevation(samplePos, uTime);

        float md = length(modelPos.xz - uMouseWorld);
        elevation += uMouseActive * exp(-md * md * 0.7) * uMouseRipple;

        modelPos.y += elevation;
        vElevation = elevation;
        vWorldXZ = modelPos.xz;

        vec3 rel = modelPos - uCamPos;
        float vx = dot(rel, uCamRight);
        float vy = dot(rel, uCamUp);
        float vz = dot(rel, uCamForward);
        vViewZ = vz;

        float f = 1.0 / tan(radians(54.0) * 0.5);
        float near = 0.1;
        float far = 50.0;

        gl_Position = vec4(
          vx * (f / max(uAspect, 0.2)),
          vy * f,
          (vz * (far + near) - 2.0 * far * near) / (far - near),
          vz
        );
      }
    `;

    const terrainFragSrc = `
      ${derivExt ? '#extension GL_OES_standard_derivatives : enable' : ''}
      precision highp float;

      uniform float uTime;
      uniform float uRibbonWidth;
      uniform float uRibbonPulseWidth;
      uniform float uContourDensity;
      uniform float uSubContourCount;
      uniform float uSubContourOpacity;
      uniform float uRibbonGlow;
      uniform float uContourClimbSpeed;
      uniform float uContourBreathAmp;
      uniform float uContourBreathSpeed;
      uniform float uColorFlowSpeed;
      uniform float uSaturation;
      uniform float uLightness;
      uniform float uHueScale;
      uniform float uHueOffset;

      varying float vElevation;
      varying vec2 vWorldXZ;
      varying float vViewZ;
      varying vec2 vGrid;

      vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
      vec2 fade(vec2 t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

      float getPerlinNoise2d(vec2 P) {
        vec4 Pi = floor(P.xyxy) + vec4(0.0, 0.0, 1.0, 1.0);
        vec4 Pf = fract(P.xyxy) - vec4(0.0, 0.0, 1.0, 1.0);
        Pi = mod(Pi, 289.0);
        vec4 ix = Pi.xzxz;
        vec4 iy = Pi.yyww;
        vec4 fx = Pf.xzxz;
        vec4 fy = Pf.yyww;
        vec4 i = permute(permute(ix) + iy);
        vec4 gx = 2.0 * fract(i * 0.0243902439) - 1.0;
        vec4 gy = abs(gx) - 0.5;
        vec4 tx = floor(gx + 0.5);
        gx = gx - tx;
        vec2 g00 = vec2(gx.x, gy.x);
        vec2 g10 = vec2(gx.y, gy.y);
        vec2 g01 = vec2(gx.z, gy.z);
        vec2 g11 = vec2(gx.w, gy.w);
        vec4 norm = 1.79284291400159 - 0.85373472095314 *
          vec4(dot(g00, g00), dot(g01, g01), dot(g10, g10), dot(g11, g11));
        g00 *= norm.x;
        g01 *= norm.y;
        g10 *= norm.z;
        g11 *= norm.w;
        float n00 = dot(g00, vec2(fx.x, fy.x));
        float n10 = dot(g10, vec2(fx.y, fy.y));
        float n01 = dot(g01, vec2(fx.z, fy.z));
        float n11 = dot(g11, vec2(fx.w, fy.w));
        vec2 fade_xy = fade(Pf.xy);
        vec2 n_x = mix(vec2(n00, n01), vec2(n10, n11), fade_xy.x);
        float n_xy = mix(n_x.x, n_x.y, fade_xy.y);
        return 2.3 * n_xy;
      }

      vec3 hslToRgb(in vec3 c) {
        vec3 rgb = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
        return c.z + c.y * (rgb - 0.5) * (1.0 - abs(2.0 * c.z - 1.0));
      }

      void main() {
        vec3 bgWhite = vec3(0.988, 0.990, 0.996);

        vec2 colorUv = vWorldXZ * 0.12;
        colorUv.x -= uTime * uColorFlowSpeed;
        colorUv.y += uTime * uColorFlowSpeed * 0.6;

        float hue = fract(uHueOffset + getPerlinNoise2d(colorUv * 9.5) * uHueScale + uTime * uColorFlowSpeed * 0.75);

        float rawPulse = getPerlinNoise2d(colorUv * 16.0 + vec2(-uTime * uColorFlowSpeed * 3.5, uTime * uColorFlowSpeed * 2.2) + 1234.5);
        float beatWave = sin(vWorldXZ.x * 1.5 - vWorldXZ.y * 0.8 - uTime * (uColorFlowSpeed * 30.0)) * 0.5 + 0.5;
        float colorPulse = clamp(0.5 + rawPulse * 0.55, 0.0, 1.0);
        float energyPulse = mix(colorPulse, beatWave, 0.36);

        float sat = mix(uSaturation * 0.74, uSaturation, smoothstep(0.12, 0.75, energyPulse));
        float light = mix(min(0.82, uLightness + 0.16), uLightness, smoothstep(0.12, 0.85, energyPulse));
        vec3 rainbow = hslToRgb(vec3(hue, clamp(sat, 0.0, 1.0), clamp(light, 0.15, 0.88)));

        float rhythmOffset = 0.585 + uTime * uContourClimbSpeed + uContourBreathAmp * sin(uTime * uContourBreathSpeed - vWorldXZ.x * 0.42);
        float coord = vElevation * uContourDensity + rhythmOffset;
        float t = fract(coord);
        ${derivExt
          ? 'float fw = clamp(fwidth(coord), 0.0006, 0.22);'
          : 'float fw = 0.012;'
        }

        float bigW = clamp(uRibbonWidth + uRibbonPulseWidth * smoothstep(0.15, 0.90, energyPulse), 0.005, 0.85);
        float distBig = min(max(0.0, t - bigW), 1.0 - t);
        float bigMask = 1.0 - smoothstep(0.0, fw * 1.25, distBig);
        float bigGlow = (1.0 - smoothstep(0.0, fw * 2.2 + 0.048, distBig)) * uRibbonGlow * (0.55 + 0.65 * energyPulse);
        float ribbonAlpha = mix(0.35, 0.98, smoothstep(0.06, 0.68, energyPulse));

        float smallMask = 0.0;
        float nSub = floor(clamp(uSubContourCount, 0.0, 8.0) + 0.5);
        if (nSub > 0.5) {
          float denom = nSub + 1.0;
          for (int i = 1; i <= 8; i++) {
            if (float(i) <= nSub) {
              float center = bigW + ((1.0 - bigW) / denom) * float(i);
              float d = abs(t - center);
              float line = 1.0 - smoothstep(fw * 0.35, fw * 1.35 + 0.0015, d);
              smallMask = max(smallMask, line);
            }
          }
        }

        float subPulse = uSubContourOpacity * (0.68 + 0.48 * (sin(coord * 6.2831 - uTime * uContourBreathSpeed) * 0.5 + 0.5));
        vec3 smallCol = mix(vec3(0.58, 0.61, 0.71), rainbow, 0.28 * energyPulse);

        float edgeFade = 1.0 - max(
          smoothstep(0.38, 0.5, abs(vGrid.x)),
          smoothstep(0.38, 0.5, abs(vGrid.y))
        );
        float farMist = 1.0 - smoothstep(7.5, 13.0, vViewZ);
        float vis = edgeFade * farMist;

        vec3 col = bgWhite;
        col = mix(col, smallCol, clamp(smallMask * subPulse * vis, 0.0, 1.0));
        col = mix(col, mix(bgWhite, rainbow, 0.55), clamp(bigGlow * vis, 0.0, 1.0));
        col = mix(col, rainbow, clamp(bigMask * ribbonAlpha * vis, 0.0, 1.0));

        float normDepth = clamp(vViewZ / ${MAX_DEPTH.toFixed(1)}, 0.0, 1.0);
        gl_FragColor = vec4(col, normDepth);
      }
    `;

    // =========================================================================
    // PASS 2: 36-Tap Golden-Angle Vogel Disk Bokeh + White Fade Overlay
    // =========================================================================
    const postVertSrc = `
      precision highp float;
      attribute vec2 aQuad;
      varying vec2 vUv;
      void main() {
        vUv = aQuad * 0.5 + 0.5;
        gl_Position = vec4(aQuad, 0.0, 1.0);
      }
    `;

    const postFragSrc = `
      precision highp float;
      uniform sampler2D uScene;
      uniform float uFocus;
      uniform float uAperture;
      uniform float uMaxBlur;
      uniform float uAspect;
      uniform float uOverlayAlpha;

      varying vec2 vUv;

      void main() {
        vec4 centerSample = texture2D(uScene, vUv);
        float centerDepth = centerSample.a * ${MAX_DEPTH.toFixed(1)};

        float defocus = abs(centerDepth - uFocus);
        float blurRadius = clamp(defocus * uAperture, 0.0, uMaxBlur);

        vec3 accColor = centerSample.rgb;
        float accWeight = 1.0;

        if (blurRadius > 0.0004) {
          vec2 aspectScale = vec2(1.0 / max(uAspect, 0.5), 1.0);
          for (int i = 1; i <= 36; i++) {
            float fi = float(i);
            float r = sqrt(fi / 36.0) * blurRadius;
            float theta = fi * 2.39996323;
            vec2 offset = vec2(cos(theta), sin(theta)) * r * aspectScale;

            vec4 tap = texture2D(uScene, clamp(vUv + offset, 0.001, 0.999));
            float tapDepth = tap.a * ${MAX_DEPTH.toFixed(1)};
            float tapBlur = clamp(abs(tapDepth - uFocus) * uAperture, 0.0, uMaxBlur);

            float w = (tapDepth > centerDepth) ? smoothstep(0.0, blurRadius + 0.001, tapBlur + 0.002) : 1.0;
            float chroma = 1.0 - min(tap.r, min(tap.g, tap.b));
            w *= (1.0 + chroma * 0.65);

            accColor += tap.rgb * w;
            accWeight += w;
          }
        }

        vec3 finalCol = accColor / accWeight;

        vec2 vigUv = vUv - 0.5;
        float vig = smoothstep(0.45, 0.92, length(vigUv));
        vec3 bgWhite = vec3(0.988, 0.990, 0.996);
        finalCol = mix(finalCol, bgWhite, vig * 0.22);
        finalCol = mix(finalCol, bgWhite, uOverlayAlpha);

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `;

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error('Shader compile error:', gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    }

    function createProg(vsSrc, fsSrc) {
      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      const p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      return p;
    }

    const terrainProg = createProg(terrainVertSrc, terrainFragSrc);
    const postProg = createProg(postVertSrc, postFragSrc);
    if (!terrainProg || !postProg) return;

    const seg = uintExt ? 420 : 240;
    const verts = new Float32Array((seg + 1) * (seg + 1) * 2);
    let vi = 0;
    for (let z = 0; z <= seg; z++) {
      const gz = z / seg - 0.5;
      for (let x = 0; x <= seg; x++) {
        const gx = x / seg - 0.5;
        verts[vi++] = gx;
        verts[vi++] = gz;
      }
    }

    const IndexArray = uintExt ? Uint32Array : Uint16Array;
    const indexType = uintExt ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    const indices = new IndexArray(seg * seg * 6);
    let ii = 0;
    for (let z = 0; z < seg; z++) {
      for (let x = 0; x < seg; x++) {
        const a = z * (seg + 1) + x;
        const b = a + 1;
        const c = a + (seg + 1);
        const d = c + 1;
        indices[ii++] = a;
        indices[ii++] = c;
        indices[ii++] = b;
        indices[ii++] = b;
        indices[ii++] = c;
        indices[ii++] = d;
      }
    }

    const terrainVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, terrainVBO);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

    const terrainIBO = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, terrainIBO);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    const quadVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVBO);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1,  1, -1,  -1, 1,
      -1,  1,  1, -1,   1, 1
    ]), gl.STATIC_DRAW);

    let fbo = null;
    let fboTex = null;
    let depthRB = null;

    function setupFBO(w, h) {
      if (fboTex) gl.deleteTexture(fboTex);
      if (depthRB) gl.deleteRenderbuffer(depthRB);
      if (fbo) gl.deleteFramebuffer(fbo);

      fboTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, fboTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      depthRB = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depthRB);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);

      fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRB);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // Uniform locations
    const loc = {
      aGrid: gl.getAttribLocation(terrainProg, 'aGrid'),
      uTime: gl.getUniformLocation(terrainProg, 'uTime'),
      uCamPos: gl.getUniformLocation(terrainProg, 'uCamPos'),
      uCamRight: gl.getUniformLocation(terrainProg, 'uCamRight'),
      uCamUp: gl.getUniformLocation(terrainProg, 'uCamUp'),
      uCamForward: gl.getUniformLocation(terrainProg, 'uCamForward'),
      uAspect: gl.getUniformLocation(terrainProg, 'uAspect'),
      uMouseWorld: gl.getUniformLocation(terrainProg, 'uMouseWorld'),
      uMouseActive: gl.getUniformLocation(terrainProg, 'uMouseActive'),
      uTerrainFlowSpeed: gl.getUniformLocation(terrainProg, 'uTerrainFlowSpeed'),
      uHillMorphSpeed: gl.getUniformLocation(terrainProg, 'uHillMorphSpeed'),
      uElevationScale: gl.getUniformLocation(terrainProg, 'uElevationScale'),
      uValleyDepth: gl.getUniformLocation(terrainProg, 'uValleyDepth'),
      uDetailScale: gl.getUniformLocation(terrainProg, 'uDetailScale'),
      uMouseRipple: gl.getUniformLocation(terrainProg, 'uMouseRipple'),
      uRibbonWidth: gl.getUniformLocation(terrainProg, 'uRibbonWidth'),
      uRibbonPulseWidth: gl.getUniformLocation(terrainProg, 'uRibbonPulseWidth'),
      uContourDensity: gl.getUniformLocation(terrainProg, 'uContourDensity'),
      uSubContourCount: gl.getUniformLocation(terrainProg, 'uSubContourCount'),
      uSubContourOpacity: gl.getUniformLocation(terrainProg, 'uSubContourOpacity'),
      uRibbonGlow: gl.getUniformLocation(terrainProg, 'uRibbonGlow'),
      uContourClimbSpeed: gl.getUniformLocation(terrainProg, 'uContourClimbSpeed'),
      uContourBreathAmp: gl.getUniformLocation(terrainProg, 'uContourBreathAmp'),
      uContourBreathSpeed: gl.getUniformLocation(terrainProg, 'uContourBreathSpeed'),
      uColorFlowSpeed: gl.getUniformLocation(terrainProg, 'uColorFlowSpeed'),
      uSaturation: gl.getUniformLocation(terrainProg, 'uSaturation'),
      uLightness: gl.getUniformLocation(terrainProg, 'uLightness'),
      uHueScale: gl.getUniformLocation(terrainProg, 'uHueScale'),
      uHueOffset: gl.getUniformLocation(terrainProg, 'uHueOffset')
    };

    const postLoc = {
      aQuad: gl.getAttribLocation(postProg, 'aQuad'),
      uScene: gl.getUniformLocation(postProg, 'uScene'),
      uFocus: gl.getUniformLocation(postProg, 'uFocus'),
      uAperture: gl.getUniformLocation(postProg, 'uAperture'),
      uMaxBlur: gl.getUniformLocation(postProg, 'uMaxBlur'),
      uAspect: gl.getUniformLocation(postProg, 'uAspect'),
      uOverlayAlpha: gl.getUniformLocation(postProg, 'uOverlayAlpha')
    };

    const VIEWS = [
      // 0: 中央峡谷纵深
      { pos: [-2.15, 2.22, 0.0], rot: [-0.66, -Math.PI * 0.5, 0.0], focus: 2.65, aperture: 0.0072, maxBlur: 0.016, parallax: 0.28 },
      // 1: 高空俯视等高岛
      { pos: [2.4, 4.05, 0.15], rot: [-1.36, -Math.PI * 0.5, 0.0], focus: 3.90, aperture: 0.0078, maxBlur: 0.016, parallax: 0.34 },
      // 2: 斜向山脊扫视
      { pos: [-1.35, 2.00, -2.45], rot: [-0.62, -2.12, 0.0], focus: 2.80, aperture: 0.0075, maxBlur: 0.016, parallax: 0.24 },
      // 3: 倾斜航拍视角
      { pos: [-1.65, 2.18, 1.80], rot: [-0.68, -1.08, 0.42], focus: 2.70, aperture: 0.0075, maxBlur: 0.016, parallax: 0.24 }
    ];

    function computeBasis(rx, ry, rz) {
      const cy = Math.cos(ry), sy = Math.sin(ry);
      const cx = Math.cos(rx), sx = Math.sin(rx);
      const cz = Math.cos(rz), sz = Math.sin(rz);
      function applyR(vx, vy, vz) {
        const x1 = cz * vx - sz * vy;
        const y1 = sz * vx + cz * vy;
        const z1 = vz;
        const x2 = x1;
        const y2 = cx * y1 - sx * z1;
        const z2 = sx * y1 + cx * z1;
        return [cy * x2 + sy * z2, y2, -sy * x2 + cy * z2];
      }
      return {
        right: applyR(1, 0, 0),
        up: applyR(0, 1, 0),
        forward: applyR(0, 0, -1)
      };
    }

    let viewIndex = Math.max(0, Math.min(VIEWS.length - 1, Math.round(CONFIG.defaultViewIndex || 0)));
    let currentView = VIEWS[viewIndex];
    let camBasis = computeBasis(currentView.rot[0], currentView.rot[1], currentView.rot[2]);

    let transitionState = 'idle';
    let transitionTimer = 0;
    let overlayAlpha = 0.85;
    let initialReveal = true;
    let pendingViewIndex = viewIndex;
    let lastSwitchTime = performance.now() * 0.001;

    function triggerViewChange(nextIdx) {
      if (transitionState !== 'idle') return;
      pendingViewIndex = ((nextIdx % VIEWS.length) + VIEWS.length) % VIEWS.length;
      transitionState = 'fadeOut';
      transitionTimer = 0;
      lastSwitchTime = performance.now() * 0.001;
    }

    window.addEventListener('dblclick', (e) => {
      if (e.target && e.target.closest && e.target.closest('#holo-debug-panel')) return;
      triggerViewChange(viewIndex + 1);
    });

    let focusOffsetTarget = 0;
    let focusOffsetCur = 0;
    let nextFocusShiftTime = 1.6;

    const parallax = { tx: 0, ty: 0, ex: 0, ey: 0 };
    const mouse = { nx: 0.5, ny: 0.5, active: 0, curActive: 0, wx: 2.0, wz: 0.0 };

    window.addEventListener('mousemove', (e) => {
      const nx = e.clientX / Math.max(window.innerWidth, 1);
      const ny = e.clientY / Math.max(window.innerHeight, 1);
      const pm = currentView.parallax * CONFIG.mouseParallax;
      parallax.tx = (nx - 0.5) * pm;
      parallax.ty = -(ny - 0.5) * pm;
      mouse.nx = nx;
      mouse.ny = ny;
      mouse.active = 1;
    }, { passive: true });

    window.addEventListener('mouseleave', () => {
      mouse.active = 0;
    });

    // =========================================================================
    // 中文实时滑块调参面板（按 G 键开关，或 CONFIG.showDebugPanel = true）
    // =========================================================================
    function initDebugPanel() {
      const panel = document.createElement('div');
      panel.id = 'holo-debug-panel';
      Object.assign(panel.style, {
        position: 'fixed',
        top: '72px',
        right: '16px',
        width: '310px',
        maxHeight: 'calc(100vh - 96px)',
        overflowY: 'auto',
        zIndex: '10000',
        padding: '14px 16px',
        borderRadius: '14px',
        background: 'rgba(18, 20, 28, 0.88)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        color: '#f1f5f9',
        fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',
        fontSize: '12px',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.25)',
        display: CONFIG.showDebugPanel ? 'block' : 'none'
      });

      const header = document.createElement('div');
      header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,0.12);';
      header.innerHTML = '<strong style="font-size:13px;">全息地形实时调参 (按 G 隐藏)</strong>';
      const nextBtn = document.createElement('button');
      nextBtn.textContent = '切机位';
      nextBtn.style.cssText = 'background:#3b82f6;color:#fff;border:none;border-radius:6px;padding:3px 8px;font-size:11px;cursor:pointer;';
      nextBtn.onclick = () => triggerViewChange(viewIndex + 1);
      header.appendChild(nextBtn);
      panel.appendChild(header);

      const controls = [
        ['彩色条带基础宽度', 'ribbonWidth', 0.02, 0.35, 0.005],
        ['脉冲加宽幅度', 'ribbonPulseWidth', 0.0, 0.25, 0.005],
        ['等高线层数密度', 'contourDensity', 2.0, 14.0, 0.1],
        ['细副等高线条数', 'subContourCount', 0, 8, 1],
        ['细副等高线清晰度', 'subContourOpacity', 0.0, 0.8, 0.01],
        ['条带边缘光晕', 'ribbonGlow', 0.0, 0.7, 0.01],
        ['地形推进速度', 'terrainFlowSpeed', 0.0, 0.12, 0.002],
        ['山峰变形速度', 'hillMorphSpeed', 0.0, 0.05, 0.001],
        ['等高线爬升速度', 'contourClimbSpeed', 0.0, 0.18, 0.002],
        ['呼吸脉动幅度', 'contourBreathAmp', 0.0, 0.16, 0.005],
        ['呼吸脉动快慢', 'contourBreathSpeed', 0.05, 2.5, 0.05],
        ['色彩脉冲流动速度', 'colorFlowSpeed', 0.0, 0.12, 0.002],
        ['地形高低总落差', 'elevationScale', 0.6, 3.8, 0.05],
        ['小山脊褶皱丰富度', 'detailScale', 0.02, 0.5, 0.01],
        ['色彩饱和度', 'saturation', 0.2, 1.0, 0.01],
        ['色彩明度(越小越浓)', 'lightness', 0.32, 0.70, 0.01],
        ['彩虹色跨度', 'hueScale', 0.1, 1.6, 0.02],
        ['主色相偏移', 'hueOffset', 0.0, 1.0, 0.01],
        ['景深虚化强度', 'bokehStrength', 0.0, 2.5, 0.05],
        ['自动切换间隔(秒)', 'viewSwitchIntervalSec', 4.0, 25.0, 0.5]
      ];

      controls.forEach(([label, key, min, max, step]) => {
        const row = document.createElement('div');
        row.style.marginBottom = '8px';
        const top = document.createElement('div');
        top.style.cssText = 'display:flex;justify-content:space-between;margin-bottom:2px;color:#cbd5e1;';
        const valSpan = document.createElement('span');
        valSpan.style.fontFamily = 'monospace';
        valSpan.textContent = Number(CONFIG[key]).toFixed(step >= 1 ? 0 : step >= 0.05 ? 2 : 3);
        top.innerHTML = `<span>${label}</span>`;
        top.appendChild(valSpan);

        const input = document.createElement('input');
        input.type = 'range';
        input.min = min;
        input.max = max;
        input.step = step;
        input.value = CONFIG[key];
        input.style.cssText = 'width:100%;accent-color:#6366f1;cursor:pointer;';
        input.oninput = () => {
          CONFIG[key] = parseFloat(input.value);
          valSpan.textContent = Number(CONFIG[key]).toFixed(step >= 1 ? 0 : step >= 0.05 ? 2 : 3);
        };

        row.appendChild(top);
        row.appendChild(input);
        panel.appendChild(row);
      });

      const copyBtn = document.createElement('button');
      copyBtn.textContent = '复制当前 CONFIG 代码';
      copyBtn.style.cssText = 'width:100%;margin-top:8px;padding:7px 10px;border:none;border-radius:8px;background:#6366f1;color:#fff;font-weight:600;cursor:pointer;';
      copyBtn.onclick = () => {
        const lines = ['const CONFIG = {'];
        Object.keys(CONFIG).forEach((k) => {
          const v = typeof CONFIG[k] === 'number' ? Number(CONFIG[k].toFixed(4)) : CONFIG[k];
          lines.push(`  ${k}: ${JSON.stringify(v)},`);
        });
        lines.push('};');
        navigator.clipboard.writeText(lines.join('\n')).then(() => {
          copyBtn.textContent = '已复制！直接粘贴回 js/1.js 顶部即可';
          setTimeout(() => { copyBtn.textContent = '复制当前 CONFIG 代码'; }, 2200);
        });
      };
      panel.appendChild(copyBtn);
      document.body.appendChild(panel);

      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) return;
        if (e.key === 'g' || e.key === 'G') {
          panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
        }
      });
    }

    initDebugPanel();

    let aspect = 1.6;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      const pw = Math.max(1, Math.round(w * dpr));
      const ph = Math.max(1, Math.round(h * dpr));
      canvas.width = pw;
      canvas.height = ph;
      aspect = w / Math.max(h, 1);
      setupFBO(pw, ph);
    }

    window.addEventListener('resize', resize);
    resize();

    function easeInOutCubic(x) {
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    let lastTime = performance.now() * 0.001;
    const startTime = lastTime;

    function frame() {
      const now = performance.now() * 0.001;
      const dt = Math.min(now - lastTime, 0.1);
      lastTime = now;
      const elapsed = now - startTime;

      // Auto view switching driven dynamically by CONFIG
      if (CONFIG.autoSwitchView && transitionState === 'idle' && !initialReveal) {
        if (now - lastSwitchTime >= Math.max(3.0, CONFIG.viewSwitchIntervalSec)) {
          triggerViewChange(viewIndex + 1);
        }
      }

      if (initialReveal) {
        overlayAlpha = Math.max(0, overlayAlpha - dt * 0.9);
        if (overlayAlpha <= 0) {
          initialReveal = false;
          lastSwitchTime = now;
        }
      } else if (transitionState === 'fadeOut') {
        transitionTimer += dt;
        const p = Math.min(1, transitionTimer / 1.05);
        overlayAlpha = easeInOutCubic(p);
        if (p >= 1) {
          viewIndex = pendingViewIndex;
          currentView = VIEWS[viewIndex];
          camBasis = computeBasis(currentView.rot[0], currentView.rot[1], currentView.rot[2]);
          const pm = currentView.parallax * CONFIG.mouseParallax;
          parallax.tx = (mouse.nx - 0.5) * pm;
          parallax.ty = -(mouse.ny - 0.5) * pm;
          parallax.ex = parallax.tx;
          parallax.ey = parallax.ty;
          transitionState = 'fadeIn';
          transitionTimer = 0;
        }
      } else if (transitionState === 'fadeIn') {
        transitionTimer += dt;
        const p = Math.min(1, transitionTimer / 0.95);
        overlayAlpha = 1.0 - easeInOutCubic(p);
        if (p >= 1) {
          overlayAlpha = 0;
          transitionState = 'idle';
          lastSwitchTime = now;
        }
      }

      if (elapsed > nextFocusShiftTime) {
        focusOffsetTarget = (Math.random() - 0.45) * CONFIG.autoFocusBreath;
        nextFocusShiftTime = elapsed + 2.0 + Math.random() * 2.4;
      }
      focusOffsetCur += (focusOffsetTarget - focusOffsetCur) * dt * 1.3;

      parallax.ex += (parallax.tx - parallax.ex) * dt * 4.0;
      parallax.ey += (parallax.ty - parallax.ey) * dt * 4.0;
      mouse.curActive += (mouse.active - mouse.curActive) * dt * 4.0;

      const targetWX = -0.2 + (1.0 - mouse.ny) * 5.5;
      const targetWZ = (mouse.nx - 0.5) * 7.5;
      mouse.wx += (targetWX - mouse.wx) * dt * 6.0;
      mouse.wz += (targetWZ - mouse.wz) * dt * 6.0;

      const eyeX = currentView.pos[0] + camBasis.right[0] * parallax.ex + camBasis.up[0] * parallax.ey;
      const eyeY = currentView.pos[1] + camBasis.right[1] * parallax.ex + camBasis.up[1] * parallax.ey;
      const eyeZ = currentView.pos[2] + camBasis.right[2] * parallax.ex + camBasis.up[2] * parallax.ey;

      // ---- PASS 1 ----
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0.988, 0.990, 0.996, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(terrainProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, terrainVBO);
      gl.enableVertexAttribArray(loc.aGrid);
      gl.vertexAttribPointer(loc.aGrid, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, terrainIBO);

      gl.uniform1f(loc.uTime, elapsed);
      gl.uniform3f(loc.uCamPos, eyeX, eyeY, eyeZ);
      gl.uniform3f(loc.uCamRight, camBasis.right[0], camBasis.right[1], camBasis.right[2]);
      gl.uniform3f(loc.uCamUp, camBasis.up[0], camBasis.up[1], camBasis.up[2]);
      gl.uniform3f(loc.uCamForward, camBasis.forward[0], camBasis.forward[1], camBasis.forward[2]);
      gl.uniform1f(loc.uAspect, aspect);
      gl.uniform2f(loc.uMouseWorld, mouse.wx, mouse.wz);
      gl.uniform1f(loc.uMouseActive, mouse.curActive);

      gl.uniform1f(loc.uTerrainFlowSpeed, CONFIG.terrainFlowSpeed);
      gl.uniform1f(loc.uHillMorphSpeed, CONFIG.hillMorphSpeed);
      gl.uniform1f(loc.uElevationScale, CONFIG.elevationScale);
      gl.uniform1f(loc.uValleyDepth, CONFIG.valleyDepth);
      gl.uniform1f(loc.uDetailScale, CONFIG.detailScale);
      gl.uniform1f(loc.uMouseRipple, CONFIG.mouseRipple);

      gl.uniform1f(loc.uRibbonWidth, CONFIG.ribbonWidth);
      gl.uniform1f(loc.uRibbonPulseWidth, CONFIG.ribbonPulseWidth);
      gl.uniform1f(loc.uContourDensity, CONFIG.contourDensity);
      gl.uniform1f(loc.uSubContourCount, CONFIG.subContourCount);
      gl.uniform1f(loc.uSubContourOpacity, CONFIG.subContourOpacity);
      gl.uniform1f(loc.uRibbonGlow, CONFIG.ribbonGlow);
      gl.uniform1f(loc.uContourClimbSpeed, CONFIG.contourClimbSpeed);
      gl.uniform1f(loc.uContourBreathAmp, CONFIG.contourBreathAmp);
      gl.uniform1f(loc.uContourBreathSpeed, CONFIG.contourBreathSpeed);
      gl.uniform1f(loc.uColorFlowSpeed, CONFIG.colorFlowSpeed);
      gl.uniform1f(loc.uSaturation, CONFIG.saturation);
      gl.uniform1f(loc.uLightness, CONFIG.lightness);
      gl.uniform1f(loc.uHueScale, CONFIG.hueScale);
      gl.uniform1f(loc.uHueOffset, CONFIG.hueOffset);

      gl.drawElements(gl.TRIANGLES, indices.length, indexType, 0);

      // ---- PASS 2 ----
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.DEPTH_TEST);

      gl.useProgram(postProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadVBO);
      gl.enableVertexAttribArray(postLoc.aQuad);
      gl.vertexAttribPointer(postLoc.aQuad, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fboTex);
      gl.uniform1i(postLoc.uScene, 0);

      const activeFocus = Math.max(0.9, currentView.focus + focusOffsetCur);
      gl.uniform1f(postLoc.uFocus, activeFocus);
      gl.uniform1f(postLoc.uAperture, currentView.aperture * CONFIG.bokehStrength);
      gl.uniform1f(postLoc.uMaxBlur, currentView.maxBlur * Math.min(1.6, Math.max(0.0, CONFIG.bokehStrength)));
      gl.uniform1f(postLoc.uAspect, aspect);
      gl.uniform1f(postLoc.uOverlayAlpha, overlayAlpha);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHolographicTerrain);
  } else {
    initHolographicTerrain();
  }
})();
