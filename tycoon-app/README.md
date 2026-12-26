# 나이스치킨 타이쿤 (출시용 새 앱)

노릇할 때 위로 밀어 건지고, 가족과 함께 키우는 방치형 타이쿤이다. 튀김 타이밍, 양념 조합, 배달 달리기, 손님 도감, 피버, 황금닭, 비법 카드, 라이벌 대결이 있다. 기존 웹 게임(저장소 최상위 폴더)과는 따로 돌아가며 서로 영향을 주지 않는다.

## 구조

| 위치 | 하는 일 |
| --- | --- |
| `packages/shared` | 황금알 상품·가격·보상 목록과 지갑 규칙. 앱과 서버가 같은 파일을 쓴다 |
| `apps/client/src/core` | 게임 규칙과 수치. 화면·서버를 모르는 순수 계산이라 따로 시험한다 |
| `apps/client/src/render`, `ui` | 도트 그림, 화면, 조작 |
| `apps/client/src/platform` | 저장, 지갑, 서버 연결, 소리. 앱으로 감쌀 때 바꿔 끼우는 곳 |
| `apps/server` | 계정, 저장, 황금알 장부, 결제 확인 (Hono + Postgres) |
| `tools` | 그림·글꼴 만들기, 밸런스 측정, 화면 사진 |

메뉴·가족·지점·연구를 늘릴 때는 `apps/client/src/core/content.ts`, 손님·라이벌·비법을 늘릴 때는 `content-fun.ts`, 재료·양념·배달 길을 늘릴 때는 `content-play.ts`, 팔 물건을 늘릴 때는 `packages/shared/src/catalog.ts`에 줄을 더한다. 그림 이름은 `m_`, `s_`, `r_`, `i_`, `g_`(손님), `v_`(라이벌), `n_`(재료), `u_`(양념), `o_`(배달 장애물) 뒤에 id를 붙이며, 그림이 빠지면 테스트가 실패한다.

## 명령

```
npm install
npm run dev          # 앱을 켠다 (서버 없이 기기 안에서만 도는 체험판)
npm run check        # 타입 검사
npm test             # 규칙·지갑·서버 시험 (메모리 Postgres)
npm run e2e          # 진짜 브라우저로 조작하는 시험
npm run simulate 능숙 # 가상 손님(능숙|느긋)으로 진행 속도 재기
npm run prototype    # 링크 하나로 보낼 HTML 한 장 (apps/client/dist/prototype)
npm run art          # 도트 그림 다시 만들기 (Python, Pillow)
```

- 진짜 Postgres로 서버를 시험하려면 `TEST_DATABASE_URL=postgres://… npm test`.
- 앱을 서버와 붙이려면 `VITE_API_URL=https://… npm run build`. 이 값이 있으면 체험판 도구가 사라지고 서버 지갑·저장을 쓴다.
- 화면 글자를 바꾸면 `python3 tools/fonts.py <@fontsource 폴더>`로 글꼴을 다시 만든다. 글꼴은 Jua와 IBM Plex Sans KR(SIL OFL 1.1)이다.

서버 설명은 [docs/server.md](docs/server.md), 밸런스 근거는 [docs/balance.md](docs/balance.md)에 있다.
