# 서버

## 맡는 일

돈·메뉴 같은 게임 진행은 앱이 계산하고, **돈을 주고 사는 것(황금알, 아이템, 꾸미기)은 서버가 정한다.** 앱을 고쳐 돈 숫자를 바꿔도 자기 가게만 커질 뿐이고 황금알은 늘지 않는다.

| 주소 | 하는 일 |
| --- | --- |
| `POST /v1/accounts` | 익명 계정 만들기. 이름·전화번호를 받지 않는다 |
| `GET·PUT /v1/me/save` | 저장 읽기·쓰기. 다른 폰이 먼저 저장했으면 덮지 않고 409 |
| `GET /v1/me/wallet` | 황금알과 가진 물건 |
| `POST /v1/me/rewards/claim` | 할 일·이야기 보상. 금액과 하루 횟수는 서버 목록으로만 |
| `POST /v1/me/shop/buy`, `/v1/me/inventory/use` | 사기·쓰기. 같은 번호로 다시 보내도 한 번만 |
| `POST /v1/me/purchases` | 스토어 영수증 확인 뒤 지급. 매장 선물 코드도 같은 길 |
| `POST /v1/me/transfer`, `/v1/transfer/claim` | 폰 바꾸기 번호(10분, 한 번) |
| `DELETE /v1/me/account` | 계정 지우기 |
| `POST /internal/refund` | 환불 알림 처리. `INTERNAL_KEY`가 있어야 열린다 |

## 늘어날 때

- 서버는 아무것도 기억하지 않는다. 같은 서버를 여러 대 띄우면 그대로 나눠 받는다.
- 모든 표가 계정 번호로 나뉘어 있어 나중에 DB를 쪼갤 수 있다.
- 황금알 잔액은 언제나 장부(`ledger`) 합과 같다. 장부는 고치거나 지우지 않는다.
- 요청 제한(`limits.ts`), 스토어 확인(`purchases.ts`), DB(`db.ts`)는 작은 인터페이스라 하나씩 바꿀 수 있다. 사용자가 크게 늘면 요청 제한부터 Redis로 옮긴다.
- DB 변경은 `migrations`에 번호를 이어 새 파일로만 더한다.

## 올리기

1. Postgres를 만들고 `.env.example`의 값을 호스팅 서비스의 비밀 설정에 넣는다.
2. `npm ci && npm run build -w @nice/server`
3. `node apps/server/dist/migrate.mjs` 뒤에 `node apps/server/dist/main.mjs`
4. `/ready`가 `{"ok":true}`인지 본다.

## 출시 전에 남은 일

- **구글 결제는 진짜 스토어로 시험하지 않았다.** 확인 코드는 있고 흉내 낸 응답으로만 시험했다. 특히 프로모션 코드 구매가 `purchaseType: 1`로 오는지 비공개 테스트에서 확인한다.
- 앱이 결제창을 열 때 계정 번호를 `obfuscatedExternalAccountId`로 넣고, 서버가 지급했다고 답한 뒤 소비(consume) 처리를 해야 한다. 3일 안에 처리하지 않으면 구글이 환불한다.
- 구글 환불 알림(실시간 개발자 알림)을 받아 `/internal/refund`를 부르는 작업이 필요하다.
- 아이폰 결제 확인, 보상 광고, 관리자 화면은 없다.
- 운영에서는 DB 자동 백업과 오류 알림을 켠다.
- 이 저장소는 공개다. 열쇠와 비밀번호는 절대 커밋하지 않는다.
