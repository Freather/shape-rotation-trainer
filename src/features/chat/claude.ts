// Claude API 호출. 키는 사용자가 직접 넣은 것만 쓰고, 이 브라우저에서 api.anthropic.com 으로만 보낸다.
import type Anthropic from '@anthropic-ai/sdk';
import { create } from 'zustand';

const KEY = 'srt-claude-key';
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
};

interface KeyState {
  key: string;
  /** remember = false면 탭을 닫을 때 지워진다 */
  save: (key: string, remember: boolean) => void;
  clear: () => void;
}
export const useClaudeKey = create<KeyState>()((set) => ({
  key: read(),
  save: (key, remember) => {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
    (remember ? localStorage : sessionStorage).setItem(KEY, key);
    set({ key });
  },
  clear: () => {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
    set({ key: '' });
  },
}));

export const CHAT_MODEL = 'claude-opus-5-5';

const SYSTEM = `당신은 도형추리 연습 사이트에서 문제 바로 옆에 있는 풀이 도우미예요. 첫 메시지에 문제 그림과, 프로그램이 문제를 만들 때 쓴 정확한 값(보기 내용, 정답, 규칙, 풀이)이 들어 있어요.

- 그림에서 읽은 것과 글로 준 값이 다르면 글로 준 값을 믿으세요.
- 사용자가 아직 답을 고르지 않았으면 정답 번호를 먼저 말하지 말고, 다음에 무엇을 보면 되는지 힌트를 주세요. 정답을 알려 달라고 하면 알려 주세요.
- 답을 고른 뒤에는 왜 그 답인지, 고른 보기가 어디서 틀렸는지를 그림 이름과 면 위치로 구체적으로 짚어 주세요.
- 보기가 같아 보이거나 문제가 이상하다는 말을 들으면 '프로그램이 검사한 결과'와 보기 값을 비교해서, 정말 같은지 아니면 어느 면이 다른지 사실대로 알려 주세요. 정말 오류면 인정하고, 아래 '문제 정보 복사' 버튼으로 복사해 개발자에게 보내 달라고 하세요.
- 쉬운 한국어 해요체로 짧게 답하세요. 화면이 좁고 마크다운이 그대로 글자로 보이니 제목, 표, 별표 없이 문장과 줄바꿈만 쓰세요.`;

export type History = Anthropic.Beta.BetaMessageParam[];
export type Blocks = Anthropic.Beta.BetaContentBlockParam[];

/** 한 번 묻고 답을 받는다. 글이 오는 대로 onText로 알려 주고, 다음 질문에 쓸 전체 기록을 돌려준다 */
export async function ask(key: string, history: History, onText: (soFar: string) => void, signal: AbortSignal): Promise<History> {
  const { default: Client } = await import('@anthropic-ai/sdk');
  const client = new Client({ apiKey: key, dangerouslyAllowBrowser: true });
  const stream = client.beta.messages.stream(
    {
      model: CHAT_MODEL,
      max_tokens: 16000,
      // 안전 분류기가 잘못 막으면 다른 모델이 이어서 답한다
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium' },
      cache_control: { type: 'ephemeral' },
      system: SYSTEM,
      messages: history,
    },
    { signal },
  );
  let text = '';
  stream.on('text', (delta) => {
    text += delta;
    onText(text);
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === 'refusal') throw new ChatError('이 질문에는 답할 수 없다고 해요. 다르게 물어봐 주세요.');
  // 생각 블록까지 그대로 돌려줘야 다음 질문에서 이어진다
  return [...history, { role: 'assistant', content: msg.content }];
}

export class ChatError extends Error {}

/** 오류를 사용자가 할 수 있는 일로 바꿔 말한다 */
export async function errorText(e: unknown): Promise<string> {
  if (e instanceof ChatError) return e.message;
  const { default: A } = await import('@anthropic-ai/sdk');
  if (e instanceof A.AuthenticationError) return 'API 키가 맞지 않아요. 키를 다시 확인해 주세요.';
  if (e instanceof A.PermissionDeniedError) return '이 키로는 쓸 수 없는 기능이에요. Claude Console에서 키 권한을 확인해 주세요.';
  if (e instanceof A.RateLimitError) return '지금 요청이 많아요. 잠시 뒤에 다시 보내 주세요.';
  if (e instanceof A.APIConnectionError) return '인터넷 연결이 끊겼어요. 연결을 확인하고 다시 보내 주세요.';
  if (e instanceof A.BadRequestError) return `요청이 거절됐어요. 남은 금액이 없을 때도 이렇게 나와요. (${e.message})`;
  if (e instanceof A.APIError) return `Claude 쪽에 문제가 있어요. 잠시 뒤에 다시 보내 주세요. (${e.status ?? '연결 끊김'})`;
  return '답을 받지 못했어요. 다시 보내 주세요.';
}
