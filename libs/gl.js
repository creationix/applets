import { extraTiles } from './tiles.js'

// Test a cube against each clip plane using its most positive corner.
export function visible (m, x, y, z, size = 16) {
  for (let axis = 0; axis < 3; axis++) {
    for (let sign = -1; sign <= 1; sign += 2) {
      const a = m[3] + sign * m[axis]
      const b = m[7] + sign * m[axis + 4]
      const c = m[11] + sign * m[axis + 8]
      if (a * x + b * y + c * z + m[15] + sign * m[axis + 12] +
          size * (Math.max(a, 0) + Math.max(b, 0) + Math.max(c, 0)) < 0) return false
    }
  }
  return true
}

// GLSL for one corner of a unit cube centered on the origin, from the face
// and a vertex number 0 to 5. Faces run +z, -z, +x, -x, +y, -y.
export const cubeCorner = `
vec3 cubeCorner(int face, int vertex, out vec2 uv) {
  int corner = int[6](0,1,2,2,1,3)[vertex];
  float side = (face & 1) == 0 ? 1. : -1.;
  uv = vec2(corner & 1, corner >> 1);
  vec3 v = vec3((uv.x-.5)*side, uv.y-.5, side*.5);
  return face >= 4 ? v.yzx : face >= 2 ? v.zxy : v;
}`

/**
 * Load an image as a promise
 * @param {string} src
 */
export async function loadImage (src) {
  const img = document.createElement('img')
  img.setAttribute('src', src)
  await new Promise((resolve, reject) => {
    img.onload = resolve
    img.onerror = reject
  })
  return img
}

/**
 * Create a program from shader source and look up its attribute and uniform locations.
 * @param {WebGL2RenderingContext} gl
 * @param {string} vertSource
 * @param {string} fragSource
 * @returns {{program:WebGLProgram,uniforms:{[name:string]:WebGLUniformLocation},attributes:{[name:string]:number}}}
 */
export function createProgram (gl, vertSource, fragSource) {
  const vert = gl.createShader(gl.VERTEX_SHADER)
  if (!vert) throw new Error('Problem creating new vertex shader')
  const frag = gl.createShader(gl.FRAGMENT_SHADER)
  if (!frag) throw new Error('Problem creating new fragment shader')
  gl.shaderSource(vert, vertSource)
  gl.shaderSource(frag, fragSource)
  gl.compileShader(vert)
  gl.compileShader(frag)
  const program = gl.createProgram()
  if (!program) throw new Error('Problem creating new shader program')
  gl.attachShader(program, vert)
  gl.attachShader(program, frag)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const messages = [gl.getProgramInfoLog(program)]
    const vertMessage = gl.getShaderInfoLog(vert)
    if (vertMessage) messages.push(vertMessage)
    const fragMessage = gl.getShaderInfoLog(frag)
    if (fragMessage) messages.push(fragMessage)
    throw new Error(messages.join('\n'))
  }
  const uniforms = {}, attributes = {}
  for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i--;) {
    const { name } = gl.getActiveUniform(program, i)
    uniforms[name] = gl.getUniformLocation(program, name)
  }
  for (let i = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES); i--;) {
    const { name } = gl.getActiveAttrib(program, i)
    attributes[name] = gl.getAttribLocation(program, name)
  }
  return { program, uniforms, attributes }
}

/**
 * One buffer of per-instance attributes. Fill `data`, then upload and draw
 * by the number of floats written.
 * @param {WebGL2RenderingContext} gl
 * @param {{[name:string]:number}} attributes
 * @param {Array<[string,number]>} layout Each attribute and its number of floats
 * @param {number} capacity Most instances ever drawn
 */
export function instances (gl, attributes, layout, capacity) {
  const stride = layout.reduce((sum, [, size]) => sum + size, 0)
  const data = new Float32Array(capacity * stride)
  const vao = gl.createVertexArray()
  const buffer = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
  let offset = 0
  for (const [name, size] of layout) {
    const location = attributes[name]
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset)
    gl.vertexAttribDivisor(location, 1)
    offset += size * 4
  }
  gl.bindVertexArray(null)
  function upload (floats) {
    if (!floats) return // A zero length would send the whole array.
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, floats)
  }
  function draw (floats, vertices = 36, mode = gl.TRIANGLES) {
    gl.bindVertexArray(vao)
    gl.drawArraysInstanced(mode, 0, vertices, floats / stride)
    gl.bindVertexArray(null)
  }
  function dispose () {
    gl.deleteVertexArray(vao)
    gl.deleteBuffer(buffer)
  }
  return { data, upload, draw, dispose }
}

/**
 * Create a cubemap from a single texture.
 * The texture needs to be 2 wide by 3 tall in the following arrangement.
 *   +x -x
 *   +y -x
 *   +z -z
 * @param {WebGL2RenderingContext} gl
 * @param {HTMLImageElement} img
 */
export function createCubeMap (gl, img) {
  const width = img.width / 2
  const height = img.height / 3
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  const texture = gl.createTexture()
  if (!texture) throw new Error('Problem creating cubemap texture')
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture)
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture)
  ctx.drawImage(img, 0, 0, width, height, 0, 0, width, height)
  gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
  ctx.drawImage(img, width, 0, width, height, 0, 0, width, height)
  gl.texImage2D(gl.TEXTURE_CUBE_MAP_NEGATIVE_X, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
  ctx.drawImage(img, 0, height, width, height, 0, 0, width, height)
  gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_Y, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
  ctx.drawImage(img, width, height, width, height, 0, 0, width, height)
  gl.texImage2D(gl.TEXTURE_CUBE_MAP_NEGATIVE_Y, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
  ctx.drawImage(img, 0, height * 2, width, height, 0, 0, width, height)
  gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_Z, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
  ctx.drawImage(img, width, height * 2, width, height, 0, 0, width, height)
  gl.texImage2D(gl.TEXTURE_CUBE_MAP_NEGATIVE_Z, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
  gl.generateMipmap(gl.TEXTURE_CUBE_MAP)
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, null)
  return texture
}

/**
 * @param {WebGL2RenderingContext} gl
 * @param {number} w
 * @param {number} h
 * @param {number} d
 * @param {HTMLImageElement} img
 */
export function createArrayTexture (gl, w, h, d, img) {
  const texture = gl.createTexture()
  if (!texture) throw new Error('Problem creating array texture')
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT)
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.floor(Math.log2(w)), gl.RGBA8, w, h, d + extraTiles.length)
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, w, h, d, gl.RGBA, gl.UNSIGNED_BYTE, img)
  extraTiles.forEach((pixels,i) => {
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, d+i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  })
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, null)
  return texture
}

// TV WebViews expose a logical viewport (often 960×540 on a 1080p surface).
// Resize only the backing buffer, leaving the CSS layout and controls alone.
export function resizeView (gl, width, height, tv) {
  const scale = tv ? Math.min(window.devicePixelRatio || 1,1920/width,1080/height) : 1
  const w = Math.round(width*scale), h = Math.round(height*scale)
  const canvas = gl.canvas
  if (canvas.width===w && canvas.height===h) return false
  canvas.width = w
  canvas.height = h
  gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
  return true
}
