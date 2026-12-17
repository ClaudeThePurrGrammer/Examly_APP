#!/usr/bin/env node
// PreToolUse guard for Edit/Write: exit code 2 blocks the edit and shows stderr to Claude.
// Secrets files and migrations already applied to Supabase must never be rewritten in place:
// a changed migration silently diverges from the live database. New migrations (0005+) stay editable
// until they are applied; bump APPLIED_MAX when one is.
const APPLIED_MAX = 4;

let input = '';
process.stdin.on('data', (chunk) => (input += chunk));
process.stdin.on('end', () => {
  let filePath = '';
  try {
    filePath = String(JSON.parse(input)?.tool_input?.file_path ?? '');
  } catch {
    process.exit(0); // never block on a payload this script cannot read
  }

  const normalized = filePath.replace(/\\/g, '/');
  const name = normalized.split('/').pop() ?? '';

  if (/^\.env(\..+)?$/.test(name) && name !== '.env.example') {
    console.error(`Bloccato: ${name} contiene segreti. Modificalo a mano, non tramite Claude.`);
    process.exit(2);
  }

  const migration = normalized.match(/\/supabase\/migrations\/(\d{4})_[^/]+\.sql$/);
  if (migration && Number(migration[1]) <= APPLIED_MAX) {
    console.error(
      `Bloccato: la migrazione ${migration[1]} e' gia' applicata. Crea una migrazione nuova invece di modificarla.`,
    );
    process.exit(2);
  }

  process.exit(0);
});
