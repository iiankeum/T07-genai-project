// 환경변수를 한곳에서 읽는다. 비밀값(키·토큰·암호)은 이 모듈 밖으로 값 그대로 내보내지 않고,
// 필요한 모듈이 secret() 으로만 꺼내 쓴다. 로그·응답에 비밀값을 넣지 않는다.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const APP_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const REPO_DIR = path.resolve(APP_DIR, '..', '..');

const env = process.env;
const str = (v, d = '') => (typeof v === 'string' && v.trim() !== '' ? v.trim() : d);
const int = (v, d) => (Number.isFinite(Number(v)) && String(v).trim() !== '' ? Number(v) : d);

function readCommit() {
  const fromEnv = str(env.GIT_COMMIT) || str(env.COMMIT_SHA) || str(env.SOURCE_VERSION);
  if (fromEnv) return fromEnv.slice(0, 40);
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: APP_DIR, stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 })
      .toString().trim();
  } catch {
    // .git 이 없는 배포본이면 REVISION 파일을 본다
    for (const f of [path.join(APP_DIR, 'REVISION'), path.join(REPO_DIR, 'REVISION')]) {
      try { if (existsSync(f)) return readFileSync(f, 'utf8').trim().slice(0, 40); } catch { /* 없음 */ }
    }
    return 'unknown';
  }
}

const SECRETS = {
  ANTHROPIC_API_KEY: str(env.ANTHROPIC_API_KEY),
  NVIDIA_API_KEY: str(env.NVIDIA_API_KEY),
  WORKER_TOKEN: str(env.WORKER_TOKEN),
  AHMATDA_LOCAL_WORKER_CAPABILITY: str(env.AHMATDA_LOCAL_WORKER_CAPABILITY),
  INGEST_TOKEN: str(env.INGEST_TOKEN),
  ADMIN_PASSCODE: str(env.ADMIN_PASSCODE),
  GOOGLE_OAUTH_CLIENT_SECRET: str(env.GOOGLE_OAUTH_CLIENT_SECRET),
  DOT_CHAT_MCP_KEY: str(env.DOT_CHAT_MCP_KEY),
  PARTS_EXPERT_KEY: str(env.PARTS_EXPERT_KEY),
  AWS_ACCESS_KEY_ID: str(env.AWS_ACCESS_KEY_ID),
  AWS_SECRET_ACCESS_KEY: str(env.AWS_SECRET_ACCESS_KEY),
};

/** 비밀값 꺼내기. 값이 없으면 ''. 절대 로그·응답에 넣지 않는다. */
export function secret(name) {
  return SECRETS[name] ?? '';
}
export function hasSecret(name) {
  return Boolean(SECRETS[name]);
}

const dataDirDefault = path.join(APP_DIR, '.data');
const aiProvider = str(env.AI_PROVIDER, 'off').toLowerCase();
if (!['off', 'fixture', 'ollama', 'anthropic', 'nvidia'].includes(aiProvider)) {
  throw new Error('AI_PROVIDER 값은 off, fixture, ollama, anthropic, nvidia 중 하나여야 합니다.');
}

function isLocalOllamaModel(model) {
  // 로컬 모델 이름과 태그만 허용한다. 원격 레지스트리와 클라우드 태그는 제외한다.
  return /^(?:[a-z0-9][\w-]*\/)?[a-z0-9][\w.-]*(?::[a-z0-9][\w.-]*)?$/i.test(model)
    && !/(?:^|[/:._-])cloud(?:$|[/:._-])/i.test(model);
}

const ollamaModel = str(env.OLLAMA_MODEL, 'qwen3:4b');
if (aiProvider === 'ollama' && !isLocalOllamaModel(ollamaModel)) {
  throw new Error('OLLAMA_MODEL에 로컬에 설치한 모델 이름과 태그를 지정해 주세요.');
}

const ollamaPort = str(env.AHMATDA_OLLAMA_PORT, '11434');
if (!['11434', '11435'].includes(ollamaPort)) {
  throw new Error('AHMATDA_OLLAMA_PORT는 로컬 Ollama 11434 또는 앱 전용 11435만 허용합니다.');
}

const isProd = str(env.NODE_ENV) === 'production';

export const config = Object.freeze({
  port: int(env.PORT, 5600),
  host: str(env.HOST, '127.0.0.1'),
  dataDir: path.resolve(str(env.DATA_DIR, dataDirDefault)),
  publicBaseUrl: str(env.PUBLIC_BASE_URL, '').replace(/\/+$/, ''),
  googleOauthClientId: str(env.GOOGLE_OAUTH_CLIENT_ID),
  dotChatMcpUrl: str(env.DOT_CHAT_MCP_URL, 'https://tae-dot-chat-mcp.butterybeam16.chatgpt.site/mcp'),
  // 부품 전문가(바깥 상담 서비스) 연결 — 주소 · 쓸 수 있는 계정. 기본값을 두지 않는다(환경변수가 없으면 꺼져 있다).
  partsExpertUrl: str(env.PARTS_EXPERT_URL),
  partsExpertAccounts: str(env.PARTS_EXPERT_ACCOUNTS),
  s3Bucket: str(env.S3_BUCKET),
  awsRegion: str(env.AWS_REGION, 'ap-northeast-2'),
  commit: readCommit(),
  startedAt: new Date().toISOString(),
  aiProvider,
  ollamaModel,
  ollamaPort: Number(ollamaPort),
  allowPaidAi: env.ALLOW_PAID_AI === '1',
  // Claude 모델. 기본은 claude-opus-5-5 (claude-api 스킬 기본값). 바꾸려면 CLAUDE_MODEL.
  model: str(env.CLAUDE_MODEL, 'claude-opus-5-5'),
  // AI_PROVIDER=nvidia 일 때 쓰는 모델. 가짜 통화 20건 채점(12/12): 앞 것 93% · 7.5초, 뒤 것 88% · 3초.
  // 앞 것이 막히거나 늦으면 뒤 것으로 한 번 더 부른다.
  nvidiaModel: str(env.NVIDIA_MODEL, 'nvidia/nemotron-3-ultra-550b-a55b'),
  nvidiaBackupModel: str(env.NVIDIA_BACKUP_MODEL, 'nvidia/nemotron-3.5-super-vl-120b-a12b'),
  // 공개 데모: 로컬/개발은 기본 1, 운영(NODE_ENV=production)은 명시적 DEMO_MODE=1이 없으면 비활성화
  demoMode: str(env.DEMO_MODE, isProd ? '0' : '1') !== '0',
  // 돈이 드는 동작의 하루 전체 상한
  dailyAiLimit: int(env.DAILY_AI_LIMIT, 400),
  dailyUploadLimit: int(env.DAILY_UPLOAD_LIMIT, 100),
  maxUploadBytes: int(env.MAX_UPLOAD_BYTES, 10 * 1024 * 1024),
  maxAudioSec: int(env.MAX_AUDIO_SEC, 300),
  ffmpegPath: str(env.FFMPEG_PATH, 'ffmpeg'),
  ffprobePath: str(env.FFPROBE_PATH, 'ffprobe'),
  localMac: env.AHMATDA_LOCAL_MAC === '1',
  workerOnlineSec: 60,
  jobLeaseSec: 600,
  jobMaxAttempts: 3,
  trustProxy: str(env.TRUST_PROXY, '1') !== '0',
});

export function dataDirWritable() {
  try { return statSync(config.dataDir).isDirectory(); } catch { return false; }
}
