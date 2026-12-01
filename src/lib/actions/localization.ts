import { createAction, Property } from '@activepieces/pieces-framework';
import { aceAuth } from '../auth';
import { post, record } from '../client';

const MAX_INPUT_BYTES = 4096;
const MAX_MESSAGE_BYTES = 1024;
const PLACEHOLDERS = /\{\{\s*[\w.-]+\s*\}\}|[$%]?\{[\w.-]+\}|%%|%(?:\([\w.-]+\)|\d+\$)?[sdifoxXc]/g;
const SEQUENTIAL = /^%[sdifoxXc]$/;
const LOCALES = ['en','de','pt','es','fr','zh-CN','zh-TW','it','ko','ja','ru','pl','fi','sv','el','uk','ar','sr'];
const LABELS = new Intl.DisplayNames(['en'], { type: 'language' });

type Container = Record<string, unknown> | unknown[];
type Message = { container: Container; key: string; path: string; value: string };

function container(value: unknown): value is Container {
  return value !== null && typeof value === 'object';
}

function parseContainer(content: string): Container {
  let value: unknown;
  try { value = JSON.parse(content); } catch { throw new Error('Enter a JSON object or array.'); }
  if (!container(value)) throw new Error('Enter a JSON object or array.');
  return value;
}

function leafMessages(root: Container): Message[] {
  const messages: Message[] = [];
  const pending: [Container, string][] = [[root, '']];
  while (pending.length) {
    const [item, parent] = pending.pop()!;
    for (const [key, value] of Object.entries(item)) {
      const path = parent + '/' + key.replace(/~/g, '~0').replace(/\//g, '~1');
      if (typeof value === 'string' && value.trim()) messages.push({ container: item, key, path, value });
      else if (container(value)) pending.push([value, path]);
      else if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Enter finite JSON numbers.');
    }
  }
  return messages;
}

function signature(value: string) {
  const tokens = value.match(PLACEHOLDERS) ?? [];
  return JSON.stringify([tokens.filter(t => SEQUENTIAL.test(t)), tokens.filter(t => !SEQUENTIAL.test(t)).sort()]);
}

export const localize = createAction({
  name: 'localize',
  displayName: 'Localize Text or JSON',
  description: 'Translate text or a nested JSON locale and preserve supported placeholders.',
  auth: aceAuth,
  props: {
    content: Property.LongText({ displayName: 'Content', required: true,
      description: 'Text or a JSON object or array, up to 4,096 UTF-8 bytes.' }),
    format: Property.StaticDropdown({ displayName: 'Input format', required: true,
      options: { options: [{ label: 'Text', value: 'text' }, { label: 'JSON', value: 'json' }] } }),
    locale: Property.StaticDropdown({ displayName: 'Target locale', required: true,
      options: { options: LOCALES.map(value => ({ label: LABELS.of(value) ?? value, value })) } }),
  },
  async run({ auth, propsValue }) {
    const { content, format, locale } = propsValue;
    if (typeof content !== 'string' || !content.trim() || Buffer.byteLength(content) > MAX_INPUT_BYTES) {
      throw new Error('Enter non-empty content up to 4,096 UTF-8 bytes.');
    }
    if (!LOCALES.includes(locale) || !['text', 'json'].includes(format)) throw new Error('Choose a supported locale and input format.');
    const root = format === 'json' ? parseContainer(content) : { text: content };
    const messages = leafMessages(root);
    if (!messages.length) throw new Error('Provide at least one non-empty string to translate.');
    if (messages.some(({ path, value }) => Buffer.byteLength(JSON.stringify([path, value])) > MAX_MESSAGE_BYTES)) {
      throw new Error('Each text value and its path must fit 1,024 UTF-8 bytes.');
    }
    const payload = Object.fromEntries(messages.map(({ path, value }) => [path, value]));
    const response = record(await post(auth.secret_text, '/localization/translate', {
      input: payload, locale, extension: 'json', model: 'gpt-3.5',
    }));
    if (response.success === false || response.locale !== locale) throw new Error('The translation response did not match the requested locale.');
    const data = record(response.data);
    if (Object.keys(data).length !== messages.length) throw new Error('The translation changed the expected message paths.');
    for (const { container: item, key, path, value } of messages) {
      const translated = data[path];
      if (!Object.hasOwn(data, path) || typeof translated !== 'string' || !translated.trim()) {
        throw new Error('The translation changed the expected message paths.');
      }
      if (signature(value) !== signature(translated)) throw new Error('The translation changed a supported placeholder.');
      Reflect.set(item, key, translated);
    }
    return { localizedContent: format === 'text' ? String(Reflect.get(root, 'text')) : JSON.stringify(root, null, 2), locale };
  },
});
