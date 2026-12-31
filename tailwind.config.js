/** @type {import('tailwindcss').Config} */
export default {
  // src/lib·src/data는 Tailwind 클래스를 만들지 않는다(className·클래스 문자열 없음).
  // 어휘·동의어 목록이 든 대형 lib 파일(merge/backup/storage 등, 한 줄 최대 21만 자)을
  // 스캔하면 후보 추출이 폭발해 CI 빌드가 실패했다(2026-12-31, run 52919096035·52921816542).
  // 클래스가 생기는 화면 파일만 스캔한다. lib에 클래스 문자열을 넣게 되면 여기에 경로를 추가할 것.
  content: ['./index.html', './src/App.jsx', './src/main.jsx', './src/components/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Pretendard',
          '-apple-system',
          'BlinkMacSystemFont',
          'Apple SD Gothic Neo',
          'Malgun Gothic',
          'system-ui',
          'sans-serif',
        ],
      },
      // 라운드8: 노안 기준 타입 스케일 상향 + rem (글자 크게 토글 연동)
      // 라운드27 밀도 예산: 2xs=14(배지 전용) xs=15(설명 최소) sm=15(본문)
      // base=16 lg=18 — 설명줄이 배지 크기로 내려가지 않는다. 정보 항목 수 동일.
      fontSize: {
        '2xs': ['0.875rem', '1.25rem'], // 라운드9: 13px 폐지 — 배지도 14px
        xs: ['0.9375rem', '1.375rem'],
        sm: ['0.9375rem', '1.375rem'],
        base: ['1rem', '1.5rem'],
        lg: ['1.125rem', '1.625rem'],
        xl: ['1.25rem', '1.75rem'],
        '2xl': ['1.375rem', '1.875rem'],
        '3xl': ['1.625rem', '2.125rem'],
        '4xl': ['1.9375rem', '2.375rem'],
        '5xl': ['2.25rem', '2.625rem'],
      },
      colors: {
        canvas: '#F2F4F6',
        // 라운드26: ink-3/4를 한 단계 어둡게 — 흰 배경·캔버스 위 작은 글자 대비 확보
        ink: {
          DEFAULT: '#191F28',
          2: '#46525F',
          3: '#55616F',
          4: '#5B6774',
        },
        // 라운드27: 흰 글자 on brand 대비 3.71:1 → DEFAULT를 strong 단계로
        // 내려 5.41:1 확보(주 버튼·선택 상태). strong은 hover·강조용 7.73:1.
        brand: {
          DEFAULT: '#1B64DA',
          strong: '#154FA8',
          soft: '#E8F3FF',
        },
      },
      minHeight: {
        14: '3.5rem',
        16: '4rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(17,24,39,0.04), 0 8px 24px -16px rgba(17,24,39,0.16)',
        float: '0 12px 32px -14px rgba(17,24,39,0.30)',
        brand: '0 8px 20px -8px rgba(27,100,218,0.55)',
      },
      keyframes: {
        shake: {
          '10%, 90%': { transform: 'translateX(-2px)' },
          '20%, 80%': { transform: 'translateX(3px)' },
          '30%, 50%, 70%': { transform: 'translateX(-6px)' },
          '40%, 60%': { transform: 'translateX(6px)' },
        },
        rise: {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        shake: 'shake 0.5s cubic-bezier(.36,.07,.19,.97) both',
        rise: 'rise 0.28s ease-out both',
      },
    },
  },
  plugins: [],
};
