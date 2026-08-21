/**
 * Source failure classification.
 *
 * "This source has nothing for this pixel" and "this source is broken" look
 * identical to a caller that only sees a thrown Error, but they mean very
 * different things to someone reading the dashboard. Connectors raise this
 * so the UI can tell a coverage gap apart from an outage.
 */

export type SourceFailureKind =
  /** The source works but holds no value here — masked or out of coverage. */
  | 'no_data'
  /** The deployment has not supplied what the source needs to be queried. */
  | 'unconfigured'
  /** The source was reachable in principle but the query failed. */
  | 'failed';

export class SourceUnavailableError extends Error {
  readonly kind: SourceFailureKind;

  constructor(kind: SourceFailureKind, message: string) {
    super(message);
    this.name = 'SourceUnavailableError';
    this.kind = kind;
  }
}

/** Classify any thrown value; anything unrecognised is a genuine failure. */
export function failureKindOf(err: unknown): SourceFailureKind {
  return err instanceof SourceUnavailableError ? err.kind : 'failed';
}
