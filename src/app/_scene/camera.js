'use client'
import { forwardRef, useLayoutEffect, useEffect, useRef } from "react";
import { OrthographicCamera } from "@react-three/drei";
import { useThree, useFrame } from "@react-three/fiber";
import { useSpring } from "@react-spring/three";
import { usePathname } from "next/navigation";

const FRUSTUM = 3.5;

const CAMERA_CONFIG = {
    '/':         { zoom: 2.9, lookAt: [-0.1, 0,    0] },
    '/About':    { zoom: 2.9, lookAt: [-0.1, 0,    0] },
    '/Project':  { zoom: 15.0, lookAt: [-0.1, 0.258, 0] },
    '/Contacts': { zoom: 3.4, lookAt: [-0.1, 0.15, 0] },
    '/Service':  { zoom: 2.9, lookAt: [-0.1, 0,    0] },
};

const DEFAULT_CONFIG = CAMERA_CONFIG['/'];

const SPRING_CONFIG = { mass: 1, tension: 120, friction: 30 };

const OffscreenCamera = forwardRef(({ transitionSpring }, ref) => {
    const { size } = useThree();
    const pathname = usePathname();
    const prevPathnameRef = useRef(pathname);

    // Snapshot of camera state when a /Project transition begins — used as lerp "from"
    const transitionFromRef = useRef({
        zoom: DEFAULT_CONFIG.zoom,
        lx:   DEFAULT_CONFIG.lookAt[0],
        ly:   DEFAULT_CONFIG.lookAt[1],
        lz:   DEFAULT_CONFIG.lookAt[2],
    });

    const [spring, api] = useSpring(() => {
        const cfg = CAMERA_CONFIG[pathname] ?? DEFAULT_CONFIG;
        return {
            zoom: cfg.zoom,
            lx:   cfg.lookAt[0],
            ly:   cfg.lookAt[1],
            lz:   cfg.lookAt[2],
            config: SPRING_CONFIG,
        };
    });

    useEffect(() => {
        const prev = prevPathnameRef.current;
        prevPathnameRef.current = pathname;
        const cfg = CAMERA_CONFIG[pathname] ?? DEFAULT_CONFIG;

        if (pathname === '/Project') {
            // Freeze spring here; transitionSpring drives zoom in useFrame
            transitionFromRef.current = {
                zoom: spring.zoom.get(),
                lx:   spring.lx.get(),
                ly:   spring.ly.get(),
                lz:   spring.lz.get(),
            };
            return;
        }

        if (prev === '/Project') {
            // Warp spring to where the camera actually was so departure animates from the right place
            const pc = CAMERA_CONFIG['/Project'];
            api.set({ zoom: pc.zoom, lx: pc.lookAt[0], ly: pc.lookAt[1], lz: pc.lookAt[2] });
        }

        api.start({
            zoom: cfg.zoom,
            lx:   cfg.lookAt[0],
            ly:   cfg.lookAt[1],
            lz:   cfg.lookAt[2],
        });
    }, [pathname, api]);

    // Rebuild frustum planes on viewport resize
    useLayoutEffect(() => {
        if (!ref.current) return;
        const aspect = size.width / size.height;
        ref.current.left   = -FRUSTUM * aspect;
        ref.current.right  =  FRUSTUM * aspect;
        ref.current.top    =  FRUSTUM;
        ref.current.bottom = -FRUSTUM;
        ref.current.updateProjectionMatrix();
    }, [ref, size]);

    useFrame(() => {
        if (!ref.current) return;

        if (pathname === '/Project' && transitionSpring) {
            // Lerp camera in lockstep with the portal shader transition
            const p = transitionSpring.progress.get();
            const { zoom: fz, lx: flx, ly: fly, lz: flz } = transitionFromRef.current;
            const tc = CAMERA_CONFIG['/Project'];
            ref.current.zoom = fz + (tc.zoom - fz) * p;
            ref.current.lookAt(
                flx + (tc.lookAt[0] - flx) * p,
                fly + (tc.lookAt[1] - fly) * p,
                flz + (tc.lookAt[2] - flz) * p,
            );
        } else {
            ref.current.zoom = spring.zoom.get();
            ref.current.lookAt(spring.lx.get(), spring.ly.get(), spring.lz.get());
        }

        ref.current.updateProjectionMatrix();
    });

    return (
        <OrthographicCamera
            ref={ref}
            makeDefault
            position={[5, 5, 5]}
            near={0.1}
            far={1000}
        />
    );
});

export default OffscreenCamera;