// Dot 대화 MCP 대기열 API (POST /api/assistant/dot/send · GET /api/assistant/dot/result/:id)
import { requestAccess } from '../lib/auth.mjs';
import { db, nowIso } from '../lib/db.mjs';
import { dotChatEnabled, dotChatResult, dotChatSend } from '../lib/dot-chat-mcp.mjs';
import { cleanText, HttpError, readJson } from '../lib/http.mjs';
import { cardView, getCallRow, getCardRow } from '../lib/repo.mjs';
import { limit } from '../lib/security.mjs';

function ensureTable(d) {
  d.exec(`
    CREATE TABLE IF NOT EXISTS dot_chat_requests(
      request_id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      question TEXT NOT NULL,
      answer TEXT,
      state TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS dot_chat_actor ON dot_chat_requests(actor_id, updated_at);
  `);
}

function actorId() {
  const access = requestAccess();
  return access?.user?.id || 'demo';
}

function buildContextPrefix(callId) {
  if (!callId || typeof callId !== 'string') return '';
  const row = getCallRow(callId);
  if (!row) return '';
  const card = cardView(getCardRow(callId));
  const parts = (card?.items || []).map((i) => [i.side, i.part].filter(Boolean).join(' ')).filter(Boolean).join(', ');
  const meta = [
    card?.carModel && `차종: ${card.carModel}`,
    parts && `품목: ${parts}`,
    card?.due && `납기: ${card.due}`,
    card?.statusLabel && `상태: ${card.statusLabel}`,
  ].filter(Boolean);
  if (!meta.length) return '';
  return `[아차 주문 참고 — ${meta.join(' / ')}]\n`;
}

export function register(router) {
  router.get('/api/assistant/dot/status', () => ({
    enabled: dotChatEnabled(),
    mode: 'queued',
    intervalMin: 10,
  }));

  router.post('/api/assistant/dot/send', async ({ req, ip }) => {
    limit('write', ip);
    const body = await readJson(req, 8192);
    const raw = typeof body.message === 'string' ? body.message.trim() : '';
    if (!raw || raw.length > 1500) {
      throw new HttpError(400, 'bad_message', 'Dot에 보낼 질문은 1~1500자 이내로 입력해 주세요.');
    }
    const question = cleanText(raw, 1500);
    const prefix = body.callId ? buildContextPrefix(body.callId) : '';
    const conversationId = typeof body.conversationId === 'string' && body.conversationId.trim()
      ? body.conversationId.trim()
      : null;

    const sent = await dotChatSend({
      message: (prefix + question).slice(0, 3000),
      conversationId,
    });

    const d = db();
    ensureTable(d);
    const now = nowIso();
    d.prepare(`
      INSERT OR REPLACE INTO dot_chat_requests(request_id, conversation_id, actor_id, question, answer, state, created_at, updated_at)
      VALUES(?, ?, ?, ?, NULL, ?, ?, ?)
    `).run(sent.requestId, sent.conversationId, actorId(), question, sent.state, now, now);

    return {
      state: sent.state,
      requestId: sent.requestId,
      conversationId: sent.conversationId,
      intervalMin: 10,
    };
  });

  router.get('/api/assistant/dot/result/:requestId', async ({ params }) => {
    const d = db();
    ensureTable(d);
    const row = d.prepare('SELECT * FROM dot_chat_requests WHERE request_id = ? AND actor_id = ?')
      .get(params.requestId, actorId());
    if (!row) throw new HttpError(404, 'not_found', '조회할 Dot 요청을 찾지 못했습니다.');
    if (row.state === 'done' && row.answer != null) {
      return { state: 'done', requestId: row.request_id, conversationId: row.conversation_id, answer: row.answer };
    }

    const result = await dotChatResult({ requestId: row.request_id });
    if (result.state === 'done') {
      d.prepare('UPDATE dot_chat_requests SET state = ?, answer = ?, updated_at = ? WHERE request_id = ?')
        .run('done', result.answer || '', nowIso(), row.request_id);
    }
    return {
      state: result.state,
      requestId: row.request_id,
      conversationId: result.conversationId || row.conversation_id,
      ...(result.state === 'done' ? { answer: result.answer || '' } : {}),
    };
  });
}
