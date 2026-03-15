const { useState, useEffect, useRef } = window.React;
const THREE = window.THREE;
const ReactDOM = window.ReactDOM;

const App = () => {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);

    const [gap, setGap] = useState(12);
    const [dot, setDot] = useState(0.18);
    const [speed, setSpeed] = useState(0.4);
    const [blur, setBlur] = useState(0.003);
    const [sat, setSat] = useState(1.0);
    const [bright, setBright] = useState(1.0);

    const rendererRef = useRef(null);
    const materialRef = useRef(null);

    useEffect(() => {
        const initCamera = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play();
                }
            } catch (err) { console.error("Camera access denied", err); }
        };
        initCamera();

        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        const renderer = new THREE.WebGLRenderer({ canvas: canvasRef.current, antialias: true });
        renderer.setSize(window.innerWidth, window.innerHeight);
        rendererRef.current = renderer;

        const video = document.createElement('video');
        const videoTexture = new THREE.VideoTexture(videoRef.current || video);

        const material = new THREE.ShaderMaterial({
            uniforms: {
                uTexture: { value: videoTexture },
                uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
                uTime: { value: 0.0 },
                uDotScale: { value: gap },
                uDotSize: { value: dot },
                uSpeed: { value: speed },
                uBlur: { value: blur },
                uSaturation: { value: sat },
                uBrightness: { value: bright }
            },
            vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position, 1.0); }`,
            fragmentShader: `
                uniform sampler2D uTexture;
                uniform vec2 uResolution;
                uniform float uTime;
                uniform float uDotScale;
                uniform float uDotSize;
                uniform float uSpeed;
                uniform float uBlur;
                uniform float uSaturation;
                uniform float uBrightness;
                varying vec2 vUv;

                vec2 hash22(vec2 p) {
                    vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .9731));
                    p3 += dot(p3, p3.yzx + 33.33);
                    return fract((p3.xx + p3.yz) * p3.zy);
                }

                void main() {
                    vec4 blurred = texture2D(uTexture, vUv);
                    blurred += texture2D(uTexture, vUv + vec2(uBlur, 0.0));
                    blurred += texture2D(uTexture, vUv - vec2(uBlur, 0.0));
                    blurred += texture2D(uTexture, vUv + vec2(0.0, uBlur));
                    blurred += texture2D(uTexture, vUv - vec2(0.0, uBlur));
                    blurred /= 5.0;
                    
                    vec2 st = vUv * uDotScale;
                    st.x *= uResolution.x / uResolution.y;
                    vec2 i_st = floor(st);
                    vec2 f_st = fract(st);
                    vec2 point = hash22(i_st);
                    point = 0.5 + 0.15 * sin(uTime * uSpeed + 6.2831 * point);
                    
                    float dist = length(f_st - point);
                    float dotMask = 1.0 - smoothstep(uDotSize, uDotSize + 0.02, dist);
                    vec2 randomSamplePos = hash22(i_st + 99.0); 
                    vec4 sampledColor = texture2D(uTexture, randomSamplePos);
                    
                    vec3 color = sampledColor.rgb;
                    float gray = dot(color, vec3(0.299, 0.587, 0.114));
                    color = mix(vec3(gray), color, uSaturation);
                    color *= uBrightness;

                    gl_FragColor = mix(blurred, vec4(color, 1.0), dotMask);
                }
            `
        });
        materialRef.current = material;
        scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

        const animate = (time) => {
            material.uniforms.uTime.value = time * 0.001;
            renderer.render(scene, camera);
            requestAnimationFrame(animate);
        };
        requestAnimationFrame(animate);

        const handleResize = () => {
            renderer.setSize(window.innerWidth, window.innerHeight);
            material.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
        };
        window.addEventListener('resize', handleResize);
        return () => renderer.dispose();
    }, []);

    useEffect(() => {
        if (materialRef.current) {
            const u = materialRef.current.uniforms;
            u.uDotScale.value = gap;
            u.uDotSize.value = dot;
            u.uSpeed.value = speed;
            u.uBlur.value = blur;
            u.uSaturation.value = sat;
            u.uBrightness.value = bright;
        }
    }, [gap, dot, speed, blur, sat, bright]);

    // UI 사이즈 및 디자인 최적화
    const CustomSlider = ({ label, value, min, max, step, onChange }) => (
        React.createElement('div', { style: { marginBottom: '10px' } },
            React.createElement('label', { style: { display: 'block', fontSize: '11px', color: '#000', marginBottom: '2px', fontWeight: '400' } }, label),
            React.createElement('input', {
                type: 'range', min, max, step, value,
                onChange: (e) => onChange(parseFloat(e.target.value)),
                className: 'minimal-slider'
            })
        )
    );

    return React.createElement('div', { style: { width: '100vw', height: '100vh', background: '#000', overflow: 'hidden' } },
        React.createElement('video', { ref: videoRef, style: { display: 'none' }, playsInline: true, muted: true }),
        React.createElement('canvas', { ref: canvasRef, style: { width: '100%', height: '100%' } }),

        // --- 60% 사이즈 & 반투명 패널 ---
        React.createElement('div', {
            style: {
                position: 'absolute', top: '30px', left: '30px',
                width: '160px', // 기존 260px에서 약 60% 축소
                background: 'rgba(255, 255, 255, 0.45)',
                backdropFilter: 'blur(10px)',
                padding: '18px', borderRadius: '22px',
                zIndex: 200, fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
                boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
            }
        },
            CustomSlider({ label: "Gap", value: gap, min: 5, max: 25, step: 1, onChange: setGap }),
            CustomSlider({ label: "Dot", value: dot, min: 0.05, max: 0.35, step: 0.01, onChange: setDot }),
            CustomSlider({ label: "Speed", value: speed, min: 0, max: 2, step: 0.1, onChange: setSpeed }),
            CustomSlider({ label: "Blur", value: blur, min: 0, max: 0.01, step: 0.001, onChange: setBlur }),
            CustomSlider({ label: "Saturation", value: sat, min: 0, max: 2, step: 0.1, onChange: setSat }),
            CustomSlider({ label: "Brightness", value: bright, min: 0.5, max: 2, step: 0.1, onChange: setBright })
        )
    );
};

const root = ReactDOM.createRoot(document.getElementById('app'));
root.render(React.createElement(App));