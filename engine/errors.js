// Thrown whenever the engine cannot give a trustworthy answer.
// `message` is shown to the user as is. `parts` lists the ids to highlight.
export class SolveError extends Error {
  constructor(code, message, parts = []) {
    super(message);
    this.name = 'SolveError';
    this.code = code;
    this.parts = [...new Set(parts)];
  }
}

export function listNames(ids) {
  const u = [...new Set(ids)];
  if (u.length < 2) return u.join('');
  return u.slice(0, -1).join(', ') + ' and ' + u[u.length - 1];
}
