/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/**/*.{js,ts,jsx,tsx,html}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        nexus: {
          bg: '#0d1117',
          surface: '#161b22',
          border: '#21262d',
          hover: '#1c2128',
          text: '#e6edf3',
          muted: '#8b949e',
          accent: '#58a6ff',
          purple: '#bc8cff',
          green: '#3fb950',
          red: '#f85149',
          yellow: '#d29922',
          cyan: '#39d2c0',
          orange: '#f0883e',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', '"Cascadia Code"', 'Menlo', 'Monaco', 'monospace'],
      },
      animation: {
        'glow-pulse': 'glow-pulse 2s ease-in-out infinite alternate',
        'fade-in': 'fade-in 0.2s ease-out',
        'slide-in': 'slide-in 0.3s ease-out',
        'shimmer': 'shimmer 2s linear infinite',
        'float': 'float 3s ease-in-out infinite',
        'pulse-border': 'pulse-border 2s ease-in-out infinite',
      },
      keyframes: {
        'glow-pulse': {
          '0%': { boxShadow: '0 0 5px rgba(88, 166, 255, 0.2)' },
          '100%': { boxShadow: '0 0 20px rgba(88, 166, 255, 0.4)' },
        },
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(-4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in': {
          '0%': { opacity: '0', transform: 'translateX(-8px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        'shimmer': {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'pulse-border': {
          '0%, 100%': { borderColor: '#30363d' },
          '50%': { borderColor: '#58a6ff' },
        },
      },
      backdropBlur: {
        xs: '2px',
      },
      transformOrigin: {
        '0': '0%',
        '50': '50%',
        '100': '100%',
      },
      rotate: {
        '15': '15deg',
        '30': '30deg',
        '45': '45deg',
        '60': '60deg',
        '90': '90deg',
        '180': '180deg',
      },
      rotateX: {
        '0': '0deg',
        '90': '90deg',
      },
      rotateY: {
        '0': '0deg',
        '90': '90deg',
        '180': '180deg',
      },
      transformStyle: {
        'preserve-3d': 'preserve-3d',
        'flat': 'flat',
      },
      backfaceVisibility: {
        'visible': 'visible',
        'hidden': 'hidden',
      },
      clipPath: {
        'reveal': 'polygon(0 0, 100% 0, 100% 100%, 0% 100%)',
        'hidden': 'polygon(0 0, 100% 0, 100% 0, 0 0)',
      },
    },
  },
  plugins: [],
};
