// Vertex shader: finds where each point is on screen and in the world
export const vertexShader = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

// Fragment shader: texture colour x light, for every pixel
export const fragmentShader = `
  uniform sampler2D map;
  uniform vec3 tint;
  uniform float glow;
  uniform vec3 lampPos;
  uniform float lampPower;
  uniform vec3 roomPos;
  uniform float roomPower;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  // Diffuse light that gets weaker with distance
  float diffuse(vec3 lightPos, vec3 n) {
    vec3 toLight = lightPos - vWorldPos;
    float d = length(toLight);
    return max(dot(n, toLight / d), 0.0) / (1.0 + 0.15 * d * d);
  }

  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;

    vec3 warm = vec3(1.0, 0.75, 0.4);                      // lamp colour
    vec3 light = vec3(0.18);                               // ambient
    light += warm * lampPower * diffuse(lampPos, n);       // desk lamp
    light += vec3(1.0) * roomPower * diffuse(roomPos, n);  // room light
    light += warm * glow * lampPower;                      // shade and bulb glow

    vec4 texColor = texture2D(map, vUv);
    gl_FragColor = vec4(texColor.rgb * tint * light, 1.0);
    #include <colorspace_fragment>
  }
`;