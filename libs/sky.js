import {
  createBuffer,
  createCubeMap,
  createProgram,
  loadImage,
  setBuffersAndAttributes,
  setUniforms
} from './gl.js'

const vert = `#version 300 es
  precision highp float;

  in vec3 position;
  uniform mat4 viewProjection;

  out vec3 texCoord;

  void main() {
      gl_Position = viewProjection * vec4(position, 1);
      texCoord = position;
  }
`

const frag = `#version 300 es
  precision highp float;

  in vec3 texCoord;
  out vec4 fragColor;
  uniform samplerCube cubemap;
  uniform vec3 sun;
  uniform float aurora;
  uniform vec3 fog;

  void main (void) {
    vec3 d = normalize(texCoord);
    float horizon = smoothstep(0., .48, d.y);
    float daylight = smoothstep(-.26,.26,sun.y);
    vec3 clouds = texture(cubemap, d).rgb;
    vec3 night = vec3(.009,.014,.064) + clouds * vec3(.04,.055,.12);
    vec3 sky = mix(night, clouds, daylight);
    // Stable points on the celestial sphere, with no star geometry.
    if (daylight < 1. && d.y > .04) {
      vec3 p = d*95.;
      vec3 cell = fract(floor(p)*vec3(.1031,.11369,.13787));
      cell += dot(cell,cell.yzx+19.19);
      float star = fract((cell.x+cell.y)*cell.z);
      sky += step(.965,star)*(1.-smoothstep(.08,.26,length(fract(p)-.5)))*(1.-daylight);
    }
    sky = mix(fog,sky,horizon);
    vec3 body = sun.y >= 0. ? sun : -sun;
    float alignment = max(0., dot(body,d));
    vec3 glow = sun.y >= 0. ? vec3(1.,.72,.25) : vec3(.32,.53,.95);
    sky += glow*.33*pow(alignment,55.);
    sky = mix(sky, sun.y >= 0. ? vec3(1.,.99,.78) : vec3(.85,.95,1.),
      smoothstep(.9977,.9981,alignment)*smoothstep(-.04,.03,d.y));
    // The glow thins out toward the horizon and ends a little below it,
    // so there is no edge to see, even from high in the air.
    if (aurora>0. && d.y>-.1) {
      float a=atan(d.z,d.x);
      float band=d.y-.42-.12*sin(4.*a+aurora)-.06*sin(9.*a-aurora);
      sky+=mix(vec3(.05,.7,.42),vec3(.56,.18,.9),.5+.5*sin(3.*a))*
        exp(-abs(band)*9.)*(.75+.22*sin(90.*a+aurora))*(1.-daylight*.54)*smoothstep(-.1,.25,d.y);
    }
    fragColor = vec4(sky,1.);
  }
`

/**
 * @param {WebGL2RenderingContext} gl
 */
export default async function makeSky (gl, url) {
  const skyImage = loadImage(url)

  const programInfo = createProgram(gl, vert, frag)

  const bufferInfo = createBuffer(gl, programInfo.attributes, {
    position: new Float32Array([
      500, 500, 500,
      500, 500, -500,
      500, -500, 500,
      500, -500, -500,
      -500, 500, 500,
      -500, 500, -500,
      -500, -500, 500,
      -500, -500, -500
    ]),
    indices: new Uint8Array([
      0, 3, 2, 3, 0, 1, // +X
      4, 7, 5, 7, 4, 6, // -X
      0, 5, 1, 5, 0, 4, // +Y
      2, 7, 6, 7, 2, 3, // -Y
      0, 6, 4, 6, 0, 2, // +Z
      1, 7, 3, 7, 1, 5 // -Z
    ])
  })

  /**
   * Skybox texture
   */
  const cubemap = createCubeMap(gl, await skyImage)

  return {
    draw: drawSky,
    dispose () {
      gl.deleteProgram(programInfo.program)
      gl.deleteTexture(cubemap)
      gl.deleteBuffer(bufferInfo.indices)
      gl.deleteBuffer(bufferInfo.attribs.position.buffer)
    }
  }

  /**
   * Draw the skybox
   * @param {Float32Array} viewProjection
   */
  function drawSky (viewProjection, { sun, fog, restored }) {
    gl.useProgram(programInfo.program)
    setUniforms(gl, programInfo.uniforms, { viewProjection, cubemap, sun, fog })
    gl.uniform1f(programInfo.uniforms.aurora.location,restored ? 1+performance.now()*.0004 : 0)
    setBuffersAndAttributes(gl, bufferInfo)
    gl.drawElements(gl.TRIANGLES, bufferInfo.numElements, gl.UNSIGNED_BYTE, 0)
  }
}
