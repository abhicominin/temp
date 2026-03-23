import * as THREE from "three";
import { ASSETS } from "@/app/asset";
import { useLayoutEffect, useMemo, useRef, useCallback } from "react";
import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";

export default function HomeBranch() {
    const maps = useTexture({
      alphaMap: ASSETS.ASSETS.TEXTURES.BRANCH,
    });
            
    useLayoutEffect(() => {
      Object.values(maps).forEach(tex => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.needsUpdate = true;
      });
    }, [maps]);

    const uniforms = useMemo(() => ({
        uTime: { value: 0 },
    }), []);

    const meshRef = useRef();

    useFrame((state) => {
        uniforms.uTime.value = state.clock.elapsedTime;
    });

    const onBeforeCompile = useCallback((shader) => {
        shader.uniforms.uTime = uniforms.uTime;
        shader.vertexShader = shader.vertexShader.replace(
            "#include <common>",
            `
            #include <common>
            uniform float uTime;
            `
        ).replace(
            "#include <begin_vertex>",
            `
            #include <begin_vertex>

            // Subtle sin-wave wind — only tip of branch sways
            float strength = smoothstep(0.9, 0.7, uv.y);
            transformed.x += sin(uTime * 0.4 + position.y * 0.6) * 0.004 * strength;
            transformed.z += sin(uTime * 0.3 + position.x * 0.5) * 0.01 * strength;
            `
        );
    }, [uniforms]);

    // Create custom depth material for shadows
    const customDepthMaterial = useMemo(() => {
        const depthMaterial = new THREE.MeshDepthMaterial({
            depthPacking: THREE.RGBADepthPacking,
            alphaTest: 0.5,
            alphaMap: maps.alphaMap,
        });
        
        depthMaterial.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = uniforms.uTime;
            shader.vertexShader = shader.vertexShader.replace(
                "#include <common>",
                `
                #include <common>
                uniform float uTime;
                `
            ).replace(
                "#include <begin_vertex>",
                `
                #include <begin_vertex>

                float strength = smoothstep(0.9, 0.7, uv.y);
                transformed.x += sin(uTime * 0.4 + position.y * 0.6) * 0.04 * strength;
                transformed.z += sin(uTime * 0.3 + position.x * 0.5) * 0.025 * strength;
                `
            );
        };
        
        return depthMaterial;
    }, [maps.alphaMap, uniforms]);

    // Set customDepthMaterial on the mesh
    useLayoutEffect(() => {
        if (meshRef.current) {
            meshRef.current.customDepthMaterial = customDepthMaterial;
        }
    }, [customDepthMaterial]);

     return (
         <>
             <mesh ref={meshRef} position={[0.31, 0.57, 0]} scale={1.8} rotation-z={THREE.MathUtils.degToRad(-75)} castShadow >
                 <planeGeometry args={[1, 1]} />
                 <meshStandardMaterial 
                    onBeforeCompile={onBeforeCompile}
                    alphaMap={maps.alphaMap}
                    alphaTest={0.6}
                    side={THREE.DoubleSide}
                    transparent={true}
                    color={"#ffffff"}
                    opacity={0.1}
                />
             </mesh>
         </>
     )
 }