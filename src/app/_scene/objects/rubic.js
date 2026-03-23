import * as THREE from "three"
import { RoundedBoxGeometry } from "@react-three/drei"
import { useRef, useMemo, useLayoutEffect, forwardRef } from "react";

const rubic_config = {
    cube_size: 0.25,
    cube_gap: 0.001,
    cube_radius: 0.01
}   

function generatePositions()
{
    const positions = [];
    const totalSize = rubic_config.cube_size * 3 + rubic_config.cube_gap * 2;
    const startOffset = -totalSize / 2 + rubic_config.cube_size / 2;

    for (let x = 0; x < 3; x++) {
        for (let y = 0; y < 3; y++) {
            for (let z = 0; z < 3; z++) {
                const posX = startOffset + x * (rubic_config.cube_size + rubic_config.cube_gap);
                const posY = startOffset + y * (rubic_config.cube_size + rubic_config.cube_gap);
                const posZ = startOffset + z * (rubic_config.cube_size + rubic_config.cube_gap);
                positions.push({ pos: [posX, posY, posZ], yIdx: y });
            }
        }
    }
    return positions;
}

const Rubic = forwardRef(function Rubic({ children }, ref) {

    const internalRef = useRef();
    const instancedMeshRef = ref || internalRef;
    const positionsData = useMemo(() => generatePositions(), []);

    useLayoutEffect(() => {
        if (!instancedMeshRef.current) return;
        const temp = new THREE.Object3D();
        const mesh = instancedMeshRef.current;
        positionsData.forEach(({ pos }, index) => {
            temp.matrix.identity();
            temp.matrix.setPosition(...pos);
            mesh.setMatrixAt(index, temp.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
    }, [positionsData]);

    return(
        <>
          <instancedMesh ref={instancedMeshRef} args={[null, null, 27]} position={[0.25/2, 0.37, 0.25/2]} castShadow >
            <RoundedBoxGeometry
                args={[rubic_config.cube_size, rubic_config.cube_size, rubic_config.cube_size]}
                radius={rubic_config.cube_radius}
                steps={1}
                smoothness={4}
                bevelSegments={4}
                creaseAngle={0.2}
            />
            {children}
          </instancedMesh>
        </>
    )
})

export default Rubic;