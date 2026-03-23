import { useRef } from "react"
import Floor from "../objects/Floor"
import Environments from "../objects/Lights"
import Rubic from "../objects/rubic"
import FloorMenu from "../objects/floormenu"
import { MeshTransmissionMaterial } from "@react-three/drei"
import { useFrame } from "@react-three/fiber"


export default function SceneOne({ transitioningRef }) {
    const materialRef = useRef()

    // Imperatively lower samples during any transition to cut MeshTransmissionMaterial's
    // FBO render passes from 3 → 1 (66% GPU saving).  Restored the frame transition ends.
    // All reads/writes go through refs — no React state, no re-renders.
    useFrame(() => {
        if (!materialRef.current) return
        materialRef.current.samples = transitioningRef?.current ? 1 : 3
        materialRef.current.resolution = transitioningRef?.current ? 32 : 512
    })

    const config = {
      meshPhysicalMaterial: false,
      transmissionSampler: true,
      backside: false,
      samples: 3,
      resolution: 512,
      transmission: 0.97,
      roughness: 0.0,
      thickness: 2.3,
      ior: 1.01,
      chromaticAberration: 0.01,
      anisotropy: 1.0,
      distortion: 0.0,
      distortionScale: 0.0,
      temporalDistortion: 0.0,
      clearcoat: 1,
      attenuationDistance: 10,
      attenuationColor: '#ececec',
      color: '#ffffff',
    }

    return(
        <>
          <Floor />
          <Environments />
          <FloorMenu />
          <Rubic >
            <MeshTransmissionMaterial
              ref={materialRef}
              {...config}
            />
          </Rubic>
        </>
    )
}