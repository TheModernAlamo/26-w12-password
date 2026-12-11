import { useMemo, useRef, useState } from 'react'
import './App.css'

const CHARACTER_SETS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  special: '!@#$%^&*()-_=+[]{};:,.?',
}

const COMMON_PATTERNS = [
  'password',
  'qwerty',
  '1234',
  '1111',
  'abcd',
  'letmein',
  'welcome',
  'admin',
]

function analyzePassword(password) {
  if (!password) {
    return {
      label: '비밀번호를 입력하세요',
      level: 0,
      score: 0,
      length: 0,
      composition: {
        uppercase: false,
        lowercase: false,
        numbers: false,
        special: false,
      },
      recommendations: ['비밀번호를 입력해 강도를 확인하세요.'],
    }
  }

  const composition = {
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    numbers: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  }

  let score = 0
  if (password.length >= 8) score += 1
  if (password.length >= 12) score += 1
  if (password.length >= 16) score += 1
  if (password.length >= 20) score += 1
  score += Object.values(composition).filter(Boolean).length

  const normalized = password.toLowerCase()
  const hasCommonPattern = COMMON_PATTERNS.some((pattern) =>
    normalized.includes(pattern),
  )
  const hasRepeatedCharacters = /(.)\1{2,}/.test(password)
  const hasSequence =
    /(?:0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|wert)/i.test(
      password,
    )

  if (hasCommonPattern) score -= 2
  if (hasRepeatedCharacters) score -= 1
  if (hasSequence) score -= 1

  const normalizedScore = Math.max(0, Math.min(score, 8))
  const labels = ['매우 약함', '약함', '보통', '강함', '매우 강함']
  let level = 0
  if (normalizedScore >= 7) level = 4
  else if (normalizedScore >= 5) level = 3
  else if (normalizedScore >= 3) level = 2
  else if (normalizedScore >= 1) level = 1

  const recommendations = []
  if (password.length < 12) recommendations.push('길이를 12자 이상으로 늘리세요.')
  if (!composition.uppercase) recommendations.push('대문자를 하나 이상 추가하세요.')
  if (!composition.lowercase) recommendations.push('소문자를 하나 이상 추가하세요.')
  if (!composition.numbers) recommendations.push('숫자를 하나 이상 추가하세요.')
  if (!composition.special) recommendations.push('특수문자를 하나 이상 추가하세요.')
  if (hasCommonPattern) recommendations.push('일반적인 단어나 패턴을 제거하세요.')
  if (hasRepeatedCharacters) recommendations.push('연속으로 반복되는 문자를 줄이세요.')
  if (hasSequence) recommendations.push('키보드나 숫자의 순차 패턴을 피하세요.')
  if (recommendations.length === 0) {
    recommendations.push('현재 조합은 강합니다. 다른 계정과 재사용하지 마세요.')
  }

  return {
    label: labels[level],
    level,
    score: normalizedScore,
    length: password.length,
    composition,
    recommendations,
  }
}

function secureRandomIndex(max) {
  const limit = Math.floor(0x100000000 / max) * max
  const buffer = new Uint32Array(1)

  do {
    window.crypto.getRandomValues(buffer)
  } while (buffer[0] >= limit)

  return buffer[0] % max
}

function randomCharacter(characters) {
  return characters[secureRandomIndex(characters.length)]
}

function generatePassword(length, selectedSets) {
  const requiredSets = selectedSets.map((key) => CHARACTER_SETS[key])
  const pool = requiredSets.join('')
  const password = requiredSets.map(randomCharacter)

  while (password.length < length) {
    password.push(randomCharacter(pool))
  }

  for (let index = password.length - 1; index > 0; index -= 1) {
    const randomIndex = secureRandomIndex(index + 1)
    ;[password[index], password[randomIndex]] = [
      password[randomIndex],
      password[index],
    ]
  }

  return password.join('')
}

async function sha1Hex(value) {
  const digest = await window.crypto.subtle.digest(
    'SHA-1',
    new TextEncoder().encode(value),
  )
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
}

