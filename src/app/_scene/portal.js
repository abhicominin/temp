import * as THREE from "three"
import { useThree, useFrame, createPortal } from "@react-three/fiber"
import { useFBO } from "@react-three/drei"
import { useRef, useMemo, Suspense, useEffect } from "react"
import { useSpring } from "@react-spring/three"
import { usePathname } from "next/navigation"

import fullscreenFrag from "./shaders/fragment.glsl"
import fullscreenVert from "./shaders/vertex.glsl"

import OffscreenCamera from "./camera"
import SceneOne from "./portalscenes/sceneone"
import SceneTwo from "./portalscenes/scenetwo"

const TRANSITION_SPRING_CONFIG = { mass: 1, tension: 18, friction: 28 }

// Traverse the THREE scene and free GPU resources (geometry buffers, shader programs,
// textures, and any WebGLRenderTargets held by materials such as MeshTransmissionMaterial's
// internal FBOs).  The scene graph structure and R3F fiber tree are left completely intact
// so React never unmounts / remounts anything — Three.js will re-upload resources
// transparently on the next render if the scene becomes active again.
function disposeScene(scene) {
    scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose()
        if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
            mats.forEach((mat) => {
                Object.values(mat).forEach((val) => {
                    if (val instanceof THREE.Texture) val.dispose()
                    if (val instanceof THREE.WebGLRenderTarget) val.dispose()
                })
                mat.dispose()
            })
        }
    })
}

