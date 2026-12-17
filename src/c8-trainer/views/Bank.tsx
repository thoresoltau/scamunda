import { useState, type ChangeEvent } from 'react';
import { allQuestions, customErrors, inDomain } from '../content/bank';
import schema from '../content/question.schema.json';
import { DOMAINS } from '../lib/blueprint';
import { parseProgress, update, useProgress } from '../lib/progress';
import type { Question } from '../lib/types';

const PROMPT = `Write 5 new questions for the exam "Camunda Certified Professional, Developer" (Camunda 8.8).

Topic: <YOUR TOPIC>

Rules:
- Scenario-based, for a senior engineer. No definitions, no trivia.
- Exactly 4 options, exactly one is correct. All of similar length, all plausible.
- "why" explains for every option why it is right or wrong in Zeebe.
- "trap" is the misconception in one sentence, "reality" is what Zeebe does.
- Never refer to options by letter or number, they are shuffled.
- Check every fact against https://docs.camunda.io/docs/8.8/ and put that page into "ref".
- Dry, direct tone. No marketing.

Answer with a JSON array only. It must match this JSON Schema:

${JSON.stringify(schema)}`;

/** LLMs like to wrap JSON in a Markdown fence. */
const unfence = (text: string) => text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');

export function Bank() {
  const p = useProgress();
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState('');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PROMPT);
      setStatus('Prompt copied. Replace <YOUR TOPIC> and paste it into the LLM of your choice.');
    } catch {
      setStatus('The browser blocked the clipboard. The prompt is below, copy it by hand.');
    }
  };
  const add = () => {
    let data: unknown;
    try {
      data = JSON.parse(unfence(text));
    } catch (error) {
      return setErrors([`Not valid JSON: ${(error as Error).message}`]);
    }
    const list = Array.isArray(data) ? data : [data];
    const found = customErrors([...p.custom, ...list]);
    setErrors(found);
    if (found.length || !list.length) return;
    update((old) => ({ ...old, custom: [...old.custom, ...(list as Question[])] }));
    setText('');
    setStatus(`${list.length} added. They are in the drill and in the next mock.`);
  };
  const remove = (id: string) => {
    if (!confirm(`Delete "${id}" and its history?`)) return;
    update((old) => {
      const { [id]: _a, ...answers } = old.answers;
      const { [id]: _g, ...graveyard } = old.graveyard;
      return { ...old, answers, graveyard, custom: old.custom.filter((q) => q.id !== id) };
    });
  };
  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `c8-trainer-${new Date().toLocaleDateString('sv-SE')}.json` });
    link.click();
    URL.revokeObjectURL(url);
    setStatus('Exported.');
  };
  const load = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const imported = parseProgress(await file.text());
      if (confirm('Replace your current progress with this file?')) {
        update(() => imported);
        setStatus('Imported.');
      }
    } catch (error) {
      setStatus(`Import failed, nothing was changed. ${(error as Error).message}`);
    }
    input.value = '';
  };

  const questions = allQuestions(p.custom);
  return (
    <>
      <h1>Question bank and data</h1>
      <p role="status" className="status">{status}</p>
      <p className="lead">{questions.length} questions: {DOMAINS.map((d) => `${d.short} ${inDomain(questions, d.id).length}`).join(', ')}.</p>

      <h2>Your progress</h2>
      <p className="hint">Lives in this browser only. Custom questions are included in the export.</p>
      <div className="actions">
        <button type="button" onClick={save}>Export JSON</button>
        <label className="file">Import JSON<input type="file" accept="application/json,.json" onChange={load} /></label>
      </div>

      <h2>Add questions</h2>
      <p>Copy the prompt, let an LLM do the typing, paste the result. Check the facts, LLMs confuse Camunda 7 and 8 all the time.</p>
      <button type="button" onClick={copy}>Copy the prompt</button>
      <details><summary>Show the prompt with the JSON Schema</summary><pre className="code" tabIndex={0}>{PROMPT}</pre></details>
      <label htmlFor="json">Questions as JSON</label>
      <textarea id="json" rows={8} value={text} spellCheck={false} aria-describedby="json-errors" aria-invalid={errors.length > 0} onChange={(e) => setText(e.target.value)} />
      <ul id="json-errors" className="bad" role="alert">{errors.map((e) => <li key={e}>✗ {e}</li>)}</ul>
      <button type="button" className="primary" disabled={!text.trim()} onClick={add}>Check and add</button>

      {p.custom.length > 0 && (
        <>
          <h2>Your questions</h2>
          {p.exam && <p className="hint">You can delete questions again once the running mock is finished.</p>}
          <ul className="rows">
            {p.custom.map((q) => (
              <li key={q.id}>
                <span>{q.id}</span><span>{q.topic}</span>
                <button type="button" disabled={p.exam !== null} aria-label={`Delete ${q.id}`} onClick={() => remove(q.id)}>Delete</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
