# 코스피 꼬리위험 측정기 — Vercel 배포 가이드

정규분포 모델이 숨기는 꼬리위험(팻테일)을 Expected Shortfall로 드러내는 사이트입니다.
실시간 코스피 데이터는 `api/kospi.js`(서버리스 함수)가 **서버에서** 대신 불러오므로 브라우저 CORS 문제가 없습니다.

## 폴더 구조
```
kospi-risk-app/
├── index.html       ← 사이트 본체 (그대로 열어도 미리보기 데이터로 동작)
└── api/
    └── kospi.js     ← 야후→Stooq 순으로 데이터를 받아오는 프록시 (/api/kospi)
```
별도 설치(package.json)는 필요 없습니다. Node 18+ 의 내장 fetch만 사용합니다.

---

## 배포 방법 A — Vercel CLI (가장 빠름)

1. Node.js 설치 (https://nodejs.org, LTS)
2. 터미널에서:
   ```bash
   npm i -g vercel
   cd kospi-risk-app
   vercel            # 안내에 따라 로그인 후 Enter 몇 번이면 미리보기 배포
   vercel --prod     # 정식 배포 → https://<프로젝트이름>.vercel.app
   ```

## 배포 방법 B — GitHub + Vercel 대시보드

1. 이 폴더를 GitHub 저장소에 올린다(구조 그대로).
2. https://vercel.com 로그인 → **Add New… → Project** → 그 저장소 **Import**.
3. 설정은 기본값 그대로 **Deploy**. 끝.

---

## 동작 확인

- 배포 주소 접속 → 상단 **“실시간 코스피 불러오기”** 클릭 → 배지가 초록색(실시간)으로 바뀌면 성공.
- 함수만 따로 확인하려면 브라우저에서 직접 열어보세요:
  ```
  https://<프로젝트이름>.vercel.app/api/kospi
  ```
  `{ "source": "Yahoo Finance", "count": ..., "prices": [...] }` 형태의 JSON이 나오면 정상입니다.

## 참고

- 야후가 일시적으로 막히면 함수가 자동으로 **Stooq**로 폴백합니다(`source` 값으로 어디서 받았는지 표시).
- 응답은 10분간 캐시되어 반복 접속이 빠르고 데이터 제공처 부하도 줄입니다.
- 미장 비교를 추가하고 싶으면 함수가 이미 `^GSPC`를 지원합니다: `/api/kospi?symbol=^GSPC`.
- 데이터·계산은 교육/탐구용입니다. 실제 투자 판단의 근거가 아닙니다.
