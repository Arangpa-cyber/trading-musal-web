import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// 배포(GitHub Pages)는 https://arangpa-cyber.github.io/trading-musal-web/ 아래에 놓인다.
export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  // 빌드와 빌드 미리보기(vite preview)는 배포와 같은 경로, 개발 서버는 루트.
  base: command === 'build' || isPreview ? '/trading-musal-web/' : '/',
  // 앱 정보 "버전" — 빌드한 날짜(배포할 때마다 바뀐다).
  define: { __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
  // 잘 안 바뀌는 대형 외부 라이브러리를 별도 청크로 분리해 배포 뒤 브라우저 캐시 재사용률을 높인다.
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules\/(react|react-dom|scheduler)\//, priority: 20 },
            { name: 'vendor-supabase', test: /node_modules\/@supabase\//, priority: 20 },
            { name: 'vendor-charts', test: /node_modules\/(recharts|d3-|victory-vendor)\//, priority: 20 },
          ],
        },
      },
    },
  },
}))
