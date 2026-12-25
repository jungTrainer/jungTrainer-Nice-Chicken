-- 계정: 처음에는 기기마다 익명 계정 하나. 나중에 구글·애플 로그인을 identities로 붙인다.
CREATE TABLE accounts (
  id          uuid PRIMARY KEY,
  created_at  timestamptz NOT NULL DEFAULT now(),
  last_seen   timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz
);
CREATE TABLE identities (
  provider    text NOT NULL,
  subject     text NOT NULL,
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, subject)
);
-- 열쇠(토큰) 원문은 저장하지 않고 SHA-256만 저장한다.
CREATE TABLE sessions (
  token_hash  text PRIMARY KEY,
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  last_used   timestamptz NOT NULL DEFAULT now(),
  -- 폰 바꾸기로 만든 열쇠. 처음 쓰이는 순간 다른 열쇠를 모두 끊는다.
  takes_over  boolean NOT NULL DEFAULT false
);
CREATE INDEX sessions_account ON sessions(account_id);
CREATE TABLE transfer_codes (
  code_hash   text PRIMARY KEY,
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  -- 번호를 넣은 새 폰의 표시. 답을 못 받은 같은 폰은 시간 안에 다시 받을 수 있다.
  claimer_hash text
);
CREATE INDEX transfer_codes_account ON transfer_codes(account_id);

-- 저장: revision이 맞을 때만 덮어쓴다. 최근 것 몇 개를 남겨 되돌릴 수 있다.
CREATE TABLE saves (
  account_id  uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  revision    integer NOT NULL,
  data        text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE save_history (
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  revision    integer NOT NULL,
  data        text NOT NULL,
  saved_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, revision)
);

-- 황금알: 잔액은 wallets, 모든 변화는 지우지 않는 ledger에 남긴다. 같은 거래 번호(ref)는 한 번만 들어간다.
CREATE TABLE wallets (
  account_id  uuid PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  paid        integer NOT NULL DEFAULT 0 CHECK (paid >= 0),
  free        integer NOT NULL DEFAULT 0 CHECK (free >= 0),
  -- 이미 쓴 황금알이 환불되어 모자란 만큼. 다음에 받는 황금알에서 먼저 뺀다.
  debt        integer NOT NULL DEFAULT 0 CHECK (debt >= 0)
);
CREATE TABLE ledger (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  ref         text NOT NULL,
  paid_delta  integer NOT NULL,
  free_delta  integer NOT NULL,
  debt_delta  integer NOT NULL DEFAULT 0,
  detail      jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account_id, ref)
);
CREATE TABLE inventory (
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  item_id     text NOT NULL,
  qty         integer NOT NULL CHECK (qty >= 0),
  PRIMARY KEY (account_id, item_id)
);
-- 스토어 영수증 하나는 계정 하나에 한 번만 쓰인다. 매장 선물 코드로 받은 것도 여기로 들어온다.
CREATE TABLE purchases (
  platform    text NOT NULL,
  order_id    text NOT NULL,
  account_id  uuid REFERENCES accounts(id) ON DELETE SET NULL,
  product_id  text NOT NULL,
  promo       boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  refunded_at timestamptz,
  PRIMARY KEY (platform, order_id)
);
CREATE INDEX purchases_account ON purchases(account_id, product_id);

-- 요청 제한은 서버가 여러 대여도 함께 세도록 DB에 둔다.
CREATE TABLE rate_limits (
  key          text NOT NULL,
  window_start bigint NOT NULL,
  hits         integer NOT NULL,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX rate_limits_window ON rate_limits(window_start);
