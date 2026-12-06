// Dot 대화 MCP(JSON-RPC 2.0) 클라이언트: chat_send(conversation_id 연속 대화) · chat_result 대기열 조회.
// 키(DOT_CHAT_MCP_KEY)는 서버 환경변수에서만 읽으며 로그·클라이언트 응답에 절대 노출하지 않는다.
import { config, secret } from './config.mjs';
import { HttpError } from './http.mjs';

const KEY_RE = /^dotchat_[a-f0-9]{64}$/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIMEOUT_MS = 15_000;

let testFetch = null;
export function setDotChatFetchForTest(fn) {
  testFetch = fn || null;
}

function mcpKey() {
  return (process.env.DOT_CHAT_MCP_KEY ?? secret('DOT_CHAT_MCP_KEY') ?? '').trim();
}

function mcpUrl() {
  const raw = (process.env.DOT_CHAT_MCP_URL ?? config.dotChatMcpUrl ?? '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    const local = u.hostname === '127.0.0.1' || u.hostname === 'localhost';
    if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return '';
    return u.toString();
  } catch {
    return '';
  }
}

export function dotChatEnabled() {
  return Boolean(mcpUrl() && KEY_RE.test(mcpKey()));
}

async function callMcpTool(name, args) {
  if (!dotChatEnabled()) {
    throw new HttpError(503, 'dot_mcp_unavailable', 'Dot 대화 MCP가 서버에 아직 연결되지 않았습니다.');
  }
  const url = mcpUrl();
  const key = mcpKey();
  const fetcher = testFetch || fetch;
  let res;
  try {
    res = await fetcher(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Dot-Chat-Key': key,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: { name, arguments: args },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new HttpError(502, 'dot_mcp_network', 'Dot 대화 MCP 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.');
  }

  if (res.status === 401 || res.status === 403) {
    throw new HttpError(
      502,
      'dot_site_private',
      'Dot 대화 MCP 사이트가 비공개 인증으로 잠겨 있습니다. Site 공유 설정을 링크 허용으로 바꾼 뒤 다시 시도해 주세요.',
    );
  }
  if (!res.ok) {
    throw new HttpError(502, 'dot_mcp_http', `Dot 대화 MCP 응답 오류(${res.status})가 발생했습니다.`);
  }

  let payload;
  try {
    payload = await res.json();
  } catch {
    throw new HttpError(502, 'dot_mcp_bad_json', 'Dot 대화 MCP 응답 형식을 읽지 못했습니다.');
  }
  if (payload?.error) {
    throw new HttpError(502, 'dot_mcp_rpc', 'Dot 대화 MCP 호출이 거절되었습니다.');
  }

  const text = payload?.result?.content?.find((c) => c?.type === 'text')?.text ?? '';
  if (payload?.result?.isError) {
    const map = {
      'invalid or expired key': [502, 'dot_key_invalid', 'Dot 대화 MCP 키가 만료되었거나 올바르지 않습니다.'],
      'conversation not found or expired': [409, 'dot_conversation_expired', '이전 Dot 대화가 만료되었습니다. 새 대화로 다시 질문해 주세요.'],
      'already waiting for a reply or queue limit reached': [429, 'dot_queue_busy', '이전 Dot 질문의 답변 대기 중이거나 일일 대기열 한도에 도달했습니다.'],
      'request not found': [404, 'dot_request_not_found', '요청한 Dot 답변을 찾지 못했습니다.'],
    };
    const matched = map[text.trim()];
    if (matched) throw new HttpError(matched[0], matched[1], matched[2]);
    throw new HttpError(502, 'dot_mcp_error', 'Dot 대화 MCP 처리 중 오류가 발생했습니다.');
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(502, 'dot_mcp_bad_payload', 'Dot 대화 MCP 결과 데이터를 해석하지 못했습니다.');
  }
}

export async function dotChatSend({ message, conversationId = null }) {
  const clean = typeof message === 'string' ? message.trim() : '';
  if (!clean || clean.length > 3000) {
    throw new HttpError(400, 'bad_message', '질문은 1~3000자 이내로 입력해 주세요.');
  }
  const args = { message: clean };
  if (conversationId) {
    if (!UUID_RE.test(conversationId)) throw new HttpError(400, 'bad_conversation', '대화 ID 형식이 올바르지 않습니다.');
    args.conversation_id = conversationId;
  }
  const data = await callMcpTool('chat_send', args);
  return {
    state: data.state === 'done' ? 'done' : 'pending',
    conversationId: data.conversation_id,
    requestId: data.request_id,
  };
}

export async function dotChatResult({ requestId }) {
  if (typeof requestId !== 'string' || !UUID_RE.test(requestId)) {
    throw new HttpError(400, 'bad_request_id', '조회할 요청 ID 형식이 올바르지 않습니다.');
  }
  const data = await callMcpTool('chat_result', { request_id: requestId });
  return {
    state: data.state === 'done' ? 'done' : 'pending',
    conversationId: data.conversation_id,
    ...(data.state === 'done' ? { answer: data.answer || '' } : {}),
  };
}
