// 문제 옆 대화 창. API 키가 있으면 여기서 바로 답을 받고, 없으면 문제 내용을 복사해 claude.ai에서 묻는다.
import { useEffect, useRef, useState } from 'react';
import { optionMark, type Question } from '../../engine/question';
import type { RuleSet } from '../../engine/rules';
import { captureQuestion } from './capture';
import { ask, errorText, useClaudeKey, type Blocks, type History } from './claude';
import { questionContext } from './context';

interface Line {
  who: 'me' | 'claude';
  text: string;
}

export function Chat({ q, ruleSet, selected, revealed }: { q: Question; ruleSet?: RuleSet | null; selected: number | null; revealed: boolean }) {
  const { key } = useClaudeKey();
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState('');
  const [reply, setReply] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [showKey, setShowKey] = useState(false);
  const history = useRef<History>([]);
  const abort = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const busy = reply !== null;

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [lines, reply]);

  const state = revealed
    ? selected === null
      ? '답을 고르지 않고 넘겼고 정답이 공개됐어요'
      : `${optionMark(selected)}번을 골랐고 ${selected === q.answer ? '맞혔어요' : `틀렸어요 (정답 ${optionMark(q.answer)}번)`}`
    : '아직 답을 고르지 않았어요';

  const copy = async (question: string) => {
    const body = `${questionContext(q, ruleSet)}\n\n지금 상태: ${state}${question ? `\n\n질문: ${question}` : ''}`;
    await navigator.clipboard.writeText(body);
  };

  const askOutside = async (question: string) => {
    try {
      await copy(question);
      setNote('문제 내용과 질문을 복사했어요. 열린 Claude 창에 붙여넣으세요 (Ctrl+V).');
      window.open('https://claude.ai/new', '_blank', 'noopener');
    } catch {
      setNote('복사하지 못했어요. 브라우저에서 클립보드 사용을 허용해 주세요.');
    }
  };

  const copyPicture = async () => {
    try {
      const canvas = await captureQuestion();
      const blob = canvas && (await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png')));
      if (!blob) return setNote('이 문제에는 복사할 그림이 없어요.');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setNote('문제 그림을 복사했어요.');
    } catch {
      setNote('그림을 복사하지 못했어요.');
    }
  };

  const copyInfo = async () => {
    try {
      await copy('');
      setNote('문제 정보를 복사했어요.');
    } catch {
      setNote('복사하지 못했어요. 브라우저에서 클립보드 사용을 허용해 주세요.');
    }
  };

  const send = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    if (!key) return askOutside(text);
    setNote('');
    setDraft('');
    setLines((l) => [...l, { who: 'me', text }]);
    setReply('');
    const ctl = new AbortController();
    abort.current = ctl;
    try {
      const content: Blocks = [];
      if (!history.current.length) {
        const canvas = await captureQuestion().catch(() => null);
        if (canvas) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: canvas.toDataURL('image/png').split(',')[1] } });
        content.push({ type: 'text', text: questionContext(q, ruleSet) });
      }
      content.push({ type: 'text', text: `(지금 상태: ${state})\n${text}` });
      let last = '';
      history.current = await ask(
        key,
        [...history.current, { role: 'user', content }],
        (t) => {
          last = t;
          setReply(t);
        },
        ctl.signal,
      );
      setLines((l) => [...l, { who: 'claude', text: last || '(빈 답이 왔어요. 다시 물어봐 주세요.)' }]);
    } catch (e) {
      // 답을 못 받은 질문은 기록에서 빼고 입력 칸에 되돌려 놓는다
      setLines((l) => l.slice(0, -1));
      setDraft(text);
      if (!ctl.signal.aborted) setNote(await errorText(e));
    } finally {
      setReply(null);
    }
  };

  const quick = revealed ? ['왜 이게 정답이야?', '다음엔 어떻게 빨리 풀어?', '보기에 똑같은 게 있는 것 같아'] : ['힌트만 줘', '어디부터 봐야 해?', '보기에 똑같은 게 있는 것 같아'];

  return (
    <div className="chat">
      {!key && (
        <p className="muted small chat-intro">
          질문을 쓰고 보내면 문제 내용을 복사하고 claude.ai를 열어요. 여기서 바로 답을 받으려면 API 키를 연결하세요.
        </p>
      )}
      {(lines.length > 0 || busy) && (
        <div className="chat-list" ref={listRef} aria-live="polite">
          {lines.map((l, i) => (
            <div key={i} className={`chat-line ${l.who}`}>
              {l.text}
            </div>
          ))}
          {busy && <div className="chat-line claude">{reply || '생각하는 중이에요…'}</div>}
        </div>
      )}
      <div className="chat-quick">
        {quick.map((t) => (
          <button key={t} disabled={busy} onClick={() => send(t)}>
            {t}
          </button>
        ))}
      </div>
      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <textarea
          rows={2}
          value={draft}
          placeholder="이 문제에 대해 물어보세요"
          aria-label="Claude에게 할 질문"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // 한글을 조합하는 중의 Enter는 보내지 않는다
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(draft);
            }
          }}
        />
        {busy ? (
          <button type="button" onClick={() => abort.current?.abort()}>
            멈추기
          </button>
        ) : (
          <button className="primary" disabled={!draft.trim()}>
            {key ? '보내기' : '복사하고 열기'}
          </button>
        )}
      </form>
      {note && (
        <p className="chat-note small" role="status">
          {note}
        </p>
      )}
      <div className="chat-tools small">
        <button className="link" onClick={copyInfo}>
          문제 정보 복사
        </button>
        <button className="link" onClick={copyPicture}>
          그림 복사
        </button>
        <button className="link" onClick={() => setShowKey((s) => !s)}>
          {key ? 'API 키 관리' : 'API 키 연결'}
        </button>
      </div>
      {showKey && <KeyBox onDone={() => setShowKey(false)} />}
    </div>
  );
}

function KeyBox({ onDone }: { onDone: () => void }) {
  const { key, save, clear } = useClaudeKey();
  const [value, setValue] = useState('');
  const [remember, setRemember] = useState(false);
  if (key)
    return (
      <div className="chat-key small">
        <p>API 키가 연결돼 있어요. 질문할 때마다 그 계정에서 사용료가 나가요.</p>
        <button
          onClick={() => {
            clear();
            onDone();
          }}
        >
          이 브라우저에서 키 지우기
        </button>
      </div>
    );
  return (
    <form
      className="chat-key small"
      onSubmit={(e) => {
        e.preventDefault();
        save(value.trim(), remember);
        onDone();
      }}
    >
      <p>
        <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">
          Claude Console
        </a>
        에서 만든 키를 넣어 주세요. claude.ai 구독과는 따로 사용료가 나가니, 월 한도를 낮게 정해 두는 게 좋아요.
      </p>
      <input type="password" value={value} autoComplete="off" spellCheck={false} placeholder="sk-ant-…" aria-label="Claude API 키" onChange={(e) => setValue(e.target.value)} />
      <label className="check">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />이 브라우저에 계속 저장 (내 컴퓨터에서만)
      </label>
      <p className="muted">키는 이 브라우저에만 두고 Claude API로만 보내요. 저장하지 않으면 탭을 닫을 때 지워져요.</p>
      <button className="primary" disabled={!value.trim()}>
        연결하기
      </button>
    </form>
  );
}
