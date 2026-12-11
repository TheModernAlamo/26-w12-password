# 비밀번호 보안 도구

React + JavaScript + Vite로 만든 개인정보 보호 중심 비밀번호 보안 도구입니다.

## 주요 기능

- 비밀번호 강도 실시간 검사
- `crypto.getRandomValues()` 기반의 안전한 비밀번호 생성
- HIBP k-익명성 범위 API를 이용한 유출 확인
- 브라우저 안에서만 수행되는 강도 분석과 해시 비교
- 데스크톱과 모바일에 대응하는 반응형 UI

## 보안 원칙

- 원본 비밀번호는 외부로 전송하지 않습니다.
- 강도 검사와 생성은 네트워크 요청 없이 브라우저에서 처리합니다.
- 유출 확인 시 SHA-1 전체 해시가 아니라 앞 5글자만 HIBP에 전송합니다.
- 뒤 35글자와 유출 횟수는 브라우저에서 대문자 기준으로 비교합니다.
- 비밀번호를 `console.log`, `localStorage`, `sessionStorage`에 기록하지 않습니다.
- 보안 난수 생성에는 `Math.random()` 대신 `crypto.getRandomValues()`를 사용합니다.

## 로컬 실행

```bash
npm install
npm run dev
```

개발 서버 주소는 기본적으로 `http://localhost:5173`입니다.

## 빌드 및 배포

```bash
npm run build
npm run preview
npm run deploy
```

`vite.config.js`의 `base: './'` 설정은 GitHub Pages 하위 경로에서도 자산을 정상적으로 로드하도록 합니다.

## k-익명성 동작

1. 브라우저에서 입력 비밀번호의 SHA-1 해시를 계산합니다.
2. 해시의 앞 5글자를 추출합니다.
3. `https://api.pwnedpasswords.com/range/{앞_5글자}`에 요청합니다.
4. 응답의 `뒤_35글자:유출횟수` 목록을 브라우저에서 확인합니다.
5. 일치하는 뒤 35글자가 있으면 유출 횟수를 표시합니다.

예시 요청:

```text
GET https://api.pwnedpasswords.com/range/5BAA6
```

`5BAA6`은 비밀번호 `password`의 SHA-1 해시 앞 5글자입니다. 이 예시는 비민감한 테스트 값이며 원본 비밀번호와 전체 해시는 전송하지 않습니다.

## Network 탭 검증 절차

1. 개발자 도구의 **Network** 탭을 엽니다.
2. 비밀번호를 입력하고 강도 검사 또는 생성기를 사용합니다.
3. **유출 여부 확인**을 누릅니다.
4. `api.pwnedpasswords.com/range/` 요청을 선택합니다.
5. 요청 URL이 `/range/` 뒤에 5글자만 포함하는지 확인합니다.
6. 원본 비밀번호와 전체 SHA-1 해시가 요청 URL, 헤더, 본문에 없는지 확인합니다.
7. 응답 목록의 뒤 35글자 비교가 브라우저에서 이루어지는지 확인합니다.

## 한계

- HIBP 서버는 요청한 5글자, IP 주소와 요청 시각을 볼 수 있습니다.
- “발견되지 않음”은 해당 비밀번호가 절대 유출되지 않았음을 보장하지 않습니다.
- SHA-1은 HIBP 호환을 위한 용도이며 비밀번호 저장이나 인증 해싱에는 사용하지 않습니다.

## 환경 파일 보호

`.gitignore`에는 `.env`, `.env.*` 제외 규칙과 `.env.example` 예외가 포함되어 있습니다.