export default function Portal() {
    const mesh = useRef()
    const offscreenCamera = useRef()
    const viewport = useThree(state => state.viewport)
    const pathname = usePathname()

    const sceneOne = useMemo(() => new THREE.Scene(), [])
    const sceneTwo = useMemo(() => new THREE.Scene(), [])

    // Deferred disposal: set by onRest, executed inside useFrame after all gl.render calls
    // so we never dispose a scene's GPU resources while a render is in flight.
    const disposePendingRef = useRef(null) // 'sceneOne' | 'sceneTwo' | null

    // Prevents disposing sceneTwo on the very first paint when progress is already 0.
    const hasVisitedProjectRef = useRef(false)

    // Once the forward transition begins, we capture one final snapshot of sceneOne
    // and stop re-rendering it.  MeshTransmissionMaterial issues multiple expensive FBO
    // passes every frame — freezing the snapshot the instant the transition starts
    // removes that GPU pressure so the camera spring runs at full frame rate.
    // On the first frame that p starts DECREASING (reverse), it unfreezes immediately so
    // sceneOne renders live throughout the unmasking phase — preventing the stale-pose
    // pop that would occur if we waited until p≈0 to resume rendering.
    const sceneOneFrozenRef = useRef(false)
    // Tracks p from the previous frame to detect direction of travel.
    const prevPRef = useRef(0)

    // Shared ref passed to SceneOne so it can imperatively lower its MeshTransmissionMaterial
    // sample count while any transition is in motion — no React re-renders involved.
    const transitioningRef = useRef(false)

    const [transitionSpring, transitionApi] = useSpring(() => ({
        progress: 0,
        config: TRANSITION_SPRING_CONFIG,
    }))

    useEffect(() => {
        if (pathname === '/Project') {
            hasVisitedProjectRef.current = true
            transitionApi.start({
                progress: 1,
                onRest: (result) => {
                    // Only dispose when the animation truly completed (not interrupted by
                    // a mid-transition navigation that would start a new spring target).
                    if (result.finished) disposePendingRef.current = 'sceneOne'
                },
            })
        } else {
            transitionApi.start({
                progress: 0,
                onRest: (result) => {
                    if (result.finished && hasVisitedProjectRef.current) {
                        disposePendingRef.current = 'sceneTwo'
                    }
                },
            })
        }
    }, [pathname, transitionApi])

    const renderTargetOne = useFBO({
      samples: 1,
      width: viewport.width,
      height: viewport.height,
      colorSpace: THREE.SRGBColorSpace,
    })
    const renderTargetTwo = useFBO({
      width: viewport.width,
      height: viewport.height,
      colorSpace: THREE.SRGBColorSpace,
    })

    const uniforms = useMemo(() => ({
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(0, 0) },
        uSceneOneTexture: { value: null },
        uMaskTexture: { value: null },
        uSceneTwoTexture: { value: null },
        uSceneTransitionProgress: { value: 0 },
    }), [])

    useFrame((state) => {

        const { clock, gl } = state
        const p = transitionSpring.progress.get()

        if (mesh.current) {
            mesh.current.material.uniforms.uTime.value = clock.getElapsedTime()
            mesh.current.material.uniforms.uResolution.value = new THREE.Vector2(
                viewport.width,
                viewport.height
            )
            mesh.current.material.uniforms.uSceneTransitionProgress.value = p
        }

        gl.setPixelRatio(1)

        const prevP = prevPRef.current
        // Keep transitioningRef in sync so SceneOne can throttle its FBO passes.
        transitioningRef.current = p > 0.001 && p < 0.999
        prevPRef.current = p

        // Direction-aware freeze logic:
        //   • Forward (p increasing): freeze after the first snapshot frame (p > 0.001)
        //     so MeshTransmissionMaterial's FBO passes stop immediately.
        //   • Reverse (p decreasing for the first time): unfreeze on the very same frame
        //     so sceneOne renders live throughout the entire unmasking phase.  This
        //     eliminates the stale-pose pop that arises when objects (rubic rotation, etc.)
        //     have animated during the frozen period.
        if (p < prevP && sceneOneFrozenRef.current) {
            // First frame of reversal — unfreeze before the render block below runs.
            sceneOneFrozenRef.current = false
        }

        if (p < 1 && !sceneOneFrozenRef.current) {
            gl.setRenderTarget(renderTargetOne)
            gl.render(sceneOne, offscreenCamera.current)
            mesh.current.material.uniforms.uMaskTexture.value = null
            mesh.current.material.uniforms.uSceneOneTexture.value = renderTargetOne.texture
  
            // Only freeze when travelling forward (p > prevP) so the reverse pass
            // never re-triggers the freeze.
            if (p > 0.001 && p >= prevP) sceneOneFrozenRef.current = true
        }

        if (p > 0) {
            gl.setRenderTarget(renderTargetTwo)
            gl.render(sceneTwo, offscreenCamera.current)
                       
            mesh.current.material.uniforms.uSceneTwoTexture.value = renderTargetTwo.texture
        }

        gl.setRenderTarget(null)

        // Execute any pending disposal NOW — after all render targets have been written
        // and setRenderTarget(null) has been called.  This guarantees we never touch an
        // object's GPU resources while it is being actively rendered.
        if (disposePendingRef.current) {
            const target = disposePendingRef.current
            disposePendingRef.current = null
            disposeScene(target === 'sceneOne' ? sceneOne : sceneTwo)
        }
    })


    return(
        <>
         <mesh scale={[viewport.width, viewport.height, 1]} ref={mesh}>
           <planeGeometry />
           <shaderMaterial vertexShader={fullscreenVert} fragmentShader={fullscreenFrag} uniforms={uniforms} />
         </mesh>

         <OffscreenCamera ref={offscreenCamera} transitionSpring={transitionSpring} />

         {createPortal(
          <Suspense fallback={null}>
            <SceneOne transitioningRef={transitioningRef} />
          </Suspense>,
          sceneOne,
          { events: { compute: (_, s, p) => { s.pointer.copy(p.pointer); s.raycaster.setFromCamera(s.pointer, offscreenCamera.current) } } }
         )}

         {createPortal(
          <Suspense fallback={null}>
            <SceneTwo />
          </Suspense>,
          sceneTwo,
          { events: { compute: (_, s, p) => { s.pointer.copy(p.pointer); s.raycaster.setFromCamera(s.pointer, offscreenCamera.current) } } }
         )}

        </>
    )
}