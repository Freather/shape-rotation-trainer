# 도형추리 트레이너

인적성 도형추리·공간지각(입체 회전) 대비 웹앱. 기획: [PLAN.md](PLAN.md)

배포: https://freather.github.io/shape-rotation-trainer/

```
npm install
npm run dev     # 개발 서버 http://localhost:5173
npm test        # 엔진 단위 테스트 (Vitest)
npm run lint    # 코드 검사 (oxlint)
npm run build   # 정적 사이트 빌드 (dist/)
```

## 기술 스택

| 분야 | 사용한 것 | 하는 일 |
|---|---|---|
| 언어 | TypeScript 7 | 타입 검사로 회전·전개도 계산 실수를 미리 잡음 |
| 화면 | React 19 | 탭·문제풀이·설정 등 모든 화면 |
| 빌드·개발 서버 | Vite 8 (`@vitejs/plugin-react`) | 개발 중 바로 새로고침, 배포용 정적 파일 빌드 |
| 3D | three.js + React Three Fiber + drei | 샌드박스의 입체 돌리기·펼치기, 직접 돌려보기 판 |
| 2D 그림 | SVG (직접 그림) | 문제·보기 썸네일, 전개도, 다트판, 쌓기나무, 고르기 화면 아이콘 |
| 상태 관리 | zustand (`persist`) | 설정·풀이 기록·오답노트를 브라우저 localStorage에 저장 |
| AI 대화 | Claude API (`@anthropic-ai/sdk`) | 문제 옆에서 질문하기. 서버 없이 브라우저에서 바로 호출하고, 키는 사용자가 넣은 것만 그 브라우저에 보관 |
| 테스트 | Vitest | 회전 엔진·문제 생성·게임 점수 계산 단위 테스트 |
| 코드 검사 | oxlint | 린트 |
| 배포 | GitHub Actions → GitHub Pages | `main`에 push하면 테스트·빌드 후 자동 배포 (`.github/workflows/deploy.yml`) |

서버와 데이터베이스는 없어요. 문제 생성, 채점, 기록 저장이 모두 브라우저 안에서 이루어지는 정적 사이트예요.

## 구조
- `src/engine/` 순수 TS 변환 엔진 (렌더링과 분리, 모든 정답은 여기서 계산)
  - `solids.ts` 5종 정다면체 (면 = 정다각형, 면별 기호 위쪽 upRef)
  - `rotation.ts` 시험식 회전 명령 ↔ 축/각도, 회전대칭군(12/24/24/60/60), 스냅
  - `state.ts` 자세 + 거울상, 라벨, 슬롯별 모습(Look)과 시그니처
  - `net.ts` 전개도: 신장 트리, 펼침 변환, 2D 배치, 겹침 검사, 프리셋 11종 / `netEdit.ts` 전개도 만들기(면 떼고 붙이기)
  - `radial/` 평면 방사형(다트판형) 도형과 연산
  - `blocks.ts` 쌓기나무 / `octa.ts` 그림 정팔면체
  - `rules.ts` 번호 규칙 세트 랜덤 생성 / `question.ts`·`blockQuestions.ts`·`octaQuestions.ts` 문제 유형 1~22 + 오답 보기
  - `daily.ts` 날짜별 기록·연속 일수·캘린더 알림
  - `game.ts` 게임 요소: XP·레벨·칭호·콤보·오늘의 퀘스트·배지 (풀이 기록에서 계산, 따로 저장하지 않음)
  - `mix.ts` 종합 풀기: 여러 유형을 섞는 순서와 자동 난이도 (3연속 정답이면 올리고, 2번 연속 막히면 내림)
  - `looks.ts` 두 그림이 눈으로 같아 보이는지 (똑같아 보이는 보기가 나오지 않게)
- `src/render/` SVG 썸네일·애니메이션, three.js(R3F) 3D
- `src/features/` 샌드박스 / 문제풀이 / 종합 / 실전모드 / 오답노트 / 성장 / 매일 기록 / 통계 / 설정
  - `chat/` Claude에게 묻기: 문제를 글과 그림으로 정리해 보냄. 키가 없으면 복사해서 claude.ai에서 질문
  - `quiz/PickerIcons.tsx`·`quiz/PracticePicker.tsx` 문제풀이 고르기 화면 (유형 그림, 레벨 카드, 예시 문제 미리보기)
  - `game/` 상단 레벨 칩, XP·레벨업·배지 알림, 콤보 표시, 성장 탭
