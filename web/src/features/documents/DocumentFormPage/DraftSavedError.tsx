

export class DraftSavedError extends Error {
  constructor(readonly docId: string, readonly reason: unknown) {
    super('draft saved, submit refused');
  }
}
