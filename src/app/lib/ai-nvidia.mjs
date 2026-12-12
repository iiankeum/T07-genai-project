// 엔비디아 API(OpenAI 모양)로 JSON 답을 받는다. 받아쓰기 일꾼과 같은 키를 쓴다.
// 키 · 요청 본문 · 오류 원문은 로그에 남기지 않는다. 오류는 상태 번호만 적는다.
import { config, secret } from './config.mjs';
import { AiError, retryAfterSeconds } from './ai-error.mjs';

const URL_CHAT = 'https://integrate.api.nvidia.com/v1/chat/completions';
const DEFAULT_TIMEOUT_MS = 90_000;
const FIRST_SHARE = 0.6; // 앞 모델에 주는 시간의 몫. 나머지는 예비 모델 몫이다

/** 모델이 ```json 으로 감싸거나 앞뒤에 말을 붙여도 JSON 만 꺼낸다 */
export function parseJsonText(text) {
  const body = String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  const from = body.indexOf('{');
  const to = body.lastIndexOf('}');
  if (from < 0 || to < from) throw new AiError('bad_output');
  let data;
  try { data = JSON.parse(body.slice(from, to + 1)); } catch { throw new AiError('bad_output'); }
  return data;
}

async function post(body, signal) {
  const res = await fetch(URL_CHAT, {
    method: 'POST',
    redirect: 'error',
    signal,
    headers: { authorization: `Bearer ${secret('NVIDIA_API_KEY')}`, 'content-type': 'application/json', accept: 'application/json' },
    body,
  });
  if (res.ok) return res.json();
  res.body?.cancel().catch(() => {});
  const err = res.status === 429
    ? new AiError('rate_limited', undefined, { retryAfterSeconds: retryAfterSeconds(res.headers) })
    : new AiError('api_error');
  err.status = res.status;
  throw err;
}

/** 앞 모델이 안 되면 예비 모델로 한 번 더. 키가 거절되면(401 · 403) 바꿔도 같으니 바로 그만둔다. */
async function firstThatWorks(label, timeoutMs, signal, call) {
  const total = timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS;
  const models = [...new Set([config.nvidiaModel, config.nvidiaBackupModel].filter(Boolean))];
  const until = Date.now() + total;
  for (const [i, model] of models.entries()) {
    const last = i === models.length - 1;
    const timeout = AbortSignal.timeout(Math.max(1, Math.round(last ? until - Date.now() : total * FIRST_SHARE)));
    try {
      return await call(model, signal ? AbortSignal.any([signal, timeout]) : timeout);
    } catch (err) {
      signal?.throwIfAborted();
      console.error(`[ai] ${label}: 엔비디아 ${model} ${timeout.aborted ? '시간 초과' : err?.status || err?.code || err?.name || '오류'}`);
      if (last || err?.status === 401 || err?.status === 403) throw err instanceof AiError ? err : new AiError('api_error');
    }
  }
  throw new AiError('api_error');
}

export function nvidiaJson({ label, system, user, schema, maxTokens, timeoutMs, signal }) {
  return firstThatWorks(label, timeoutMs, signal, async (model, limit) => {
    const out = await post(JSON.stringify({
      model,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      response_format: { type: 'json_schema', json_schema: { name: 'result', strict: true, schema } },
      chat_template_kwargs: { enable_thinking: false }, // 생각하는 글 없이 바로 답한다(빠르게)
      max_tokens: maxTokens,
      temperature: 0,
      stream: false,
    }), limit);
    const choice = out?.choices?.[0];
    if (choice?.finish_reason === 'length') throw new AiError('bad_output', 'AI 답이 너무 길어 끊겼습니다');
    return { data: parseJsonText(choice?.message?.content), model };
  });
}

/** 상태 확인: 한 글자만 답하게 해 본다. 모델 목록은 키 없이도 열려서 확인이 되지 않는다. */
export async function nvidiaPing(timeoutMs) {
  return firstThatWorks('상태 확인', timeoutMs, null, async (model, limit) => {
    const out = await post(JSON.stringify({
      model, messages: [{ role: 'user', content: '1' }], max_tokens: 1, temperature: 0, stream: false,
      chat_template_kwargs: { enable_thinking: false },
    }), limit);
    return Array.isArray(out?.choices) && out.choices.length > 0;
  });
}
