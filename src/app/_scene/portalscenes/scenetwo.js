import Floor from "../objects/Floor"
import Environments from "../objects/Lights"
import Rubic from "../objects/rubic"
import FloorMenu from "../objects/floormenu"


export default function SceneTwo() {
    return(
        <>
          <Floor />
          <Environments />
          <Rubic >
            <meshStandardMaterial color="#000000" />
          </Rubic>
        </>
    )
}