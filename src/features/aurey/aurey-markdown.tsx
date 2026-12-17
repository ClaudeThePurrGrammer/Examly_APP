import { useMemo } from 'react';
import { Platform, Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { Theme } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * A minimal, internal Markdown-lite renderer — no third-party dependency,
 * so it's guaranteed to work in Expo Go. Supports exactly what Aurey's
 * system prompt is allowed to write (server/lib/aurey/persona.ts): **bold**,
 * "- "/"1. " lists, `inline code`/```fenced code``` (also how a simple
 * formula like `O(n log n)` reads). Nothing fancier — no tables, no
 * headings, no links — on purpose, matching her own rules.
 */

const MONOSPACE = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

type Block =
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[]; ordered: boolean }
  | { type: 'code'; content: string };

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.split('\n');
  const blocks: Block[] = [];
  let index = 0;

  const isListLine = (line: string) => /^\s*([-*]|\d+\.)\s+/.test(line);

  while (index < lines.length) {
    const line = lines[index];

    if (line.trim().startsWith('```')) {
      const codeLines: string[] = [];
      index++;
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        codeLines.push(lines[index]);
        index++;
      }
      index++; // skip the closing fence
      blocks.push({ type: 'code', content: codeLines.join('\n') });
      continue;
    }

    if (isListLine(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const items: string[] = [];
      while (index < lines.length && isListLine(lines[index])) {
        items.push(lines[index].replace(/^\s*([-*]|\d+\.)\s+/, ''));
        index++;
      }
      blocks.push({ type: 'list', items, ordered });
      continue;
    }

    if (line.trim() === '') {
      index++;
      continue;
    }

    const paragraphLines: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() !== '' &&
      !isListLine(lines[index]) &&
      !lines[index].trim().startsWith('```')
    ) {
      paragraphLines.push(lines[index]);
      index++;
    }
    blocks.push({ type: 'paragraph', text: paragraphLines.join('\n') });
  }

  return blocks;
}

type InlineToken = { type: 'text' | 'bold' | 'code'; content: string };

function parseInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text))) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', content: text.slice(lastIndex, match.index) });
    }
    const span = match[0];
    tokens.push(
      span.startsWith('**')
        ? { type: 'bold', content: span.slice(2, -2) }
        : { type: 'code', content: span.slice(1, -1) },
    );
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) {
    tokens.push({ type: 'text', content: text.slice(lastIndex) });
  }
  return tokens;
}

function renderInline(text: string, theme: Theme) {
  return parseInline(text).map((token, index) => {
    if (token.type === 'bold') {
      return (
        <RNText key={index} style={{ fontFamily: theme.fontFamily.semibold }}>
          {token.content}
        </RNText>
      );
    }
    if (token.type === 'code') {
      return (
        <RNText
          key={index}
          style={{
            fontFamily: MONOSPACE,
            fontSize: 13.5,
            backgroundColor: theme.colors.muted,
          }}>
          {token.content}
        </RNText>
      );
    }
    return token.content;
  });
}

export type AureyMarkdownProps = {
  content: string;
};

export function AureyMarkdown({ content }: AureyMarkdownProps) {
  const theme = useTheme();
  const blocks = useMemo(() => parseBlocks(content), [content]);

  return (
    <View style={{ gap: theme.spacing.sm }}>
      {blocks.map((block, index) => {
        if (block.type === 'code') {
          return (
            <View
              key={index}
              style={{
                backgroundColor: theme.colors.muted,
                borderRadius: theme.radius.sm,
                borderWidth: theme.borderWidth.hairline,
                borderColor: theme.colors.border,
                padding: theme.spacing.sm,
              }}>
              <RNText style={{ fontFamily: MONOSPACE, fontSize: 13, color: theme.colors.text }}>
                {block.content}
              </RNText>
            </View>
          );
        }

        if (block.type === 'list') {
          return (
            <View key={index} style={{ gap: theme.spacing.sm }}>
              {block.items.map((item, itemIndex) => (
                <View key={itemIndex} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                  {block.ordered ? (
                    <Text style={theme.typeV2.body}>{`${itemIndex + 1}.`}</Text>
                  ) : (
                    // The board's bullet: a 6 pt accent dot dropped to the first line's x-height.
                    <View
                      style={{
                        width: 6,
                        height: 6,
                        marginTop: 8,
                        borderRadius: theme.radius.pill,
                        backgroundColor: theme.colors.accent,
                      }}
                    />
                  )}
                  <Text style={{ ...theme.typeV2.body, flex: 1 }}>{renderInline(item, theme)}</Text>
                </View>
              ))}
            </View>
          );
        }

        return (
          <Text key={index} style={theme.typeV2.body}>
            {renderInline(block.text, theme)}
          </Text>
        );
      })}
    </View>
  );
}
