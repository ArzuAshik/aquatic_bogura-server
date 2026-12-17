import AgentChat from '../models/AgentChat.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { runTurn, applyDecisions, rejectPending } from '../services/agent/runner.js';

// ponytail: in-process lock, one running request per chat; needs a shared lock (Redis) if the server runs as several processes
const busy = new Set();

const findOwn = async (req) => {
  const chat = await AgentChat.findOne({ _id: req.params.id, owner: req.user._id });
  if (!chat) throw ApiError.notFound('Chat not found');
  return chat;
};

/** What the page needs: no reasoning text, no raw tool results. */
const toClient = (chat) => ({
  _id: chat._id,
  title: chat.title,
  updatedAt: chat.updatedAt,
  actions: chat.actions,
  messages: chat.messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({ role: m.role, content: m.content, toolCallIds: (m.tool_calls || []).map((t) => t.id) })),
});

/** Stream events to the browser as Server-Sent Events over this POST response. */
function startStream(req, res, chatId) {
  if (busy.has(chatId)) throw ApiError.conflict('This chat is still working on the last message');
  busy.add(chatId);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();
  const controller = new AbortController();
  res.on('close', () => { if (!res.writableEnded) controller.abort(); });
  const emit = (event) => { if (!res.writableEnded) res.write(`data: ${JSON.stringify(event)}\n\n`); };
  const end = () => {
    busy.delete(chatId);
    emit({ type: 'done' });
    res.end();
  };
  return { emit, signal: controller.signal, end, cookie: req.headers.cookie };
}

const list = asyncHandler(async (req, res) => {
  const chats = await AgentChat.find({ owner: req.user._id }).select('title updatedAt').sort({ updatedAt: -1 }).limit(100);
  ApiResponse.success(res, chats);
});

const create = asyncHandler(async (req, res) => {
  const chat = await AgentChat.create({ owner: req.user._id });
  ApiResponse.created(res, toClient(chat));
});

const get = asyncHandler(async (req, res) => {
  ApiResponse.success(res, toClient(await findOwn(req)));
});

const remove = asyncHandler(async (req, res) => {
  const chat = await findOwn(req);
  if (busy.has(String(chat._id))) throw ApiError.conflict('This chat is still working');
  await chat.deleteOne();
  ApiResponse.success(res, null, 'Chat deleted');
});

const sendMessage = asyncHandler(async (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text) throw ApiError.badRequest('Message is empty', [{ field: 'text', message: 'Type a message' }]);
  if (text.length > 4000) throw ApiError.badRequest('Message is too long (max 4000 characters)');
  const chat = await findOwn(req);
  const stream = startStream(req, res, String(chat._id));
  try {
    rejectPending(chat);
    if (!chat.messages.some((m) => m.role === 'user')) chat.title = text.slice(0, 60);
    chat.messages.push({ role: 'user', content: text });
    chat.markModified('messages');
    await chat.save();
    await runTurn(chat, stream);
  } catch (err) {
    console.error('Agent error:', err);
    stream.emit({ type: 'error', message: 'Something went wrong on the server. Try again.' });
  } finally {
    stream.end();
  }
});

const decide = asyncHandler(async (req, res) => {
  const decisions = Array.isArray(req.body?.decisions) ? req.body.decisions : [];
  if (!decisions.length) throw ApiError.badRequest('No decisions sent');
  const chat = await findOwn(req);
  const stream = startStream(req, res, String(chat._id));
  try {
    const allDecided = await applyDecisions(
      chat,
      decisions.map((d) => ({ callId: String(d.callId), approve: d.approve === true })),
      stream
    );
    if (allDecided) await runTurn(chat, stream);
  } catch (err) {
    console.error('Agent error:', err);
    stream.emit({ type: 'error', message: 'Something went wrong on the server. Try again.' });
  } finally {
    stream.end();
  }
});

/** Try again after an error, without adding a new user message. */
const retry = asyncHandler(async (req, res) => {
  const chat = await findOwn(req);
  const last = chat.messages.at(-1);
  if (!last || !['user', 'tool'].includes(last.role) || chat.actions.some((a) => a.status === 'pending')) {
    throw ApiError.badRequest('Nothing to retry');
  }
  const stream = startStream(req, res, String(chat._id));
  try {
    await runTurn(chat, stream);
  } catch (err) {
    console.error('Agent error:', err);
    stream.emit({ type: 'error', message: 'Something went wrong on the server. Try again.' });
  } finally {
    stream.end();
  }
});

export { list, create, get, remove, sendMessage, decide, retry };
export default { list, create, get, remove, sendMessage, decide, retry };
