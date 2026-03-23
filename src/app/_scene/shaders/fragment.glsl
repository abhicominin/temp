varying vec2 vUv;

uniform float uTime;
uniform vec2 uResolution;
uniform sampler2D uSceneOneTexture;
uniform sampler2D uSceneTwoTexture;
uniform sampler2D uMaskTexture;
uniform float uSceneTransitionProgress;

void main() {
    vec4 sceneOneColor = texture2D(uSceneOneTexture, vUv);
    vec4 sceneTwoColor = texture2D(uSceneTwoTexture, vUv);

    float maskAlpha = texture2D(uMaskTexture, vUv).r;

    float blend = smoothstep(
        uSceneTransitionProgress - 0.05,
        uSceneTransitionProgress + 0.0,
        maskAlpha
    );

    vec4 finalColor = mix(sceneTwoColor, sceneOneColor, blend);

    gl_FragColor = vec4(finalColor.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}