function App() {
  const [activeTab, setActiveTab] = useState('checker')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [breachStatus, setBreachStatus] = useState('idle')
  const [breachResult, setBreachResult] = useState(null)
  const [generatorLength, setGeneratorLength] = useState(16)
  const [characterTypes, setCharacterTypes] = useState({
    uppercase: true,
    lowercase: true,
    numbers: true,
    special: true,
  })
  const [generatedPassword, setGeneratedPassword] = useState('')
  const [copyStatus, setCopyStatus] = useState('idle')
  const requestSequence = useRef(0)

  const strength = useMemo(() => analyzePassword(password), [password])
  const generatedStrength = useMemo(
    () => analyzePassword(generatedPassword),
    [generatedPassword],
  )

  const selectedTypes = Object.keys(characterTypes).filter(
    (key) => characterTypes[key],
  )

  function updatePassword(value) {
    setPassword(value)
    requestSequence.current += 1
    setBreachStatus('idle')
    setBreachResult(null)
  }

  function toggleCharacterType(key) {
    setCharacterTypes((current) => ({
      ...current,
      [key]: !current[key],
    }))
  }

  function createPassword() {
    if (selectedTypes.length === 0) return
    setGeneratedPassword(generatePassword(generatorLength, selectedTypes))
    setCopyStatus('idle')
  }

  async function copyGeneratedPassword() {
    if (!generatedPassword) return
    try {
      await navigator.clipboard.writeText(generatedPassword)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  async function checkBreach() {
    if (!password) return

    const sequence = requestSequence.current + 1
    requestSequence.current = sequence
    setBreachStatus('loading')
    setBreachResult(null)

    try {
      const fullHash = await sha1Hex(password)
      const prefix = fullHash.slice(0, 5)
      const suffix = fullHash.slice(5)
      const response = await fetch(
        `https://api.pwnedpasswords.com/range/${prefix}`,
      )

      if (!response.ok) {
        throw new Error(`HIBP API 응답 오류 (${response.status})`)
      }

      const responseText = await response.text()
      const match = responseText
        .split(/\r?\n/)
        .map((line) => line.split(':'))
        .find(([hash]) => hash.trim().toUpperCase() === suffix)

      if (requestSequence.current !== sequence) return

      if (match) {
        setBreachResult({
          found: true,
          count: Number(match[1]),
        })
      } else {
        setBreachResult({ found: false, count: 0 })
      }
      setBreachStatus('success')
    } catch (error) {
      if (requestSequence.current !== sequence) return
      setBreachResult({
        found: null,
        message:
          error instanceof Error
            ? error.message
            : '유출 확인 요청을 완료할 수 없습니다.',
      })
      setBreachStatus('error')
    }
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div>
          <span className="eyebrow">PRIVACY-FIRST SECURITY TOOL</span>
          <h1>비밀번호 보안 도구</h1>
          <p>강도 확인, 안전한 생성, 유출 여부 점검을 한 곳에서.</p>
        </div>
        <div className="privacy-pill">
          <span aria-hidden="true">●</span>
          비밀번호는 브라우저 안에서만 처리
        </div>
      </header>

      <nav className="tabs" aria-label="보안 도구 메뉴">
        <button
          type="button"
          className={activeTab === 'checker' ? 'active' : ''}
          onClick={() => setActiveTab('checker')}
        >
          강도 검사
        </button>
        <button
          type="button"
          className={activeTab === 'generator' ? 'active' : ''}
          onClick={() => setActiveTab('generator')}
        >
          안전한 생성기
        </button>
        <button
          type="button"
          className={activeTab === 'privacy' ? 'active' : ''}
          onClick={() => setActiveTab('privacy')}
        >
          개인정보 보호
        </button>
      </nav>

      <main>
        {activeTab === 'checker' && (
          <section className="panel">
            <div className="panel-heading">
              <span className="step">01</span>
              <div>
                <h2>비밀번호 강도 검사</h2>
                <p>입력한 내용은 외부로 전송되지 않습니다.</p>
              </div>
            </div>

            <div className="checker-layout">
              <div className="checker-main">
                <label htmlFor="password">비밀번호 입력</label>
                <div className="password-field">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => updatePassword(event.target.value)}
                    placeholder="비밀번호를 입력하세요"
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 표시'}
                  >
                    {showPassword ? '숨기기' : '표시'}
                  </button>
                </div>

                <div className="strength-header">
                  <span>강도</span>
                  <strong className={`level-${strength.level}`}>
                    {strength.label}
                  </strong>
                </div>
                <div
                  className="strength-meter"
                  role="meter"
                  aria-label="비밀번호 강도"
                  aria-valuemin="0"
                  aria-valuemax="5"
                  aria-valuenow={strength.level}
                >
                  {[1, 2, 3, 4, 5].map((segment) => (
                    <span
                      key={segment}
                      className={segment <= strength.level ? 'filled' : ''}
                    />
                  ))}
                </div>

                <div className="composition-grid">
                  <span className={strength.composition.uppercase ? 'ok' : ''}>
                    대문자
                  </span>
                  <span className={strength.composition.lowercase ? 'ok' : ''}>
                    소문자
                  </span>
                  <span className={strength.composition.numbers ? 'ok' : ''}>
                    숫자
                  </span>
                  <span className={strength.composition.special ? 'ok' : ''}>
                    특수문자
                  </span>
                </div>

                <button
                  type="button"
                  className="primary-button breach-button"
                  onClick={checkBreach}
                  disabled={!password || breachStatus === 'loading'}
                >
                  {breachStatus === 'loading'
                    ? '유출 여부 확인 중...'
                    : '유출 여부 확인'}
                </button>

                {breachStatus === 'success' && breachResult?.found && (
                  <div className="result-card danger" role="status">
                    <strong>유출된 비밀번호입니다</strong>
                    <p>
                      알려진 유출 데이터셋에서 {breachResult.count.toLocaleString()}
                      회 발견되었습니다. 즉시 변경하세요.
                    </p>
                  </div>
                )}
                {breachStatus === 'success' && breachResult?.found === false && (
                  <div className="result-card safe" role="status">
                    <strong>데이터셋에서 발견되지 않았습니다</strong>
                    <p>
                      이는 알려진 유출 기록이 없다는 뜻이지, 안전이 보장된다는 뜻은
                      아닙니다.
                    </p>
                  </div>
                )}
                {breachStatus === 'error' && (
                  <div className="result-card error" role="alert">
                    <strong>확인 요청 실패</strong>
                    <p>{breachResult?.message}</p>
                    <button type="button" onClick={checkBreach}>
                      다시 시도
                    </button>
                  </div>
                )}
              </div>

              <aside className="analysis-card">
                <h3>분석 결과</h3>
                <dl>
                  <div>
                    <dt>길이</dt>
                    <dd>{strength.length}자</dd>
                  </div>
                  <div>
                    <dt>분류</dt>
                    <dd>{strength.label}</dd>
                  </div>
                </dl>
                <h4>권장 사항</h4>
                <ul>
                  {strength.recommendations.map((recommendation) => (
                    <li key={recommendation}>{recommendation}</li>
                  ))}
                </ul>
              </aside>
            </div>
          </section>
        )}

        {activeTab === 'generator' && (
          <section className="panel">
            <div className="panel-heading">
              <span className="step">02</span>
              <div>
                <h2>안전한 비밀번호 생성기</h2>
                <p>Web Crypto API의 난수 생성기로 편향 없이 생성합니다.</p>
              </div>
            </div>

            <div className="generator-layout">
              <div>
                <div className="range-label">
                  <label htmlFor="length">비밀번호 길이</label>
                  <output htmlFor="length">{generatorLength}자</output>
                </div>
                <input
                  id="length"
                  type="range"
                  min="8"
                  max="64"
                  value={generatorLength}
                  onChange={(event) =>
                    setGeneratorLength(Number(event.target.value))
                  }
                />

                <fieldset>
                  <legend>사용할 문자 종류</legend>
                  {[
                    ['uppercase', '대문자 (A-Z)'],
                    ['lowercase', '소문자 (a-z)'],
                    ['numbers', '숫자 (0-9)'],
                    ['special', '특수문자'],
                  ].map(([key, label]) => (
                    <label className="checkbox-row" key={key}>
                      <input
                        type="checkbox"
                        checked={characterTypes[key]}
                        onChange={() => toggleCharacterType(key)}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </fieldset>

                {selectedTypes.length === 0 && (
                  <p className="inline-error" role="alert">
                    최소 한 가지 문자 종류를 선택하세요.
                  </p>
                )}
                <button
                  type="button"
                  className="primary-button"
                  onClick={createPassword}
                  disabled={selectedTypes.length === 0}
                >
                  비밀번호 생성
                </button>
              </div>

              <div className="generated-card">
                <span className="muted-label">생성된 비밀번호</span>
                <div className="generated-value">
                  {generatedPassword || '생성 버튼을 눌러주세요'}
                </div>
                {generatedPassword && (
                  <>
                    <div className="generated-meta">
                      <span>{generatedStrength.label}</span>
                      <span>{generatedPassword.length}자</span>
                    </div>
                    <div className="action-row">
                      <button type="button" onClick={copyGeneratedPassword}>
                        복사
                      </button>
                      <button type="button" onClick={createPassword}>
                        다시 생성
                      </button>
                    </div>
                    {copyStatus === 'copied' && (
                      <p className="copy-feedback" role="status">
                        클립보드에 복사했습니다.
                      </p>
                    )}
                    {copyStatus === 'failed' && (
                      <p className="copy-feedback error" role="alert">
                        복사에 실패했습니다. 비밀번호를 직접 선택해 복사하세요.
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'privacy' && (
          <section className="panel privacy-panel">
            <div className="panel-heading">
              <span className="step">03</span>
              <div>
                <h2>개인정보 보호 원리</h2>
                <p>비밀번호를 보내지 않고 유출 여부를 확인하는 방법입니다.</p>
              </div>
            </div>

            <div className="privacy-grid">
              <article>
                <span>01</span>
                <h3>브라우저 안에서 처리</h3>
                <p>
                  강도 검사와 비밀번호 생성은 모두 브라우저에서 실행됩니다.
                  입력한 비밀번호는 저장하거나 로그로 기록하지 않습니다.
                </p>
              </article>
              <article>
                <span>02</span>
                <h3>SHA-1 해시 계산</h3>
                <p>
                  유출 확인을 위해서만 Web Crypto API로 SHA-1 해시를 계산합니다.
                  SHA-1은 비밀번호 저장용이 아니라 HIBP 호환용입니다.
                </p>
              </article>
              <article>
                <span>03</span>
                <h3>k-익명성 전송</h3>
                <p>
                  전체 해시가 아니라 앞 5글자만 HIBP range API로 보냅니다.
                  나머지 35글자는 브라우저에서 비교합니다.
                </p>
              </article>
              <article>
                <span>04</span>
                <h3>한계 이해하기</h3>
                <p>
                  서버는 요청한 5글자와 IP, 시간은 볼 수 있습니다. 또한
                  “발견되지 않음”은 비밀번호가 절대 유출되지 않았음을 보장하지
                  않습니다.
                </p>
              </article>
            </div>

            <div className="request-example">
              <span>실제 전송 예시</span>
              <code>GET https://api.pwnedpasswords.com/range/5BAA6</code>
              <p>
                위 예시는 비밀번호 <strong>password</strong>의 SHA-1 앞 5글자입니다.
                전체 해시와 원본 비밀번호는 전송하지 않습니다.
              </p>
            </div>
          </section>
        )}
      </main>

      <footer>
        <span>Privacy-first password security</span>
        <span>Local processing · k-anonymity · Web Crypto</span>
      </footer>
    </div>
  )
}

export default App
