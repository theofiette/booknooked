// The final image of the forest room: what a lens and a film add to it.
import * as THREE from 'three'
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js'
import { blurDrawing, brightDrawing, forestFinish, shot } from './forestShaders'
import { glare } from './look'
import { finishVertex } from './shaders'

/** Pass of the composer that spreads the brightest light, then develops the image. */
export class GlarePass extends Pass {
  private readonly targets = glare.map(
    () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }),
  )
  private readonly half = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })
  private readonly bright = material(brightDrawing, { tDiffuse: { value: null } })
  private readonly blur = material(blurDrawing, { tDiffuse: { value: null }, way: { value: new THREE.Vector2() } })
  private readonly finish = material(forestFinish, {
    tDiffuse: { value: null },
    small: { value: this.targets[0]?.texture },
    middle: { value: this.targets[1]?.texture },
    large: { value: this.targets[2]?.texture },
    t: { value: 0 },
    size: { value: new THREE.Vector2(1, 1) },
  })
  private readonly quad = new FullScreenQuad()

  /** Sets the size of the image. In: pixels, then how much of the picture is seen: 1 = its width or its height. Out: nothing. Effects: changes the images it works on. */
  fit(width: number, height: number, across: number, up: number): void {
    glare.forEach(({ share }, i) => {
      this.targets[i]?.setSize(Math.max(8, Math.round(width * share)), Math.max(8, Math.round(height * share)))
    })
    ;(this.finish.uniforms.size?.value as THREE.Vector2).set(across, up)
  }

  /** Sets the moment, for the grain. In: seconds. Out: nothing. Effects: see draw. */
  at(t: number): void {
    const { t: moment } = this.finish.uniforms
    if (moment) {
      moment.value = t
    }
  }

  /** Called by the composer. In: the renderer, where to draw, the image to finish. Out: nothing. Effects: draws. */
  override render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    const size = this.finish.uniforms.size?.value as THREE.Vector2
    const { halfWidth, halfHeight } = shot
    const draw = (made: THREE.ShaderMaterial, from: THREE.Texture, to: THREE.WebGLRenderTarget | null) => {
      const { tDiffuse } = made.uniforms
      if (tDiffuse) {
        tDiffuse.value = from
      }
      this.quad.material = made
      renderer.setRenderTarget(to)
      this.quad.render(renderer)
    }
    // Each blur starts from the one before, which is smaller.
    let from: THREE.Texture | null = null
    let before = 0
    glare.forEach(({ spread }, i) => {
      const target = this.targets[i]
      if (!target) {
        return
      }
      if (!from) {
        draw(this.bright, readBuffer.texture, target)
        from = target.texture
      }
      const more = Math.sqrt(spread ** 2 - before ** 2)
      before = spread
      const way = this.blur.uniforms.way?.value as THREE.Vector2
      this.half.setSize(target.width, target.height)
      way.set(more / size.x, 0)
      draw(this.blur, from, this.half)
      way.set(0, (more * halfWidth) / halfHeight / size.y)
      draw(this.blur, this.half.texture, target)
      from = target.texture
    })
    draw(this.finish, readBuffer.texture, this.renderToScreen ? null : writeBuffer)
  }

  /** Frees the graphics card. In: nothing. Out: nothing. Effects: this pass cannot be used afterwards. */
  override dispose(): void {
    for (const target of [...this.targets, this.half]) {
      target.dispose()
    }
    for (const made of [this.bright, this.blur, this.finish]) {
      made.dispose()
    }
    this.quad.dispose()
  }
}

/** A drawing that covers the whole image. In: its code and what it reads. Out: the material. Effects: none. */
function material(fragmentShader: string, uniforms: Record<string, THREE.IUniform<unknown>>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: finishVertex,
    fragmentShader,
    uniforms,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  })
}
