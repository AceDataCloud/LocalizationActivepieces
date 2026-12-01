# Localization for Activepieces

Translate text or a nested JSON locale file. The action returns `localizedContent` and `locale`. JSON object keys, arrays, numbers, booleans, nulls and blank strings remain in place. The action checks supported placeholders before returning a result.

## Install and connect

1. In a workspace that allows custom Pieces, install `@acedatacloud/piece-localization` from npm. The minimum supported Activepieces release is 0.94.0.
2. Add **Localize Text or JSON** or import the [Localization quickstart](examples/localization-quickstart.json). Create a connection using a General application key with Localization access. [Ace Data Cloud applications](https://platform.acedata.cloud/console/applications?utm_source=activepieces&utm_medium=referral&utm_campaign=evergreen)
3. Select Text or JSON and choose a target locale. Use text such as `Welcome, {name}.` or JSON such as `{"greeting":"Welcome, ${name}!","count":42}`. Map `localizedContent` into the next step. In JSON mode the output is a JSON string.

Non-empty string leaves are sent to the Beta Localization API with `gpt-3.5` and restored locally. The action accepts up to 4,096 UTF-8 bytes and 1,024 UTF-8 bytes for each text value and path together. Supported placeholders include `{name}`, `${name}`, `%{name}`, `{{name}}`, `%s`, `%d`, `%1$d`, `%(name)s` and `%%`. Use unique object keys, and send only content you may share with Ace Data Cloud. [Localization API](https://platform.acedata.cloud/documents/localization/translate) · [Privacy](https://platform.acedata.cloud/privacy)

Activepieces uses double braces for expressions in configuration fields. Map the content from an earlier step when the text contains literal `{{name}}` tokens.

Each invocation sends one translation request and may use Credits. The example disables automatic retries. If transport makes the result uncertain, check the original request record before running again.

## Development

Run `npm ci`, `npm test` and `npm pack --dry-run`. The official CE smoke test installs the publisher archive and runs it against synthetic HTTPS data.
