import { RepeatWrapping, LinearMipMapLinearFilter } from "three";
import { useLayoutEffect } from "react";
import { useTexture} from "@react-three/drei";

import { ASSETS } from "@/app/asset";

export default function Floor(){
    const maps = useTexture({
        map: ASSETS.ASSETS.TEXTURES.GROUND_DIFFUSE,
        normalMap: ASSETS.ASSETS.TEXTURES.GROUND_NORMAL,
        aoMap: ASSETS.ASSETS.TEXTURES.GROUND_AO,
        roughnessMap: ASSETS.ASSETS.TEXTURES.GROUND_ROUGH,
    });
       
    useLayoutEffect(() => {
      Object.values(maps).forEach(tex => {
        tex.wrapS = tex.wrapT = RepeatWrapping;
        tex.magFilter = LinearMipMapLinearFilter;
        tex.anisotropy = 16;
        tex.repeat.set(120, 120);
        tex.needsUpdate = true;
      });
    }, [maps]);

    return(
        <>
          <mesh rotation-x={-Math.PI / 2} receiveShadow scale={[1000,1000,1]}>
           <planeGeometry args={[1, 1]} />
           <meshStandardMaterial {...maps} />
          </mesh>
        </>
    )
}