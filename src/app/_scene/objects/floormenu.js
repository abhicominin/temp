import { Text } from '@react-three/drei'
import { useRef, useState, useEffect, useCallback } from 'react'
import { Color, MathUtils } from 'three'
import { usePathname, useRouter } from 'next/navigation'
import { useFrame } from '@react-three/fiber'
import gsap from 'gsap'

// ─── Constants ───────────────────────────────────────────────────────────────

const CUBE_SIZE    = 0.25
const TEXT_SPACING = 0.109

const MENU_TEXTS = ['ABOUT', 'PROJECTS', 'CONTACT', 'SERVICES']

const TEXT_TO_HREF = {
    ABOUT:    '/About',
    PROJECTS: '/Project',
    SERVICES: '/Service',
    CONTACT:  '/Contacts',
}

// Maps active pathname → which menu item should remain visible
const PATH_TO_TEXT = {
    '/About':    'ABOUT',
    '/Project':  'PROJECTS',
    '/Contacts': 'CONTACT',
    '/Service':  'SERVICES',
}

// Paths where the group does NOT rotate and all texts fade out
const FADE_ALL_PATHS = new Set(['/Project', '/Contacts'])

// Maps pathname → group rotation-z target (radians)
const ROTATION_MAP = {
    '/':       MathUtils.degToRad(0),
    '/About':  MathUtils.degToRad(41.5),
    '/Service': MathUtils.degToRad(40.2),
}

const COLOR_IDLE    = new Color('#484848')
const COLOR_HOVERED = new Color('#BF1736')

// ─── Component ───────────────────────────────────────────────────────────────

export default function FloorMenu() {
    const groupRef     = useRef()
    const materialRefs = useRef([])
    const pathname     = usePathname()
    const router       = useRouter()
    const [hoveredIndex, setHoveredIndex] = useState(null)

    // Plain objects that GSAP mutates; values are read imperatively in useFrame
    const rotProxy    = useRef({ z: ROTATION_MAP[pathname] ?? MathUtils.degToRad(0) })
    const opacProxies = useRef(MENU_TEXTS.map(() => ({ value: 1 })))
    const colProxies  = useRef(MENU_TEXTS.map(() => ({ r: COLOR_IDLE.r, g: COLOR_IDLE.g, b: COLOR_IDLE.b })))

    // Animate group rotation on route change (no rotation for fade-all paths)
    useEffect(() => {
        gsap.to(rotProxy.current, {
            z: FADE_ALL_PATHS.has(pathname) ? MathUtils.degToRad(0) : (ROTATION_MAP[pathname] ?? MathUtils.degToRad(0)),
            duration: 0.6,
            ease: 'power2.out',
            overwrite: true,
        })
    }, [pathname])

    // Animate per-item opacity on route change
    useEffect(() => {
        opacProxies.current.forEach((proxy, i) => {
            const visible = !FADE_ALL_PATHS.has(pathname) && (pathname === '/' || PATH_TO_TEXT[pathname] === MENU_TEXTS[i])
            gsap.to(proxy, {
                value: visible ? 1 : 0,
                duration: 0.4,
                ease: 'power2.out',
                overwrite: true,
            })
        })
    }, [pathname])

    // Animate per-item color on hover change
    useEffect(() => {
        colProxies.current.forEach((proxy, i) => {
            const color = hoveredIndex === i ? COLOR_HOVERED : COLOR_IDLE
            gsap.to(proxy, {
                r: color.r,
                g: color.g,
                b: color.b,
                duration: 0.5,
                ease: 'power1.inOut',
                overwrite: true,
            })
        })
    }, [hoveredIndex])

    // Kill all tweens on unmount to prevent memory leaks
    useEffect(() => {
        return () => {
            gsap.killTweensOf(rotProxy.current)
            opacProxies.current.forEach(p => gsap.killTweensOf(p))
            colProxies.current.forEach(p => gsap.killTweensOf(p))
        }
    }, [])

    useFrame(() => {
        if (groupRef.current) {
            groupRef.current.rotation.z = rotProxy.current.z
        }
        materialRefs.current.forEach((mat, i) => {
            if (!mat) return
            mat.opacity = opacProxies.current[i].value
            mat.color.setRGB(colProxies.current[i].r, colProxies.current[i].g, colProxies.current[i].b)
        })
    })

    const isInteractable = useCallback(
        (text) => pathname === '/' || PATH_TO_TEXT[pathname] === text,
        [pathname]
    )

    const handlePointerEnter = useCallback((text, index) => {
        if (!isInteractable(text)) return
        setHoveredIndex(index)
        document.body.style.cursor = 'pointer'
    }, [isInteractable])

    const handlePointerLeave = useCallback((text) => {
        if (!isInteractable(text)) return
        setHoveredIndex(null)
        document.body.style.cursor = 'default'
    }, [isInteractable])

    const handleClick = useCallback((text) => {
        if (!isInteractable(text)) return
        const href = TEXT_TO_HREF[text]
        if (href) router.push(href)
    }, [isInteractable, router])

    return (
        <group
            ref={groupRef}
            position={[CUBE_SIZE * 2.75, 0.01, CUBE_SIZE * 2.75]}
            rotation-x={-Math.PI / 2}
        >
            {MENU_TEXTS.map((text, index) => (
                <Text
                    key={text}
                    position={[0, index * -TEXT_SPACING, 0]}
                    font='/Fonts/FuturaCyrillicMedium.ttf'
                    fontSize={0.08}
                    anchorX='left'
                    anchorY='top'
                    onPointerEnter={() => handlePointerEnter(text, index)}
                    onPointerLeave={() => handlePointerLeave(text)}
                    onClick={() => handleClick(text)}
                >
                    {text}
                    <meshBasicMaterial
                        ref={el => (materialRefs.current[index] = el)}
                        color={COLOR_IDLE}
                        transparent
                    />
                </Text>
            ))}
        </group>
    )
}