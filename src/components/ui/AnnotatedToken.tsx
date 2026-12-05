import type { Token } from '../../domain/exercise';

interface AnnotatedTokenProps {
  token: Token;
}

export function AnnotatedToken({ token }: AnnotatedTokenProps) {
  if (!token.annotation) {
    return <span>{token.text}</span>;
  }

  return (
    <ruby title={token.annotation}>
      {token.text}
      <rp>(</rp>
      <rt className="text-slate-500 dark:text-slate-400">{token.annotation}</rt>
      <rp>)</rp>
    </ruby>
  );
}
