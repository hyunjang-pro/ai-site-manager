import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' 로 두면 Vercel 루트든 GitHub Pages 하위 경로든 그대로 배포된다.
export default defineConfig({
  base: './',
  // JSX는 .jsx 파일에만 있다(src/lib·src/data의 .js에는 JSX 없음).
  // 기본 include는 .js까지 Babel로 처리해, 어휘 목록이 든 대형 lib 파일
  // (merge 1.5MB·classify 1.4MB·backup 1.2MB 등) 변환이 CI 빌드를 무너뜨렸다
  // (2026-12-31 run 52919096035·52921816542). .jsx만 처리한다.
  plugins: [react({ include: /\.jsx$/ })],
  build: {
    outDir: 'dist',
    sourcemap: false,
    // gzip 크기 계산은 표시용일 뿐이라 끈다 (대형 청크 압축 비용 절감)
    reportCompressedSize: false,
    rollupOptions: {
      // 어휘·동의어 목록이 든 대형 lib 모듈(merge·classify·backup 등)의
      // treeshake 포함 분석이 사실상 폭발한다: 로컬 빌드 16분 33초·피크 RSS 2.85GB,
      // CI는 빌드 단계 실패(run 52919096035·52921816542, NODE_OPTIONS 8192로도 실패).
      // 분석 옵션을 완화해도(annotations·propertyReadSideEffects 등 전부 끔) 4분 안에
      // 끝나지 않았고, treeshake를 끄면 47초로 끝난다. 대가는 미사용 코드가 남아
      // 번들이 커지는 것뿐이며 동작·금액·문서는 바뀌지 않는다.
      // lib 모듈을 쪼개거나 데이터로 분리하면 다시 켤 수 있다.
      // manualChunks로 대형 lib를 나누는 것도 측정했으나, 지연 청크에 있던 모듈까지
      // 초기 preload로 끌려와 첫 로딩 총량이 오히려 늘었다(4.02MB→4.97MB). 넣지 않는다.
      treeshake: false,
    },
    // 청크 크기 경고 한도를 올려 경고를 숨기지 않는다 (라운드21) — 기본값 500kB 유지
  },
});
